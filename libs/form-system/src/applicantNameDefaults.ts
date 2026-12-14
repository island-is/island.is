import { ApplicantTypesEnum } from './enums'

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
