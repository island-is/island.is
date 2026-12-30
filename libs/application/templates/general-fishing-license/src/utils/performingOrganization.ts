import { getValueViaPath } from '@island.is/application/core'
import {
  Application,
  InstitutionNationalIds,
} from '@island.is/application/types'

const PERFORMING_ORGANIZATIONS: string[] = [
  InstitutionNationalIds.FISKISTOFA,
  InstitutionNationalIds.STOFNUN_ATVINNUVEGANNA,
]

/**
 * Returns the organisation whose payment catalog the application fetched, so
 * the charge is created under the same organisation that the price shown to
 * the applicant came from. An application therefore keeps its organisation
 * when the isFishingLicenseStavOrganizationEnabled flag changes.
 * Falls back to Fiskistofa when the catalog is missing or from an unknown
 * organisation.
 */
export const getPerformingOrganizationId = (
  application: Application,
): string => {
  const catalog = getValueViaPath<{ performingOrgID?: string }[]>(
    application.externalData,
    'feeInfoProvider.data',
  )
  const organizationId = catalog?.[0]?.performingOrgID

  return organizationId && PERFORMING_ORGANIZATIONS.includes(organizationId)
    ? organizationId
    : InstitutionNationalIds.FISKISTOFA
}
