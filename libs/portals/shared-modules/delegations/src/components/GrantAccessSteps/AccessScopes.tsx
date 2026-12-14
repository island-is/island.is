import { VIRTUAL_MUNICIPALITY_TAG_ID } from '../../constants/domain'
import { useQuery } from '@apollo/client'
import type { MessageDescriptor } from 'react-intl'
import {
  AuthScopeCategoriesDocument,
  AuthScopeCategoriesQuery,
  AuthScopeTagsDocument,
  AuthScopeTagsQuery,
} from '../../screens/ServiceCategories/ServiceCategories.generated'
import { useLocale } from '@island.is/localization'
import {
  categoryState,
  countsForCategory,
  ScopesCategoriesList,
} from '../ScopesCategoriesList'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  canSelectScope,
  useSensitiveScopesAvailability,
} from '../../hooks/useCanGrantSensitiveScopes'
import * as styles from './GrantAccessSteps.css'

import { AuthApiScope, AuthDelegationDirection } from '@island.is/api/schema'
import {
  AlertMessage,
  Box,
  Filter,
  FilterMultiChoice,
  Input,
  Text,
} from '@island.is/island-ui/core'
import { m } from '../../lib/messages'
import { ScopesTable } from '../../components/ScopesTable/ScopesTable'

import { AuthDomainDirection } from '@island.is/api/schema'
import { useDelegationForm } from '../../context'
import add from 'date-fns/add'
import { useAuthDomainsQuery } from '../../hooks/useDomains/useDomains.generated'
import { RecipientsTag } from '../RecipientsTag'

