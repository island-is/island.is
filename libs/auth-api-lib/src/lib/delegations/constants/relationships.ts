/** The relationship options the portal saves as keys, in the language of the new request notification. */
const RELATIONSHIP_LABELS_IS: Record<string, string> = {
  parent: 'Foreldri',
  child: 'Barn',
  spouse: 'Maki eða sambúðaraðili',
  caregiver: 'Umönnunaraðili',
  accountant: 'Endurskoðandi',
  bookkeeper: 'Bókari',
  lawyer: 'Lögmaður',
  employee: 'Starfsmaður',
  advisor: 'Ráðgjafi',
  other: 'Annað',
}

// Older requests saved the label itself.
export const relationshipLabelIs = (relationship: string): string =>
  Object.prototype.hasOwnProperty.call(RELATIONSHIP_LABELS_IS, relationship)
    ? RELATIONSHIP_LABELS_IS[relationship]
    : relationship
