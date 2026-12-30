import {
  EventObject,
  Machine,
  Event,
  StateNodeConfig,
  StateSchema,
} from 'xstate'
import { AnyEventObject, MachineOptions, StateMachine } from 'xstate/lib/types'

import { FormLoader, FormText, StaticText } from './Form'
import { Application, ActionCardTag } from './Application'
import { Condition } from './Condition'
import { TestSupport } from '@island.is/island-ui/utils'
import { Features } from '@island.is/feature-flags'
import { TemplateApi } from './template-api/TemplateApi'
import { PruningApplication, PruningNotification } from './ApplicationLifecycle'

export type ApplicationRole = 'applicant' | 'assignee' | string

export enum DefaultEvents {
  PAYMENT = 'PAYMENT',
  APPROVE = 'APPROVE',
  ASSIGN = 'ASSIGN',
  REJECT = 'REJECT',
  SUBMIT = 'SUBMIT',
  ABORT = 'ABORT',
  EDIT = 'EDIT',
}

export type ReadWriteValues =
  | 'all'
  | {
      answers?: string[]
      externalData?: string[]
    }
export interface RoleInState<
  T extends EventObject = AnyEventObject,
  R = unknown,
> {
  id: ApplicationRole
  read?: ReadWriteValues
  write?: ReadWriteValues
  // Either a static value or a predicate evaluated per application so a role can
  // lose the ability to delete once the application meets some condition (e.g.
  // has been submitted to VMST).
  delete?: boolean | ((application: Application) => boolean)
  formLoader?: FormLoader
  actions?: CallToAction<T>[]
  shouldBeListedForRole?: boolean
  api?: TemplateApi<R>[]
}

export interface ApplicationContext {
  application: Application
}

export type CallToAction<T extends EventObject = AnyEventObject> = {
  event: Event<T> | string
  name: FormText
  type: 'primary' | 'subtle' | 'reject' | 'sign' | 'signGhost' | 'rejectGhost'
  condition?: Condition
} & TestSupport

/**
 * `shouldBeListed` is the master switch; `false` hides the application everywhere
 * (my pages, native app, /umsoknir/:type). `hideFromApplicationSystemOverview`
 * can only hide it further. See the application core README for details.
 */
export type StateLifeCycleListing =
  | {
      // Persisted (`isListed`) on state transitions
      shouldBeListed: false
      hideFromApplicationSystemOverview?: never
    }
  | {
      shouldBeListed: true
      /** Hides from /umsoknir/:type only, still listed in my pages. Evaluated per request. */
      hideFromApplicationSystemOverview?: true
    }

export type StateLifeCycle = StateLifeCycleListing &
  (
    | {
        shouldBePruned: false
        shouldDeleteChargeIfPaymentFulfilled?: boolean | null
      }
    | {
        shouldBePruned: true
        // If set to a number prune date will equal current timestamp + whenToPrune (ms)
        whenToPrune: number | ((application: Application) => Date)
        shouldDeleteChargeIfPaymentFulfilled?: boolean | null
        pruneMessage?:
          | PruningNotification
          | ((application: PruningApplication) => PruningNotification)
      }
  )

export type PendingActionDisplayType = 'warning' | 'success' | 'info' | 'error'

export type PendingAction = {
  displayStatus: PendingActionDisplayType
  title?: StaticText
  content?: StaticText
  button?: StaticText
  expiredContent?: StaticText
}

export type HistoryEventMessage<T extends EventObject = AnyEventObject> = {
  onEvent: Event<T> | string
  logMessage:
    | StaticText
    | ((application: Application, subjectNationalId?: string) => StaticText)
  /**
   * Whether subject and actor should be added to history log
   */
  includeSubjectAndActor?:
    | boolean
    | ((role: ApplicationRole, nationalId: string, isAdmin: boolean) => boolean)
}

export type ScheduledNotificationArg =
  | { key: string; value: string }
  | {
      key: string
      /**
       * A message to resolve via CMS translations before scheduling. The API
       * expands this into two args, `{key}Is` and `{key}En`, holding the
       * Icelandic and English translations respectively.
       */
      message: StaticText | ((application: Application) => StaticText)
    }

export type ScheduledNotificationConfig = {
  /** HNIPP template id, e.g. `HNIPP.AS.PRUNE.REMINDER`. */
  template: string
  /** Arguments substituted into the HNIPP template's `{{placeholders}}`. */
  args?: ScheduledNotificationArg[]
  /**
   * When true, the API appends an `applicationLink` arg pointing at the
   * application when scheduling. Note that the contentful Template must include a `{{applicationLink}}` placeholder for this to work.
   */
  includeApplicationLink?: boolean
  /**
   * When true, the API appends `applicationNameIs`/`applicationNameEn` args
   * resolved from the template's own `name`.
   */
  includeApplicationName?: boolean
  /**
   * When set, the API only schedules this notification if the feature
   * flag evaluates to true at the time of scheduling.
   */
  featureFlag?: Features
} & (
  | {
      /**
       * Schedules the notification relative to the time the state is entered.
       * E.g. `delayInMs: 7 * 24 * 3600 * 1000` for 7 days later.
       */
      delayInMs: number | ((application: Application) => number)
    }
  | {
      /**
       * Schedules the notification at an exact point in time.
       * E.g. `date: (app) => new Date(app.answers.flightDate)`
       */
      date: Date | ((application: Application) => Date)
    }
)

