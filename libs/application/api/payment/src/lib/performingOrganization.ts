import { InstitutionNationalIds } from '@island.is/application/types'

// The merged district commissioner, replaces InstitutionNationalIds.SYSLUMENN
// eslint-disable-next-line local-rules/disallow-kennitalas
export const SYSLUMADUR_NATIONAL_ID = '5709261010'

interface Successor {
  nationalId: string
  validFrom: Date
}

/**
 * Institutions whose FJS catalog moves to a new national id.
 *
 * The nine district commissioners merge into one institution on 1 January 2027.
 * Don't change InstitutionNationalIds.SYSLUMENN itself: it is also used for
 * application assignment and the institution mapper.
 *
 * TODO: Remove once FJS has closed the old national id and old payment links
 * have expired, around April 2027 (#24839). Remove this file, use the new
 * national id where payments are set up, and let getCatalog and createCharge in
 * payment.service.ts go back to a single FJS lookup without fallback, and
 * remove CatalogChargeItemsError and isCatalogAnswer.
 */
const SUCCESSORS: Partial<Record<string, Successor>> = {
  [InstitutionNationalIds.SYSLUMENN]: {
    nationalId: SYSLUMADUR_NATIONAL_ID,
    validFrom: new Date('2027-01-01T00:00:00Z'), // Iceland is on UTC all year
  },
}

/**
 * National ids to look for in FJS, in order of preference. The old national id
 * is kept as a fallback in case FJS makes the switch later than planned.
 */
export const getPerformingOrganizationCandidates = (
  nationalId: string,
  now = new Date(),
): string[] => {
  const successor = SUCCESSORS[nationalId]

  return successor && now >= successor.validFrom
    ? [successor.nationalId, nationalId]
    : [nationalId]
}
