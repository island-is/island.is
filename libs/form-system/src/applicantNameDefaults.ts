import { ApplicantTypesEnum, FieldTypesEnum } from './enums'

type PartyField = {
  fieldType?: string | null
  isHidden?: boolean | null
  name?: { is?: string | null; en?: string | null } | null
}

export const partyScreenName = (
  fields: (PartyField | null)[] | null | undefined,
  locale: 'is' | 'en',
) => {
  const name = fields?.find(
    (field) => field?.fieldType === FieldTypesEnum.APPLICANT && !field.isHidden,
  )?.name
  return name?.[locale]?.trim() || name?.is?.trim() || name?.en?.trim()
}

export const partyRole = (
  value:
    | { isLoggedInUser?: boolean | null; applicantType?: string | null }
    | null
    | undefined,
  configuredType: string | null | undefined,
  locale: 'is' | 'en',
): string => {
  if (value?.isLoggedInUser) {
    return locale === 'en' ? 'Signed-in person' : 'Rafræn skilríki einstaklings'
  }
  switch (value?.applicantType || configuredType) {
    case ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER:
      return locale === 'en' ? 'Holds procuration for' : 'Með prókúru fyrir'
    case ApplicantTypesEnum.WARD_OF_LEGAL_GUARDIAN:
      return locale === 'en' ? 'Legal guardian of' : 'Með forsjá yfir'
    case ApplicantTypesEnum.LEGAL_ENTITY:
    case ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION:
      return locale === 'en' ? 'Acting on behalf of' : 'Í umboði fyrir'
    default:
      return ''
  }
}

export const applicantNameDefaults: Record<string, { is: string; en: string }> =
  {
    [ApplicantTypesEnum.INDIVIDUAL]: {
      is: 'Umsækjandi',
      en: 'Applicant',
    },
    [ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL]: {
      is: 'Umboðsaðili',
      en: 'Authorised representative',
    },
    [ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION]: {
      is: 'Umboðsveitandi',
      en: 'Authorising individual',
    },
    [ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_LEGAL_ENTITY]: {
      is: 'Umboðsaðili lögaðila',
      en: 'Legal entity representative',
    },
    [ApplicantTypesEnum.LEGAL_ENTITY]: {
      is: 'Lögaðili',
      en: 'Legal entity',
    },
    [ApplicantTypesEnum.INDIVIDUAL_WITH_PROCURATION]: {
      is: 'Prókúruhafi',
      en: 'Procuration holder',
    },
    [ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER]: {
      is: 'Lögaðili',
      en: 'Legal entity',
    },
    [ApplicantTypesEnum.LEGAL_GUARDIAN]: {
      is: 'Forsjáraðili',
      en: 'Legal guardian',
    },
    [ApplicantTypesEnum.WARD_OF_LEGAL_GUARDIAN]: {
      is: 'Barn',
      en: 'Child',
    },
  }
