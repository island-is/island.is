import { ExternalData } from '@island.is/application/types'
import { EligibleReasonCodes } from './constants'
import { eligibleText } from './incomePlanUtils'
import { incomePlanFormMessage } from './messages'

const buildExternalData = (reasonCode?: string): ExternalData => ({
  socialInsuranceAdministrationIsApplicantEligible: {
    date: new Date(),
    status: 'success',
    data: {
      isEligible: false,
      reason: '',
      reasonCode,
    },
  },
})

describe('eligibleText', () => {
  it.each([
    [
      EligibleReasonCodes.INCOME_PLANS_CLOSED,
      incomePlanFormMessage.pre.isNotEligibleClosedDescription,
    ],
    [
      EligibleReasonCodes.INCOME_PLAN_SUBMITTED_RECENTLY,
      incomePlanFormMessage.pre.isNotEligibleDescription,
    ],
    [
      EligibleReasonCodes.NOT_RECEIVING_PAYMENTS,
      incomePlanFormMessage.pre.isNotEligibleNotReceivingPaymentsDescription,
    ],
    [
      EligibleReasonCodes.APPLICANT_TOO_YOUNG,
      incomePlanFormMessage.pre.isNotEligibleApplicantTooYoungDescription,
    ],
    [
      EligibleReasonCodes.UNPROCESSED_INCOME_PLAN_EXISTS,
      incomePlanFormMessage.pre
        .isNotEligibleUnprocessedIncomePlanExistsDescription,
    ],
    [
      EligibleReasonCodes.NO_ACTIVE_APPLICATIONS,
      incomePlanFormMessage.pre.isNotEligibleNoActiveApplicationDescription,
    ],
  ])('should return the matching description for %s', (reasonCode, message) => {
    expect(eligibleText(buildExternalData(reasonCode))).toEqual(message)
  })

  it.each([['SOME_UNKNOWN_CODE'], [undefined]])(
    'should return the generic description for %s',
    (reasonCode) => {
      expect(eligibleText(buildExternalData(reasonCode))).toEqual(
        incomePlanFormMessage.pre.isNotEligibleUnknownReasonDescription,
      )
    },
  )

  it('should not return the ten day description for an unknown reason code', () => {
    expect(eligibleText(buildExternalData('SOME_UNKNOWN_CODE'))).not.toEqual(
      incomePlanFormMessage.pre.isNotEligibleDescription,
    )
  })
})
