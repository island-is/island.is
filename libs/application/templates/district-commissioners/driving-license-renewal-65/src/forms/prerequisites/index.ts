import {
  buildCustomField,
  buildDataProviderItem,
  buildExternalDataProvider,
  buildForm,
  buildMultiField,
  buildSection,
  buildSubmitField,
  buildSubSection,
} from '@island.is/application/core'
import { DefaultEvents, Form, FormModes } from '@island.is/application/types'
import { DistrictCommissionersLogo } from '@island.is/application/assets/institution-logos'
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
} from '../../dataProviders'
import { m } from '../../lib/messages'
import { isEligible } from '../../lib/eligibility'
import { fakeDataSubSection } from './fakeDataSubSection'

// TEMPORARY: while fake data is allowed (dev, for customer testing), the
// user profile lookup is skipped, so FJS bank info (which it always fetches)
// cannot block Gagnaöflun. The applicant then types phone and email, which
// otherwise come pre-filled. Turning the flag off before launch brings the
// lookup back.
// TODO: after customer testing, drop `skipUserProfile` and always list
// UserProfileApi, so phone and email come pre-filled again.
const getExternalDataSubSection = (skipUserProfile: boolean) =>
  buildSubSection({
    id: 'externalDataStep',
    title: m.externalDataTitle,
    children: [
      buildExternalDataProvider({
        id: 'approveExternalData',
        title: m.externalDataTitle,
        subTitle: m.externalDataSubTitle,
        checkboxLabel: m.externalDataAgreement,
        dataProviders: [
          buildDataProviderItem({
            provider: NationalRegistryV3UserApi,
            title: m.nationalRegistryTitle,
            subTitle: m.nationalRegistrySubTitle,
          }),
          ...(skipUserProfile
            ? []
            : [
                buildDataProviderItem({
                  provider: UserProfileApi,
                  title: m.userProfileTitle,
                  subTitle: m.userProfileSubTitle,
                }),
              ]),
          buildDataProviderItem({
            provider: CurrentLicenseApi,
            title: m.licenseRegistryTitle,
            subTitle: m.licenseRegistrySubTitle,
          }),
          // RLS's own "may apply for the 65+ renewal" check; its answer is a
          // card on the eligibility screen.
          buildDataProviderItem({ provider: CanApplyForRenewal65Api }),
          buildDataProviderItem({ provider: AllPhotosFromThjodskraApi }),
          buildDataProviderItem({ provider: QualityPhotoAndSignatureApi }),
          buildDataProviderItem({ provider: JurisdictionApi }),
          // Only one of these runs: the mock one when "use mock payment" is
          // ticked (dev and local only), otherwise the real catalog.
          buildDataProviderItem({ provider: SyslumadurPaymentCatalogApi }),
          buildDataProviderItem({
            provider: MockableSyslumadurPaymentCatalogApi,
          }),
        ],
      }),
    ],
  })

// Same layout as the driving-license template's "Skilyrði umsóknar" screen
// (sectionRequirements): a card per requirement, and the submit button only
// when every requirement is met.
const eligibilitySubSection = buildSubSection({
  id: 'eligibilityStep',
  title: m.eligibilityTitle,
  children: [
    buildMultiField({
      id: 'eligibility',
      title: m.eligibilityTitle,
      description: m.eligibilityDescription,
      children: [
        buildCustomField({
          id: 'eligibilitySummary',
          title: m.eligibilityDescription,
          component: 'EligibilitySummary',
        }),
        buildSubmitField({
          id: 'startApplication',
          placement: 'footer',
          title: m.startApplication,
          refetchApplicationAfterSubmit: true,
          condition: (answers, externalData) =>
            isEligible(externalData, answers),
          actions: [
            {
              event: DefaultEvents.SUBMIT,
              name: m.continue,
              type: 'primary',
            },
          ],
        }),
      ],
    }),
  ],
})

interface PrerequisitesFormConfig {
  allowFakeData?: boolean
}

// Built per request, as in the driving-license template's getForm: the
// formLoader passes in the feature flags.
export const getForm = ({
  allowFakeData = false,
}: PrerequisitesFormConfig): Form =>
  buildForm({
    id: 'DrivingLicenseRenewal65Prerequisites',
    logo: DistrictCommissionersLogo,
    mode: FormModes.NOT_STARTED,
    renderLastScreenButton: true,
    children: [
      buildSection({
        id: 'prerequisites',
        title: m.prerequisitesSection,
        children: [
          // TEMPORARY: remove fakeDataSubSection before this template ships.
          ...(allowFakeData ? [fakeDataSubSection] : []),
          getExternalDataSubSection(allowFakeData),
          // Skipped for now: the Stafrænt skírteini screen
          // (./digitalLicenseSubSection) goes here, between the data
          // providers and the eligibility check, when it comes back.
          eligibilitySubSection,
        ],
      }),
      buildSection({
        id: 'information',
        title: m.informationSection,
        children: [],
      }),
      buildSection({
        id: 'payment',
        title: m.paymentSection,
        children: [],
      }),
      buildSection({
        id: 'confirmation',
        title: m.confirmationSection,
        children: [],
      }),
    ],
  })
