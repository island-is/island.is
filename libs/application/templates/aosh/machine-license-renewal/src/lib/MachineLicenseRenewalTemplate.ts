import { assign } from 'xstate'
import unset from 'lodash/unset'
import {
  coreHistoryMessages,
  coreMessages,
  corePendingActionMessages,
  EphemeralStateLifeCycle,
  pruneAfterDays,
  pruneAfterDaysWithMessage,
  schedulePruneReminderAfterDays,
} from '@island.is/application/core'
import {
  Application,
  ApplicationConfigurations,
  ApplicationContext,
  ApplicationRole,
  ApplicationStateSchema,
  ApplicationTemplate,
  ApplicationTypes,
  DefaultEvents,
  defineTemplateApi,
  FormModes,
  InstitutionNationalIds,
  NotificationConfig,
  NotificationType,
  VerifyPaymentApi,
} from '@island.is/application/types'
import { buildPaymentState } from '@island.is/application/utils'
import { Features } from '@island.is/feature-flags'
import { CodeOwners } from '@island.is/shared/constants'
import {
  IdentityApi,
  WorkMachineLicenseApi,
  MockableVinnueftirlitidPaymentCatalogApi,
  UserProfileApi,
  VinnueftirlitidPaymentCatalogApi,
} from '../dataProviders'
import {
  ApiActions,
  Events,
  MachineLicenseRenewalEvents,
  MEDICAL_CERTIFICATE_REMINDER_DAYS_BEFORE_PRUNE,
  MEDICAL_CERTIFICATE_REQUIRED_PRUNE_DAYS,
  Roles,
  States,
} from '../utils/constants'
import { getChargeItems } from '../utils/getChargeItems'
import { dataSchema } from './dataSchema'
import {
  application as applicationMessages,
  medicalCertificate,
  prerequisites,
} from './messages'

const template: ApplicationTemplate<
  ApplicationContext,
  ApplicationStateSchema<Events>,
  Events
