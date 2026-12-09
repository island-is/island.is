import {
  buildAlertMessageField,
  buildDividerField,
  buildForm,
  buildKeyValueField,
  buildMultiField,
  buildPhoneField,
  buildRadioField,
  buildSection,
  buildSelectField,
  buildSubmitField,
  buildSubSection,
  buildTextField,
  getValueViaPath,
} from '@island.is/application/core'
import {
  Application,
  DefaultEvents,
  Form,
  FormModes,
} from '@island.is/application/types'
import { parsePhoneNumberFromString } from 'libphonenumber-js'
import { DistrictCommissionersLogo } from '@island.is/application/assets/institution-logos'
import { m } from '../../lib/messages'
import { healthCertificateUpload } from './healthCertificateUpload'
import { Pickup, RLS_QUALITY_PHOTO } from '../../lib/constants'
import { photoSubSection } from './photoSubSection'
import { renewalTypeSubSection } from './renewalTypeSubSection'
import { healthDeclarationSubSection } from './healthDeclarationSubSection'
import {
  answersHealthDeclaration,
  mustRenewWithHealthCertificate,
  needsHealthCertificate,
} from '../../lib/health'
import { hasExtendedRights } from '../../lib/eligibility'
import { getTotalPrice } from '../../lib/payment'
import {
  healthDeclarationOverview,
  rightsRenewedOverview,
} from '../../lib/overview'
import {
  hasHealthCertificateIfNeeded,
  isReadyForPayment,
} from '../../lib/readyForPayment'

interface NationalRegistryAddress {
  streetAddress?: string
  postalCode?: string
  city?: string
}

interface Jurisdiction {
  id: number
  name: string
  zip: number
}

const fullName = ({ externalData }: Application) =>
  getValueViaPath<string>(externalData, 'nationalRegistry.data.fullName') ?? ''

const address = ({ externalData }: Application) => {
  const value = getValueViaPath<NationalRegistryAddress>(
    externalData,
    'nationalRegistry.data.address',
  )
  if (!value?.streetAddress) return ''
  return [value.streetAddress, [value.postalCode, value.city].join(' ')]
    .filter((part) => part.trim())
    .join(', ')
}

const jurisdictionName = ({ answers, externalData }: Application) => {
  const id = getValueViaPath<string>(answers, 'delivery.jurisdiction')
  const jurisdictions =
    getValueViaPath<Jurisdiction[]>(externalData, 'jurisdictions.data') ?? []
  return jurisdictions.find((j) => `${j.id}` === id)?.name ?? ''
}

// As stored, "+3546111111"; shown as "611 1111", as in other templates.
const formatPhoneNumber = (phoneNumber: string) =>
  parsePhoneNumberFromString(phoneNumber, 'IS')?.formatNational() || phoneNumber

const isPickup = (answers: Application['answers']) =>
  getValueViaPath(answers, 'delivery.deliveryMethod') === Pickup.DISTRICT

const applicantSubSection = buildSubSection({
  id: 'applicantStep',
  title: m.applicantTitle,
  children: [
    buildMultiField({
      id: 'applicant',
      title: m.applicantTitle,
      description: m.applicantDescription,
      space: 2,
      children: [
        // 75 and over always need a certificate: say so before they start.
        buildAlertMessageField({
          id: 'age75Notice',
          alertType: 'info',
          message: m.applicantAge75Notice,
          condition: mustRenewWithHealthCertificate,
        }),
        buildDividerField({}),
        buildKeyValueField({
          label: m.licenseRequested,
          value: m.licenseRequestedValue,
        }),
        buildKeyValueField({ label: m.name, value: fullName, width: 'half' }),
        buildKeyValueField({
          label: m.address,
          value: address,
          width: 'half',
        }),
        buildPhoneField({
          id: 'phone',
          title: m.phone,
          width: 'half',
          required: true,
          defaultValue: ({ externalData }: Application) =>
            getValueViaPath<string>(
              externalData,
              'userProfile.data.mobilePhoneNumber',
            ) ?? '',
        }),
        buildTextField({
          id: 'email',
          title: m.email,
          width: 'half',
          required: true,
          defaultValue: ({ externalData }: Application) =>
            getValueViaPath<string>(externalData, 'userProfile.data.email') ??
            '',
        }),
      ],
    }),
  ],
})

// 75 and over: they skip the health declaration and renewal type screens and
// always upload a certificate here. Under 75 the upload is on those screens.
const healthCertificateSubSection = buildSubSection({
  id: 'healthCertificateStep',
  title: m.healthTitle,
  condition: mustRenewWithHealthCertificate,
  children: [
    buildMultiField({
      id: 'healthCertificateUpload',
      title: m.healthTitle,
      description: m.healthDescriptionAge75,
      space: 2,
      children: [healthCertificateUpload()],
    }),
  ],
})

const deliverySubSection = buildSubSection({
  id: 'deliveryStep',
  title: m.deliveryTitle,
  children: [
    buildMultiField({
      id: 'delivery',
      title: m.deliveryTitle,
      // A short, general description, with the question as the heading of
      // the choice, as on the renewal type screen.
      description: m.deliveryIntro,
      children: [
        buildRadioField({
          id: 'delivery.deliveryMethod',
          title: m.deliveryDescription,
          titleVariant: 'h4',
          defaultValue: Pickup.POST,
          width: 'half',
          largeButtons: true,
          options: [
            { value: Pickup.POST, label: m.deliveryPost },
            { value: Pickup.DISTRICT, label: m.deliveryDistrict },
          ],
        }),
        buildSelectField({
          id: 'delivery.jurisdiction',
          title: m.deliveryJurisdiction,
          placeholder: m.deliveryJurisdictionPlaceholder,
          required: true,
          condition: isPickup,
          options: ({ externalData }: Application) =>
            (
              getValueViaPath<Jurisdiction[]>(
                externalData,
                'jurisdictions.data',
              ) ?? []
            ).map(({ id, name }) => ({ value: `${id}`, label: name })),
        }),
      ],
    }),
  ],
})

