import { MessageDescriptor } from 'react-intl'
import * as m from '../lib/messages'
import { ExemptionReason, LegalDomicileOption } from './constants'

/** Labels for each legal domicile exemption reason; shared by applicant and household members. */
export const exemptionReasonLabels: Record<ExemptionReason, MessageDescriptor> =
  {
    studies: m.draftMessages.exemptionSection.checkboxLabelStudies,
    health: m.draftMessages.exemptionSection.checkboxLabelHealth,
    housing: m.draftMessages.exemptionSection.checkboxLabelHousing,
    work: m.draftMessages.exemptionSection.checkboxLabelWork,
  }

export const exemptionReasonOptions = (
  Object.keys(exemptionReasonLabels) as ExemptionReason[]
).map((value) => ({ value, label: exemptionReasonLabels[value] }))

export const legalDomicileOptions = [
  {
    value: LegalDomicileOption.NATIONAL_REGISTRY,
    label: m.draftMessages.legalDomicileSection.optionNationalRegistry,
  },
  {
    value: LegalDomicileOption.EXEMPTION,
    label: m.draftMessages.legalDomicileSection.optionExemption,
  },
]

export const getExemptionReasonLabel = (
  reason: string,
): MessageDescriptor | string =>
  exemptionReasonLabels[reason as ExemptionReason] ?? reason
