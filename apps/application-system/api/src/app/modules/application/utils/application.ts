import addMilliseconds from 'date-fns/addMilliseconds'

import {
  DefaultStateLifeCycle,
  getApplicationLink,
  getValueViaPath,
  resolveDeadlineNotifications,
} from '@island.is/application/core'
import {
  Application,
  ApplicationContext,
  ApplicationLifecycle,
  ApplicationStateSchema,
  ApplicationStatus,
  ApplicationTemplate,
  ApplicationTypes,
  ApplicationWithAttachments,
  ScheduledNotificationConfig,
} from '@island.is/application/types'
import { Unwrap } from '@island.is/shared/types'
import {
  getApplicationTemplateByTypeId,
  getApplicationTranslationNamespaces,
} from '@island.is/application/template-loader'
import isObject from 'lodash/isObject'
import { EventObject } from 'xstate'
import { FormatMessage, IntlService } from '@island.is/cms-translations'
import { ApplicationStatistics } from '../dto/applicationAdmin.response.dto'
import { ApplicationState } from '@island.is/financial-aid/shared/lib'
import { expandFieldKeys } from '../lifecycle/application-lifecycle.utils'
import { IdentityClientService } from '@island.is/clients/identity'
import { ApplicationTemplateHelper } from '@island.is/application/core'
import { ApplicationService } from '@island.is/application/api/core'
import { FeatureFlagService } from '@island.is/nest/feature-flags'
import type { User } from '@island.is/auth-nest-tools'
import { logger } from '@island.is/logging'
import { environment } from '../../../../environments'

export const getApplicationLifecycle = (
  application: Application,
  template: Unwrap<typeof getApplicationTemplateByTypeId>,
): ApplicationLifecycle => {
  const stateConfig = template.stateMachineConfig.states[application.state]

  if (stateConfig.meta === undefined) {
    return {
      isListed: DefaultStateLifeCycle.shouldBeListed,
      pruneAt: null,
    }
  }

  const { lifecycle } = stateConfig.meta
  const { shouldBeListed } = lifecycle

  if (!lifecycle.shouldBePruned) {
    return {
      isListed: shouldBeListed,
      pruneAt: null,
    }
  }

  const { whenToPrune } = lifecycle

  const pruneAt =
    typeof whenToPrune === 'function'
      ? whenToPrune(application)
      : addMilliseconds(new Date(), whenToPrune)

  return {
    isListed: shouldBeListed,
    pruneAt,
  }
}

type Template = ApplicationTemplate<
  ApplicationContext,
  ApplicationStateSchema<EventObject>,
  EventObject
>

// Unlike `isListed`, evaluated per request so template changes apply to existing applications
export const isHiddenFromApplicationSystemOverview = (
  application: Pick<Application, 'state'>,
  template?: Template,
): boolean =>
  template?.stateMachineConfig.states[application.state]?.meta?.lifecycle
    ?.hideFromApplicationSystemOverview === true

export const getApplicationNameTranslationString = (
  template: Template,
  application: Application,
  formatMessage: FormatMessage,
) => {
  if (typeof template.name === 'function') {
    const returnValue = template.name(application)
    if (
      isObject(returnValue) &&
      'value' in returnValue &&
      'name' in returnValue
    ) {
      return formatMessage(returnValue.name, {
        value: returnValue.value,
      })
    }
    return formatMessage(returnValue)
  }
  return formatMessage(template.name)
}

export const getApplicationStatisticsNameTranslationString = (
  template: Template,
  model: ApplicationStatistics,
  formatMessage: FormatMessage,
) => {
  if (typeof template.name === 'function') {
    const returnValue = template.name(
      mockApplicationFromTypeId(model.typeid as ApplicationTypes),
    )

    if (
      isObject(returnValue) &&
      'value' in returnValue &&
      'name' in returnValue
    ) {
      return formatMessage(returnValue.name, {
        value: returnValue.value,
      })
    }
    return formatMessage(returnValue)
  }

  return formatMessage(template.name)
}

export const getApplicationGenericNameTranslationString = (
  template: Template,
  formatMessage: FormatMessage,
) => {
  if (typeof template.name === 'function') {
    const returnValue = template.name(mockApplicationFromTypeId(template.type))

    if (
      isObject(returnValue) &&
      'value' in returnValue &&
      'name' in returnValue
    ) {
      return formatMessage(returnValue.name, {
        value: returnValue.value,
      })
    }
    return formatMessage(returnValue)
  }

  return formatMessage(template.name)
}

