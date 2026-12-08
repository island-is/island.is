import {
  ApplicationTemplate,
  ApplicationTypes,
  ApplicationContext,
  ApplicationRole,
  ApplicationStateSchema,
  Application,
  DefaultEvents,
  FormModes,
  ApplicationConfigurations,
  NationalRegistryV3UserApi,
  ChildrenCustodyInformationApiV3,
  defineTemplateApi,
} from '@island.is/application/types'
import { Events, Roles, States } from '../shared/constants'
import { CodeOwners } from '@island.is/shared/constants'
import { UnemploymentBenefitsSchema } from './dataSchema'
import {
  DefaultStateLifeCycle,
  EphemeralStateLifeCycle,
  coreHistoryMessages,
} from '@island.is/application/core'
import { application as applicationMessages, sameMonth } from './messages'
import { UnemploymentApi, UserProfileApi } from '../dataProviders'
import { ApiActions } from '../shared/constants'
import { hasApplicationInLast4Weeks } from '../utils/hasApplicationInLast4Weeks'

const UnemploymentBenefitsTemplate: ApplicationTemplate<
  ApplicationContext,
  ApplicationStateSchema<Events>,
  Events
> = {
  type: ApplicationTypes.UNEMPLOYMENT_BENEFITS,
  name: applicationMessages.name,
  codeOwner: CodeOwners.Origo,
  institution: applicationMessages.institutionName,
  translationNamespaces:
    ApplicationConfigurations.UnemploymentBenefits.translation,
  dataSchema: UnemploymentBenefitsSchema,
  allowMultipleApplicationsInDraft: false,
  stateMachineConfig: {
    initial: States.PREREQUISITES,
    states: {
      [States.PREREQUISITES]: {
        meta: {
          name: 'Skilyrði',
          progress: 0,
          status: FormModes.DRAFT,
          lifecycle: EphemeralStateLifeCycle,
          actionCard: {
            tag: {
              label: applicationMessages.actionCardPrerequisites,
              variant: 'blue',
            },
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
                { event: 'SUBMIT', name: 'Staðfesta', type: 'primary' },
              ],
              write: 'all',
              api: [
                UserProfileApi,
                NationalRegistryV3UserApi,
                ChildrenCustodyInformationApiV3,
                UnemploymentApi,
              ],
              delete: true,
            },
          ],
        },
        on: {
          [DefaultEvents.SUBMIT]: [
            {
              target: States.SAME_MONTH_CHECK,
              cond: (context) =>
                hasApplicationInLast4Weeks(context.application.externalData),
            },
            {
              target: States.DRAFT,
            },
          ],
        },
      },
      [States.SAME_MONTH_CHECK]: {
        meta: {
          name: 'Eldri umsókn',
          progress: 0.2,
          status: FormModes.DRAFT,
          lifecycle: EphemeralStateLifeCycle,
          actionCard: {
            tag: {
              label: applicationMessages.actionCardDraft,
              variant: 'blue',
            },
            historyLogs: [
              {
                logMessage: sameMonth.confirmed.historyLog,
                onEvent: DefaultEvents.SUBMIT,
              },
            ],
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/sameMonthCheckForm').then((module) =>
                  Promise.resolve(module.SameMonthCheckForm),
                ),
              actions: [
                {
                  event: 'SUBMIT',
                  name: sameMonth.check.confirmButton,
                  type: 'primary',
                },
                {
                  event: 'ABORT',
                  name: sameMonth.check.cancelButton,
                  type: 'subtle',
                },
              ],
              read: 'all',
              write: 'all',
              delete: true,
            },
          ],
        },
        on: {
          [DefaultEvents.SUBMIT]: {
            target: States.SAME_MONTH_CONFIRMED,
          },
          [DefaultEvents.ABORT]: {
            target: States.SAME_MONTH_CANCELLED,
          },
        },
      },
      [States.SAME_MONTH_CANCELLED]: {
        meta: {
          name: 'Hætt við umsókn',
          progress: 1,
          status: FormModes.REJECTED,
          lifecycle: EphemeralStateLifeCycle,
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/sameMonthCancelledForm').then((module) =>
                  Promise.resolve(module.SameMonthCancelledForm),
                ),
              read: 'all',
              write: { answers: [], externalData: [] },
              delete: false,
            },
          ],
        },
      },
      [States.SAME_MONTH_CONFIRMED]: {
        meta: {
          name: 'Eldri umsókn tekin til skoðunar',
          progress: 1,
          status: FormModes.COMPLETED,
          lifecycle: DefaultStateLifeCycle,
          onEntry: defineTemplateApi({
            action: ApiActions.sendSameMonthNotification,
          }),
          actionCard: {
            tag: {
              label: sameMonth.confirmed.actionCardTag,
              variant: 'mint',
            },
          },
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/sameMonthConfirmedForm').then((module) =>
                  Promise.resolve(module.SameMonthConfirmedForm),
                ),
              read: 'all',
              write: { answers: [], externalData: [] },
              delete: false,
            },
          ],
        },
      },
      [States.DRAFT]: {
        meta: {
          name: 'Main form',
          progress: 0.4,
          status: FormModes.DRAFT,
          lifecycle: DefaultStateLifeCycle,
          actionCard: {
            tag: {
              label: applicationMessages.actionCardDraft,
              variant: 'blue',
            },
            historyLogs: [
              {
                logMessage: coreHistoryMessages.applicationSent,
                onEvent: DefaultEvents.SUBMIT,
              },
            ],
          },
          onExit: defineTemplateApi({
            action: ApiActions.submitApplication,
          }),
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/mainForm').then((module) =>
                  Promise.resolve(module.MainForm),
                ),

              actions: [
                { event: 'SUBMIT', name: 'Staðfesta', type: 'primary' },
              ],
              write: 'all',
              delete: true,
            },
          ],
        },
        on: {
          [DefaultEvents.SUBMIT]: {
            target: States.COMPLETED,
          },
        },
      },
      [States.COMPLETED]: {
        meta: {
          name: 'Completed form',
          progress: 1,
          status: FormModes.COMPLETED,
          lifecycle: DefaultStateLifeCycle,
          actionCard: {
            tag: {
              label: applicationMessages.actionCardSubmitted,
              variant: 'mint',
            },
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
          ],
        },
      },
    },
  },
  mapUserToRole(
    id: string,
    application: Application,
  ): ApplicationRole | undefined {
    if (id === application.applicant) {
      return Roles.APPLICANT
    }
    return undefined
  },
}

export default UnemploymentBenefitsTemplate
