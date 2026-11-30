import {
  buildAlertMessageField,
  buildDescriptionField,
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

// The same screen as the driving-license template's 65+ photo step
// (subSectionQualityPhoto65, built by buildPhotoSelectorSubSection): a warning
// when there is no usable photo, then one option per Þjóðskrá facial photo and
// one for the RLS quality photo, each showing the photo.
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
          title: '',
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

            // The binary may be null for legacy RLS records: toBase64DataUrl
            // then falls back to a placeholder. The option is still offered,
            // since the photo is resolved by reference.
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
        buildDescriptionField({
          id: 'photoDescription',
        }),
      ],
    }),
  ],
})