export interface DeadlineNotificationConfig {
  /** An absolute deadline, including time and timezone. Undefined means not yet known or eligible. */
  resolveDeadline: (application: Application) => Date | undefined
  /** Whole UTC days before the deadline, preserving its time of day. */
  daysBefore: number[]
  featureFlag?: Features
}

export interface ApplicationStateMeta<
  T extends EventObject = AnyEventObject,
  R = unknown,
> {
  name: string
  lifecycle: StateLifeCycle
  actionCard?: {
    /**
     * @deprecated use pendingAction field instead
     * Static copy or a function of the application (same shape as FormText).
     */
    title?: FormText
    /**
     * @deprecated use pendingAction field instead
     * Static copy or a function of the application (same shape as FormText).
     */
    description?: FormText
    /**
     * Configures which messages should be displayed to the user when presenting the
     * application's history.
     * Each `HistoryEventMessage` object maps a state's `exitEvent` to its corresponding user-friendly log message.
     * The `historyLogs` field can either be an array of `HistoryEventMessage` objects
     * or a single `HistoryEventMessage` object.
     */

    historyLogs?: HistoryEventMessage[] | HistoryEventMessage
    /**
     * Represents an action that is pending or required to be performed
     * in the current state of the application by a user in a role. The `pendingAction` field
     * can be either a `PendingAction` object or a function that returns
     * a `PendingAction` object based on the application and role.
     */
    pendingAction?:
      | PendingAction
      | ((
          application: Application,
          role: ApplicationRole,
          nationalId: string,
          isAdmin: boolean,
        ) => PendingAction)
    /** @deprecated is generated from status of current state */
    tag?: { label?: StaticText; variant?: ActionCardTag }
    historyButton?: StaticText
    /**
     * Whether to display the prune date countdown on the application card
     * in Mínar síður. Defaults to false.
     */
    displayPruneAt?: boolean
  }

  progress?: number
  /**
   * Represents the current status of the application in the state, defaults to draft
   */
  status:
    | 'approved'
    | 'rejected'
    | 'draft'
    | 'completed'
    | 'inprogress'
    | 'notstarted'
  roles?: RoleInState<T>[]
  onExit?: TemplateApi<R>[] | TemplateApi<R>
  onEntry?: TemplateApi<R>[] | TemplateApi<R>
  onDelete?: TemplateApi<R>[] | TemplateApi<R>
  /**
   * Optional configuration to schedule notifications when entering the state.
   * Any unsent schedules for a state are automatically canceled when the state is left.
   * To gate scheduling behind a feature flag, set `featureFlag` on the config.
   */
  scheduledNotifications?:
    | ScheduledNotificationConfig[]
    | ScheduledNotificationConfig
    | ((
        application: Application,
      ) => ScheduledNotificationConfig | ScheduledNotificationConfig[])
  /**
   * Opt-in deadline reminders for this state. Reconciled on state entry and
   * saved answer/external-data changes, independently of scheduledNotifications.
   */
  deadlineNotifications?: DeadlineNotificationConfig
}

export interface ApplicationStateSchema<T extends EventObject = AnyEventObject>
  extends StateSchema {
  meta: ApplicationStateMeta<T>
  states: {
    [key: string]: ApplicationStateSchema<T>
  }
}

export type ApplicationStateMachine<
  TContext extends ApplicationContext,
  TStateSchema extends ApplicationStateSchema<TEvents>,
  TEvents extends EventObject,
> = StateMachine<TContext, TStateSchema, TEvents>

// manually overwrites the initial state for the template as well so the interpreter starts in the current application state
export const createApplicationMachine = <
  TContext extends ApplicationContext,
  TStateSchema extends ApplicationStateSchema<TEvent>,
  TEvent extends EventObject = AnyEventObject,
>(
  application: Application,
  config: StateNodeConfig<TContext, TStateSchema, TEvent>,
  options?: Partial<MachineOptions<TContext, TEvent>>,
  initialContext?: TContext,
): ApplicationStateMachine<TContext, TStateSchema, TEvent> => {
  const context = initialContext
    ? { ...initialContext, application }
    : { application }

  const applicationState = application.state
  // validate that applicationState is part of the states config, if that fails, use the default initial state?
  let initialState = config.initial
  if (config?.states && config.states[applicationState]) {
    initialState = applicationState
  }

  return Machine(
    { ...config, initial: initialState },
    options ?? {},

    context as TContext,
  )
}
