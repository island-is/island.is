import { ApplicationService } from '@island.is/application/api/core'
import { HistoryService } from '@island.is/application/api/history'
import { IntlService } from '@island.is/cms-translations'
import { Injectable } from '@nestjs/common'
import { FeatureFlagService } from '@island.is/nest/feature-flags'
import { TemplateApiActionRunner } from './tools/templateApiActionRunner.service'
import type { Unwrap, Locale } from '@island.is/shared/types'
import {
  getApplicationTemplateByTypeId,
  getApplicationTranslationNamespaces,
} from '@island.is/application/template-loader'
import { User } from '@island.is/auth-nest-tools'
import { Inject } from '@nestjs/common'
import { ApplicationTemplateHelper } from '@island.is/application/core'
import {
  ApplicationWithAttachments as BaseApplication,
  TemplateApi,
} from '@island.is/application/types'

import {
  getApplicationLifecycle,
  handleScheduledNotifications,
} from './utils/application'
import { StateChangeResult, TemplateAPIModuleActionResult } from './types'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'

type StateChangeStep =
  | 'clearNonces'
  | 'onExit'
  | 'transition'
  | 'onEntry'
  | 'persist'

interface StateChangeTrace {
  toState?: string
  failedStep?: StateChangeStep
  onExitActions?: string[]
  onEntryActions?: string[]
}

// An action without a triggerEvent runs on every event, otherwise only on a
// matching one. Shared by the runner and the log trace so they cannot diverge.
const shouldTriggerOnEvent = (api: TemplateApi, event: string): boolean =>
  api.triggerEvent === undefined || api.triggerEvent === event

// Names of the actions that will actually run for the event
const actionNames = (
  apis: TemplateApi | TemplateApi[],
  event: string,
): string[] =>
  (Array.isArray(apis) ? apis : [apis])
    .filter((api) => shouldTriggerOnEvent(api, event))
    .map((api) => api.action)

const serializeError = (error: unknown): string | undefined => {
  if (error === undefined || error === null) return undefined
  if (typeof error === 'string') return error
  if (error instanceof Error) return error.message
  try {
    return JSON.stringify(error)
  } catch {
    return String(error)
  }
}

@Injectable()
export class ApplicationActionService {
  constructor(
    @Inject(LOGGER_PROVIDER) private logger: Logger,
    private intlService: IntlService,
    private templateApiActionRunner: TemplateApiActionRunner,
    private applicationService: ApplicationService,
    private historyService: HistoryService,
    private featureFlagService: FeatureFlagService,
  ) {}

  async performActionOnApplication(
    application: BaseApplication,
    template: Unwrap<typeof getApplicationTemplateByTypeId>,
    auth: User,
    apis: TemplateApi | TemplateApi[],
    locale: Locale,
    event: string,
  ): Promise<TemplateAPIModuleActionResult> {
    if (!Array.isArray(apis)) {
      apis = [apis]
    }

    //Filter out events that should be triggered through triggerEvent or are not defined
    //if triggerEvent is not defined then it should be triggered
    apis = apis.filter((api) => shouldTriggerOnEvent(api, event))

    //return early if no apis are left
    if (apis.length === 0) {
      return {
        updatedApplication: application,
        hasError: false,
      }
    }

    const namespaces = await getApplicationTranslationNamespaces(application)
    const intl = await this.intlService.useIntl(namespaces, locale)
    const updatedApplication = await this.templateApiActionRunner.run(
      application,
      apis,
      auth,
      locale,
      intl.formatMessage,
    )

    for (const api of apis) {
      const resolvedId = api.resolveExternalDataId(
        updatedApplication,
        auth.nationalId,
      )
      const result = updatedApplication.externalData[resolvedId]

      this.logger.info('Template API action finished', {
        action: api.action,
        event,
        status: result.status,
        templateId: template.type,
      })

      if (result.status === 'failure' && api.throwOnError) {
        return {
          updatedApplication,
          hasError: true,
          error: result.reason,
        }
      }
    }

    return {
      updatedApplication,
      hasError: false,
    }
  }

  async changeState(
    application: BaseApplication,
    template: Unwrap<typeof getApplicationTemplateByTypeId>,
    event: string,
    auth: User,
    locale: Locale,
  ): Promise<StateChangeResult> {
    const startedAt = Date.now()
    const trace: StateChangeTrace = {}
    let result: StateChangeResult

    try {
      result = await this.runStateChange(
        application,
        template,
        event,
        auth,
        locale,
        trace,
      )
    } catch (e) {
      // e.g. the event is not valid for the current state
      this.logStateChange(application, template, event, startedAt, trace, {
        outcome: 'error',
        failedStep: trace.failedStep,
        error: e instanceof Error ? e.message : String(e),
      })
      throw e
    }

    this.logStateChange(application, template, event, startedAt, trace, {
      outcome: result.hasError
        ? 'error'
        : result.hasChanged
        ? 'success'
        : 'no_change',
      failedStep: result.hasError ? trace.failedStep : undefined,
      error: result.hasError ? serializeError(result.error) : undefined,
    })

    return result
  }

