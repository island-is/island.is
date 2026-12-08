import {
  ADDITIONAL_DOCUMENTS_FILE_TYPE,
  FAApplication,
} from '@island.is/application/templates/financial-aid'

// TODO: Replace with the generated request type when Veita's endpoint for
// additional documents is in the rvk-financial-aid client.
export interface VeitaAdditionalDocument {
  presignedUrl: string
  type: string
  name: string
}

export interface VeitaAdditionalDocumentsRequest {
  // The island.is application id (GUID), which Veita stores as applicationSystemId.
  applicationId: string
  comment?: string
  files: VeitaAdditionalDocument[]
}

export class AdditionalDocumentsValidationError extends Error {}

type GetPresignedUrl = (key: string) => Promise<string | undefined>

// Builds Veita's payload from the applicant's answers. Each request is
// validated alone, so the files are re-checked here before anything is sent.
export const buildVeitaAdditionalDocumentsRequest = async (
  application: Pick<FAApplication, 'id' | 'answers'>,
  getPresignedUrl: GetPresignedUrl,
): Promise<VeitaAdditionalDocumentsRequest> => {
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
        type: ADDITIONAL_DOCUMENTS_FILE_TYPE,
        name: file.name,
      }
    }),
  )

  const comment = application.answers.additionalDocuments?.comment?.trim()

  return {
    applicationId: application.id,
    ...(comment ? { comment } : {}),
    files: documents,
  }
}
