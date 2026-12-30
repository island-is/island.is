import template from './lib/template'

export const getDataProviders = () => import('./dataProviders')
export const getFields = () => import('./fields')

export type {
  HomeLodging,
  HomeLodgingYear,
  OvernightStayDateRange,
  OvernightStayMonth,
  OvernightStaySubmission,
  OvernightStaySubmissionResponse,
} from './lib/types'
export {
  applicationMessages,
  errorMessages,
  monthMessages,
  weekdayMessages,
} from './lib/messages'
export {
  buildSubmissionPayload,
  getHomeLodgingYear,
  getReportingYears,
  getSubmissionIssue,
} from './utils'
export type { SubmissionIssue } from './utils'

export default template
