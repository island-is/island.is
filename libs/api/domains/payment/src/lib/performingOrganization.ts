// The nine district commissioners merge into one institution on 1 January 2027
// eslint-disable-next-line local-rules/disallow-kennitalas
export const SYSLUMENN_NATIONAL_ID = '6509142520'
// eslint-disable-next-line local-rules/disallow-kennitalas
export const SYSLUMADUR_NATIONAL_ID = '5709261010'

/**
 * Institutions whose FJS catalog moves to a new national id.
 *
 * The application system has the same mapping in
 * libs/application/api/payment/src/lib/performingOrganization.ts, which can't be
 * imported here because of module boundaries. Keep them in sync.
 *
 * TODO: Remove along with the mapping in the application system, once the forms
 * have been moved to the new national id and FJS has closed the old one, around
 * April 2027. The fallback in PaymentCatalogService can be removed too, and
 * getChargeOrganizationID in the form system's payment.service.ts.
 */
const SUCCESSORS: Partial<
  Record<string, { nationalId: string; validFrom: Date }>
> = {
  [SYSLUMENN_NATIONAL_ID]: {
    nationalId: SYSLUMADUR_NATIONAL_ID,
    validFrom: new Date('2027-01-01T00:00:00Z'), // Iceland is on UTC all year
  },
}

/** The national id that has replaced the given one in FJS, if any */
export const getSuccessor = (
  nationalId: string,
  now = new Date(),
): string | undefined => {
  const successor = SUCCESSORS[nationalId]

  return successor && now >= successor.validFrom
    ? successor.nationalId
    : undefined
}