export const getPaymentStatusForAdmin = (
  payment: { fulfilled: boolean; created: Date } | null,
) => {
  if (payment?.fulfilled) {
    return 'paid'
  }
  if (payment?.created) {
    return 'unpaid'
  }
  return null
}

export const mockApplicationFromTypeId = (
  typeId: ApplicationTypes,
): Application => {
  return {
    id: '',
    state: ApplicationState.INPROGRESS,
    applicant: '',
    assignees: [],
    applicantActors: [],
    typeId,
    modified: new Date(),
    created: new Date(),
    answers: {},
    externalData: {},
    status: ApplicationStatus.IN_PROGRESS,
  }
}

type RecordType = Record<string, unknown>

const MAX_DEPTH = 100

export const removeObjectWithKeyFromAnswers = (
  answers: object,
  keyToRemove: string,
  depth = 0,
): object => {
  if (depth >= MAX_DEPTH) {
    logger.warn(
      'Maximum recursion depth reached while calling removeObjectWithKeyFromAnswers',
    )
    return answers
  }
  // Handle arrays
  if (Array.isArray(answers)) {
    return cleanArray(answers, keyToRemove, depth)
  }

  // Handle objects
  if (isValidObject(answers)) {
    return cleanObject(answers, keyToRemove, depth)
  }

  return answers
}

const cleanArray = (
  array: unknown[],
  keyToRemove: string,
  depth: number,
): unknown[] => {
  const filteredArray = array.filter((item) => {
    if (isValidObject(item)) {
      return !containsKey(item, keyToRemove)
    }
    return item !== keyToRemove
  })

  return filteredArray.map((item) => {
    if (isObject(item)) {
      return removeObjectWithKeyFromAnswers(item, keyToRemove, depth + 1)
    }
    return item
  })
}

const cleanObject = (
  obj: object,
  keyToRemove: string,
  depth: number,
): RecordType => {
  return Object.entries(obj).reduce<RecordType>((acc, [field, value]) => {
    if (isValidObject(value)) {
      if (!Array.isArray(value) && containsKey(value, keyToRemove)) {
        return acc
      }

      const cleanedValue = removeObjectWithKeyFromAnswers(
        value,
        keyToRemove,
        depth + 1,
      )

      // For arrays or objects with content, keep them
      if (hasContent(cleanedValue)) {
        acc[field] = cleanedValue
      }
      // Special case: keep empty arrays
      else if (Array.isArray(value)) {
        acc[field] = cleanedValue
      }
      return acc
    }

    // Handle primitive values
    if (value !== keyToRemove) {
      acc[field] = value
    }
    return acc
  }, {})
}

const isValidObject = (value: unknown): value is object => {
  return value !== null && typeof value === 'object'
}

const containsKey = (obj: object, key: string): boolean => {
  return Object.values(obj).includes(key)
}

const hasContent = (value: unknown): boolean => {
  if (Array.isArray(value)) {
    return value.length > 0
  }
  if (isValidObject(value)) {
    return Object.keys(value).length > 0
  }
  return false
}

/**
 * Collects and formats admin-visible data from an application for the admin portal.
 *
 * - Expands keys with `$` wildcards (e.g. `coOwners.$.name`) into explicit paths.
 * - Gathers all values for each key (single or multiple, depending on wildcard).
 * - Keeps the original `key` with the `$` placeholder intact for readability in config.
 * - Returns values as a string array (`value`), even for single-value fields.
 *
 * Example 1:
 *   config = { key: 'coOwners.$.name' }
 *   answers = { coOwners: [{ name: 'Alice' }, { name: 'Bob' }] }
 *
 *   result = {
 *     key: 'coOwners.$.name',
 *     values: ['Alice', 'Bob'],
 *     label: 'Co-owner Name'
 *   }
 *
 * Example 2 (with nationalId):
 *   config = { key: 'coOwners.$.nationalId', isNationalId = true }
 *   answers = { coOwners: [{ nationalId: '1234567890' }] }
 *
 *   result = {
 *     key: 'coOwners.$.nationalId',
 *     values: ['Alice (1234567890)'],
 *     label: 'Co-owner'
 *   }
 */
