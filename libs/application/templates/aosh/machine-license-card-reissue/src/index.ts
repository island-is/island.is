import template from './lib/MachineLicenseCardReissueTemplate'
import { MachineLicenseCardReissueAnswers } from './lib/dataSchema'

export * from './lib/messages'
export { AddressDeliveryType } from './utils/constants'
export type { CardDeliveryAnswers } from './lib/dataSchema'

export type MachineLicenseCardReissue = MachineLicenseCardReissueAnswers

export default template
