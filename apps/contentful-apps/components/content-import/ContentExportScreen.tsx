import { useCallback, useEffect, useState } from 'react'
import { ContentTypeProps, EntryProps } from 'contentful-management'
import { PageExtensionSDK } from '@contentful/app-sdk'
import { Button, Flex, Radio, Spinner } from '@contentful/f36-components'
import { DownloadIcon } from '@contentful/f36-icons'
import { useCMA, useSDK } from '@contentful/react-apps-toolkit'

import { GridContainer } from '@island.is/island-ui/core'
import { orderParentSubpageChildren, sortAlpha } from '@island.is/shared/utils'

import { ValueSelect } from '../../components/content-import'
import { downloadCsv } from '../../components/content-import/utils'
import { DEFAULT_LOCALE } from '../../constants'

const CSV_DELIMITER = ';'

const encodeCsvField = (value: string) => {
  if (!value) return ''
  if (
    value.includes(CSV_DELIMITER) ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r')
  ) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export const ContentExportScreen = () => {
  const cma = useCMA()
  const sdk = useSDK<PageExtensionSDK>()

  const [state, setState] = useState<{
    contentTypes: {
      label: string
      value: string
      contentType: ContentTypeProps
    }[]
    selectedContentTypeId: string
    isExporting: boolean
    tags: { label: string; value: string }[]
    selectedTagId: string | null
    exportType: 'contentType' | 'pages' | 'assets'
    orgSlug: string | null
    orgSlugEn: string | null
    orgSlugLoading: boolean
    orgEntry: {
      id: string
      title: string
      updatedAt: string
      publishedAt: string
      createdAt: string
    } | null
  }>({
    contentTypes: [],
    selectedContentTypeId: '',
    isExporting: false,
    tags: [],
    selectedTagId: '',
    exportType: 'contentType',
    orgSlug: null,
    orgSlugEn: null,
    orgSlugLoading: false,
    orgEntry: null,
  })

  useEffect(() => {
    const fetchTags = async () => {
      const response = await cma.tag.getMany({
        query: {
          limit: 1000,
          'name[match]': 'owner-',
        },
      })
      setState((prev) => ({
        ...prev,
        tags: response.items
          .map((item) => ({
            label: item.name,
            value: item.sys.id,
          }))
          .sort(sortAlpha('label')),
      }))
    }
    const fetchContentTypes = async () => {
      const response = await cma.contentType.getMany({
        query: {
          limit: 1000,
        },
      })
      setState((prev) => ({
        ...prev,
        contentTypes: response.items
          .map((item) => ({
            label: item.name,
            value: item.sys.id,
            contentType: item,
          }))
          .sort(sortAlpha('label')),
      }))
    }
    fetchContentTypes()
    fetchTags()
  }, [cma])

  useEffect(() => {
    if (!state.selectedTagId || state.exportType !== 'pages') return
    const fetchOrgSlugs = async () => {
      setState((prev) => ({
        ...prev,
        orgSlug: null,
        orgSlugEn: null,
        orgSlugLoading: true,
      }))
      try {
        const response = await cma.entry.getMany({
          query: {
            content_type: 'organizationPage',
            'metadata.tags.sys.id[in]': state.selectedTagId,
            limit: 1,
          },
        })
        const org = response?.items?.[0]
        setState((prev) => ({
          ...prev,
          orgSlug: org?.fields?.slug?.[DEFAULT_LOCALE] ?? null,
          orgSlugEn: org?.fields?.slug?.['en'] ?? null,
          orgSlugLoading: false,
          orgEntry: org
            ? {
                id: org.sys.id,
                title: org.fields.title?.[DEFAULT_LOCALE] ?? '',
                updatedAt: org.sys.updatedAt,
                publishedAt: org.sys.publishedAt ?? '',
                createdAt: org.sys.createdAt,
              }
            : null,
        }))
      } catch {
        setState((prev) => ({ ...prev, orgSlugLoading: false }))
      }
    }
    fetchOrgSlugs()
  }, [cma.entry, state.selectedTagId, state.exportType])

  const exportContentTypeEntries = useCallback(async () => {
    const contentTypeId = state.selectedContentTypeId
    const entries = []
    let skip = 0
    let total = Infinity
    const chunkSize = 100
    while (skip < total) {
      const response = await cma.entry.getMany({
        query: {
          content_type: contentTypeId,
          limit: chunkSize,
          skip,
          'sys.archivedAt[exists]': false,
        },
      })
      total = response.total
      skip += chunkSize
      entries.push(...response.items)
    }

    const foundContentType = state.contentTypes.find(
      (type) => type.value === contentTypeId,
    )
    if (!foundContentType) throw new Error('Content type not found')

    const contentTypeFields = foundContentType.contentType.fields.filter(
      (field) => field.type !== 'RichText',
    )

    const csvHeader: string[] = [
      'Contentful URL',
      'Contentful Status',
      'Contentful Tags',
    ]

    for (const field of contentTypeFields) {
      csvHeader.push(`${field.name} (${sdk.locales.default})`)
      if (field.localized)
        for (const locale of sdk.locales.available)
          if (locale !== sdk.locales.default)
            csvHeader.push(`${field.name} (${locale})`)
    }

    csvHeader.push('Contentful Created At')
    csvHeader.push('Contentful Updated At')
    csvHeader.push('Contentful Published At')
    csvHeader.push('Contentful ID')

    const csvBody: string[] = []

    for (const entry of entries) {
      const row: string[] = []
      row.push(
        `https://app.contentful.com/spaces/${sdk.ids.space}/environments/${sdk.ids.environment}/entries/${entry.sys.id}`,
      )
      let entryStatus = 'Draft'
      if (entry.sys.updatedAt > entry.sys.publishedAt) entryStatus = 'Changed'
      else if (entry.sys.publishedAt) entryStatus = 'Published'
      row.push(entryStatus)

      row.push(entry.metadata.tags.map((tag) => tag.sys.id).join(','))

      for (const field of contentTypeFields) {
        const value = entry.fields[field.id]?.[sdk.locales.default]
        row.push(JSON.stringify(value ?? ''))
        if (field.localized)
          for (const locale of sdk.locales.available)
            if (locale !== sdk.locales.default) {
              const value = entry.fields[field.id]?.[locale]
              row.push(JSON.stringify(value ?? ''))
            }
      }
      row.push(entry.sys.createdAt ?? '')
      row.push(entry.sys.updatedAt ?? '')
      row.push(entry.sys.publishedAt ?? '')
      row.push(entry.sys.id)
      csvBody.push(row.join(CSV_DELIMITER))
    }

    const csvContent = `${csvHeader.join(CSV_DELIMITER)}\n${csvBody.join('\n')}`

    const filename = `${contentTypeId}-${new Date().toISOString()}.csv`
    downloadCsv(csvContent, filename)
  }, [
    cma.entry,
    sdk.ids.environment,
    sdk.ids.space,
    sdk.locales.available,
    sdk.locales.default,
    state.contentTypes,
    state.selectedContentTypeId,
  ])

  const exportAssets = useCallback(async () => {
    const tagId = state.selectedTagId
    const assets = []
    let skip = 0
    let total = Infinity
    const chunkSize = 100
    while (skip < total) {
      const response = await cma.asset.getMany({
        query: {
          'metadata.tags.sys.id[in]': tagId,
          limit: chunkSize,
          skip,
          'sys.archivedAt[exists]': false,
        },
      })
      total = response.total
      skip += chunkSize
      assets.push(...response.items)
    }

    const locales = [
      sdk.locales.default,
      ...sdk.locales.available.filter(
        (locale) => locale !== sdk.locales.default,
      ),
    ]

    const csvHeader: string[] = [
      'Contentful URL',
      'Contentful Status',
      'Contentful Tags',
    ]

    for (const locale of locales) {
      csvHeader.push(`Title (${locale})`)
      csvHeader.push(`Description (${locale})`)
      csvHeader.push(`File name (${locale})`)
      csvHeader.push(`File URL (${locale})`)
      csvHeader.push(`File type (${locale})`)
      csvHeader.push(`File size in bytes (${locale})`)
    }

    csvHeader.push('Contentful Created At')
    csvHeader.push('Contentful Updated At')
    csvHeader.push('Contentful Published At')
    csvHeader.push('Contentful ID')

    const csvBody: string[] = []

    for (const asset of assets) {
      const row: string[] = []
      row.push(
        `https://app.contentful.com/spaces/${sdk.ids.space}/environments/${sdk.ids.environment}/assets/${asset.sys.id}`,
      )
      let assetStatus = 'Draft'
      if (asset.sys.updatedAt > asset.sys.publishedAt) assetStatus = 'Changed'
      else if (asset.sys.publishedAt) assetStatus = 'Published'
      row.push(assetStatus)

      row.push(asset.metadata?.tags?.map((tag) => tag.sys.id).join(',') ?? '')

      for (const locale of locales) {
        const file = asset.fields.file?.[locale]
        // Contentful returns protocol relative urls
        const fileUrl = file?.url
          ? file.url.startsWith('//')
            ? `https:${file.url}`
            : file.url
          : ''
        row.push(encodeCsvField(asset.fields.title?.[locale] ?? ''))
        row.push(encodeCsvField(asset.fields.description?.[locale] ?? ''))
        row.push(encodeCsvField(file?.fileName ?? ''))
        row.push(fileUrl)
        row.push(file?.contentType ?? '')
        row.push(String(file?.details?.size ?? ''))
      }

      row.push(asset.sys.createdAt ?? '')
      row.push(asset.sys.updatedAt ?? '')
      row.push(asset.sys.publishedAt ?? '')
      row.push(asset.sys.id)
      csvBody.push(row.join(CSV_DELIMITER))
    }

    const csvContent = `${csvHeader.join(CSV_DELIMITER)}\n${csvBody.join('\n')}`

    const filename = `assets-${tagId}-${
      new Date().toISOString().split('.')[0]
    }.csv`
    downloadCsv(csvContent, filename)
  }, [
    cma.asset,
    sdk.ids.environment,
    sdk.ids.space,
    sdk.locales.available,
    sdk.locales.default,
    state.selectedTagId,
  ])

  const exportPageEntries = useCallback(async () => {
    const csvHeader = [
      'Type',
      'Title',
      'Contentful URL',
      'Web URL (is-IS)',
      'Web URL (en)',
      'Contentful Updated At',
      'Contentful Published At',
      'Contentful Created At',
    ]
    const csvBody: string[] = []

    const tagId = state.selectedTagId
    const orgSlug = state.orgSlug
    const orgSlugEn = state.orgSlugEn
    const orgEntry = state.orgEntry
    const chunkSize = 100

    const contentfulUrl = (entryId: string) =>
      `https://app.contentful.com/spaces/${sdk.ids.space}/environments/${sdk.ids.environment}/entries/${entryId}`

    const addRow = (
      type: string,
      title: string,
      entryId: string,
      webUrl: string,
      webUrlEn: string,
      updatedAt: string,
      publishedAt: string,
      createdAt: string,
    ) => {
      csvBody.push(
        [
          type,
          title,
          contentfulUrl(entryId),
          webUrl,
          webUrlEn,
          updatedAt,
          publishedAt,
          createdAt,
        ].join(CSV_DELIMITER),
      )
    }

    // Organization page
    if (orgEntry) {
      addRow(
        'Organization Page',
        orgEntry.title,
        orgEntry.id,
        orgSlug ? `https://island.is/s/${orgSlug}` : '',
        orgSlugEn ? `https://island.is/en/o/${orgSlugEn}` : '',
        orgEntry.updatedAt,
        orgEntry.publishedAt,
        orgEntry.createdAt,
      )
    }

    // Articles
    let skip = 0
    let total = Infinity
    while (skip < total) {
      const response = await cma.entry.getMany({
        query: {
          content_type: 'article',
          'sys.publishedAt[exists]': true,
          'metadata.tags.sys.id[in]': tagId,
          limit: chunkSize,
          skip,
        },
      })
      total = response.total
      skip += chunkSize

      for (const entry of response.items) {
        const slug = entry.fields.slug?.[DEFAULT_LOCALE]
        const slugEn = entry.fields.slug?.['en']

        addRow(
          'Article',
          entry.fields.title?.[DEFAULT_LOCALE] ?? '',
          entry.sys.id,
          slug ? `https://island.is/${slug}` : '',
          slugEn ? `https://island.is/en/${slugEn}` : '',
          entry.sys.updatedAt,
          entry.sys.publishedAt,
          entry.sys.createdAt,
        )

        const subArticleRefs: { sys: { id: string } }[] =
          entry.fields.subArticles?.[DEFAULT_LOCALE] ?? []
        if (!subArticleRefs.length) continue

        for (const subArticleRef of subArticleRefs) {
          const subArticle = await cma.entry.get({
            entryId: subArticleRef.sys.id,
          })
          if (
            !subArticle?.fields?.title?.[DEFAULT_LOCALE] ||
            !subArticle.sys.publishedAt
          )
            continue

          const subArticleSlug =
            subArticle.fields.url?.[DEFAULT_LOCALE]?.split('/').pop()
          const subArticleSlugEn = subArticle.fields.url?.['en']
            ?.split('/')
            .pop()

          addRow(
            'Baby Article',
            subArticle.fields.title[DEFAULT_LOCALE] ?? '',
            subArticle.sys.id,
            slug && subArticleSlug
              ? `https://island.is/${slug}/${subArticleSlug}`
              : '',
            slugEn && subArticleSlugEn
              ? `https://island.is/en/${slugEn}/${subArticleSlugEn}`
              : '',
            subArticle.sys.updatedAt,
            subArticle.sys.publishedAt,
            subArticle.sys.createdAt,
          )
        }
      }
    }

    if (orgSlug) {
      // Organization subpages that aren't under a published parent subpage
      skip = 0
      total = Infinity
      while (skip < total) {
        const response = await cma.entry.getMany({
          query: {
            content_type: 'organizationSubpage',
            'sys.publishedAt[exists]': true,
            'metadata.tags.sys.id[in]': tagId,
            limit: chunkSize,
            skip,
          },
        })
        total = response.total
        skip += chunkSize

        const parentIds = Array.from(
          new Set(
            response.items
              .map(
                (entry) =>
                  entry.fields.organizationParentSubpage?.[DEFAULT_LOCALE]?.sys
                    ?.id,
              )
              .filter(Boolean),
          ),
        )
        const publishedParentIds = new Set(
          parentIds.length > 0
            ? (
                await cma.entry.getMany({
                  query: {
                    content_type: 'organizationParentSubpage',
                    'sys.id[in]': parentIds.join(','),
                    'sys.publishedAt[exists]': true,
                    select: 'sys',
                    limit: 1000,
                  },
                })
              ).items.map((parent) => parent.sys.id)
            : [],
        )

        for (const entry of response.items) {
          // Subpages of a published parent subpage are exported under the parent below
          if (
            publishedParentIds.has(
              entry.fields.organizationParentSubpage?.[DEFAULT_LOCALE]?.sys?.id,
            )
          )
            continue

          const subpageSlug = entry.fields.slug?.[DEFAULT_LOCALE]
          const subpageSlugEn = entry.fields.slug?.['en']

          addRow(
            'Organization Subpage',
            entry.fields.title?.[DEFAULT_LOCALE] ?? '',
            entry.sys.id,
            subpageSlug ? `https://island.is/s/${orgSlug}/${subpageSlug}` : '',
            orgSlugEn && subpageSlugEn
              ? `https://island.is/en/o/${orgSlugEn}/${subpageSlugEn}`
              : '',
            entry.sys.updatedAt,
            entry.sys.publishedAt,
            entry.sys.createdAt,
          )
        }
      }

      // Organization parent subpages with their children
      skip = 0
      total = Infinity
      while (skip < total) {
        const response = await cma.entry.getMany({
          query: {
            content_type: 'organizationParentSubpage',
            'sys.publishedAt[exists]': true,
            'metadata.tags.sys.id[in]': tagId,
            limit: chunkSize,
            skip,
          },
        })
        total = response.total
        skip += chunkSize

        for (const parent of response.items) {
          const parentSlug = parent.fields.slug?.[DEFAULT_LOCALE]
          const parentSlugEn = parent.fields.slug?.['en']
          if (!parentSlug && !parentSlugEn) continue

          // A subpage belongs to the parent subpage its organizationParentSubpage
          // field points to, the parent's pages field only decides the order
          const children: EntryProps[] = []
          let childTotal = Infinity
          while (children.length < childTotal) {
            const subpageResponse = await cma.entry.getMany({
              query: {
                content_type: 'organizationSubpage',
                'fields.organizationParentSubpage.sys.id': parent.sys.id,
                'sys.publishedAt[exists]': true,
                limit: 1000,
                skip: children.length,
              },
            })
            children.push(...subpageResponse.items)
            childTotal = subpageResponse.total
            if (subpageResponse.items.length === 0) break
          }
          // Subpages of another organization page aren't shown under this parent
          const parentOrganizationPageId =
            parent.fields.organizationPage?.[DEFAULT_LOCALE]?.sys?.id
          const subpages = orderParentSubpageChildren(
            parent.fields.pages?.[DEFAULT_LOCALE],
            children.filter(
              (subpage) =>
                subpage.fields.organizationPage?.[DEFAULT_LOCALE]?.sys?.id ===
                parentOrganizationPageId,
            ),
          )
          for (const subpage of subpages) {
            const subpageSlug = subpage.fields.slug?.[DEFAULT_LOCALE]
            const subpageSlugEn = subpage.fields.slug?.['en']

            addRow(
              'Organization Subpage',
              subpage.fields.title?.[DEFAULT_LOCALE] ?? '',
              subpage.sys.id,
              parentSlug && subpageSlug
                ? `https://island.is/s/${orgSlug}/${parentSlug}/${subpageSlug}`
                : '',
              orgSlugEn && parentSlugEn && subpageSlugEn
                ? `https://island.is/en/o/${orgSlugEn}/${parentSlugEn}/${subpageSlugEn}`
                : '',
              subpage.sys.updatedAt,
              subpage.sys.publishedAt,
              subpage.sys.createdAt,
            )
          }
        }
      }
    }

    const csvContent = `${csvHeader.join(CSV_DELIMITER)}\n${csvBody.join('\n')}`
    const filename = `${tagId}-${new Date().toISOString().split('.')[0]}.csv`
    downloadCsv(csvContent, filename)
  }, [
    cma.entry,
    sdk.ids.environment,
    sdk.ids.space,
    state.selectedTagId,
    state.orgSlug,
    state.orgSlugEn,
    state.orgEntry,
  ])

  const exportContent = useCallback(async () => {
    setState((prev) => ({ ...prev, isExporting: true }))
    try {
      if (state.exportType === 'contentType') await exportContentTypeEntries()
      else if (state.exportType === 'assets') await exportAssets()
      else await exportPageEntries()
    } catch (error) {
      console.error(error)
      sdk.notifier.error('Error exporting content')
    } finally {
      setState((prev) => ({ ...prev, isExporting: false }))
    }
  }, [
    exportContentTypeEntries,
    exportPageEntries,
    exportAssets,
    state.exportType,
    sdk.notifier,
  ])

  if (state.contentTypes.length === 0)
    return (
      <GridContainer>
        <Spinner />
      </GridContainer>
    )

  const canExport =
    !state.isExporting &&
    (state.exportType === 'contentType'
      ? Boolean(state.selectedContentTypeId)
      : state.exportType === 'assets'
      ? Boolean(state.selectedTagId)
      : Boolean(state.selectedTagId) && !state.orgSlugLoading)

  return (
    <GridContainer>
      <Flex gap="16px" flexWrap="wrap" marginBottom="spacingM">
        <Radio
          value="contentType"
          isChecked={state.exportType === 'contentType'}
          onChange={() =>
            setState((prev) => ({ ...prev, exportType: 'contentType' }))
          }
        >
          Export all entries of content type
        </Radio>
        <Radio
          value="pages"
          isChecked={state.exportType === 'pages'}
          onChange={() =>
            setState((prev) => ({ ...prev, exportType: 'pages' }))
          }
        >
          Export published page entries with specific tag
        </Radio>
        <Radio
          value="assets"
          isChecked={state.exportType === 'assets'}
          onChange={() =>
            setState((prev) => ({ ...prev, exportType: 'assets' }))
          }
        >
          Export assets with specific tag
        </Radio>
      </Flex>
      {state.exportType === 'contentType' && (
        <Flex gap="16px" flexWrap="wrap">
          <ValueSelect
            disabled={state.isExporting}
            selectedValue={state.selectedContentTypeId}
            setSelectedValue={(value) =>
              setState((prev) => ({ ...prev, selectedContentTypeId: value }))
            }
            options={state.contentTypes}
            label="Content type"
            placeholder="Select a content type"
            id="contentTypeExportSelect"
            name="contentTypeExportSelect"
          />
        </Flex>
      )}
      {state.exportType !== 'contentType' && (
        <Flex gap="16px" flexDirection="column" marginBottom="spacingM">
          <ValueSelect
            id="tagExportSelect"
            name="tagExportSelect"
            disabled={state.isExporting}
            selectedValue={state.selectedTagId}
            setSelectedValue={(value) =>
              setState((prev) => ({
                ...prev,
                selectedTagId: value,
                orgSlug: null,
                orgSlugEn: null,
                orgEntry: null,
              }))
            }
            options={state.tags}
            label="Owner tag"
            placeholder="Select a tag"
          />
          {state.selectedTagId && state.exportType === 'pages' && (
            <Flex gap="8px" flexDirection="column">
              <span>
                Organization page slug ({DEFAULT_LOCALE}):{' '}
                <strong>{state.orgSlug ?? 'not found'}</strong>
              </span>
              <span>
                Organization page slug (en):{' '}
                <strong>{state.orgSlugEn ?? 'not found'}</strong>
              </span>
            </Flex>
          )}
        </Flex>
      )}
      <Button
        variant="primary"
        onClick={exportContent}
        isDisabled={!canExport}
        endIcon={state.isExporting ? <Spinner /> : <DownloadIcon />}
      >
        Export
      </Button>
    </GridContainer>
  )
}
