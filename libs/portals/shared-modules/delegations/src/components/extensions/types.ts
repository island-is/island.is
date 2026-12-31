import { getScopeExpiry } from '../../lib/expiry'
import type { ExtensionScopeRow } from './ExtensionScopesTable'

/** The parts of a grouped delegation scope that extending needs. */
export type ExtendableScope = {
  name: string
  displayName: string
  validTo?: string | null
  domain?: {
    name: string
    displayName: string
    organisationLogoUrl?: string | null
  } | null
  apiScope?: {
    description?: string | null
    requiresConfirmation?: boolean | null
  } | null
}

export type ExtendablePerson = {
  nationalId: string
  name: string
  scopes: ExtendableScope[]
}

export const getExtendableScopes = (person: ExtendablePerson | null) =>
  (person?.scopes ?? []).filter(
    (scope) => getScopeExpiry(scope.validTo) !== 'valid',
  )

export const toExtensionRow = (
  scope: ExtendableScope,
): Omit<ExtensionScopeRow, 'newValidTo'> => ({
  name: scope.name,
  displayName: scope.displayName,
  domainDisplayName: scope.domain?.displayName,
  organisationLogoUrl: scope.domain?.organisationLogoUrl,
  description: scope.apiScope?.description,
  validTo: scope.validTo,
  requiresConfirmation: scope.apiScope?.requiresConfirmation ?? false,
})
