import {
  DispensationHistoryItemDto,
  PrescribedItemCategory,
  PrescriptionCommissionStatus,
  PrescriptionRenewalBlockedReason,
  PrescriptionRenewalStatusDisplay,
} from '@island.is/clients/health-directorate'
import {
  PermitStatusEnum,
  PrescribedItemCategoryEnum,
  PrescribedItemRenewalBlockedReasonEnum,
  PrescribedItemRenewalStatusEnum,
} from '../models/enums'

import { isDefined } from '@island.is/shared/utils'
import { MedicineHistoryDispensation } from '../models/medicineHistory.model'

export const mapPrescriptionRenewalBlockedReason = (
  status: PrescriptionRenewalBlockedReason,
): PrescribedItemRenewalBlockedReasonEnum => {
  switch (status) {
    case PrescriptionRenewalBlockedReason.REJECTED_REQUEST:
      return PrescribedItemRenewalBlockedReasonEnum.RejectedRequest
    case PrescriptionRenewalBlockedReason.PENDING_REQUEST:
      return PrescribedItemRenewalBlockedReasonEnum.PendingRequest
    case PrescriptionRenewalBlockedReason.ALREADY_REQUESTED:
      return PrescribedItemRenewalBlockedReasonEnum.AlreadyRequested
    case PrescriptionRenewalBlockedReason.NOT_FULLY_DISPENSED:
      return PrescribedItemRenewalBlockedReasonEnum.NotFullyDispensed
    case PrescriptionRenewalBlockedReason.IS_REGIMENT:
      return PrescribedItemRenewalBlockedReasonEnum.IsRegiment
    case PrescriptionRenewalBlockedReason.DRUG_NOT_ON_MED_CARD:
    case PrescriptionRenewalBlockedReason.NO_MED_CARD:
      return PrescribedItemRenewalBlockedReasonEnum.NoMedCard
    case PrescriptionRenewalBlockedReason.NO_HEALTH_CLINIC:
      return PrescribedItemRenewalBlockedReasonEnum.NoHealthClinic
    case PrescriptionRenewalBlockedReason.MORE_RECENT_PRESCRIPTION_EXISTS:
      return PrescribedItemRenewalBlockedReasonEnum.MoreRecentPrescriptionExists
    case PrescriptionRenewalBlockedReason.NO_RENEWAL_TARGETS:
      return PrescribedItemRenewalBlockedReasonEnum.NoRenewalTargets
    case PrescriptionRenewalBlockedReason.INVALID_RENEWAL_TARGET:
      return PrescribedItemRenewalBlockedReasonEnum.InvalidRenewalTarget
    case PrescriptionRenewalBlockedReason.RECIPIENT_EXCLUDES_ATC:
      return PrescribedItemRenewalBlockedReasonEnum.RecipientExcludesAtc
    default:
      return PrescribedItemRenewalBlockedReasonEnum.Unknown
  }
}

export const mapRenewalRecipientBlockedReason = (
  reason: string | null | undefined,
): PrescribedItemRenewalBlockedReasonEnum | null => {
  switch (reason) {
    case PrescriptionRenewalBlockedReason.NO_HEALTH_CLINIC:
      return PrescribedItemRenewalBlockedReasonEnum.NoHealthClinic
    case PrescriptionRenewalBlockedReason.RECIPIENT_EXCLUDES_ATC:
      return PrescribedItemRenewalBlockedReasonEnum.RecipientExcludesAtc
    case PrescriptionRenewalBlockedReason.NO_RENEWAL_TARGETS:
      return PrescribedItemRenewalBlockedReasonEnum.NoRenewalTargets
    default:
      return null
  }
}

export const mapPrescriptionRenewalStatus = (
  status: PrescriptionRenewalStatusDisplay,
): PrescribedItemRenewalStatusEnum => {
  switch (status) {
    case PrescriptionRenewalStatusDisplay.APPROVED:
      return PrescribedItemRenewalStatusEnum.Approved
    case PrescriptionRenewalStatusDisplay.REJECTED:
      return PrescribedItemRenewalStatusEnum.Rejected
    case PrescriptionRenewalStatusDisplay.DISMISSED:
      return PrescribedItemRenewalStatusEnum.Dismissed
    case PrescriptionRenewalStatusDisplay.PENDING:
      return PrescribedItemRenewalStatusEnum.Pending
    default:
      return PrescribedItemRenewalStatusEnum.Unknown
  }
}

export const mapPrescriptionCategory = (
  status: PrescribedItemCategory,
): PrescribedItemCategoryEnum => {
  switch (status) {
    case PrescribedItemCategory.PN:
      return PrescribedItemCategoryEnum.Pn
    case PrescribedItemCategory.REGIMENT:
      return PrescribedItemCategoryEnum.Regiment
    case PrescribedItemCategory.REGULAR:
      return PrescribedItemCategoryEnum.Regular
    default:
      return PrescribedItemCategoryEnum.Owner
  }
}

export const mapDelegationStatus = (
  status: PrescriptionCommissionStatus,
): PermitStatusEnum => {
  switch (status) {
    case PrescriptionCommissionStatus.ACTIVE:
      return PermitStatusEnum.active
    case PrescriptionCommissionStatus.EXPIRED:
      return PermitStatusEnum.expired
    case PrescriptionCommissionStatus.INACTIVE:
      return PermitStatusEnum.inactive
    case PrescriptionCommissionStatus.PENDING:
      return PermitStatusEnum.awaitingApproval
    default:
      return PermitStatusEnum.unknown
  }
}

export const formatStrength = (strength?: string | null) => {
  if (!strength) {
    return strength ?? undefined
  }
  return /^[.,]\d/.test(strength) ? `0${strength}` : strength
}

export const mapDispensationItem = (
  item: DispensationHistoryItemDto,
): MedicineHistoryDispensation => {
  const quantity = item.product.quantity ?? 0

  return {
    id: [item.product.id, item.dispensationDate?.toISOString()]
      .filter((x) => isDefined(x))
      .join('-'),
    name: item.product.name,
    quantity: [quantity.toString(), item.product.unit]
      .filter((x) => isDefined(x))
      .join(' '),
    agentName: item.dispensingAgentName,
    unit: item.product.unit,
    type: item.product.type,
    indication: item.indication,
    dosageInstructions: item.dosageInstructions,
    issueDate: item.issueDate,
    prescriberName: item.prescriberName,
    expirationDate: item.expirationDate,
    isExpired: item.isExpired,
    date: item.dispensationDate,
    strength: formatStrength(item.product.strength) ?? '',
  }
}
