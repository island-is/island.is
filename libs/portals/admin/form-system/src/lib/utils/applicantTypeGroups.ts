import { FormSystemField } from '@island.is/api/schema'
import {
  ApplicantTypesEnum,
  FieldTypesEnum,
} from '@island.is/form-system/enums'

export const applicantTypeGroups = {
  individual: [ApplicantTypesEnum.INDIVIDUAL],
  individualDelegation: [
    ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL,
    ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION,
  ],
  legalEntityDelegation: [
    ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_LEGAL_ENTITY,
    ApplicantTypesEnum.LEGAL_ENTITY,
  ],
  procuration: [
    ApplicantTypesEnum.INDIVIDUAL_WITH_PROCURATION,
    ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER,
  ],
  legalGuardian: [
    ApplicantTypesEnum.LEGAL_GUARDIAN,
    ApplicantTypesEnum.WARD_OF_LEGAL_GUARDIAN,
  ],
}

export const applicantLoginOptions = [
  { id: 'individual', label: 'individual' },
  { id: 'procuration', label: 'individualWithPowerOfAttorney' },
  { id: 'individualDelegation', label: 'individualOnBehalfPerson' },
  { id: 'legalEntityDelegation', label: 'individualOnBehalfLegalEntity' },
  { id: 'legalGuardian', label: 'legalGuardian' },
] as const

export const getEnabledApplicantLoginOptions = (
  fields?: ReadonlyArray<FormSystemField | null | undefined> | null,
) =>
  applicantLoginOptions.filter(({ id }) =>
    fields?.some(
      (field) =>
        field?.fieldType === FieldTypesEnum.APPLICANT &&
        applicantTypeGroups[id].some(
          (type) => type === field.fieldSettings?.applicantType,
        ),
    ),
  )
