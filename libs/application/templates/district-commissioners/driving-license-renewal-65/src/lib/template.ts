import {
  coreHistoryMessages,
  DefaultStateLifeCycle,
  EphemeralStateLifeCycle,
  pruneAfterDays,
} from '@island.is/application/core'
import {
  ApplicationConfigurations,
  ApplicationContext,
  ApplicationStateSchema,
  ApplicationTemplate,
  ApplicationTypes,
  DefaultEvents,
  InstitutionNationalIds,
  VerifyPaymentApi,
} from '@island.is/application/types'
import { buildPaymentState } from '@island.is/application/utils'
import { CodeOwners } from '@island.is/shared/constants'
import {
  CurrentLicenseApi,
  JurisdictionApi,
  NationalRegistryV3UserApi,
  QualityPhotoAndSignatureApi,
  AllPhotosFromThjodskraApi,
  UserProfileApi,
  MockableSyslumadurPaymentCatalogApi,
  SyslumadurPaymentCatalogApi,
} from '../dataProviders'
import { Events, Roles, States } from './constants'
import { dataSchema } from './dataSchema'
import { isEligible } from './eligibility'
import { m } from './messages'
import { getChargeItems } from './payment'

const configuration =
  ApplicationConfigurations[ApplicationTypes.DRIVING_LICENSE_RENEWAL_65]

/**
 * Prototype: a stand-alone 65+ renewal of a B driving license.
 *
 * prerequisites → draft → payment → done. Payment uses the shared payment
 * module (Sýslumenn catalog and charge, mockable in dev). There is no
 * submission to RLS: this template has no template API module of its own.
 */
const template: ApplicationTemplate<
  ApplicationContext,
  ApplicationStateSchema<Events>,
  Events
> = {
  type: ApplicationTypes.DRIVING_LICENSE_RENEWAL_65,
  name: m.applicationName,
  codeOwner: CodeOwners.Juni,
  institution: m.institutionName,
  translationNamespaces: configuration.translation,
  dataSchema,
  stateMachineConfig: {
    initial: States.PREREQUISITES,
    states: {
      [States.PREREQUISITES]: {
        meta: {
          name: m.applicationName.defaultMessage,
          status: 'draft',
          progress: 0.1,
          lifecycle: EphemeralStateLifeCycle,
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/prerequisites').then(
                  (module) => module.Prerequisites,
                ),
              actions: [
                {
                  event: DefaultEvents.SUBMIT,
                  name: m.startApplication,
                  type: 'primary',
                },
              ],
              write: 'all',
              read: 'all',
              delete: true,
              api: [
                NationalRegistryV3UserApi,
                UserProfileApi,
                CurrentLicenseApi.configure({
                  params: { useLegacyVersion: true },
                }),
                AllPhotosFromThjodskraApi,
                QualityPhotoAndSignatureApi,
                JurisdictionApi,
                SyslumadurPaymentCatalogApi,
                MockableSyslumadurPaymentCatalogApi,
              ],
            },
          ],
          actionCard: {
            historyLogs: [
              {
                logMessage: coreHistoryMessages.applicationStarted,
                onEvent: DefaultEvents.SUBMIT,
              },
            ],
          },
        },
        on: {
          // The form hides the button when requirements are not met; the
          // guard enforces the same rule on the server.
          [DefaultEvents.SUBMIT]: {
            target: States.DRAFT,
            cond: ({ application }: ApplicationContext) =>
              isEligible(application.externalData, application.answers),
          },
        },
      },
      [States.DRAFT]: {
        meta: {
          name: m.applicationName.defaultMessage,
          status: 'draft',
          progress: 0.5,
          lifecycle: pruneAfterDays(30),
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/draft').then((module) => module.Draft),
              actions: [
                {
                  event: DefaultEvents.PAYMENT,
                  name: m.orderLicense,
                  type: 'primary',
                },
              ],
              write: 'all',
              read: 'all',
              delete: true,
            },
          ],
          actionCard: {
            historyLogs: [
              {
                logMessage: coreHistoryMessages.applicationSent,
                onEvent: DefaultEvents.PAYMENT,
              },
            ],
          },
        },
        on: {
          [DefaultEvents.PAYMENT]: { target: States.PAYMENT },
        },
      },
      // Same as the driving-license template: the shared payment state creates
      // the charge on entry, SUBMIT goes to done and ABORT back to draft.
      [States.PAYMENT]: buildPaymentState({
        organizationId: InstitutionNationalIds.SYSLUMENN,
        chargeItems: getChargeItems,
        submitTarget: States.DONE,
        abortTarget: States.DRAFT,
      }),
      [States.DONE]: {
        meta: {
          name: 'Done',
          status: 'completed',
          progress: 1,
          lifecycle: DefaultStateLifeCycle,
          // The payment state's SUBMIT is sent by the client, so check that
          // the charge was actually paid before the application is done.
          onEntry: VerifyPaymentApi.configure({ order: 0 }),
          roles: [
            {
              id: Roles.APPLICANT,
              formLoader: () =>
                import('../forms/done').then((module) => module.Done),
              read: 'all',
            },
          ],
          actionCard: {
            pendingAction: {
              title: coreHistoryMessages.applicationReceived,
              content: '',
              displayStatus: 'success',
            },
          },
        },
      },
    },
  },
  mapUserToRole(nationalId, { applicant }) {
    return nationalId === applicant ? Roles.APPLICANT : undefined
  },
}

export default template
