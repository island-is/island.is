import { Inject, Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import addDays from 'date-fns/addDays'
import differenceInCalendarDays from 'date-fns/differenceInCalendarDays'
import format from 'date-fns/format'
import startOfDay from 'date-fns/startOfDay'
import * as kennitala from 'kennitala'
import { Op } from 'sequelize'

import type { User } from '@island.is/auth-nest-tools'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { AuthDelegationType } from '@island.is/shared/types'
import { Features } from '@island.is/feature-flags'
import { FeatureFlagService } from '@island.is/nest/feature-flags'

import { ResourceTranslationService } from '../resources/resource-translation.service'
import { ApiScope } from '../resources/models/api-scope.model'
import { Domain } from '../resources/models/domain.model'
import { NotificationsApi } from '../user-notification'
import {
  EXPIRING_DELEGATION_GRANTOR_TEMPLATE_ID,
  EXPIRING_DELEGATION_TEMPLATE_ID,
  EXPIRING_GENERAL_MANDATE_GRANTOR_TEMPLATE_ID,
  EXPIRING_GENERAL_MANDATE_TEMPLATE_ID,
} from './constants/hnipp'
import { DelegationDelegationType } from './models/delegation-delegation-type.model'
import { DelegationScope } from './models/delegation-scope.model'
import { Delegation } from './models/delegation.model'

// A validity period this short was set to end soon on purpose, so a reminder adds nothing.
const MIN_VALIDITY_DAYS_FOR_NOTICE = 3

const DATE_FORMAT = { is: 'dd.MM.yyyy', en: 'dd/MM/yyyy' }

const DELEGATION_ATTRIBUTES = [
  'id',
  'fromNationalId',
  'fromDisplayName',
  'toNationalId',
  'toName',
  'domainName',
]

type DisplayNames = Map<string, { is: string; en: string }>
type NoticeArg = { key: string; value: string }
type Notice = {
  delegationId: string
  fromNationalId: string
  recipient: string
  templateId: string
  args: NoticeArg[]
}

/**
 * Notifies both parties of a custom delegation or general mandate the day
 * before its last valid day.
 *
 * Validity is checked per calendar day (`valid_to >= startOfToday`), so each
 * delegation matches exactly one daily run. Nothing is recorded about sent notices, so the
 * job must run once per day: a skipped run sends nothing and a repeated run
 * sends again.
 */
@Injectable()
export class DelegationExpiryNotificationService {
  constructor(
    @InjectModel(Delegation)
    private delegationModel: typeof Delegation,
    @InjectModel(DelegationScope)
    private delegationScopeModel: typeof DelegationScope,
    @InjectModel(DelegationDelegationType)
    private delegationDelegationTypeModel: typeof DelegationDelegationType,
    @InjectModel(ApiScope)
    private apiScopeModel: typeof ApiScope,
    @InjectModel(Domain)
    private domainModel: typeof Domain,
    private resourceTranslationService: ResourceTranslationService,
    private notificationsApi: NotificationsApi,
    private featureFlagService: FeatureFlagService,
    @Inject(LOGGER_PROVIDER)
    private logger: Logger,
  ) {}

  async run(now = new Date()): Promise<void> {
    const lastValidDay = startOfDay(addDays(now, 1))
    const validTo = [
      { key: 'validToIs', value: format(lastValidDay, DATE_FORMAT.is) },
      { key: 'validToEn', value: format(lastValidDay, DATE_FORMAT.en) },
    ]

    const notices = [
      ...(await this.findCustomDelegationNotices(lastValidDay)),
      ...(await this.findGeneralMandateNotices(lastValidDay)),
    ]

    const enabledByGrantor = new Map<string, boolean>()
    let sent = 0
    let failed = 0
    for (const notice of notices) {
      if (!enabledByGrantor.has(notice.fromNationalId)) {
        enabledByGrantor.set(
          notice.fromNationalId,
          await this.isEnabled(notice.fromNationalId),
        )
      }
      // Hnipp to company inboxes is being reworked, so companies are skipped.
      if (
        !enabledByGrantor.get(notice.fromNationalId) ||
        kennitala.isCompany(notice.recipient)
      ) {
        continue
      }

      try {
        await this.notificationsApi.notificationsControllerCreateHnippNotification(
          {
            createHnippNotificationDto: {
              recipient: notice.recipient,
              templateId: notice.templateId,
              args: [...notice.args, ...validTo],
            },
          },
        )
        sent++
      } catch (error) {
        failed++
        this.logger.error('Failed to send delegation expiry notification', {
          delegationId: notice.delegationId,
          templateId: notice.templateId,
          message: error instanceof Error ? error.message : String(error),
        })
      }
    }

    this.logger.info('Delegation expiry notifications finished', {
      notices: notices.length,
      sent,
      failed,
    })
  }

  private async findCustomDelegationNotices(
    lastValidDay: Date,
  ): Promise<Notice[]> {
    const scopes = (
      await this.delegationScopeModel.findAll({
        attributes: ['delegationId', 'scopeName', 'validFrom', 'validTo'],
        where: { validTo: this.onDay(lastValidDay) },
      })
    ).filter(
      (scope) =>
        scope.validTo &&
        differenceInCalendarDays(scope.validTo, scope.validFrom) >=
          MIN_VALIDITY_DAYS_FOR_NOTICE,
    )

    const scopeNamesByDelegation = new Map<string, string[]>()
    for (const scope of scopes) {
      scopeNamesByDelegation.set(scope.delegationId, [
        ...(scopeNamesByDelegation.get(scope.delegationId) ?? []),
        scope.scopeName,
      ])
    }
    if (scopeNamesByDelegation.size === 0) {
      return []
    }

    const delegations = await this.delegationModel.findAll({
      attributes: DELEGATION_ATTRIBUTES,
      where: { id: [...scopeNamesByDelegation.keys()] },
    })
    const domainNames = await this.findDomainNames(
      delegations.flatMap((d) => (d.domainName ? [d.domainName] : [])),
    )
    const scopeNames = await this.findScopeNames(
      scopes.map((scope) => scope.scopeName),
    )

    return delegations.flatMap((delegation) => {
      const domain = delegation.domainName
        ? domainNames.get(delegation.domainName)
        : undefined
      const expiringScopes = (
        scopeNamesByDelegation.get(delegation.id) ?? []
      ).map((name) => scopeNames.get(name) ?? { is: name, en: name })

      return this.toNotices(
        delegation,
        {
          recipient: EXPIRING_DELEGATION_TEMPLATE_ID,
          grantor: EXPIRING_DELEGATION_GRANTOR_TEMPLATE_ID,
        },
        [
          { key: 'domainNameIs', value: domain?.is ?? '' },
          { key: 'domainNameEn', value: domain?.en ?? '' },
          {
            key: 'scopeNamesIs',
            value: expiringScopes.map((s) => s.is).join(', '),
          },
          {
            key: 'scopeNamesEn',
            value: expiringScopes.map((s) => s.en).join(', '),
          },
        ],
      )
    })
  }

  private async findGeneralMandateNotices(
    lastValidDay: Date,
  ): Promise<Notice[]> {
    const delegations = await this.delegationModel.findAll({
      attributes: DELEGATION_ATTRIBUTES,
      include: [
        {
          model: this.delegationDelegationTypeModel,
          attributes: [],
          required: true,
          where: {
            delegationTypeId: AuthDelegationType.GeneralMandate,
            validTo: this.onDay(lastValidDay),
          },
        },
      ],
    })

    return delegations.flatMap((delegation) =>
      this.toNotices(delegation, {
        recipient: EXPIRING_GENERAL_MANDATE_TEMPLATE_ID,
        grantor: EXPIRING_GENERAL_MANDATE_GRANTOR_TEMPLATE_ID,
      }),
    )
  }

  private toNotices(
    delegation: Delegation,
    templateIds: { recipient: string; grantor: string },
    args: NoticeArg[] = [],
  ): Notice[] {
    return [
      {
        delegationId: delegation.id,
        fromNationalId: delegation.fromNationalId,
        recipient: delegation.toNationalId,
        templateId: templateIds.recipient,
        args: [{ key: 'name', value: delegation.fromDisplayName }, ...args],
      },
      {
        delegationId: delegation.id,
        fromNationalId: delegation.fromNationalId,
        recipient: delegation.fromNationalId,
        templateId: templateIds.grantor,
        args: [{ key: 'name', value: delegation.toName }, ...args],
      },
    ]
  }

  private onDay(day: Date) {
    return { [Op.gte]: day, [Op.lt]: addDays(day, 1) }
  }

  private async isEnabled(fromNationalId: string): Promise<boolean> {
    return Boolean(
      await this.featureFlagService.getValue(
        Features.isDelegationExpiryNotificationEnabled,
        false,
        { nationalId: fromNationalId } as User,
      ),
    )
  }

  private async findDomainNames(names: string[]): Promise<DisplayNames> {
    const unique = [...new Set(names)]
    const [is, en] = await Promise.all(
      ['is', 'en'].map(async (language) =>
        this.resourceTranslationService.translateDomains(
          await this.domainModel.findAll({
            attributes: ['name', 'displayName', 'description'],
            where: { name: unique },
          }),
          language,
        ),
      ),
    )
    return this.toDisplayNames(is, en)
  }

  private async findScopeNames(names: string[]): Promise<DisplayNames> {
    const unique = [...new Set(names)]
    const [is, en] = await Promise.all(
      ['is', 'en'].map(async (language) =>
        this.resourceTranslationService.translateApiScopes(
          await this.apiScopeModel.findAll({
            attributes: ['name', 'displayName', 'description'],
            where: { name: unique },
          }),
          language,
        ),
      ),
    )
    return this.toDisplayNames(is, en)
  }

  private toDisplayNames(
    is: { name: string; displayName: string }[],
    en: { name: string; displayName: string }[],
  ): DisplayNames {
    const enByName = new Map(en.map((item) => [item.name, item.displayName]))
    return new Map(
      is.map((item) => [
        item.name,
        {
          is: item.displayName,
          en: enByName.get(item.name) ?? item.displayName,
        },
      ]),
    )
  }
}
