import { useId } from 'react'

import { ConnectedComponent } from '@island.is/web/graphql/schema'
import { useI18n } from '@island.is/web/i18n'

import SearchInput from '../../SearchInput/SearchInput'

interface OrganizationSearchProps {
  slice: ConnectedComponent
}

export const OrganizationSearch = ({ slice }: OrganizationSearchProps) => {
  const { activeLocale } = useI18n()
  const id = useId()

  const organizationSlug =
    typeof slice.json?.organizationSlug === 'string'
      ? slice.json.organizationSlug.trim()
      : ''
  const placeholder =
    typeof slice.json?.placeholder === 'string'
      ? slice.json.placeholder
      : activeLocale === 'is'
      ? 'Leita'
      : 'Search'

  const quickContentLabel =
    typeof slice.json?.quickContentLabel === 'string'
      ? slice.json.quickContentLabel
      : activeLocale === 'is'
      ? 'Beint að efninu'
      : 'Go straight to the content'

  return (
    <SearchInput
      id={`organization-search-${id}`}
      size="medium"
      activeLocale={activeLocale}
      placeholder={placeholder}
      autocomplete={true}
      autosuggest={true}
      quickContentLabel={quickContentLabel}
      // Without a slug the search falls back to the site-wide search
      organization={organizationSlug || undefined}
    />
  )
}
