import { SocialInsuranceIncomePlanStatus } from '@island.is/api/schema'
import { ApplicationStatus, Status } from './types'

const checkCompletedIsEligible = (
  status:
    | SocialInsuranceIncomePlanStatus.ACCEPTED
    | SocialInsuranceIncomePlanStatus.CANCELLED,
  eligibleForChange?: boolean,
): Status => {
  if (status === SocialInsuranceIncomePlanStatus.ACCEPTED) {
    return eligibleForChange ? 'accepted' : 'accepted_no_changes'
  }
  return eligibleForChange ? 'rejected' : 'rejected_no_changes'
}

export const mapStatus = (
  status?: SocialInsuranceIncomePlanStatus,
  applicationStatus?: ApplicationStatus,
  eligibleForChange?: boolean,
): Status => {
  if (!status && !applicationStatus) {
    return 'no_data'
  }
  if (status === SocialInsuranceIncomePlanStatus.UNKNOWN) {
    return 'error'
  }
  //no data from service provider
  switch (applicationStatus) {
    //application is being worked on in application system
    case 'draft': {
      switch (status) {
        case SocialInsuranceIncomePlanStatus.IN_PROGRESS:
          // Not allowed to draft an application if the service provider is reviewing one already
          // ignore the application system if so
          return 'in_review'
        case SocialInsuranceIncomePlanStatus.ACCEPTED:
          return 'modify_accepted'
        default:
          // The application is being worked on, doesn't matter what the service provider responds with
          return 'in_progress'
      }
    }
    //Application system has submitted the application, or the service provider has received it.
    //TR never moves income plan applications out of these states, so TR's status decides once it has a plan.
    case 'tryggingastofnunSubmitted':
    case 'tryggingastofnunInReview': {
      switch (status) {
        case SocialInsuranceIncomePlanStatus.ACCEPTED:
        case SocialInsuranceIncomePlanStatus.CANCELLED:
          return checkCompletedIsEligible(status, eligibleForChange)
        default:
          return 'in_review'
      }
    }
    case 'completed': {
      switch (status) {
        case SocialInsuranceIncomePlanStatus.IN_PROGRESS: {
          //this shouldn't happen, but just return in_review since the service provider says it is
          return 'in_review'
        }
        case SocialInsuranceIncomePlanStatus.ACCEPTED: {
          return checkCompletedIsEligible(status, eligibleForChange)
        }
        default: {
          return 'no_data'
        }
      }
    }
    default:
      //return whatever the service provider if application system returns nothing
      switch (status) {
        case SocialInsuranceIncomePlanStatus.IN_PROGRESS: {
          return 'in_review'
        }
        case SocialInsuranceIncomePlanStatus.ACCEPTED: {
          return checkCompletedIsEligible(status, eligibleForChange)
        }
        default: {
          return 'no_data'
        }
      }
  }
}

export const getLatestApplicationState = (
  applications?: Array<{ state: string; modified: string }> | null,
): string | undefined =>
  applications?.length
    ? [...applications].sort(
        (a, b) => Date.parse(b.modified) - Date.parse(a.modified),
      )[0].state
    : undefined
