import {
  ApplicationConfigurations,
  ApplicationTemplate,
  ApplicationTypes,
  ApplicationContext,
  ApplicationRole,
  ApplicationStateSchema,
  Application,
  DefaultEvents,
  defineTemplateApi,
  InstitutionNationalIds,
  NotificationConfig,
  NotificationType,
} from '@island.is/application/types'
import {
  getValueViaPath,
  pruneAfterDays,
  endOfDayFromCreation,
  EphemeralStateLifeCycle,
  coreHistoryMessages,
  corePendingActionMessages,
  getReviewStatePendingAction,
  schedulePruneReminderBefore,
} from '@island.is/application/core'
import { Features } from '@island.is/feature-flags'
import { Events, States, Roles } from './constants'
import { ApiActions, OperatorInformation, UserInformation } from '../shared'
import { ChangeOperatorOfVehicleSchema } from './dataSchema'
import {
  IdentityApi,
  UserProfileApi,
  SamgongustofaPaymentCatalogApi,
  CurrentVehiclesApi,
  MockableSamgongustofaPaymentCatalogApi,
} from '../dataProviders'
import {
  application as applicationMessage,
  information,
  review,
} from './messages'
import { assign } from 'xstate'
import set from 'lodash/set'
import {
  isRemovingOperatorOnly,
  getChargeItems,
  getExtraData,
  getReviewerRole,
  getReviewers,
  isApprovedByAllReviewers,
  recordApproval,
  resetApprovals,
} from '../utils'
import { AuthDelegationType } from '@island.is/shared/types'
import { ApiScope } from '@island.is/auth/scopes'
import { buildPaymentState } from '@island.is/application/utils'
import { CodeOwners } from '@island.is/shared/constants'

// days until application gets pruned when in review state
const pruneLifeTimeInReview = 7

const determineMessageFromApplicationAnswers = (application: Application) => {
  const plate = getValueViaPath(
    application.answers,
    'pickVehicle.plate',
    undefined,
  ) as string | undefined
  return {
    name: applicationMessage.name,
    value: plate ? `- ${plate}` : '',
  }
}

const template: ApplicationTemplate<
  ApplicationContext,
  ApplicationStateSchema<Events>,
  Events
