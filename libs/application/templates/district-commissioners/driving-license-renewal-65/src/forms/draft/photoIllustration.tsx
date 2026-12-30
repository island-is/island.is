import { FC } from 'react'

// From the driving-license template: a fixed frame keeps photos of different
// sizes the same, and `contain` never crops them.
const PHOTO_FRAME_WIDTH = 191
const PHOTO_FRAME_HEIGHT = 242

export const photoIllustration = (src: string): FC => {
  const PhotoIllustration: FC = () => (
    <img
      src={src}
      alt=""
      width={PHOTO_FRAME_WIDTH}
      height={PHOTO_FRAME_HEIGHT}
      style={{ display: 'block', objectFit: 'contain' }}
    />
  )
  return PhotoIllustration
}