  private logStateChange(
    application: BaseApplication,
    template: Unwrap<typeof getApplicationTemplateByTypeId>,
    event: string,
    startedAt: number,
    trace: StateChangeTrace,
    result: {
      outcome: 'success' | 'no_change' | 'error'
      failedStep?: StateChangeStep
      error?: string
    },
  ) {
    const fields = {
      templateId: template.type,
      applicationId: application.id,
      event,
      fromState: application.state,
      // The state the transition led to (attempted when outcome is "error").
      // Not set when the failure happened before the transition was computed.
      toState: trace.toState ?? null,
      outcome: result.outcome,
      failedStep: result.failedStep,
      onExitActions: trace.onExitActions,
      onEntryActions: trace.onEntryActions,
      durationMs: Date.now() - startedAt,
      error: result.error,
    }
    const message = `Application state change ${result.outcome}`

    if (result.outcome === 'error') {
      this.logger.error(message, fields)
    } else {
      this.logger.info(message, fields)
    }
  }

  private async runStateChange(
    application: BaseApplication,
    template: Unwrap<typeof getApplicationTemplateByTypeId>,
    event: string,
    auth: User,
    locale: Locale,
    trace: StateChangeTrace,
  ): Promise<StateChangeResult> {
    const helper = new ApplicationTemplateHelper(application, template)
    const onExitStateAction = helper.getOnExitStateAPIAction(application.state)
    let updatedApplication: BaseApplication = application
    trace.failedStep = 'clearNonces'
    await this.applicationService.clearNonces(updatedApplication.id)
    trace.failedStep = undefined
    if (onExitStateAction) {
      trace.onExitActions = actionNames(onExitStateAction, event)
      trace.failedStep = 'onExit'
      const {
        hasError,
        error,
        updatedApplication: withUpdatedExternalData,
      } = await this.performActionOnApplication(
        updatedApplication,
        template,
        auth,
        onExitStateAction,
        locale,
        event,
      )
      updatedApplication = withUpdatedExternalData

      if (hasError) {
        return {
          hasChanged: false,
          application: updatedApplication,
          error,
          hasError: true,
        }
      }
      trace.failedStep = undefined
    }

    const stateEvent = { type: event, nationalId: auth.nationalId }
    trace.failedStep = 'transition'
    const [hasChanged, newState, withUpdatedState] =
      new ApplicationTemplateHelper(updatedApplication, template).changeState(
        stateEvent,
      )
    trace.toState = newState
    trace.failedStep = undefined
    updatedApplication = {
      ...updatedApplication,
      answers: withUpdatedState.answers,
      assignees: withUpdatedState.assignees,
      state: withUpdatedState.state,
    }

    if (!hasChanged) {
      return {
        hasChanged: false,
        hasError: false,
        application: updatedApplication,
      }
    }

    const onEnterStateAction = new ApplicationTemplateHelper(
      updatedApplication,
      template,
    ).getOnEntryStateAPIAction(newState)

    if (onEnterStateAction) {
      trace.onEntryActions = actionNames(onEnterStateAction, event)
      trace.failedStep = 'onEntry'
      const {
        hasError,
        error,
        updatedApplication: withUpdatedExternalData,
      } = await this.performActionOnApplication(
        updatedApplication,
        template,
        auth,
        onEnterStateAction,
        locale,
        event,
      )
      updatedApplication = withUpdatedExternalData

      if (hasError) {
        return {
          hasError: true,
          hasChanged: false,
          error: error,
          application,
        }
      }
      trace.failedStep = undefined
    }

    const status = new ApplicationTemplateHelper(
      updatedApplication,
      template,
    ).getApplicationStatus()

    trace.failedStep = 'persist'
    try {
      const update = await this.applicationService.updateApplicationState(
        application.id,
        newState,
        updatedApplication.answers,
        updatedApplication.assignees,
        status,
        getApplicationLifecycle(updatedApplication, template),
      )

      updatedApplication = update.updatedApplication as BaseApplication

      // Wait for both promises in parallel, no fail fast
      const [historyResult, scheduledNotificationsResult] =
        await Promise.allSettled([
          this.historyService.saveStateTransition(
            application.id,
            newState,
            auth,
            event,
          ),
          handleScheduledNotifications(
            // Clean up old and create new scheduled notifications
            this.applicationService,
            updatedApplication,
            template,
            newState,
            this.intlService,
            this.featureFlagService,
            auth,
          ),
        ])

      if (historyResult.status === 'rejected') {
        this.logger.error('Failed to save state transition history', {
          applicationId: application.id,
          event,
          toState: newState,
          error: serializeError(historyResult.reason),
        })
      }

      if (scheduledNotificationsResult.status === 'rejected') {
        this.logger.error('Failed to handle scheduled notifications', {
          applicationId: application.id,
          event,
          toState: newState,
          error: serializeError(scheduledNotificationsResult.reason),
        })
      }
    } catch (e) {
      this.logger.error('Failed to persist application state change', {
        applicationId: application.id,
        event,
        toState: newState,
        error: e instanceof Error ? e.message : String(e),
      })
      return {
        hasChanged: false,
        hasError: true,
        application,
        error: 'Could not update application',
      }
    }

    trace.failedStep = undefined
    return {
      hasChanged: true,
      application: updatedApplication,
      hasError: false,
    }
  }
}
