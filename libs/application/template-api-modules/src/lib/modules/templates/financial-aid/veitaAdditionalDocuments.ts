import {
  ADDITIONAL_DOCUMENTS_FILE_TYPE,
  FAApplication,
} from '@island.is/application/templates/financial-aid'
import type { AddRequestedDocumentsRequest } from '@island.is/clients/rvk-financial-aid'

export class AdditionalDocumentsValidationError extends Error {}

type GetPresignedUrl = (key: string) => Promise<string | undefined>

// Builds Veita's payload from the applicant's answers. Each request is
// validated alone, so the files are re-checked here before anything is sent.
export const buildVeitaAdditionalDocumentsRequest = async (
  application: Pick<FAApplication, 'id' | 'answers'>,
  getPresignedUrl: GetPresignedUrl,
): Promise<AddRequestedDocumentsRequest> => {
  const files = application.answers.additionalDocuments?.files ?? []

  if (files.length === 0) {
    throw new AdditionalDocumentsValidationError('No files to submit')
  }

  const documents = await Promise.all(
    files.map(async (file) => {
      const presignedUrl = await getPresignedUrl(file.key)
      if (!presignedUrl) {
        throw new AdditionalDocumentsValidationError(
          'Could not create a presigned url for an attachment',
        )
      }
      return {
        presignedUrl,
        // TODO: Confirm with Veita that it accepts 'other' as a document type.
        type: ADDITIONAL_DOCUMENTS_FILE_TYPE,
        fileName: file.name,
      }
    }),
  )

  const comment = application.answers.additionalDocuments?.comment?.trim()

  return {
    // Veita matches the request to the application created with this id.
    applicationSystemId: application.id,
    ...(comment ? { comment } : {}),
    files: documents,
  }
}
