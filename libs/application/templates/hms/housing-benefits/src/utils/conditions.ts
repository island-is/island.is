import { getValueViaPath, NO, YES } from '@island.is/application/core'
import {
  Application,
  ExternalData,
  FormValue,
} from '@island.is/application/types'
import { BffUser } from '@island.is/shared/types'
import { getNationalIdPrefix, nationalIdPreface } from './assigneeUtils'
import {
  doesAddressMatchRentalContract,
  doesAssigneeAddressMatchRentalContract,
} from './rentalAgreementUtils'
import {
  isAssigneeExemptionRequested,
  isNationalRegistryRefetchSelected,
} from './utils'

/**
 * Shown when the applicant's legal domicile does not match the selected lease. Stays visible
 * after a successful national registry refetch (address now matches) so the applicant sees
 * the success state instead of the screen disappearing under them.
 */
export const shouldShowLegalDomicileSection = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  !doesAddressMatchRentalContract(answers, externalData) ||
  isNationalRegistryRefetchSelected(answers)

export const shouldShowRefetchNationalRegistrySection = (
  answers: FormValue,
  externalData: ExternalData,
  user: BffUser | null,
) => {
  if (!user) return false
  if (isAssigneeExemptionRequested(answers, user)) return false
  const prefix = getNationalIdPrefix(user)
  const checked = getValueViaPath<string[]>(
    answers,
    `${prefix}.wrongHome.addressUpdated`,
  )
  const isCheckboxChecked =
    Array.isArray(checked) && checked.includes('confirmed')
  const addressMatches = doesAssigneeAddressMatchRentalContract(
    answers,
    externalData,
    user,
  )
  return isCheckboxChecked && !addressMatches
}

/**
 * A household member may continue past the wrong-home screen when their legal domicile
 * matches the lease, or when they apply for a legal domicile exemption instead.
 */
export const canAssigneeProceed = (
  answers: FormValue,
  externalData: ExternalData,
  user: BffUser | null,
) =>
  doesAssigneeAddressMatchRentalContract(answers, externalData, user) ||
  isAssigneeExemptionRequested(answers, user)

export const assigneeUseMock = (
  answers: FormValue,
  externalData: ExternalData,
  user: BffUser | null,
) => {
  if (!user) return false

  const radioId = nationalIdPreface(
    { answers, externalData } as Application,
    user,
    'assigneeDevMockSettings.useMock',
  )
  const radioValue = getValueViaPath<string>(answers, radioId)
  return radioValue === YES
}

export const assigneeUseTaxReturnMock = (
  answers: FormValue,
  externalData: ExternalData,
  user: BffUser | null,
) => {
  if (!user) return false

  const checkedValueName = nationalIdPreface(
    { answers, externalData } as Application,
    user,
    'assigneeDevMockSettings.mockTaxReturn',
  )
  const checkedValue = getValueViaPath<string[]>(answers, checkedValueName)
  return checkedValue ? checkedValue.includes(YES) : false
}

export const isHouseholdMemberApproved = (
  answers: FormValue,
  externalData: ExternalData,
  user: BffUser | null,
) => {
  if (!user) return false
  const application = { answers, externalData } as Application
  const approvedRadio = getValueViaPath(
    answers,
    nationalIdPreface(application, user, 'approveBeingAHousholdMemberRadio'),
  )
  return approvedRadio !== NO
}