export const getAdminDataForAdminPortal = async (
  template: Template,
  application: Application,
  formatMessage: FormatMessage,
  identityService: IdentityClientService,
): Promise<Array<{ key: string; values: string[]; label: string }>> => {
  if (!template.adminDataConfig?.answers) return []

  // Simple per-request memoization to reduce duplicate NR calls
  const nationalIdMap = new Map<string, string>()
  const resolveWithNationalIdMap = async (
    nationalId: string,
  ): Promise<string> => {
    const valueFromMap = nationalIdMap.get(nationalId)
    if (valueFromMap) return valueFromMap
    const valueFromApi =
      (await identityService.tryToGetNameFromNationalId(nationalId, true)) ??
      nationalId
    nationalIdMap.set(nationalId, valueFromApi)
    return valueFromApi
  }

  return Promise.all(
    template.adminDataConfig.answers
      .filter((config) => config.isListed)
      .map(async (config) => {
        let expandedKeys: string[] = []
        try {
          expandedKeys = expandFieldKeys(application.answers, [config.key])
        } catch {
          expandedKeys = []
        }

        let values: string[] = expandedKeys
          .map((expandedKey) =>
            getValueViaPath(application.answers, expandedKey),
          )
          .flatMap((v) => {
            if (v === undefined || v === null) return []
            if (Array.isArray(v)) return v.filter((x) => x != null).map(String)
            if (typeof v === 'object') return []
            return [String(v)]
          })

        // If this field contains national IDs, fetch names and format them
        if (config.isNationalId) {
          values = await Promise.all(
            values.map((nationalId) => resolveWithNationalIdMap(nationalId)),
          )
        }

        const label = config.label ? formatMessage(config.label) : ''

        return {
          key: config.key,
          values,
          label,
        }
      }),
  )
}

export const handleScheduledNotifications = async (
  applicationService: ApplicationService,
  application: ApplicationWithAttachments,
  template: Unwrap<typeof getApplicationTemplateByTypeId>,
  newState: string,
  intlService: IntlService,
  featureFlagService?: FeatureFlagService,
  user?: User,
) => {
  await applicationService.cancelScheduledNotifications(application.id, {
    onlyLegacy: true,
  })
  const results = await Promise.allSettled([
    handleDeadlineNotifications(
      applicationService,
      application,
      template,
      intlService,
      featureFlagService,
      user,
      { reconcileUnconfiguredState: true },
    ),
    (async () => {
      const configs = new ApplicationTemplateHelper(
        application,
        template,
      ).getApplicationStateInformation(newState)?.scheduledNotifications
      if (!configs) return

      const resolved =
        typeof configs === 'function' ? configs(application) : configs
      const configArray = Array.isArray(resolved) ? resolved : [resolved]
      const notifications = await prepareScheduledNotifications(
        application,
        template,
        configArray,
        intlService,
        featureFlagService,
        user,
      )
      if (notifications.length > 0) {
        await applicationService.createScheduledNotifications(
          application.id,
          newState,
          notifications,
        )
      }
    })(),
  ])
  for (const result of results) {
    if (result.status === 'rejected') throw result.reason
  }
}

export const handleDeadlineNotifications = async (
  applicationService: ApplicationService,
  application: ApplicationWithAttachments,
  template: Unwrap<typeof getApplicationTemplateByTypeId>,
  intlService: IntlService,
  featureFlagService?: FeatureFlagService,
  user?: User,
  options: { reconcileUnconfiguredState?: boolean } = {},
) => {
  const config = new ApplicationTemplateHelper(
    application,
    template,
  ).getApplicationStateInformation(application.state)?.deadlineNotifications
  if (!config && !options.reconcileUnconfiguredState) return

  try {
    await applicationService.reconcileDeadlineNotifications(
      application,
      async (current) => {
        const currentConfig = new ApplicationTemplateHelper(
          current,
          template,
        ).getApplicationStateInformation(current.state)?.deadlineNotifications
        if (!currentConfig) return []
        const notifications = await prepareScheduledNotifications(
          current,
          template,
          resolveDeadlineNotifications(current, currentConfig, true),
          intlService,
          featureFlagService,
          user,
          true,
        )
        return notifications.map((notification) => {
          if (!notification.deadline_key) {
            throw new Error('Deadline schedule is missing its identity')
          }
          return { ...notification, deadline_key: notification.deadline_key }
        })
      },
    )
  } catch (error) {
    logger.error(
      `Failed to reconcile deadline notifications for application ${application.id}`,
      error,
    )
    throw error
  }
}

