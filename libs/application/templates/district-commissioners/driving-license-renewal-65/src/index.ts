import template from './lib/template'

export const getFields = () => import('./fields/')

// For the template's API module.
export { Pickup, RLS_QUALITY_PHOTO } from './lib/constants'
export {
  answersHealthDeclaration,
  healthDeclarationQuestions,
  needsHealthCertificate,
} from './lib/health'
export { getFacialPhotos } from './lib/photo'
export { usesFakeData } from './lib/eligibility'

export default template
