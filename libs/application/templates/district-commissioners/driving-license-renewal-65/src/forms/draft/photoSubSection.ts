import {
  buildAlertMessageField,
  buildMultiField,
  buildRadioField,
  buildSubSection,
  toBase64DataUrl,
} from '@island.is/application/core'
import { Application } from '@island.is/application/types'
import { m } from '../../lib/messages'
import { RLS_QUALITY_PHOTO } from '../../lib/constants'
import {
  getFacialPhotos,
  getRlsQualityPhoto,
  hasUsablePhoto,
  hasUsableRlsQualityPhoto,
} from '../../lib/photo'
import { photoIllustration } from './photoIllustration'

// As the driving-license template's 65+ photo step.
export const photoSubSection = buildSubSection({
  id: 'photoStep',
  title: m.photoTitle,
  children: [
    buildMultiField({
      id: 'selectPhoto',
      title: m.photoTitle,
      description: m.photoDescription,
      children: [
        buildAlertMessageField({
          id: 'noUsablePhotoAlert',
          title: m.noUsablePhotoTitle,
          message: m.noUsablePhotoDescription,
          alertType: 'warning',
          condition: (_answers, externalData) => !hasUsablePhoto(externalData),
        }),
        buildRadioField({
          id: 'selectLicensePhoto',
          title: m.photoQuestion,
          titleVariant: 'h4',
          disabled: false,
          defaultValue: ({ externalData }: Application) => {
            const facialPhotos = getFacialPhotos(externalData)
            if (facialPhotos.length > 0) {
              return facialPhotos[0].biometricId
            }
            if (hasUsableRlsQualityPhoto(externalData)) {
              return RLS_QUALITY_PHOTO
            }
            return undefined
          },
          options: ({ externalData }) => {
            const options: Array<{
              value: string
              label: typeof m.usePassportImage
              illustration?: ReturnType<typeof photoIllustration>
            }> = getFacialPhotos(externalData).map((photo) => ({
              value: photo.biometricId,
              label: m.usePassportImage,
              illustration: photoIllustration(toBase64DataUrl(photo.content)),
            }))

            // A legacy record without a binary shows a placeholder.
            if (hasUsableRlsQualityPhoto(externalData)) {
              options.push({
                value: RLS_QUALITY_PHOTO,
                label: m.useDriversLicenseImage,
                illustration: photoIllustration(
                  toBase64DataUrl(getRlsQualityPhoto(externalData)),
                ),
              })
            }

            return options
          },
        }),
      ],
    }),
  ],
})