> = {
  type: ApplicationTypes.CHANGE_OPERATOR_OF_VEHICLE,
  name: determineMessageFromApplicationAnswers,
  codeOwner: CodeOwners.Origo,
  institution: applicationMessage.institutionName,
  translationNamespaces: [
    ApplicationConfigurations.ChangeOperatorOfVehicle.translation,
  ],
  dataSchema: ChangeOperatorOfVehicleSchema,
  allowedDelegations: [
    {
      type: AuthDelegationType.ProcurationHolder,
    },
    {
      type: AuthDelegationType.Custom,
    },
  ],
  requiredScopes: [ApiScope.samgongustofaVehicles],
  adminDataConfig: {
    answers: [
      {
        key: 'pickVehicle.plate',
        isListed: true,
        label: information.labels.pickVehicle.vehicle,
      },
      { key: 'ownerCoOwner.$.nationalId', isListed: false },
      { key: 'ownerCoOwner.$.approved', isListed: false },
      { key: 'ownerCoOwner.$.name', isListed: false },
      { key: 'operators.$.nationalId', isListed: false },
      { key: 'operators.$.approved', isListed: false },
      { key: 'operators.$.name', isListed: false },
      { key: 'operators.$.wasRemoved', isListed: false },
    ],
  },
  stateMachineConfig: {
    initial: States.DRAFT,
    states: {
      [States.DRAFT]: {
        meta: {
          name: 'Breyting umráðamanns á ökutæki',
          status: 'draft',
          actionCard: {
            tag: {
              label: applicationMessage.actionCardDraft,
              variant: 'blue',
            },
            historyLogs: [
              {
                logMessage: coreHistoryMessages.paymentStarted,
                onEvent: DefaultEvents.SUBMIT,
              },
            ],
          },
          lifecycle: EphemeralStateLifeCycle,
          onExit: defineTemplateApi({
            action: ApiActions.validateApplication,
          }),
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/ChangeOperatorOfVehicleForm/index').then(
                  (module) =>
                    Promise.resolve(module.ChangeOperatorOfVehicleForm),
                ),
              actions: [
                {
                  event: DefaultEvents.SUBMIT,
                  name: 'Staðfesta',
                  type: 'primary',
                },
              ],
              write: 'all',
              delete: true,
              api: [
                IdentityApi,
                UserProfileApi,
                SamgongustofaPaymentCatalogApi,
                MockableSamgongustofaPaymentCatalogApi,
                CurrentVehiclesApi,
              ],
            },
          ],
        },
        on: {
          [DefaultEvents.SUBMIT]: { target: States.PAYMENT },
        },
      },
      [States.PAYMENT]: buildPaymentState({
        organizationId: InstitutionNationalIds.SAMGONGUSTOFA,
        chargeItems: getChargeItems,
        extraData: getExtraData,
        onExit: [
          defineTemplateApi({
            action: ApiActions.initReview,
            triggerEvent: DefaultEvents.SUBMIT,
          }),
        ],
        submitTarget: [
          {
            target: States.COMPLETED,
            cond: isRemovingOperatorOnly,
          },
          { target: States.REVIEW },
        ],
      }),
      [States.REVIEW]: {
        entry: ['assignUsers', 'resetApprovals'],
        meta: {
          name: 'Breyting umráðamanns á ökutæki',
          status: 'inprogress',
          actionCard: {
            tag: {
              label: applicationMessage.actionCardDraft,
              variant: 'blue',
            },
            historyLogs: [
              {
                onEvent: DefaultEvents.APPROVE,
                logMessage: (application, subjectNationalId) => {
                  if (!subjectNationalId)
                    return coreHistoryMessages.applicationApprovedBy

                  const role = getReviewerRole(
                    application.answers,
                    subjectNationalId,
                  )
                  if (role === 'ownerCoOwner')
                    return applicationMessage.historyLogApprovedByCoOwner
                  else if (role === 'operators')
                    return applicationMessage.historyLogApprovedByNewOperator
                  return coreHistoryMessages.applicationApprovedBy
                },
                includeSubjectAndActor: true,
              },
              {
                onEvent: DefaultEvents.REJECT,
                logMessage: (application, subjectNationalId) => {
                  if (!subjectNationalId)
                    return coreHistoryMessages.applicationRejected

                  const role = getReviewerRole(
                    application.answers,
                    subjectNationalId,
                  )
                  if (role === 'ownerCoOwner')
                    return applicationMessage.historyLogRejectedByCoOwner
                  else if (role === 'operators')
                    return applicationMessage.historyLogRejectedByNewOperator
                  return coreHistoryMessages.applicationRejected
                },
                includeSubjectAndActor: true,
              },
              {
                onEvent: DefaultEvents.SUBMIT,
                logMessage: coreHistoryMessages.applicationApproved,
              },
            ],
            pendingAction: (application, _role, nationalId) => {
              return getReviewStatePendingAction(
                nationalId,
                getReviewers(application.answers),
                true,
              )
            },
          },
          lifecycle: {
            shouldBeListed: true,
            shouldBePruned: true,
            whenToPrune: (application: Application) =>
              endOfDayFromCreation(application, pruneLifeTimeInReview),
            shouldDeleteChargeIfPaymentFulfilled: true,
            pruneMessage: (application) => {
              const plate = getValueViaPath(
                application.answers,
                'pickVehicle.plate',
                undefined,
              ) as string | undefined
              return {
                notificationTemplateId:
                  NotificationConfig[
                    NotificationType.ChangeOperatorOfVehiclePruned
                  ].templateId,
                args: [{ key: 'internalBody', value: plate ?? '' }],
              }
            },
          },
          scheduledNotifications: (application) =>
            schedulePruneReminderBefore(
              endOfDayFromCreation(application, pruneLifeTimeInReview),
              2,
              applicationMessage.pruneReason,
              Features.changeOperatorOfVehicleScheduledNotifications,
            ),
          onDelete: defineTemplateApi({
            action: ApiActions.deleteApplication,
          }),
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/ReviewSeller').then((module) =>
                  Promise.resolve(module.ReviewSellerForm),
                ),
              actions: [
                {
                  event: DefaultEvents.APPROVE,
                  name: review.buttons.approve,
                  type: 'primary',
                },
                {
                  event: DefaultEvents.SUBMIT,
                  name: review.buttons.approve,
                  type: 'primary',
                },
                {
                  event: DefaultEvents.REJECT,
                  name: review.buttons.reject,
                  type: 'reject',
                },
              ],
              write: {
                answers: [],
              },
              read: 'all',
              delete: true,
            },
            {
              id: Roles.REVIEWER,
              formLoader: () =>
                import('../forms/Review').then((module) =>
                  Promise.resolve(module.ReviewForm),
                ),
              actions: [
                {
                  event: DefaultEvents.APPROVE,
                  name: review.buttons.approve,
                  type: 'primary',
                },
                {
                  event: DefaultEvents.SUBMIT,
                  name: review.buttons.approve,
                  type: 'primary',
                },
                {
                  event: DefaultEvents.REJECT,
                  name: review.buttons.reject,
                  type: 'reject',
                },
              ],
              write: {
                answers: ['rejecter'],
              },
              read: 'all',
            },
          ],
        },
        on: {
          [DefaultEvents.APPROVE]: {
            target: States.REVIEW,
            actions: 'recordApproval',
          },
          [DefaultEvents.REJECT]: { target: States.REJECTED },
          // SUBMIT is also used to retry when submitting to SGS failed after the last approval
          [DefaultEvents.SUBMIT]: {
            target: States.COMPLETED,
            cond: (context) =>
              isApprovedByAllReviewers(context.application.answers),
          },
        },
      },
      [States.REJECTED]: {
        meta: {
          name: 'Rejected',
          status: 'rejected',
          lifecycle: pruneAfterDays(3 * 30),
          onEntry: defineTemplateApi({
            action: ApiActions.rejectApplication,
          }),
          actionCard: {
            tag: {
              label: applicationMessage.actionCardRejected,
              variant: 'red',
            },
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/Rejected').then((val) =>
                  Promise.resolve(val.Rejected),
                ),
              read: 'all',
            },
            {
              id: Roles.REVIEWER,
              formLoader: () =>
                import('../forms/Rejected').then((module) =>
                  Promise.resolve(module.Rejected),
                ),
              read: 'all',
            },
          ],
        },
      },
      [States.COMPLETED]: {
        meta: {
          name: 'Completed',
          status: 'completed',
          lifecycle: pruneAfterDays(3 * 30),
          onEntry: defineTemplateApi({
            action: ApiActions.submitApplication,
          }),
          actionCard: {
            tag: {
              label: applicationMessage.actionCardDone,
              variant: 'blueberry',
            },
            pendingAction: {
              title: corePendingActionMessages.applicationReceivedTitle,
              displayStatus: 'success',
            },
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/Approved').then((val) =>
                  Promise.resolve(val.Approved),
                ),
              read: 'all',
            },
            {
              id: Roles.REVIEWER,
              formLoader: () =>
                import('../forms/Approved').then((val) =>
                  Promise.resolve(val.Approved),
                ),
              read: 'all',
            },
          ],
        },
      },
    },
  },
  stateMachineOptions: {
    actions: {
      assignUsers: assign((context) => {
        const { application } = context

        const assigneeNationalIds = getNationalIdListOfReviewers(application)
        if (assigneeNationalIds.length > 0) {
          set(application, 'assignees', assigneeNationalIds)
        }
        return context
      }),
      // Only when entering review from payment, not on the APPROVE self-transition
      resetApprovals: assign((context, event) => {
        const { application } = context
        if (event.type === DefaultEvents.SUBMIT) {
          set(application, 'answers', resetApprovals(application.answers))
        }
        return context
      }),
      recordApproval: assign((context, event) => {
        const { application } = context
        // The application system adds the authenticated user to the event
        const { nationalId } = event as { nationalId?: string }
        set(
          application,
          'answers',
          recordApproval(application.answers, nationalId),
        )
        return context
      }),
    },
  },
  mapUserToRole(
    id: string,
    application: Application,
  ): ApplicationRole | undefined {
    const reviewerNationalIdList = getNationalIdListOfReviewers(application)
    if (id === application.applicant) {
      return Roles.APPLICANT
    }
    if (
      reviewerNationalIdList.includes(id) &&
      application.assignees.includes(id)
    ) {
      return Roles.REVIEWER
    }
    return undefined
  },
}

export default template

const getNationalIdListOfReviewers = (application: Application) => {
  try {
    const reviewerNationalIdList = [] as string[]
    const ownerCoOwner = getValueViaPath(
      application.answers,
      'ownerCoOwner',
      [],
    ) as UserInformation[]
    const operators = getValueViaPath(
      application.answers,
      'operators',
      [],
    ) as OperatorInformation[]
    ownerCoOwner?.map(({ nationalId }) => {
      reviewerNationalIdList.push(nationalId)
      return nationalId
    })
    operators?.map(({ nationalId }) => {
      if (nationalId) reviewerNationalIdList.push(nationalId)
      return nationalId
    })
    return reviewerNationalIdList
  } catch (error) {
    console.error(error)
    return []
  }
}
