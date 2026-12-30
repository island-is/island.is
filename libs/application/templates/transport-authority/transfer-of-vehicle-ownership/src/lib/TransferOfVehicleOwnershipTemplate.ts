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
  NotificationType,
  NotificationConfig,
} from '@island.is/application/types'
import {
  EphemeralStateLifeCycle,
  coreHistoryMessages,
  endOfDayFromCreation,
  getReviewStatePendingAction,
  getValueViaPath,
  pruneAfterDays,
  schedulePruneReminderBefore,
} from '@island.is/application/core'
import { Features } from '@island.is/feature-flags'
import { Events, States, Roles } from './constants'
import { ApiActions } from '../shared'
import { AuthDelegationType } from '@island.is/shared/types'
import { TransferOfVehicleOwnershipSchema } from './dataSchema'
import {
  application as applicationMessage,
  error,
  information,
  review,
} from './messages'
import { CoOwnerAndOperator, UserInformation } from '../shared'
import { assign } from 'xstate'
import set from 'lodash/set'
import {
  IdentityApi,
  UserProfileApi,
  SamgongustofaPaymentCatalogApi,
  MockableSamgongustofaPaymentCatalogApi,
  CurrentVehiclesApi,
  InsuranceCompaniesApi,
} from '../dataProviders'
import {
  getChargeItems,
  getExtraData,
  getReviewerRole,
  getReviewers,
  isApprovedByAllReviewers,
  isAllowedReviewerRowsChange,
  isBuyerSameAsSeller,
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
  type: ApplicationTypes.TRANSFER_OF_VEHICLE_OWNERSHIP,
  name: determineMessageFromApplicationAnswers,
  codeOwner: CodeOwners.Origo,
  institution: applicationMessage.institutionName,
  translationNamespaces: [
    ApplicationConfigurations.TransferOfVehicleOwnership.translation,
  ],
  dataSchema: TransferOfVehicleOwnershipSchema,
  allowedDelegations: [
    {
      type: AuthDelegationType.ProcurationHolder,
    },
    {
      type: AuthDelegationType.Custom,
    },
    {
      // allsherjarumboð — accepted wherever Custom is; IDS auto-enables
      // GeneralMandate on Custom-enabled scopes (samgongustofaVehicles).
      type: AuthDelegationType.GeneralMandate,
    },
  ],
  requiredScopes: [ApiScope.samgongustofaVehicles],
  answerValidators: {
    // Draft only, so applications already past it are not blocked
    buyer: (newAnswer, application) =>
      application.state === States.DRAFT &&
      isBuyerSameAsSeller(
        application,
        (newAnswer as { nationalId?: unknown } | undefined)?.nationalId,
      )
        ? { path: 'buyer.nationalId', message: error.buyerSameAsSeller }
        : undefined,
    buyerCoOwnerAndOperator: (newAnswer, application) =>
      application.state === States.REVIEW &&
      !isAllowedReviewerRowsChange(
        application.answers,
        'buyerCoOwnerAndOperator',
        newAnswer,
      )
        ? {
            path: 'buyerCoOwnerAndOperator',
            message: error.approvedReviewerChanged,
          }
        : undefined,
  },
  adminDataConfig: {
    answers: [
      {
        key: 'pickVehicle.plate',
        isListed: true,
        label: information.labels.pickVehicle.vehicle,
      },
      {
        key: 'buyer.nationalId',
        isListed: true,
        isNationalId: true,
        label: information.labels.buyer.title,
      },
      { key: 'buyer.approved', isListed: false },
      { key: 'buyerCoOwnerAndOperator.$.nationalId', isListed: false },
      { key: 'buyerCoOwnerAndOperator.$.approved', isListed: false },
      { key: 'buyerCoOwnerAndOperator.$.wasRemoved', isListed: false },
      { key: 'sellerCoOwner.$.nationalId', isListed: false },
      { key: 'sellerCoOwner.$.approved', isListed: false },
    ],
  },
  stateMachineConfig: {
    initial: States.DRAFT,
    states: {
      [States.DRAFT]: {
        meta: {
          name: 'Tilkynning um eigendaskipti að ökutæki',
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
                import('../forms/TransferOfVehicleOwnershipForm/index').then(
                  (module) =>
                    Promise.resolve(module.TransferOfVehicleOwnershipForm),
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
                InsuranceCompaniesApi,
              ],
            },
          ],
        },
        on: {
          [DefaultEvents.SUBMIT]: {
            target: States.PAYMENT,
            cond: (context) =>
              !isBuyerSameAsSeller(
                context.application,
                getValueViaPath(
                  context.application.answers,
                  'buyer.nationalId',
                ),
              ),
          },
        },
      },
      [States.PAYMENT]: buildPaymentState({
        organizationId: InstitutionNationalIds.SAMGONGUSTOFA,
        chargeItems: getChargeItems(),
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
          name: 'Tilkynning um eigendaskipti að ökutæki',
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
                  if (role === 'buyer')
                    return applicationMessage.historyLogApprovedByBuyer
                  else if (role === 'buyerCoOwners')
                    return applicationMessage.historyLogApprovedByBuyerCoOwner
                  else if (role === 'buyerOperators')
                    return applicationMessage.historyLogApprovedByBuyerOperator
                  else if (role === 'sellerCoOwners')
                    return applicationMessage.historyLogApprovedBySellerCoOwner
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
                  if (role === 'buyer')
                    return applicationMessage.historyLogRejectedByBuyer
                  if (role === 'buyerCoOwners')
                    return applicationMessage.historyLogRejectedByBuyerCoOwner
                  if (role === 'buyerOperators')
                    return applicationMessage.historyLogRejectedByBuyerOperator
                  if (role === 'sellerCoOwners')
                    return applicationMessage.historyLogRejectedBySellerCoOwner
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
                    NotificationType.TransferOfVehicleOwnershipPruned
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
              Features.transferOfVehicleOwnershipScheduledNotifications,
            ),
          onEntry: defineTemplateApi({
            action: ApiActions.addReview,
            shouldPersistToExternalData: true,
          }),
          // Note: only re-validating because it is possible to add buyerCoOwners and buyerOperators in this step
          onExit: defineTemplateApi({
            action: ApiActions.validateApplication,
          }),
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
                answers: ['rejecter'],
              },
              read: 'all',
              delete: true,
            },
            {
              id: Roles.BUYER,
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
                answers: [
                  'buyerCoOwnerAndOperator',
                  'buyerMainOperator',
                  'insurance',
                  'rejecter',
                ],
              },
              read: 'all',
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
              id: Roles.BUYER,
              formLoader: () =>
                import('../forms/Rejected').then((module) =>
                  Promise.resolve(module.Rejected),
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
              title: applicationMessage.historyLogSentApplication,
              displayStatus: 'success',
            },
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/Approved').then((module) =>
                  Promise.resolve(module.Approved),
                ),
              read: 'all',
            },
            {
              id: Roles.BUYER,
              formLoader: () =>
                import('../forms/Approved').then((module) =>
                  Promise.resolve(module.Approved),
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
    const buyerNationalId = getValueViaPath(
      application.answers,
      'buyer.nationalId',
      '',
    ) as string
    const reviewerNationalIdList = [] as string[]
    const sellerCoOwner = getValueViaPath(
      application.answers,
      'sellerCoOwner',
      [],
    ) as UserInformation[]
    const buyerCoOwnerAndOperator = getValueViaPath(
      application.answers,
      'buyerCoOwnerAndOperator',
      [],
    ) as CoOwnerAndOperator[]
    sellerCoOwner?.map(({ nationalId }) => {
      reviewerNationalIdList.push(nationalId)
      return nationalId
    })
    buyerCoOwnerAndOperator
      ?.filter(({ wasRemoved }) => wasRemoved !== 'true')
      .map(({ nationalId }) => {
        if (nationalId) reviewerNationalIdList.push(nationalId)
        return nationalId
      })
    if (id === application.applicant) {
      return Roles.APPLICANT
    }
    if (id === buyerNationalId && application.assignees.includes(id)) {
      return Roles.BUYER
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
    const buyerNationalId = getValueViaPath(
      application.answers,
      'buyer.nationalId',
      '',
    ) as string
    reviewerNationalIdList.push(buyerNationalId)
    const sellerCoOwner = getValueViaPath(
      application.answers,
      'sellerCoOwner',
      [],
    ) as UserInformation[]
    const buyerCoOwnerAndOperator = getValueViaPath(
      application.answers,
      'buyerCoOwnerAndOperator',
      [],
    ) as CoOwnerAndOperator[]
    sellerCoOwner?.map(({ nationalId }) => {
      reviewerNationalIdList.push(nationalId)
      return nationalId
    })
    buyerCoOwnerAndOperator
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
