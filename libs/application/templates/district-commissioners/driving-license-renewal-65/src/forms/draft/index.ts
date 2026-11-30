import {
  buildAlertMessageField,
  buildDescriptionField,
  buildDividerField,
  buildFileUploadField,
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
import { DistrictCommissionersLogo } from '@island.is/application/assets/institution-logos'
import { m } from '../../lib/messages'
import { Pickup, RLS_QUALITY_PHOTO } from '../../lib/constants'
import { photoSubSection } from './photoSubSection'
import { renewalTypeSubSection } from './renewalTypeSubSection'
import { healthDeclarationSubSection } from './healthDeclarationSubSection'
import {
  isRenewingWithHealthCertificate,
  mustRenewWithHealthCertificate,
  needsHealthCertificate,
} from '../../lib/health'
import { getTotalPrice } from '../../lib/payment'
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

// Shown when the applicant renews with a health certificate; otherwise
// healthDeclarationSubSection takes its place.
const healthCertificateSubSection = buildSubSection({
  id: 'healthCertificateStep',
  title: m.healthTitle,
  condition: isRenewingWithHealthCertificate,
  children: [
    buildMultiField({
      id: 'healthCertificateUpload',
      title: m.healthTitle,
      space: 2,
      children: [
        // 75 and over are told why; 65–74 are reminded it was their choice.
        buildDescriptionField({
          id: 'healthCertificateDescriptionAge75',
          description: m.healthDescriptionAge75,
          marginBottom: 2,
          condition: mustRenewWithHealthCertificate,
        }),
        buildDescriptionField({
          id: 'healthCertificateDescriptionChosen',
          description: m.healthDescriptionChosen,
          marginBottom: 2,
          condition: (answers, externalData) =>
            !mustRenewWithHealthCertificate(answers, externalData),
        }),
        buildFileUploadField({
          id: 'healthCertificate',
          // No heading above the upload: the screen title already says it.
          title: '',
          uploadHeader: m.healthUploadHeader,
          uploadDescription: m.healthUploadDescription,
          uploadButtonLabel: m.healthUploadButton,
          maxSize: 4000000,
          uploadAccept: '.pdf, .jpg, .jpeg, .png',
        }),
      ],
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
      description: m.deliveryDescription,
      children: [
        buildRadioField({
          id: 'delivery.deliveryMethod',
          defaultValue: Pickup.POST,
          width: 'half',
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
            getValueViaPath<string>(answers, 'phone') ?? '',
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
          label: m.renewalTypeTitle,
          value: ({ answers, externalData }: Application) =>
            mustRenewWithHealthCertificate(answers, externalData)
              ? m.overviewRenewalRequiredByAge
              : isRenewingWithHealthCertificate(answers, externalData)
              ? m.renewalTypeWithCertificate
              : m.overviewRenewalWithoutCertificate,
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
        renewalTypeSubSection,
        healthDeclarationSubSection,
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
