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
  EphemeralStateLifeCycle,
  coreHistoryMessages,
  corePendingActionMessages,
  endOfDayFromCreation,
  getReviewStatePendingAction,
  getValueViaPath,
  pruneAfterDays,
  schedulePruneReminderBefore,
} from '@island.is/application/core'
import { Features } from '@island.is/feature-flags'
import { Events, States, Roles } from './constants'
import {
  ApiActions,
  OwnerCoOwnersInformation,
  UserInformation,
} from '../shared'
import { ChangeCoOwnerOfVehicleSchema } from './dataSchema'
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
import { AuthDelegationType } from '@island.is/shared/types'
import {
  getChargeItems,
  getExtraData,
  getReviewerRole,
  getReviewers,
  isApprovedByAllReviewers,
  recordApproval,
  resetApprovals,
} from '../utils'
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
  type: ApplicationTypes.CHANGE_CO_OWNER_OF_VEHICLE,
  name: determineMessageFromApplicationAnswers,
  codeOwner: CodeOwners.Origo,
  institution: applicationMessage.institutionName,
  translationNamespaces: [
    ApplicationConfigurations.ChangeCoOwnerOfVehicle.translation,
  ],
  dataSchema: ChangeCoOwnerOfVehicleSchema,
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
      { key: 'ownerCoOwners.$.nationalId', isListed: false },
      { key: 'ownerCoOwners.$.approved', isListed: false },
      { key: 'ownerCoOwners.$.name', isListed: false },
      { key: 'coOwners.$.nationalId', isListed: false },
      { key: 'coOwners.$.approved', isListed: false },
      { key: 'coOwners.$.name', isListed: false },
      { key: 'coOwners.$.wasRemoved', isListed: false },
    ],
  },
  stateMachineConfig: {
    initial: States.DRAFT,
    states: {
      [States.DRAFT]: {
        meta: {
          name: 'Breyting meðeiganda á ökutæki',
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
                import('../forms/ChangeCoOwnerOfVehicleForm/index').then(
                  (module) =>
                    Promise.resolve(module.ChangeCoOwnerOfVehicleForm),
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
        submitTarget: States.REVIEW,
        onExit: [
          defineTemplateApi({
            action: ApiActions.initReview,
            triggerEvent: DefaultEvents.SUBMIT,
          }),
        ],
      }),
      [States.REVIEW]: {
        entry: ['assignUsers', 'resetApprovals'],
        meta: {
          name: 'Breyting meðeiganda á ökutæki',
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
                  if (role === 'ownerCoOwners')
                    return applicationMessage.historyLogApprovedByOldCoOwner
                  else if (role === 'coOwners')
                    return applicationMessage.historyLogApprovedByNewCoOwner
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
                  if (role === 'ownerCoOwners')
                    return applicationMessage.historyLogRejectedByOldCoOwner
                  else if (role === 'coOwners')
                    return applicationMessage.historyLogRejectedByNewCoOwner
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
                    NotificationType.ChangeCoOwnerOfVehiclePruned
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
              Features.changeCoOwnerOfVehicleScheduledNotifications,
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
                import('../forms/Approved').then((module) =>
                  Promise.resolve(module.Approved),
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
      'ownerCoOwners',
      [],
    ) as UserInformation[]
    const coOwners = getValueViaPath(
      application.answers,
      'coOwners',
      [],
    ) as OwnerCoOwnersInformation[]
    ownerCoOwner?.map(({ nationalId }) => {
      reviewerNationalIdList.push(nationalId)
      return nationalId
    })
    coOwners
      ?.filter(({ wasRemoved }) => wasRemoved !== 'true')
      .map(({ nationalId }) => {
        if (nationalId) reviewerNationalIdList.push(nationalId)
        return nationalId
      })
    return reviewerNationalIdList
  } catch (error) {
    console.error(error)
    return []
  }
}