> = {
  type: ApplicationTypes.MACHINE_LICENSE_RENEWAL,
  name: applicationMessages.name,
  codeOwner: CodeOwners.Deloitte,
  institution: applicationMessages.institutionName,
  translationNamespaces:
    ApplicationConfigurations.MachineLicenseRenewal.translation,
  dataSchema,
  featureFlag: Features.machineLicenseRenewal,
  stateMachineConfig: {
    initial: States.PREREQUISITES,
    states: {
      [States.PREREQUISITES]: {
        meta: {
          name: States.PREREQUISITES,
          progress: 0,
          status: FormModes.DRAFT,
          lifecycle: EphemeralStateLifeCycle,
          actionCard: {
            historyLogs: [
              {
                logMessage: coreHistoryMessages.applicationStarted,
                onEvent: DefaultEvents.SUBMIT,
              },
            ],
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/prerequisitesForm').then((module) =>
                  Promise.resolve(module.Prerequisites),
                ),
              actions: [
                {
                  event: DefaultEvents.SUBMIT,
                  name: prerequisites.general.submitButton,
                  type: 'primary',
                },
              ],
              write: 'all',
              read: 'all',
              api: [
                IdentityApi,
                UserProfileApi,
                WorkMachineLicenseApi,
                VinnueftirlitidPaymentCatalogApi,
                MockableVinnueftirlitidPaymentCatalogApi,
              ],
              delete: true,
            },
          ],
        },
        on: {
          [DefaultEvents.SUBMIT]: { target: States.DRAFT },
        },
      },
      [States.DRAFT]: {
        meta: {
          name: States.DRAFT,
          progress: 0.4,
          status: FormModes.DRAFT,
          lifecycle: pruneAfterDays(30),
          onExit: WorkMachineLicenseApi.configure({
            triggerEvent: DefaultEvents.SUBMIT,
            shouldPersistToExternalData: false,
          }),
          actionCard: {
            historyLogs: [
              {
                logMessage: coreHistoryMessages.paymentStarted,
                onEvent: DefaultEvents.SUBMIT,
              },
            ],
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/mainForm').then((module) =>
                  Promise.resolve(module.MainForm),
                ),
              actions: [
                {
                  event: DefaultEvents.SUBMIT,
                  name: 'Staðfesta',
                  type: 'primary',
                },
              ],
              write: 'all',
              read: 'all',
              delete: true,
            },
          ],
        },
        on: {
          [DefaultEvents.SUBMIT]: { target: States.PAYMENT },
        },
      },
      [States.PAYMENT]: buildPaymentState({
        organizationId: InstitutionNationalIds.VINNUEFTIRLITID,
        chargeItems: getChargeItems,
        submitTarget: States.SUBMITTED,
        showSubmitErrorReason: true,
        onExit: [
          VerifyPaymentApi.configure({
            triggerEvent: DefaultEvents.SUBMIT,
          }),
          defineTemplateApi({
            action: ApiActions.verifyPaymentReceived,
            order: 1,
            triggerEvent: DefaultEvents.SUBMIT,
          }),
        ],
      }),
      [States.SUBMITTED]: {
        meta: {
          name: States.SUBMITTED,
          progress: 1,
          status: FormModes.IN_PROGRESS,
          lifecycle: pruneAfterDays(365),
          onEntry: defineTemplateApi({
            action: ApiActions.submitApplication,
            triggerEvent: DefaultEvents.SUBMIT,
          }),
          actionCard: {
            tag: {
              label: applicationMessages.actionCardSubmitted,
              variant: 'blueberry',
            },
            pendingAction: {
              title: corePendingActionMessages.applicationReceivedTitle,
              content: applicationMessages.pendingActionSubmittedDescription,
              displayStatus: 'info',
            },
            historyLogs: [
              {
                logMessage: coreHistoryMessages.applicationApproved,
                onEvent: DefaultEvents.APPROVE,
              },
              {
                logMessage: coreHistoryMessages.applicationRejected,
                onEvent: DefaultEvents.REJECT,
              },
              {
                logMessage:
                  applicationMessages.historyLogMedicalCertificateRequested,
                onEvent:
                  MachineLicenseRenewalEvents.REQUEST_MEDICAL_CERTIFICATE,
              },
            ],
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/completedForm').then((module) =>
                  Promise.resolve(module.completedForm),
                ),
              read: 'all',
            },
            {
              id: Roles.ORGANIZATION,
              formLoader: () =>
                import('../forms/completedForm').then((module) =>
                  Promise.resolve(module.completedForm),
                ),
              actions: [
                {
                  event: DefaultEvents.APPROVE,
                  name: 'Samþykkja',
                  type: 'primary',
                },
                {
                  event: DefaultEvents.REJECT,
                  name: 'Hafna',
                  type: 'reject',
                },
                {
                  event:
                    MachineLicenseRenewalEvents.REQUEST_MEDICAL_CERTIFICATE,
                  name: 'Óska eftir nýju læknisvottorði',
                  type: 'subtle',
                },
              ],
            },
          ],
        },
        on: {
          [DefaultEvents.APPROVE]: { target: States.APPROVED },
          [DefaultEvents.REJECT]: { target: States.REJECTED },
          [MachineLicenseRenewalEvents.REQUEST_MEDICAL_CERTIFICATE]: {
            target: States.MEDICAL_CERTIFICATE_REQUIRED,
            actions: 'clearNewMedicalCertificate',
          },
        },
      },
      [States.APPROVED]: {
        meta: {
          name: States.APPROVED,
          progress: 1,
          status: FormModes.APPROVED,
          lifecycle: pruneAfterDays(30),
          onEntry: defineTemplateApi({
            action: ApiActions.sendApprovedNotification,
            throwOnError: false,
          }),
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/approvedForm').then((module) =>
                  Promise.resolve(module.approvedForm),
                ),
              read: 'all',
            },
          ],
        },
      },
      [States.MEDICAL_CERTIFICATE_REQUIRED]: {
        meta: {
          name: States.MEDICAL_CERTIFICATE_REQUIRED,
          progress: 1,
          status: FormModes.IN_PROGRESS,
          lifecycle: pruneAfterDaysWithMessage(
            MEDICAL_CERTIFICATE_REQUIRED_PRUNE_DAYS,
            {
              notificationTemplateId:
                NotificationConfig[NotificationType.MachineLicenseRenewalPruned]
                  .templateId,
            },
          ),
          scheduledNotifications: () =>
            schedulePruneReminderAfterDays(
              MEDICAL_CERTIFICATE_REQUIRED_PRUNE_DAYS * 24 * 3600 * 1000,
              MEDICAL_CERTIFICATE_REMINDER_DAYS_BEFORE_PRUNE,
              applicationMessages.pruneReason,
            ),
          onEntry: defineTemplateApi({
            action: ApiActions.sendMedicalCertificateRequiredNotification,
            throwOnError: false,
          }),
          onExit: defineTemplateApi({
            action: ApiActions.submitNewMedicalCertificate,
            triggerEvent: DefaultEvents.APPROVE,
          }),
          actionCard: {
            tag: {
              label: coreMessages.tagsRequiresAction,
              variant: 'red',
            },
            pendingAction: {
              title:
                applicationMessages.pendingActionMedicalCertificateRequiredTitle,
              content:
                applicationMessages.pendingActionMedicalCertificateRequiredDescription,
              displayStatus: 'warning',
            },
            historyLogs: [
              {
                logMessage:
                  applicationMessages.historyLogNewMedicalCertificateSent,
                onEvent: DefaultEvents.APPROVE,
              },
              {
                logMessage: coreHistoryMessages.applicationRejected,
                onEvent: DefaultEvents.REJECT,
              },
            ],
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/medicalCertificateRequiredForm').then(
                  (module) =>
                    Promise.resolve(module.MedicalCertificateRequiredForm),
                ),
              actions: [
                {
                  event: DefaultEvents.APPROVE,
                  name: medicalCertificate.newCertificate.submitButton,
                  type: 'primary',
                },
              ],
              read: 'all',
              write: { answers: ['newMedicalCertificate'] },
            },
            {
              id: Roles.ORGANIZATION,
              formLoader: () =>
                import('../forms/completedForm').then((module) =>
                  Promise.resolve(module.completedForm),
                ),
              actions: [
                {
                  event: DefaultEvents.REJECT,
                  name: 'Hafna',
                  type: 'reject',
                },
              ],
            },
          ],
        },
        on: {
          [DefaultEvents.APPROVE]: { target: States.SUBMITTED },
          [DefaultEvents.REJECT]: { target: States.REJECTED },
        },
      },
      [States.REJECTED]: {
        meta: {
          name: States.REJECTED,
          progress: 1,
          status: FormModes.REJECTED,
          lifecycle: pruneAfterDays(30),
          onEntry: defineTemplateApi({
            action: ApiActions.sendRejectedNotification,
            throwOnError: false,
          }),
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/rejectedForm').then((module) =>
                  Promise.resolve(module.rejectedForm),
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
      clearNewMedicalCertificate: assign((context) => {
        unset(context.application.answers, 'newMedicalCertificate')
        return context
      }),
    },
  },
  mapUserToRole(
    nationalId: string,
    application: Application,
  ): ApplicationRole | undefined {
    if (nationalId === application.applicant) {
      return Roles.APPLICANT
    }
    if (nationalId === InstitutionNationalIds.VINNUEFTIRLITID) {
      return Roles.ORGANIZATION
    }
    return undefined
  },
}

export default template
