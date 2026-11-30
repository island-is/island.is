import { useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useDebounce } from 'react-use'

import { LocaleEnum } from '@island.is/api/schema'
import {
  Box,
  GridColumn,
  GridRow,
  Input,
  Stack,
  VisuallyHidden,
} from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  CardLoader,
  IntroWrapper,
  LinkButton,
  m,
  PdfModal,
  SYSLUMENN_SLUG,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'

import { EstateDocumentCard } from '../../components/EstateDocumentCard/EstateDocumentCard'
import { estatesMessages as em } from '../../lib/messages'
import { useEstateFilesQuery } from './EstateFiles.generated'

export const EstateFiles = () => {
  useNamespaces('sp.estates')
  const { formatMessage, lang } = useLocale()
  const { id } = useParams<{ id: string }>()
  const [search, setSearch] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const [activePdf, setActivePdf] = useState<{
    url: string
    title?: string
  } | null>(null)
  const searchTouched = useRef(false)

  const { data, loading, error } = useEstateFilesQuery({
    variables: {
      input: {
        caseId: id ?? '',
        locale: lang === 'en' ? LocaleEnum.En : LocaleEnum.Is,
      },
    },
    skip: !id,
  })

  const documents = data?.estate?.documents ?? []
  const filtered = documents.filter((d) =>
    search ? d.name?.toLowerCase().includes(search.toLowerCase()) : true,
  )

  useDebounce(
    () => {
      if (searchTouched.current && !loading) {
        setAnnouncement(
          formatMessage(em.resultCount, { count: filtered.length }),
        )
      }
    },
    500,
    [search, filtered.length, loading],
  )

  return (
    <IntroWrapper
      title={m.estatesFiles}
      intro={em.filesIntro}
      serviceProvider={{
        slug: SYSLUMENN_SLUG,
        tooltip: formatMessage(m.estatesTooltip),
      }}
      buttonGroup={{
        actions: [
          <LinkButton
            key="submit"
            to={formatMessage(em.filesButtonUrl)}
            text={formatMessage(em.filesButtonLabel)}
            icon="open"
            variant="utility"
          />,
        ],
      }}
    >
      {/* TODO: add "Opna síu" availability filter once agreed on */}
      <Box marginBottom={2}>
        <GridRow>
          <GridColumn span={['12/12', '6/12', '4/12']}>
            <Input
              icon={{ name: 'search' }}
              backgroundColor="blue"
              size="xs"
              label={formatMessage(m.searchLabel)}
              placeholder={formatMessage(em.searchPlaceholder)}
              value={search}
              onChange={(e) => {
                searchTouched.current = true
                setSearch(e.target.value)
              }}
              name="estate-files-search"
            />
          </GridColumn>
        </GridRow>
      </Box>

      <VisuallyHidden>
        <span role="status">{announcement}</span>
      </VisuallyHidden>

      {loading && (
        <Box width="full">
          <CardLoader />
        </Box>
      )}

      {error && !loading && <Problem error={error} noBorder={false} />}

      {!loading && !error && filtered.length === 0 && (
        <Problem
          type="no_data"
          title={formatMessage(em.noFilesFound)}
          message={formatMessage(m.noDataFoundDetail)}
          imgSrc="./assets/images/movingTruck.svg"
          titleSize="h3"
          noBorder={false}
        />
      )}

      {!loading && !error && filtered.length > 0 && (
        <Stack space={3}>
          {filtered.map((doc, i) => (
            <EstateDocumentCard
              key={doc.islandIsDocumentId ?? i}
              document={doc}
              onView={setActivePdf}
            />
          ))}
        </Stack>
      )}

      <PdfModal
        url={activePdf?.url}
        onClose={() => setActivePdf(null)}
        aria-label={activePdf?.title || formatMessage(m.view)}
        title={activePdf?.title}
      />
    </IntroWrapper>
  )
}

export default EstateFiles
