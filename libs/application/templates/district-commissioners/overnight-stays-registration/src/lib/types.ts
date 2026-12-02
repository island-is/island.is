export interface HomeLodgingYear {
  year: number
  returned: boolean
}

export interface HomeLodging {
  id: string
  years: HomeLodgingYear[]
  address: string
  /** Postal code and city as returned by Sýslumenn, e.g. "101 Reykjavík". */
  postalCode: string
  propertyNumber?: string
  apartmentNumber?: string
  guests?: number
  rooms?: number
}

/** How the rental income is entered: one total per month or one per visit. */
export type PricingMethod = 'monthly' | 'perVisit'

/**
 * Amounts keyed by month (`month0`…`month11`) or by visit. `null` marks an
 * amount that was cleared (see `clearAmounts()`), while `''` is an input the
 * applicant left empty.
 */
export type Amounts = Record<string, string | number | null>

export interface OvernightStayDateRange {
  from: string
  to: string
  amount?: number
}

export interface OvernightStayMonth {
  month: number
  dateRanges: OvernightStayDateRange[]
  numberOfNights: number
  rentalIncome: number
}

export interface OvernightStaySubmission {
  homeLodgingId: string
  year: number
  advertisementUrls: string[]
  hasActiveAdvertisement: boolean
  nights: OvernightStayMonth[]
  comments?: string
}

export interface OvernightStaySubmissionResponse {
  id: string
  submittedAt: string
  errors: string[]
}
