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

// "+3546111111" → "611 1111"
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
        buildAlertMessageField({
          id: 'age75Notice',
          alertType: 'info',
          message: m.applicantAge75Notice,
          condition: mustRenewWithHealthCertificate,
        }),
        buildDividerField({}),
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

// 75+ only; under 75 the upload is on the declaration and renewal type screens.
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
        buildKeyValueField({
          label: m.healthDeclarationStepTitle,
          condition: answersHealthDeclaration,
          value: ({ answers, externalData }: Application) =>
            healthDeclarationOverview(answers, externalData),
        }),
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
        // Upload screens allow Continue without a file; PAYMENT checks it.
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
    // Listed so the stepper shows prerequisites as step 1.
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
