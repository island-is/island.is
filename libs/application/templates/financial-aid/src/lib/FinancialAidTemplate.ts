import {
  ApplicationConfigurations,
  ApplicationTemplate,
  ApplicationTypes,
  ApplicationContext,
  ApplicationStateSchema,
  DefaultEvents,
  Application,
  NotificationConfig,
  NotificationType,
} from '@island.is/application/types'
import { uuid } from 'uuidv4'
import { assign } from 'xstate'

import {
  Roles,
  ApplicationStates,
  FinancialAidEvents,
  ONE_DAY,
  ONE_MONTH,
  VEITA_NATIONAL_ID,
} from './constants'

import {
  aboutForm,
  application,
  additionalDocuments,
  missingFiles,
  pendingActions,
  stateDescriptions,
  stateTags,
  summaryForm,
} from './messages'
import { dataSchema } from './dataSchema'
import {
  isMuncipalityNotRegistered,
  hasActiveCurrentApplication,
  hasSpouseCheck,
  isNotVeitaRoute,
  isVeitaRoute,
  startAdditionalDocumentsRound,
  startOfMonthAfterCreation,
} from './utils'
import { FAApplication } from './types'
import {
  CreateApplicationApi,
  CurrentApplicationApi,
  NationalRegistryV3UserApi,
  ChildrenCustodyInformationApiV3,
  NationalRegistryV3SpouseApi,
  MunicipalityApi,
  TaxDataApi,
  TaxDataSpouseApi,
  SendSpouseEmailApi,
  SubmitAdditionalDocumentsApi,
} from '../dataProviders'
import { CodeOwners } from '@island.is/shared/constants'
import { corePendingActionMessages } from '@island.is/application/core'

type Events =
  | { type: DefaultEvents.SUBMIT }
  | { type: DefaultEvents.EDIT }
  | { type: FinancialAidEvents.ADDITIONALDOCUMENTSREQUIRED }
  | { type: DefaultEvents.APPROVE }
  | { type: DefaultEvents.REJECT }

const oneMonthLifeCycle = {
  shouldBeListed: true,
  shouldBePruned: true,
  whenToPrune: ONE_MONTH,
}

// Unsubmitted applications belong to the month they were created in and are
// pruned when the next month starts, in both the Veita and municipalities flow.
const untilNextMonthLifeCycle = {
  shouldBeListed: true,
  shouldBePruned: true as const,
  whenToPrune: startOfMonthAfterCreation,
}

const FinancialAidTemplate: ApplicationTemplate<
  ApplicationContext,
  ApplicationStateSchema<Events>,
  Events
