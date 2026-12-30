import template from './lib/TransferOfMachineOwnershipTemplate'
import { MachineAnswers } from './lib/dataSchema'

export const getFields = () => import('./fields/')
export const getDataProviders = () => import('./dataProviders/')

export * from './lib/messages'
export { review as stepsReviewMessages } from './lib/messages/steps'

export type TransferOfMachineOwnershipAnswers = MachineAnswers

export * from './utils'
export default template
