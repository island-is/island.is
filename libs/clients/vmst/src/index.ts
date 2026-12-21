import type { ApplicationRight } from '../gen/fetch'

export { VMSTModule } from './lib/vmst.module'
export * from '../gen/fetch'
export * from './lib/vmst.config'
export { describeVmstError, describeVmstErrorBody } from './lib/utils'
export { readVmstError } from './lib/errors'
export type { VmstErrorDetails } from './lib/errors'
export { ApplicationInformationApi } from './lib/applicationInformationApi'
export {
  fetchParentalLeaves,
  toIsoDate,
  toParentalLeaves,
} from './lib/parentalLeaves'
export { applicationResponseFromJson } from './lib/applicationApi'
export type { ApplicationGetApplicationInformationRequest } from './lib/applicationInformationApi'

export type ApplicationRights = Omit<ApplicationRight, 'rightsUnit'> & {
  rightsUnit?: Exclude<ApplicationRight['rightsUnit'], null>
}