const overviewSubSection = buildSubSection({
  id: 'overviewStep',
  title: m.overviewTitle,
  children: [
    buildMultiField({
      id: 'overview',
      title: m.overviewTitle,
      description: m.overviewDescription,
      space: 2,
      children: [
        buildDividerField({}),
        buildKeyValueField({
          label: m.licenseRequested,
          value: m.licenseRequestedValue,
        }),
        buildKeyValueField({ label: m.name, value: fullName, width: 'half' }),
        buildKeyValueField({
          label: m.address,
          value: address,
          width: 'half',
        }),
        buildKeyValueField({
          label: m.email,
          value: ({ answers }: Application) =>
            getValueViaPath<string>(answers, 'email') ?? '',
          width: 'half',
        }),
        buildKeyValueField({
          label: m.phone,
          value: ({ answers }: Application) =>
            formatPhoneNumber(getValueViaPath<string>(answers, 'phone') ?? ''),
          width: 'half',
        }),
        buildDividerField({}),
        buildKeyValueField({
          label: m.photoTitle,
          value: ({ answers }: Application) =>
            getValueViaPath(answers, 'selectLicensePhoto') === RLS_QUALITY_PHOTO
              ? m.overviewPhotoDriversLicense
              : m.overviewPhotoThjodskra,
        }),
        // Under 75: confirms the health declaration was answered, and whether
        // the answers ask for a certificate.
        buildKeyValueField({
          label: m.healthDeclarationStepTitle,
          condition: answersHealthDeclaration,
          value: ({ answers, externalData }: Application) =>
            healthDeclarationOverview(answers, externalData),
        }),
        // Spells out what happens to extended rights (aukin ökuréttindi):
        // only a certificate keeps them. Shown only to those who have them.
        buildKeyValueField({
          label: m.overviewRightsRenewed,
          condition: (answers, externalData) =>
            hasExtendedRights(externalData, answers),
          value: ({ answers, externalData }: Application) =>
            rightsRenewedOverview(answers, externalData),
        }),
        buildKeyValueField({
          label: m.overviewHealthFiles,
          condition: needsHealthCertificate,
          value: ({ answers }: Application) =>
            (
              getValueViaPath<{ name: string }[]>(
                answers,
                'healthCertificate',
              ) ?? []
            )
              .map((file) => file.name)
              .join(', '),
        }),
        buildKeyValueField({
          label: m.deliveryTitle,
          value: (application: Application) =>
            isPickup(application.answers)
              ? jurisdictionName(application)
              : m.deliveryPost,
        }),
        buildDividerField({}),
        buildKeyValueField({
          label: ({ answers }: Application) =>
            isPickup(answers)
              ? m.overviewPayment
              : m.overviewPaymentWithDelivery,
          value: ({ answers, externalData }: Application) =>
            `${getTotalPrice(answers, externalData).toLocaleString(
              'is-IS',
            )} kr.`,
        }),
        buildAlertMessageField({
          id: 'prototypeNotice',
          alertType: 'info',
          message: m.overviewPrototypeNotice,
        }),
        // The upload screens let Continue through without a file, so say
        // here what is missing. The server guard on PAYMENT enforces it.
        buildAlertMessageField({
          id: 'healthCertificateMissing',
          alertType: 'error',
          message: m.healthCertificateRequired,
          condition: (answers, externalData) =>
            !hasHealthCertificateIfNeeded(answers, externalData),
        }),
        buildAlertMessageField({
          id: 'applicationNotReady',
          alertType: 'error',
          message: m.overviewNotReady,
          condition: (answers, externalData) =>
            hasHealthCertificateIfNeeded(answers, externalData) &&
            !isReadyForPayment(answers, externalData),
        }),
        buildSubmitField({
          id: 'submit',
          placement: 'footer',
          title: m.orderLicense,
          refetchApplicationAfterSubmit: true,
          condition: (answers, externalData) =>
            isReadyForPayment(answers, externalData),
          actions: [
            {
              event: DefaultEvents.PAYMENT,
              name: m.continue,
              type: 'primary',
            },
          ],
        }),
      ],
    }),
  ],
})

export const Draft: Form = buildForm({
  id: 'DrivingLicenseRenewal65Draft',
  logo: DistrictCommissionersLogo,
  mode: FormModes.DRAFT,
  renderLastScreenButton: true,
  renderLastScreenBackButton: true,
  children: [
    // Done in the prerequisites form; listed so the stepper shows it as step 1.
    buildSection({
      id: 'prerequisites',
      title: m.prerequisitesSection,
      children: [],
    }),
    buildSection({
      id: 'information',
      title: m.informationSection,
      children: [
        applicantSubSection,
        photoSubSection,
        healthDeclarationSubSection,
        renewalTypeSubSection,
        healthCertificateSubSection,
        deliverySubSection,
        overviewSubSection,
      ],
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
