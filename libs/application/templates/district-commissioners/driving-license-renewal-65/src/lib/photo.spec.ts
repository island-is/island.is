import { ExternalData } from '@island.is/application/types'
import {
  getFacialPhotos,
  hasUsablePhoto,
  hasUsableRlsQualityPhoto,
} from './photo'

const externalData = ({
  images = [] as { biometricId: string; contentSpecification: string }[],
  rlsImageId = null as number | null,
} = {}): ExternalData =>
  ({
    allPhotosFromThjodskra: {
      data: { images: images.map((image) => ({ ...image, content: '' })) },
      date: new Date(),
      status: 'success',
    },
    qualityPhotoAndSignature: {
      data: { imageId: rlsImageId, pohto: null },
      date: new Date(),
      status: 'success',
    },
  } as ExternalData)

describe('photo', () => {
  it('offers only facial Þjóðskrá photos', () => {
    const data = externalData({
      images: [
        { biometricId: 'face', contentSpecification: 'FACIAL' },
        { biometricId: 'sig', contentSpecification: 'SIGNATURE' },
      ],
    })
    expect(getFacialPhotos(data).map((p) => p.biometricId)).toEqual(['face'])
  })

  it('counts an RLS record without the image binary as usable', () => {
    expect(hasUsableRlsQualityPhoto(externalData({ rlsImageId: 1 }))).toBe(true)
  })

  it('has a usable photo from either source, and none without both', () => {
    expect(hasUsablePhoto(externalData({ rlsImageId: 1 }))).toBe(true)
    expect(
      hasUsablePhoto(
        externalData({
          images: [{ biometricId: 'face', contentSpecification: 'FACIAL' }],
        }),
      ),
    ).toBe(true)
    expect(hasUsablePhoto(externalData())).toBe(false)
    expect(hasUsablePhoto({} as ExternalData)).toBe(false)
  })
})
