import { getValueViaPath } from '@island.is/application/core'
import { ExternalData } from '@island.is/application/types'

// Same rules as the driving-license template's 65+ photo selector.

export interface ThjodskraImage {
  biometricId: string
  content: string
  contentSpecification: string
}

export const getFacialPhotos = (externalData: ExternalData) =>
  (
    getValueViaPath<ThjodskraImage[]>(
      externalData,
      'allPhotosFromThjodskra.data.images',
    ) ?? []
  ).filter((photo) => photo.contentSpecification === 'FACIAL')

// The binary can be null for legacy records, so check the imageId.
export const hasUsableRlsQualityPhoto = (externalData: ExternalData) =>
  getValueViaPath<{ imageId?: number | null }>(
    externalData,
    'qualityPhotoAndSignature.data',
  )?.imageId != null

export const getRlsQualityPhoto = (externalData: ExternalData) =>
  getValueViaPath<{ pohto?: string | null }>(
    externalData,
    'qualityPhotoAndSignature.data',
  )?.pohto ?? undefined

export const hasUsablePhoto = (externalData: ExternalData) =>
  getFacialPhotos(externalData).length > 0 ||
  hasUsableRlsQualityPhoto(externalData)
