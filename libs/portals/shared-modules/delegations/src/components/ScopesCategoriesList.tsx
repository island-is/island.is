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

const chosenIn = (
  selectedScopes: ScopeSelection[],
  scopes: { name: string }[],
  categoryId: string,
) =>
  selectedScopes.filter(
    (s) =>
      s.selectedIn?.includes(categoryId) &&
      scopes.some((cs) => cs.name === s.name),
  )

/** Ticked only for scopes chosen in this category, so a shared scope doesn't tick the others. */
export const isCategoryChecked = (
  selectedScopes: ScopeSelection[],
  scopes: { name: string }[],
  categoryId: string,
) =>
  scopes.length > 0 &&
  chosenIn(selectedScopes, scopes, categoryId).length === scopes.length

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
          const isChecked = isCategoryChecked(
            selectedScopes ?? [],
            cat.scopes,
            cat.id,
          )
          const isIndeterminate =
            !isChecked &&
            chosenIn(selectedScopes ?? [], cat.scopes, cat.id).length > 0

          return (
            <AccordionCard
              key={cat.id}
              id={cat.id}
              label={
                <Box display="flex" alignItems="center" zIndex={10}>
                  <Box onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      name={`mobile-category-${cat.id}`}
                      checked={isChecked}
                      indeterminate={isIndeterminate}
                      disabled={cat.scopes.length === 0}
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
