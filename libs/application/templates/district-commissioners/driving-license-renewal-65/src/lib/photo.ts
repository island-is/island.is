import { getValueViaPath } from '@island.is/application/core'
import { ExternalData } from '@island.is/application/types'

// Same photo lookups and rules as the driving-license template's 65+ photo
// selector (buildPhotoSelectorSubSection, hasUsableRlsQualityPhoto).

export interface ThjodskraImage {
  biometricId: string
  content: string
  contentSpecification: string
}

/** The Þjóðskrá facial photos the applicant can pick from. */
export const getFacialPhotos = (externalData: ExternalData) =>
  (
    getValueViaPath<ThjodskraImage[]>(
      externalData,
      'allPhotosFromThjodskra.data.images',
    ) ?? []
  ).filter((photo) => photo.contentSpecification === 'FACIAL')

/**
 * RLS has a quality photo on record. The binary (`pohto`) can be null for
 * legacy records, so this checks the record's imageId, not the image.
 */
export const hasUsableRlsQualityPhoto = (externalData: ExternalData) =>
  getValueViaPath<{ imageId?: number | null }>(
    externalData,
    'qualityPhotoAndSignature.data',
  )?.imageId != null

/** The RLS quality photo, base64 without a data-URL prefix, if any. */
export const getRlsQualityPhoto = (externalData: ExternalData) =>
  getValueViaPath<{ pohto?: string | null }>(
    externalData,
    'qualityPhotoAndSignature.data',
  )?.pohto ?? undefined

export const hasUsablePhoto = (externalData: ExternalData) =>
  getFacialPhotos(externalData).length > 0 ||
  hasUsableRlsQualityPhoto(externalData)
