import { MessageDescriptor } from 'react-intl'

import { m } from './messages'

export type GrantorType = 'company' | 'individual'

export const RELATIONSHIP_OPTIONS: {
  value: string
  label: MessageDescriptor
  grantorTypes: GrantorType[]
}[] = [
  {
    value: 'parent',
    label: m.relationshipOptionParent,
    grantorTypes: ['individual'],
  },
  {
    value: 'child',
    label: m.relationshipOptionChild,
    grantorTypes: ['individual'],
  },
  {
    value: 'spouse',
    label: m.relationshipOptionSpouse,
    grantorTypes: ['individual'],
  },
  {
    value: 'caregiver',
    label: m.relationshipOptionCaregiver,
    grantorTypes: ['individual'],
  },
  {
    value: 'accountant',
    label: m.relationshipOptionAccountant,
    grantorTypes: ['individual', 'company'],
  },
  {
    value: 'bookkeeper',
    label: m.relationshipOptionBookkeeper,
    grantorTypes: ['individual', 'company'],
  },
  {
    value: 'lawyer',
    label: m.relationshipOptionLawyer,
    grantorTypes: ['individual', 'company'],
  },
  {
    value: 'employee',
    label: m.relationshipOptionEmployee,
    grantorTypes: ['company'],
  },
  {
    value: 'advisor',
    label: m.relationshipOptionAdvisor,
    grantorTypes: ['individual', 'company'],
  },
  {
    value: 'other',
    label: m.relationshipOptionOther,
    grantorTypes: ['individual', 'company'],
  },
]

/** Shows a saved relationship in the viewer's language; older requests saved the label itself. */
export const formatRelationship = (
  formatMessage: (descriptor: MessageDescriptor) => string,
  relationship: string,
): string => {
  const option = RELATIONSHIP_OPTIONS.find((o) => o.value === relationship)
  return option ? formatMessage(option.label) : relationship
}
