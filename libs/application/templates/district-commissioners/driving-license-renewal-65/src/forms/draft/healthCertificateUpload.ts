import { buildFileUploadField } from '@island.is/application/core'
import { m } from '../../lib/messages'

type Condition = Parameters<typeof buildFileUploadField>[0]['condition']

/**
 * The health certificate upload. The same field (`healthCertificate`) shows on
 * the health declaration, renewal type and Læknisvottorð screens, whichever
 * asks for the certificate. No heading: each screen's own text says why.
 */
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
