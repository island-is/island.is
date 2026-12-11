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
  defineTemplateApi,
  DefaultEvents,
  InstitutionNationalIds,
  VerifyPaymentApi,
} from '@island.is/application/types'
import { buildPaymentState } from '@island.is/application/utils'
import { CodeOwners } from '@island.is/shared/constants'
import { FeatureFlagClient, Features } from '@island.is/feature-flags'
import {
  CurrentLicenseApi,
  CanApplyForRenewal65Api,
  JurisdictionApi,
  NationalRegistryV3UserApi,
  QualityPhotoAndSignatureApi,
  AllPhotosFromThjodskraApi,
  UserProfileApi,
  MockableSyslumadurPaymentCatalogApi,
  SyslumadurPaymentCatalogApi,
} from '../dataProviders'
import { ApiActions, Events, Roles, States } from './constants'
import { dataSchema } from './dataSchema'
import { isEligible } from './eligibility'
import { m } from './messages'
import { getChargeItems } from './payment'
import { isReadyForPayment } from './readyForPayment'
import {
  DrivingLicenseRenewal65FeatureFlags,
  getApplicationFeatureFlags,
} from './getApplicationFeatureFlags'

const configuration =
  ApplicationConfigurations[ApplicationTypes.DRIVING_LICENSE_RENEWAL_65]

// 65+ renewal of a B license: prerequisites → draft → payment → done.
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
  // The whole application is hidden unless this flag is on.
  featureFlag: Features.drivingLicenseRenewal65,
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
              // The fake data screen needs its own flag.
              formLoader: async ({ featureFlagClient }) => {
                const featureFlags = await getApplicationFeatureFlags(
                  featureFlagClient as FeatureFlagClient,
                )
                const { getForm } = await import('../forms/prerequisites')
                return getForm({
                  allowFakeData:
                    featureFlags[
                      DrivingLicenseRenewal65FeatureFlags.ALLOW_FAKE
                    ],
                })
              },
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
                  // RLS's category names for the renewal type screen.
                  params: { useLegacyVersion: true, withCategoryNames: true },
                }),
                CanApplyForRenewal65Api,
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
          // Server-side check of what the form already hides.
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
          // Saves are validated one at a time, so check the whole draft here.
          [DefaultEvents.PAYMENT]: {
            target: States.PAYMENT,
            cond: ({ application }: ApplicationContext) =>
              isReadyForPayment(application.answers, application.externalData),
          },
        },
      },
      [States.PAYMENT]: buildPaymentState({
        organizationId: InstitutionNationalIds.SYSLUMENN,
        chargeItems: getChargeItems,
        submitTarget: States.DONE,
        abortTarget: States.DRAFT,
      }),
      [States.DONE]: {
        meta: {
          name: m.applicationName.defaultMessage,
          status: 'completed',
          progress: 1,
          lifecycle: DefaultStateLifeCycle,
          // The client sends SUBMIT, so verify payment before sending to RLS.
          // A failure keeps the application in payment.
          onEntry: [
            VerifyPaymentApi.configure({ order: 0 }),
            defineTemplateApi({
              action: ApiActions.submitApplication,
              order: 1,
            }),
          ],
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