> = {
  type: ApplicationTypes.FINANCIAL_AID,
  name: application.name,
  codeOwner: CodeOwners.Origo,
  dataSchema,
  translationNamespaces: [ApplicationConfigurations.FinancialAid.translation],
  // One draft at a time, so two drafts cannot both pass the existing
  // application check before either is submitted.
  allowMultipleApplicationsInDraft: false,
  stateMachineConfig: {
    initial: ApplicationStates.PREREQUISITES,
    states: {
      [ApplicationStates.PREREQUISITES]: {
        meta: {
          name: application.name.defaultMessage,
          status: 'draft',
          lifecycle: {
            shouldBeListed: false,
            shouldBePruned: true,
            whenToPrune: ONE_DAY,
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/Prerequisites').then((module) =>
                  Promise.resolve(module.Prerequisites),
                ),
              actions: [
                {
                  event: DefaultEvents.SUBMIT,
                  name: aboutForm.goToApplication.button,
                  type: 'primary',
                },
              ],
              write: 'all',
              delete: true,
              api: [
                CurrentApplicationApi,
                NationalRegistryV3UserApi,
                NationalRegistryV3SpouseApi,
                ChildrenCustodyInformationApiV3,
                MunicipalityApi,
                TaxDataApi,
              ],
            },
          ],
        },
        on: {
          SUBMIT: [
            {
              target: ApplicationStates.MUNCIPALITYNOTREGISTERED,
              cond: isMuncipalityNotRegistered,
            },
            {
              target: ApplicationStates.SUBMITTED,
              cond: hasActiveCurrentApplication,
            },
            {
              target: ApplicationStates.DRAFT,
            },
          ],
        },
      },
      [ApplicationStates.DRAFT]: {
        meta: {
          name: application.name.defaultMessage,
          status: 'draft',
          lifecycle: untilNextMonthLifeCycle,
          actionCard: {
            description: stateDescriptions.draft,
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/ApplicationForm').then((module) =>
                  Promise.resolve(module.ApplicationForm),
                ),
              actions: [
                {
                  event: DefaultEvents.SUBMIT,
                  name: summaryForm.general.submit,
                  type: 'primary',
                },
              ],
              read: 'all',
              write: 'all',
              delete: true,
            },
          ],
        },
        on: {
          SUBMIT: [
            {
              target: ApplicationStates.PREREQUISITESSPOUSE,
              cond: hasSpouseCheck,
            },
            { target: ApplicationStates.SUBMITTED },
          ],
        },
      },
      [ApplicationStates.PREREQUISITESSPOUSE]: {
        entry: 'assignToSpouse',
        meta: {
          name: application.name.defaultMessage,
          status: 'inprogress',
          lifecycle: untilNextMonthLifeCycle,
          actionCard: {
            description: stateDescriptions.spouse,
          },
          onEntry: SendSpouseEmailApi,
          roles: [
            {
              id: Roles.SPOUSE,
              formLoader: () =>
                import('../forms/prerequisitesSpouseForm').then((module) =>
                  Promise.resolve(module.PrerequisitesSpouse),
                ),
              actions: [
                {
                  event: DefaultEvents.SUBMIT,
                  name: aboutForm.goToApplication.button,
                  type: 'primary',
                },
              ],
              read: 'all',
              write: 'all',
              api: [CurrentApplicationApi, TaxDataSpouseApi],
            },
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/ApplicantSubmitted').then((module) =>
                  Promise.resolve(module.ApplicantSubmitted),
                ),
              read: 'all',
              delete: true,
            },
          ],
        },
        on: {
          SUBMIT: [
            {
              target: ApplicationStates.SUBMITTED,
              cond: hasActiveCurrentApplication,
            },
            { target: ApplicationStates.SPOUSE },
          ],
        },
      },
      [ApplicationStates.SPOUSE]: {
        meta: {
          name: application.name.defaultMessage,
          status: 'inprogress',
          lifecycle: {
            ...untilNextMonthLifeCycle,
            pruneMessage: () => ({
              notificationTemplateId:
                NotificationConfig[NotificationType.FinancialAidPruned]
                  .templateId,
            }),
          },
          actionCard: {
            description: stateDescriptions.spouse,
            pendingAction: (_, role) => {
              return role === Roles.SPOUSE
                ? {
                    title: corePendingActionMessages.waitingForReviewTitle,
                    content:
                      corePendingActionMessages.youNeedToReviewDescription,
                    displayStatus: 'warning',
                  }
                : {
                    title: corePendingActionMessages.waitingForReviewTitle,
                    content:
                      corePendingActionMessages.waitingForReviewFromSpouseDescription,
                    displayStatus: 'info',
                  }
            },
          },
          roles: [
            {
              id: Roles.SPOUSE,
              formLoader: () =>
                import('../forms/spouseForm').then((module) =>
                  Promise.resolve(module.Spouse),
                ),
              actions: [
                {
                  event: DefaultEvents.SUBMIT,
                  name: summaryForm.general.submit,
                  type: 'primary',
                },
              ],
              read: 'all',
              write: 'all',
            },
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/ApplicantSubmitted').then((module) =>
                  Promise.resolve(module.ApplicantSubmitted),
                ),
              read: 'all',
              delete: true,
            },
          ],
        },
        on: {
          SUBMIT: { target: ApplicationStates.SUBMITTED },
        },
      },
      [ApplicationStates.SUBMITTED]: {
        meta: {
          name: application.name.defaultMessage,
          status: 'completed',
          lifecycle: oneMonthLifeCycle,
          actionCard: {
            description: stateDescriptions.submitted,
            tag: {
              label: stateTags.submitted,
            },
          },
          onEntry: CreateApplicationApi,
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/ApplicantSubmitted').then((module) =>
                  Promise.resolve(module.ApplicantSubmitted),
                ),
              actions: [
                {
                  event: DefaultEvents.EDIT,
                  name: missingFiles.general.submit,
                  type: 'primary',
                },
              ],
              read: 'all',
              write: 'all',
            },
            {
              id: Roles.SPOUSE,
              formLoader: () =>
                import('../forms/SpouseSubmitted').then((module) =>
                  Promise.resolve(module.SpouseSubmitted),
                ),
              actions: [
                {
                  event: DefaultEvents.EDIT,
                  name: missingFiles.general.submit,
                  type: 'primary',
                },
              ],
              read: 'all',
              write: 'all',
            },
            {
              id: Roles.ORGANIZATION_REVIEWER,
              actions: [
                {
                  event: FinancialAidEvents.ADDITIONALDOCUMENTSREQUIRED,
                  name: 'Request additional documents',
                  type: 'primary',
                },
                {
                  event: DefaultEvents.APPROVE,
                  name: 'Approve',
                  type: 'primary',
                },
                {
                  event: DefaultEvents.REJECT,
                  name: 'Reject',
                  type: 'reject',
                },
              ],
              // Veita may only write its own keys (the additional documents
              // request and the rejection reason), and does not need to read
              // the applicant's answers back.
              write: { answers: ['additionalDocumentsRequest', 'rejection'] },
            },
          ],
        },
        on: {
          // The Veita flow uses the additional documents state instead of the
          // missing files screen, which is already hidden for Veita.
          EDIT: { target: ApplicationStates.SUBMITTED, cond: isNotVeitaRoute },
          [FinancialAidEvents.ADDITIONALDOCUMENTSREQUIRED]: {
            target: ApplicationStates.ADDITIONALDOCUMENTS,
            cond: isVeitaRoute,
            actions: 'startAdditionalDocumentsRound',
          },
          // Veita's decision. Only reachable from SUBMITTED, and final.
          [DefaultEvents.APPROVE]: {
            target: ApplicationStates.APPROVED,
            cond: isVeitaRoute,
          },
          [DefaultEvents.REJECT]: {
            target: ApplicationStates.REJECTED,
            cond: isVeitaRoute,
          },
        },
      },
      [ApplicationStates.ADDITIONALDOCUMENTS]: {
        meta: {
          name: application.name.defaultMessage,
          status: 'inprogress',
          lifecycle: oneMonthLifeCycle,
          actionCard: {
            description: stateDescriptions.additionalDocuments,
            tag: {
              label: stateTags.additionalDocuments,
              variant: 'red',
            },
            // Only the applicant has something to do. The spouse is told
            // nothing is needed from them.
            pendingAction: (_, role) =>
              role === Roles.SPOUSE
                ? {
                    title: pendingActions.additionalDocumentsSpouseTitle,
                    content: additionalDocuments.spouse.message,
                    displayStatus: 'info',
                  }
                : {
                    title: pendingActions.additionalDocumentsTitle,
                    content: pendingActions.additionalDocumentsContent,
                    displayStatus: 'warning',
                  },
          },
          // onExit, not SUBMITTED's onEntry: SUBMIT has no cond, and SUBMITTED's
          // onEntry is CreateApplicationApi. A failure keeps the applicant here.
          onExit: SubmitAdditionalDocumentsApi,
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/AdditionalDocuments').then((module) =>
                  Promise.resolve(module.AdditionalDocuments),
                ),
              actions: [
                {
                  event: DefaultEvents.SUBMIT,
                  name: additionalDocuments.general.submit,
                  type: 'primary',
                },
              ],
              read: 'all',
              write: { answers: ['additionalDocuments'] },
            },
            {
              // The spouse keeps their role here and must be able to open the
              // application. Read-only: no actions, no writes.
              id: Roles.SPOUSE,
              formLoader: () =>
                import('../forms/SpouseAdditionalDocuments').then((module) =>
                  Promise.resolve(module.SpouseAdditionalDocuments),
                ),
              read: 'all',
            },
          ],
        },
        on: {
          // Re-entering SUBMITTED re-runs CreateApplicationApi, which returns the
          // stored currentApplicationId without creating a new application.
          SUBMIT: { target: ApplicationStates.SUBMITTED },
        },
      },
      // Veita only. Terminal: no events leave these states.
      [ApplicationStates.APPROVED]: {
        meta: {
          name: application.name.defaultMessage,
          status: 'approved',
          lifecycle: oneMonthLifeCycle,
          actionCard: {
            description: stateDescriptions.approved,
            tag: {
              label: stateTags.approved,
              variant: 'mint',
            },
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/Decision').then((module) =>
                  Promise.resolve(module.ApplicantApproved),
                ),
              read: 'all',
            },
            {
              id: Roles.SPOUSE,
              formLoader: () =>
                import('../forms/Decision').then((module) =>
                  Promise.resolve(module.SpouseApproved),
                ),
              read: 'all',
            },
          ],
        },
      },
      [ApplicationStates.REJECTED]: {
        meta: {
          name: application.name.defaultMessage,
          status: 'rejected',
          lifecycle: oneMonthLifeCycle,
          actionCard: {
            description: stateDescriptions.rejected,
            tag: {
              label: stateTags.rejected,
              variant: 'red',
            },
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/Decision').then((module) =>
                  Promise.resolve(module.ApplicantRejected),
                ),
              read: 'all',
            },
            {
              id: Roles.SPOUSE,
              formLoader: () =>
                import('../forms/Decision').then((module) =>
                  Promise.resolve(module.SpouseRejected),
                ),
              read: 'all',
            },
          ],
        },
      },
      [ApplicationStates.MUNCIPALITYNOTREGISTERED]: {
        meta: {
          name: application.name.defaultMessage,
          status: 'rejected',
          lifecycle: {
            shouldBeListed: false,
            shouldBePruned: true,
            whenToPrune: ONE_DAY,
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/MuncipalityNotRegistered').then((module) =>
                  Promise.resolve(module.MuncipalityNotRegistered),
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
      startAdditionalDocumentsRound: assign((context) => ({
        ...context,
        application: {
          ...context.application,
          answers: startAdditionalDocumentsRound(
            context.application.answers,
            uuid(),
          ),
        },
      })),
      assignToSpouse: assign((context) => {
        const { externalData, answers } =
          context.application as unknown as FAApplication
        const spouse =
          externalData.nationalRegistrySpouse.data?.nationalId ||
          answers.relationshipStatus.spouseNationalId

        if (spouse) {
          return {
            ...context,
            application: {
              ...context.application,
              assignees: [spouse],
            },
          }
        }
        return { ...context }
      }),
    },
  },

  mapUserToRole(id: string, application: Application) {
    if (id === application.applicant) {
      return Roles.APPLICANT
    }
    if (application.assignees.includes(id)) {
      return Roles.SPOUSE
    }
    if (id === VEITA_NATIONAL_ID) {
      return Roles.ORGANIZATION_REVIEWER
    }
    return undefined
  },
}

export default FinancialAidTemplate
