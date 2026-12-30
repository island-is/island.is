import {
  AccordionCard,
  Box,
  Checkbox,
  SkeletonLoader,
  Text,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { ScopesTable } from './ScopesTable/ScopesTable'
import { m } from '../lib/messages'
import { AuthApiScope } from '@island.is/api/schema'
import { AuthScopeCategoriesQuery } from '../screens/ServiceCategories/ServiceCategories.generated'
import { ScopeSelection } from '../context'
import { canSelectScope } from '../hooks/useCanGrantSensitiveScopes'

/** A scope chosen outside any category, e.g. in search or an existing delegation, counts for all of them. */
export const countsForCategory = (scope: ScopeSelection, categoryId: string) =>
  !scope.selectedIn?.length || scope.selectedIn.includes(categoryId)

export const isChosenInCategory = (
  selectedScopes: ScopeSelection[],
  scopes: AuthApiScope[],
  categoryId: string,
) =>
  selectedScopes.some(
    (s) =>
      countsForCategory(s, categoryId) &&
      scopes.some((scope) => scope.name === s.name),
  )

/** Ticked only for scopes chosen in this category; one chosen in another category makes it indeterminate. */
export const categoryState = (
  selectedScopes: ScopeSelection[],
  scopes: AuthApiScope[],
  categoryId: string,
  canGrantSensitiveScopes?: boolean,
): 'checked' | 'indeterminate' | 'none' => {
  const counted = new Set(
    selectedScopes
      .filter((s) => countsForCategory(s, categoryId))
      .map((s) => s.name),
  )
  const selected = new Set(selectedScopes.map((s) => s.name))
  const selectable = scopes.filter((s) =>
    canSelectScope(s, canGrantSensitiveScopes ?? false),
  )
  if (selectable.length > 0 && selectable.every((s) => counted.has(s.name))) {
    return 'checked'
  }
  return scopes.some((s) => selected.has(s.name)) ? 'indeterminate' : 'none'
}

export const ScopesCategoriesList = ({
  loading,
  error,
  categories,
  onSelectScope,
  selectedScopes,
  onSelectCategory,
  canGrantSensitiveScopes,
}: {
  loading: boolean
  error: boolean
  categories: AuthScopeCategoriesQuery['authScopeCategories']
  onSelectScope?: (scope: AuthApiScope, categoryId?: string) => void
  selectedScopes?: ScopeSelection[]
  onSelectCategory?: (scopes: AuthApiScope[], categoryId: string) => void
  canGrantSensitiveScopes?: boolean
}) => {
  const { formatMessage } = useLocale()
  return loading ? (
    <Box width="full">
      <SkeletonLoader space={1} height={145} repeat={8} borderRadius="large" />
    </Box>
  ) : (
    !error && categories.length > 0 && (
      <Box display="flex" flexDirection="column" rowGap={2}>
        {categories.map((cat) => {
          const state = categoryState(
            selectedScopes ?? [],
            cat.scopes as AuthApiScope[],
            cat.id,
            canGrantSensitiveScopes,
          )
          const canToggle =
            cat.scopes.some((s) =>
              canSelectScope(
                s as AuthApiScope,
                canGrantSensitiveScopes ?? false,
              ),
            ) ||
            isChosenInCategory(
              selectedScopes ?? [],
              cat.scopes as AuthApiScope[],
              cat.id,
            )

          return (
            <AccordionCard
              key={cat.id}
              id={cat.id}
              label={
                <Box display="flex" alignItems="center" zIndex={10}>
                  <Box onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      name={`mobile-category-${cat.id}`}
                      checked={state === 'checked'}
                      indeterminate={state === 'indeterminate'}
                      disabled={!canToggle}
                      onChange={() =>
                        onSelectCategory?.(cat.scopes as AuthApiScope[], cat.id)
                      }
                    />
                  </Box>
                  <Text variant="h4">{cat.title}</Text>
                </Box>
              }
              iconVariant="default"
              visibleContent={cat.description}
              startExpanded={
                !!selectedScopes?.some((s) =>
                  cat.scopes.some((cs) => cs.name === s.name),
                )
              }
            >
              <Box paddingY={[0, 0, 3]}>
                {cat.scopes.length === 0 ? (
                  <Text variant="small" color="dark300">
                    {formatMessage(m.noScopesInCategory)}
                  </Text>
                ) : (
                  <ScopesTable
                    scopes={cat.scopes as AuthApiScope[]}
                    showCheckbox
                    onSelectScope={(scope) => onSelectScope?.(scope, cat.id)}
                    canGrantSensitiveScopes={canGrantSensitiveScopes}
                  />
                )}
              </Box>
            </AccordionCard>
          )
        })}
      </Box>
    )
  )
}

export default ScopesCategoriesList
