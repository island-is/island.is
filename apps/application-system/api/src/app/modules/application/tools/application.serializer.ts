import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common'
import { instanceToPlain, plainToInstance } from 'class-transformer'
import { map } from 'rxjs/operators'
import { Observable } from 'rxjs'
import {
  ApplicationTemplateHelper,
  formatText,
} from '@island.is/application/core'
import {
  ApplicationTypes,
  Application as BaseApplication,
} from '@island.is/application/types'
import {
  getApplicationTemplateByTypeId,
  getApplicationTranslationNamespaces,
} from '@island.is/application/template-loader'
import { IntlService } from '@island.is/cms-translations'
import { Locale } from '@island.is/shared/types'
import { getCurrentUser } from '@island.is/auth-nest-tools'

import { Application } from '@island.is/application/api/core'
import { ApplicationResponseDto } from '../dto/application.response.dto'
import { getCurrentLocale } from '../utils/currentLocale'
import {
  HistoryService,
  History,
  HistoryBuilder,
} from '@island.is/application/api/history'
import { FeatureFlagService, Features } from '@island.is/nest/feature-flags'
import { getApplicationNameTranslationString } from '../utils/application'

type Intl = Awaited<ReturnType<IntlService['useIntl']>>

@Injectable()
export class ApplicationSerializer
  implements NestInterceptor<Application, Promise<unknown>>
{
  constructor(
    private intlService: IntlService,
    private historyService: HistoryService,
    private historyBuilder: HistoryBuilder,
    private featureFlagService: FeatureFlagService,
  ) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<Promise<unknown>> {
    const user = getCurrentUser(context)
    const locale = getCurrentLocale(context)

    return next.handle().pipe(
      map(async (res: Application | Array<Application>) => {
        const isArray = Array.isArray(res)

        if (isArray) {
          const applications = res as Application[]
          const showHistory = await this.featureFlagService.getValue(
            Features.applicationSystemHistory,
            false,
            user,
          )

          let histories: History[] = []
          if (showHistory) {
            histories = await this.historyService.getStateHistory(
              applications.map((item) => item.id),
            )
          }

          // Translations depend only on the application type and locale, so
          // resolve them once per typeId instead of once per application.
          const intlByTypeId = new Map<string, Promise<Intl>>()
          const getIntl = (application: Application) => {
            let intl = intlByTypeId.get(application.typeId)
            if (!intl) {
              intl = this.resolveIntl(application.toJSON(), locale)
              intlByTypeId.set(application.typeId, intl)
            }
            return intl
          }

          return Promise.all(
            applications.map(async (item) =>
              this.serialize(
                item,
                user.nationalId,
                locale,
                histories.filter((x) => x.application_id === item.id),
                showHistory,
                await getIntl(item),
              ),
            ),
          )
        }

        return this.serialize(res as Application, user.nationalId, locale)
      }),
    )
  }

  private async resolveIntl(
    application: BaseApplication,
    locale: Locale,
  ): Promise<Intl> {
    const namespaces = await getApplicationTranslationNamespaces(application)
    return this.intlService.useIntl(namespaces, locale)
  }

  async serialize(
    model: Application,
    nationalId: string,
    locale: Locale,
    historyModel: History[] = [],
    showHistory = true,
    resolvedIntl?: Intl,
  ) {
    const application = model.toJSON() as BaseApplication
    const template = await getApplicationTemplateByTypeId(
      application.typeId as ApplicationTypes,
    )
    const helper = new ApplicationTemplateHelper(application, template)
    const actionCardMeta = helper.getApplicationActionCardMeta()
    const intl = resolvedIntl ?? (await this.resolveIntl(application, locale))

    const userRole = template.mapUserToRole(nationalId, application) ?? ''

    const roleInState = helper.getRoleInState(userRole)
    const actors =
      application.applicant === nationalId ? application.applicantActors : []

    const pendingAction = showHistory
      ? helper.getCurrentStatePendingAction(
          application,
          userRole,
          intl.formatMessage,
          nationalId,
          false,
        )
      : undefined

    const history = showHistory
      ? await this.historyBuilder.buildApplicationHistory(
          historyModel,
          intl.formatMessage,
          helper,
          application,
          userRole,
          nationalId,
          false,
        )
      : undefined

    const dto = plainToInstance(ApplicationResponseDto, {
      ...application,
      ...helper.getReadableAnswersAndExternalData(userRole),
      applicationActors: actors,
      actionCard: {
        title:
          actionCardMeta.title !== undefined
            ? formatText(actionCardMeta.title, application, intl.formatMessage)
            : null,
        description:
          actionCardMeta.description !== undefined
            ? formatText(
                actionCardMeta.description,
                application,
                intl.formatMessage,
              )
            : null,
        tag: {
          variant: actionCardMeta.tag.variant || null,
          label: actionCardMeta.tag.label
            ? intl.formatMessage(actionCardMeta.tag.label)
            : null,
        },
        deleteButton:
          typeof roleInState?.delete === 'function'
            ? roleInState.delete(application)
            : roleInState?.delete,
        pendingAction,
        history,
        draftFinishedSteps: application.draftFinishedSteps,
        draftTotalSteps: application.draftTotalSteps,
        historyButton: actionCardMeta.historyButton
          ? intl.formatMessage(actionCardMeta.historyButton)
          : null,
        displayPruneAt: actionCardMeta.displayPruneAt,
      },
      name: getApplicationNameTranslationString(
        template,
        application,
        intl.formatMessage,
      ),
      institution: template.institution
        ? intl.formatMessage(template.institution)
        : null,
      progress: helper.getApplicationProgress(),
    })
    return instanceToPlain(dto)
  }
}
