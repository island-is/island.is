import { buildFileUploadField } from '@island.is/application/core'
import { m } from '../../lib/messages'

type Condition = Parameters<typeof buildFileUploadField>[0]['condition']

// One `healthCertificate` field, shown on whichever screen asks for it.
export const healthCertificateUpload = (condition?: Condition) =>
  buildFileUploadField({
    id: 'healthCertificate',
    title: '',
    uploadHeader: m.healthUploadHeader,
    uploadDescription: m.healthUploadDescription,
    uploadButtonLabel: m.healthUploadButton,
    maxSize: 4000000,
    uploadAccept: '.pdf, .jpg, .jpeg, .png',
    condition,
  })