const prepareScheduledNotifications = async (
  application: ApplicationWithAttachments,
  template: Unwrap<typeof getApplicationTemplateByTypeId>,
  configArray: (ScheduledNotificationConfig & { deadlineKey?: string })[],
  intlService: IntlService,
  featureFlagService?: FeatureFlagService,
  user?: User,
  strict = false,
) => {
  const newState = application.state
  // Legacy schedules isolate flag failures; deadline reconciliation fails atomically.
  const configsWithEnabled = await Promise.all(
    configArray.map(async (config) => {
      if (!config.featureFlag) {
        return { config, enabled: true }
      }
      try {
        const enabled = await featureFlagService?.getValue(
          config.featureFlag,
          false,
          user,
        )
        return { config, enabled: !!enabled }
      } catch (error) {
        logger.error(
          `Failed to evaluate feature flag ${config.featureFlag} for template ${config.template} in state ${newState} for application ${application.id}`,
          error,
        )
        if (strict) throw error
        return { config, enabled: false }
      }
    }),
  )

  // Deadline messages require complete translations; legacy schedules retain their fallback.
  const needsTranslation = configsWithEnabled.some(
    ({ config, enabled }) =>
      enabled &&
      (config.includeApplicationName ||
        (config.args ?? []).some((arg) => 'message' in arg)),
  )

  let translation:
    | { formatMessageIs: FormatMessage; formatMessageEn: FormatMessage }
    | undefined

  if (needsTranslation) {
    try {
      const namespaces = await getApplicationTranslationNamespaces(application)
      const [isIntl, enIntl] = await Promise.all([
        intlService.useIntl(namespaces, 'is'),
        intlService.useIntl(namespaces, 'en'),
      ])
      translation = {
        formatMessageIs: isIntl.formatMessage,
        formatMessageEn: enIntl.formatMessage,
      }
    } catch (error) {
      logger.error(
        `Failed to resolve CMS translations for state ${newState} for application ${application.id}`,
        error,
      )
      if (strict) throw error
    }
  }

  const notificationsToSchedule = []

  for (const { config, enabled } of configsWithEnabled) {
    try {
      if (!enabled) continue

      let time: Date

      if ('delayInMs' in config) {
        const delay =
          typeof config.delayInMs === 'function'
            ? config.delayInMs(application)
            : config.delayInMs

        if (typeof delay !== 'number' || isNaN(delay)) {
          throw new Error('delayInMs did not resolve to a valid number')
        }
        time = addMilliseconds(new Date(), delay)
      } else {
        time =
          typeof config.date === 'function'
            ? config.date(application)
            : config.date

        if (!(time instanceof Date) || isNaN(time.getTime())) {
          throw new Error('date did not resolve to a valid Date object')
        }
      }

      const translatedArgs = (config.args ?? []).flatMap((arg) => {
        if ('value' in arg) return [arg]
        if (!translation) return []

        const message =
          typeof arg.message === 'function'
            ? arg.message(application)
            : arg.message

        return [
          { key: `${arg.key}Is`, value: translation.formatMessageIs(message) },
          { key: `${arg.key}En`, value: translation.formatMessageEn(message) },
        ]
      })

      const args = [
        ...translatedArgs,
        ...(config.includeApplicationName && translation
          ? [
              {
                key: 'applicationNameIs',
                value: getApplicationNameTranslationString(
                  template,
                  application,
                  translation.formatMessageIs,
                ),
              },
              {
                key: 'applicationNameEn',
                value: getApplicationNameTranslationString(
                  template,
                  application,
                  translation.formatMessageEn,
                ),
              },
            ]
          : []),
        ...(config.includeApplicationLink
          ? [
              {
                key: 'applicationLink',
                value: getApplicationLink(
                  application,
                  environment.templateApi.clientLocationOrigin,
                ),
              },
            ]
          : []),
      ]

      notificationsToSchedule.push({
        template: config.template,
        schedule_time: time,
        args,
        ...(config.deadlineKey ? { deadline_key: config.deadlineKey } : {}),
      })
    } catch (error) {
      logger.error(
        `Failed to evaluate schedule configuration for template ${config.template} in state ${newState} for application ${application.id}`,
        error,
      )
      if (strict) throw error
    }
  }

  return notificationsToSchedule
}
