import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertMessage,
  Box,
  Text,
  Table as T,
  Tag,
  Button,
  SkeletonLoader,
  Input,
  Pagination,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { m } from '../../lib/messages'
import { buildSharedNamespaceTranslationPath } from '../../lib/paths'
import {
  useGetApplicationSharedNamespaceListQuery,
  useGetApplicationTemplateListQuery,
} from '../../queries/translations.generated'
import {
  getTranslationSaveErrorDetail,
  isTranslationAccessForbiddenError,
} from '../../utils/translationWorkspaceErrors'

const PAGE_SIZE = 20

const Translations = () => {
  const { formatMessage } = useLocale()
  const navigate = useNavigate()
  const [searchValue, setSearchValue] = useState('')
  const [page, setPage] = useState(1)

  const { data, loading, error } = useGetApplicationTemplateListQuery({
    ssr: false,
  })

  const {
    data: sharedData,
    loading: sharedLoading,
    error: sharedError,
  } = useGetApplicationSharedNamespaceListQuery({
    ssr: false,
  })

  const templates = data?.applicationTemplateList ?? []
  const sharedNamespaces = sharedData?.applicationSharedNamespaceList ?? []

  const filtered = templates.filter((template) => {
    const search = searchValue.toLowerCase()
    return (
      template.name.toLowerCase().includes(search) ||
      template.slug.toLowerCase().includes(search) ||
      template.typeId.toLowerCase().includes(search)
    )
  })

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  if (loading || sharedLoading) {
    return (
      <Box marginTop={3}>
        <SkeletonLoader height={48} repeat={6} space={2} />
      </Box>
    )
  }

  if (error) {
    const detail = getTranslationSaveErrorDetail(error)
    const isForbidden = isTranslationAccessForbiddenError(error)
    return (
      <Box marginTop={3}>
        <Text color="red600">
          {isForbidden
            ? formatMessage(m.translationsAccessForbidden)
            : detail || error.message}
        </Text>
      </Box>
    )
  }

  return (
    <Box>
      <Box
        display="flex"
        justifyContent="spaceBetween"
        alignItems="center"
        marginTop={3}
        marginBottom={3}
      >
        <Text variant="h3" as="h1">
          {formatMessage(m.translations)}
        </Text>
      </Box>

      {sharedError && (
        <Box marginBottom={5}>
          <AlertMessage
            type="warning"
            message={formatMessage(m.sharedTranslationSpacesLoadFailed)}
          />
        </Box>
      )}

      {sharedNamespaces.length > 0 && (
        <Box marginBottom={5}>
          <Text variant="h4" as="h2" marginBottom={1}>
            {formatMessage(m.sharedTranslationSpaces)}
          </Text>
          <Text marginBottom={3}>
            {formatMessage(m.sharedTranslationSpacesDescription)}
          </Text>

          <T.Table>
            <T.Head>
              <T.Row>
                <T.HeadData>
                  <Text variant="small" fontWeight="semiBold">
                    {formatMessage(m.sharedTranslationNamespace)}
                  </Text>
                </T.HeadData>
                <T.HeadData>
                  <Text variant="small" fontWeight="semiBold">
                    {formatMessage(m.sharedTranslationUsedBy)}
                  </Text>
                </T.HeadData>
                <T.HeadData />
              </T.Row>
            </T.Head>
            <T.Body>
              {sharedNamespaces.map((entry) => (
                <T.Row key={entry.namespace}>
                  <T.Data>
                    <Text variant="small">{entry.namespace}</Text>
                  </T.Data>
                  <T.Data>
                    <Text variant="small">
                      {entry.usedByCount > 0
                        ? formatMessage(m.translationsUsedByCount, {
                            count: entry.usedByCount,
                          })
                        : formatMessage(m.translationsUsedByAllApplications)}
                    </Text>
                  </T.Data>
                  <T.Data>
                    <Button
                      variant="text"
                      size="small"
                      icon="arrowForward"
                      onClick={() =>
                        navigate(
                          buildSharedNamespaceTranslationPath(entry.namespace),
                        )
                      }
                    >
                      {formatMessage(m.translationOpen)}
                    </Button>
                  </T.Data>
                </T.Row>
              ))}
            </T.Body>
          </T.Table>
        </Box>
      )}

      {sharedNamespaces.length > 0 && (
        <Text variant="h4" as="h2" marginBottom={3}>
          {formatMessage(m.applicationSystemApplications)}
        </Text>
      )}

      <Box marginBottom={3}>
        <Input
          name="search-translations"
          placeholder={formatMessage(m.searchStrPlaceholder)}
          size="sm"
          value={searchValue}
          onChange={(e) => {
            setSearchValue(e.target.value)
            setPage(1)
          }}
        />
      </Box>

      <T.Table>
        <T.Head>
          <T.Row>
            <T.HeadData>
              <Text variant="small" fontWeight="semiBold">
                {formatMessage(m.applicationType)}
              </Text>
            </T.HeadData>
            <T.HeadData>
              <Text variant="small" fontWeight="semiBold">
                {formatMessage(m.translationsSlugColumn)}
              </Text>
            </T.HeadData>
            <T.HeadData>
              <Text variant="small" fontWeight="semiBold">
                {formatMessage(m.sharedTranslationNamespace)}
              </Text>
            </T.HeadData>
            <T.HeadData />
          </T.Row>
        </T.Head>
        <T.Body>
          {pageItems.map((template) => (
            <T.Row key={template.typeId}>
              <T.Data>
                <Text variant="small">{template.name}</Text>
              </T.Data>
              <T.Data>
                <Text variant="small">{template.slug}</Text>
              </T.Data>
              <T.Data>
                <Box display="flex" flexWrap="wrap" columnGap={1} rowGap={1}>
                  {template.translationNamespaces.map((ns) => (
                    <Tag key={ns} variant="blue" outlined>
                      {ns}
                    </Tag>
                  ))}
                </Box>
              </T.Data>
              <T.Data>
                <Button
                  variant="text"
                  size="small"
                  icon="arrowForward"
                  onClick={() =>
                    navigate(`/umsoknakerfi/thydingar/${template.typeId}`)
                  }
                >
                  {formatMessage(m.translationOpen)}
                </Button>
              </T.Data>
            </T.Row>
          ))}
        </T.Body>
      </T.Table>

      {filtered.length === 0 && (
        <Box marginTop={3}>
          <Text>{formatMessage(m.notFound)}</Text>
        </Box>
      )}

      {totalPages > 1 && (
        <Box marginTop={3} display="flex" justifyContent="center">
          <Pagination
            page={page}
            totalPages={totalPages}
            renderLink={(p, className, children) => (
              <button className={className} onClick={() => setPage(p)}>
                {children}
              </button>
            )}
          />
        </Box>
      )}
    </Box>
  )
}

export default Translations