export const AccessScopes = ({
  title = m.choosePermissionsTitle,
  requestGrantorType,
}: {
  title?: MessageDescriptor
  requestGrantorType?: 'company' | 'individual'
} = {}) => {
  const { lang } = useLocale()
  const { formatMessage } = useLocale()
  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState<{
    tags: string[]
    domains: string[]
  }>({
    tags: [],
    domains: [],
  })

  const {
    data: categoriesData,
    loading: categoriesLoading,
    error: categoriesError,
  } = useQuery<AuthScopeCategoriesQuery>(AuthScopeCategoriesDocument, {
    variables: {
      lang,
      direction: AuthDelegationDirection.outgoing,
      requestGrantorType,
    },
  })
  const { data: tagsData } = useQuery<AuthScopeTagsQuery>(
    AuthScopeTagsDocument,
    {
      variables: {
        lang,
        direction: AuthDelegationDirection.outgoing,
        requestGrantorType,
      },
    },
  )
  const { selectedScopes, setSelectedScopes, requestedScopeNames } =
    useDelegationForm()
  const sensitiveScopes = useSensitiveScopesAvailability()
  const canGrantSensitiveScopes =
    Boolean(requestGrantorType) || sensitiveScopes.canGrant
  const sensitiveUnavailable = requestGrantorType
    ? undefined
    : sensitiveScopes.reason
  const defaultDate = add(new Date(), { years: 1 })

  const allGrantableScopes = useMemo(() => {
    const byName = new Map<string, AuthApiScope>()
    for (const category of categoriesData?.authScopeCategories ?? []) {
      for (const scope of category.scopes) {
        byName.set(scope.name, scope as AuthApiScope)
      }
    }
    for (const tag of tagsData?.authScopeTags ?? []) {
      for (const scope of tag.scopes) {
        byName.set(scope.name, scope as AuthApiScope)
      }
    }
    return byName
  }, [categoriesData, tagsData])

  const preselectDoneRef = useRef(false)
  useEffect(() => {
    if (
      !requestedScopeNames ||
      requestedScopeNames.length === 0 ||
      preselectDoneRef.current ||
      !categoriesData
    ) {
      return
    }

    // A screen opens with any one of its required scopes, so only the first is asked for.
    const scopeToAdd = requestedScopeNames
      .map((name) => allGrantableScopes.get(name))
      .find((scope): scope is AuthApiScope => Boolean(scope))

    if (scopeToAdd) {
      setSelectedScopes((prev) =>
        prev.some((s) => s.name === scopeToAdd.name)
          ? prev
          : [...prev, { ...scopeToAdd, validTo: defaultDate }],
      )
    }
    preselectDoneRef.current = true
    // defaultDate intentionally excluded so the effect isn't re-triggered each render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    requestedScopeNames,
    categoriesData,
    allGrantableScopes,
    setSelectedScopes,
  ])

  const notGrantableScopeNames = useMemo(() => {
    if (
      !requestedScopeNames ||
      !categoriesData ||
      requestedScopeNames.some((name) => allGrantableScopes.has(name))
    ) {
      return []
    }
    return requestedScopeNames
  }, [requestedScopeNames, categoriesData, allGrantableScopes])

  const { data: domainsData } = useAuthDomainsQuery({
    variables: {
      input: { lang, direction: AuthDomainDirection.outgoing },
    },
  })
  const domainOptions = useMemo(
    () =>
      (domainsData?.authDomains || []).map((domain) => ({
        label: domain.displayName,
        value: domain.name,
      })),
    [domainsData?.authDomains],
  )

  const filters = useMemo(() => {
    return [
      {
        id: 'tags',
        label: formatMessage(m.filterTags),
        selected: filter.tags,
        filters:
          tagsData?.authScopeTags.map((tag) => ({
            value: tag.id,
            label: tag.title,
          })) || [],
      },
      {
        id: 'domains',
        label: formatMessage(m.filterDomains),
        selected: filter.domains,
        filters: domainOptions,
      },
    ]
  }, [tagsData, filter, domainOptions, formatMessage])

  const onSelectScope = (scope: AuthApiScope, categoryId?: string) => {
    if (selectedScopes.some((s) => s.name === scope.name)) {
      setSelectedScopes(selectedScopes.filter((s) => s.name !== scope.name))
    } else if (canSelectScope(scope, canGrantSensitiveScopes)) {
      setSelectedScopes([
        ...selectedScopes,
        {
          ...scope,
          validTo: defaultDate,
          selectedIn: categoryId ? [categoryId] : [],
        },
      ])
    }
  }

  const onSelectCategory = (scopes: AuthApiScope[], categoryId: string) => {
    const names = new Set(scopes.map((s) => s.name))
    const state = categoryState(
      selectedScopes,
      scopes,
      categoryId,
      canGrantSensitiveScopes,
    )
    if (state !== 'none') {
      // A scope chosen only in another category stays selected there.
      setSelectedScopes(
        selectedScopes.flatMap((s) => {
          if (!names.has(s.name) || !countsForCategory(s, categoryId)) {
            return [s]
          }
          const selectedIn = (s.selectedIn ?? []).filter(
            (id) => id !== categoryId,
          )
          return selectedIn.length > 0 ? [{ ...s, selectedIn }] : []
        }),
      )
      return
    }
    const alreadySelected = new Set(selectedScopes.map((s) => s.name))
    setSelectedScopes([
      ...selectedScopes.map((s) =>
        names.has(s.name) && !s.selectedIn?.includes(categoryId)
          ? { ...s, selectedIn: [...(s.selectedIn ?? []), categoryId] }
          : s,
      ),
      ...scopes
        .filter(
          (s) =>
            !alreadySelected.has(s.name) &&
            canSelectScope(s, canGrantSensitiveScopes),
        )
        .map((s) => ({ ...s, validTo: defaultDate, selectedIn: [categoryId] })),
    ])
  }

  const filteredScopes = useMemo(() => {
    const searchQueryLower = searchQuery.toLowerCase()

    // Build a set of scope names that belong to the selected tags
    const scopeNamesInSelectedTags = new Set<string>()
    if (filter.tags.length > 0 && tagsData?.authScopeTags) {
      tagsData.authScopeTags
        .filter((tag) => filter.tags.includes(tag.id))
        .forEach((tag) => {
          tag.scopes.forEach((scope) => {
            scopeNamesInSelectedTags.add(scope.name)
          })
        })
    }

    // Include virtual municipality tag scopes so they remain searchable/filterable
    const virtualTagScopes =
      tagsData?.authScopeTags
        ?.filter((t) => t.id === VIRTUAL_MUNICIPALITY_TAG_ID)
        .flatMap((t) => t.scopes) ?? []

    const seen = new Set<string>()
    return [
      ...virtualTagScopes,
      ...(categoriesData?.authScopeCategories?.flatMap(
        (category) => category.scopes,
      ) ?? []),
    ].filter((scope) => {
      if (seen.has(scope.name)) return false

      // Search query filter
      const displayName = scope.displayName.toLowerCase()
      const description = scope.description?.toLowerCase()
      const name = scope.name.toLowerCase()
      const domain = scope.domain?.displayName?.toLowerCase()
      const matchesSearch =
        displayName.includes(searchQueryLower) ||
        description?.includes(searchQueryLower) ||
        name.includes(searchQueryLower) ||
        domain?.includes(searchQueryLower)

      // Tags filter - check if scope name is in selected tags
      const matchesTags =
        filter.tags.length === 0 || scopeNamesInSelectedTags.has(scope.name)

      // Domains filter
      const matchesDomains =
        filter.domains.length === 0 ||
        (scope.domain?.name && filter.domains.includes(scope.domain.name))

      const matches = matchesSearch && matchesTags && matchesDomains
      if (matches) seen.add(scope.name)
      return matches
    }) as AuthApiScope[]
  }, [categoriesData, searchQuery, filter, tagsData])

  return (
    <Box display="flex" flexDirection="column" alignItems="flexStart">
      <Text variant="h3" marginBottom={2}>
        {formatMessage(title)}
      </Text>
      <RecipientsTag />
      {notGrantableScopeNames.length > 0 && (
        <Box width="full" marginBottom={2}>
          <AlertMessage
            type="info"
            message={formatMessage(m.requestScopesNotGrantable, {
              scopes: notGrantableScopeNames.join(', '),
            })}
          />
        </Box>
      )}
      {sensitiveUnavailable &&
        categoriesData?.authScopeCategories.some((category) =>
          category.scopes.some((scope) => scope.requiresConfirmation),
        ) && (
          <Box marginBottom={2} width="full">
            <AlertMessage
              type="info"
              title={formatMessage(m.sensitiveScopesUnavailableTitle)}
              message={formatMessage(
                sensitiveUnavailable === 'card_session'
                  ? m.sensitiveScopesUnavailableMessage
                  : m.sensitiveScopesNotAvailableMessage,
              )}
            />
          </Box>
        )}
      <Box
        display="flex"
        columnGap={[0, 2]}
        justifyContent={['spaceBetween', 'spaceBetween', 'flexStart']}
        marginBottom={2}
        width="full"
      >
        <div className={styles.input}>
          <Input
            name="search"
            placeholder={formatMessage(m.searchScopesPlaceholder)}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            backgroundColor="blue"
            icon={{ name: 'search' }}
            size="sm"
          />
        </div>
        <Filter
          variant="popover"
          labelClearAll={formatMessage(m.filterClearAll)}
          labelClear={formatMessage(m.filterClear)}
          labelOpen={formatMessage(m.filterOpen)}
          onFilterClear={() => {
            setFilter({
              tags: [],
              domains: [],
            })
          }}
          filterCount={filter.tags.length + filter.domains.length}
        >
          <FilterMultiChoice
            labelClear={formatMessage(m.filterClear)}
            categories={filters}
            onChange={(event) =>
              setFilter({
                ...filter,
                [event.categoryId]: event.selected,
              })
            }
            onClear={(categoryId) =>
              setFilter({
                ...filter,
                [categoryId]: [],
              })
            }
          />
        </Filter>
      </Box>
      {filter.tags.length > 0 ||
      filter.domains.length > 0 ||
      searchQuery.length > 0 ? (
        <ScopesTable
          scopes={filteredScopes}
          showCheckbox
          showSelectAll
          onSelectScope={onSelectScope}
          canGrantSensitiveScopes={canGrantSensitiveScopes}
        />
      ) : (
        <ScopesCategoriesList
          loading={categoriesLoading}
          error={!!categoriesError}
          categories={[
            ...(tagsData?.authScopeTags
              ?.filter((t) => t.id === VIRTUAL_MUNICIPALITY_TAG_ID)
              .map(({ __typename, showAsCard, ...tag }) => tag) ?? []),
            ...(categoriesData?.authScopeCategories || []),
          ]}
          onSelectScope={onSelectScope}
          selectedScopes={selectedScopes}
          onSelectCategory={onSelectCategory}
          canGrantSensitiveScopes={canGrantSensitiveScopes}
        />
      )}
    </Box>
  )
}
