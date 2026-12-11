import {
  buildFileUploadField,
  buildForm,
  buildMultiField,
  buildSection,
  buildSubmitField,
} from '@island.is/application/core'
import { DefaultEvents, FormModes } from '@island.is/application/types'
import { AoshLogo } from '@island.is/application/assets/institution-logos'
import { medicalCertificate } from '../../lib/messages'

export const MedicalCertificateRequiredForm = buildForm({
  id: 'MedicalCertificateRequiredForm',
  logo: AoshLogo,
  mode: FormModes.IN_PROGRESS,
  renderLastScreenButton: true,
  renderLastScreenBackButton: true,
  children: [
    buildSection({
      id: 'newMedicalCertificateSection',
      title: medicalCertificate.general.sectionTitle,
      children: [
        buildMultiField({
          id: 'newMedicalCertificateMultiField',
          title: medicalCertificate.general.title,
          description: medicalCertificate.newCertificate.description,
          children: [
            buildFileUploadField({
              id: 'newMedicalCertificate',
              uploadHeader: medicalCertificate.labels.uploadHeader,
              uploadDescription: medicalCertificate.labels.uploadDescription,
              uploadButtonLabel: medicalCertificate.labels.uploadButtonLabel,
              uploadAccept: '.pdf, .jpg, .jpeg, .png',
              uploadMultiple: false,
            }),
            buildSubmitField({
              id: 'newMedicalCertificateSubmit',
              refetchApplicationAfterSubmit: true,
              actions: [
                {
                  event: DefaultEvents.APPROVE,
                  name: medicalCertificate.newCertificate.submitButton,
                  type: 'primary',
                },
              ],
            }),
          ],
        }),
      ],
    }),
  ],
})
