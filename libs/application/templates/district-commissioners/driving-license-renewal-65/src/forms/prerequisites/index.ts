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

// TEMPORARY: with fake data allowed, the user profile lookup is skipped, since
// its FJS bank info call can fail Gagnaöflun in dev. Remove before launch.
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
            provider: AllPhotosFromThjodskraApi,
            title: m.identityDocumentRegistryTitle,
            subTitle: m.identityDocumentRegistrySubTitle,
          }),
          buildDataProviderItem({
            provider: CurrentLicenseApi,
            title: m.licenseRegistryTitle,
            subTitle: m.licenseRegistrySubTitle,
          }),
          buildDataProviderItem({ provider: CanApplyForRenewal65Api }),
          buildDataProviderItem({ provider: QualityPhotoAndSignatureApi }),
          buildDataProviderItem({ provider: JurisdictionApi }),
          // Only one runs: the mock one when "use mock payment" is ticked.
          buildDataProviderItem({ provider: SyslumadurPaymentCatalogApi }),
          buildDataProviderItem({
            provider: MockableSyslumadurPaymentCatalogApi,
          }),
        ],
      }),
    ],
  })

// As the driving-license template's "Skilyrði umsóknar" screen.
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
          // digitalLicenseSubSection goes here when it comes back.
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
