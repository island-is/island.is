import { FormSystemSection } from '@island.is/api/schema'
import { SectionTypes } from '@island.is/form-system/enums'

export const partiesStep: FormSystemSection = {
  id: 'PartiesStep',
  sectionType: SectionTypes.PARTIES,
  displayOrder: 0,
  name: {
    is: 'Aðilar',
    en: 'Parties',
  },
  isHidden: false,
  isCompleted: false,
}

export const urlSettingsStep: FormSystemSection = {
  id: 'Urls',
  displayOrder: 0,
  name: {
    is: 'Slóðir',
    en: 'Urls',
  },
  waitingText: {
    is: '',
    en: '',
  },
  isHidden: false,
  isCompleted: false,
}

export const lifetimeSettingsStep: FormSystemSection = {
  id: 'Lifetime',
  displayOrder: 0,
  name: {
    is: 'Líftími umsókna',
    en: 'Application Lifetime',
  },
  waitingText: {
    is: '',
    en: '',
  },
  isHidden: false,
  isCompleted: false,
}

export const deadlineSettingsStep: FormSystemSection = {
  id: 'Deadline',
  displayOrder: 0,
  name: {
    is: 'Umsóknarfrestur',
    en: 'Application deadline',
  },
  waitingText: {
    is: '',
    en: '',
  },
  isHidden: false,
  isCompleted: false,
}
