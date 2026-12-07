import { useEffect, useRef, useState } from 'react'
import { useDebounce } from 'react-use'
import { FieldExtensionSDK } from '@contentful/app-sdk'
import { Stack, Text, TextInput } from '@contentful/f36-components'
import { useCMA, useSDK } from '@contentful/react-apps-toolkit'

import { slugify } from '../../utils'

const DEBOUNCE_TIME = 100

const OrganizationSubpageSlugField = () => {
  const sdk = useSDK<FieldExtensionSDK>()
  const cma = useCMA()
  const [value, setValue] = useState(sdk.field?.getValue() ?? '')
  const [isValid, setIsValid] = useState(true)
  const [organizationPageId, setOrganizationPageId] = useState(
    sdk.entry.fields.organizationPage.getValue()?.sys?.id,
  )
  const [parentSubpageId, setParentSubpageId] = useState(
    sdk.entry.fields.organizationParentSubpage.getValue()?.sys?.id,
  )
  const initialTitleChange = useRef(true)
  const [hasEntryBeenPublished, setHasEntryBeenPublished] = useState(
    Boolean(sdk.entry.getSys()?.firstPublishedAt),
  )

  const defaultLocale = sdk.locales.default

  useEffect(() => {
    sdk.entry.onSysChanged((newSys) => {
      setHasEntryBeenPublished(Boolean(newSys?.firstPublishedAt))
    })
  }, [sdk.entry])

  // Update slug field if the title field changes
  useEffect(() => {
    return sdk.entry.fields.title
      .getForLocale(sdk.field.locale)
      .onValueChanged((newTitle) => {
        if (hasEntryBeenPublished) {
          return
        }

        // Callback gets called on initial render, so we  want to ignore that
        if (initialTitleChange.current) {
          initialTitleChange.current = false
          return
        }

        if (newTitle) {
          setValue(slugify(String(newTitle)))
        }
      })
  }, [hasEntryBeenPublished, sdk.entry.fields.title, sdk.field.locale])

  // Store in state what organization page id is being referenced
  useEffect(() => {
    return sdk.entry.fields.organizationPage.onValueChanged((newOrgPage) => {
      setOrganizationPageId(newOrgPage?.sys?.id)
    })
  }, [sdk.entry.fields.organizationPage])

  // Store in state what the above parent subpage id is
  useEffect(() => {
    return sdk.entry.fields.organizationParentSubpage.onValueChanged(
      (newParentSubpage) => {
        setParentSubpageId(newParentSubpage?.sys?.id)
      },
    )
  }, [sdk.entry.fields.organizationParentSubpage])

  useEffect(() => {
    sdk.window.startAutoResizer()
  }, [sdk.window])

  // Subpages are served at /s/<organization>/<slug> unless their parent subpage
  // is published, so subpages whose parent is unpublished, archived or deleted
  // count as well
  const getSubpagesServedAtShortUrl = async (slug: string, entryId: string) => {
    const query = {
      locale: sdk.field.locale,
      content_type: 'organizationSubpage',
      'fields.slug': slug,
      'sys.id[ne]': entryId,
      'sys.archivedVersion[exists]': false,
      'fields.organizationPage.sys.id': organizationPageId,
    }

    const standalone = await cma.entry.getMany({
      query: {
        ...query,
        'fields.organizationParentSubpage[exists]': false,
        limit: 1,
        select: 'sys',
      },
    })
    if (standalone.items.length > 0) return standalone

    // Subpages with a parent reference are served here too unless the parent is published
    const pageSize = 100
    for (let skip = 0; ; skip += pageSize) {
      const { items: subpagesWithParent, total } = await cma.entry.getMany({
        query: {
          ...query,
          'fields.organizationParentSubpage[exists]': true,
          limit: pageSize,
          skip,
          select: 'sys',
        },
      })
      if (subpagesWithParent.length === 0) return { items: [] }

      // The parent reference isn't localized, so it's read without the locale filter
      const { items } = await cma.entry.getMany({
        query: {
          content_type: 'organizationSubpage',
          'sys.id[in]': subpagesWithParent.map((item) => item.sys.id).join(','),
          select: 'sys,fields.organizationParentSubpage',
          limit: pageSize,
        },
      })
      const getParentId = (item: typeof items[number]) =>
        item.fields.organizationParentSubpage?.[defaultLocale]?.sys?.id
      const parentIds = Array.from(
        new Set(items.map(getParentId).filter(Boolean)),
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
                  limit: pageSize,
                },
              })
            ).items.map((parent) => parent.sys.id)
          : [],
      )
      const conflicts = items.filter(
        (item) => !publishedParentIds.has(getParentId(item)),
      )
      if (conflicts.length > 0) return { items: conflicts }
      if (skip + pageSize >= total) return { items: [] }
    }
  }

  // Validate the user input
  useDebounce(
    async () => {
      if (!organizationPageId || !value) {
        setIsValid(true)
        return
      }

      const entryId = sdk.entry.getSys().id

      const [
        siblingPagesUnderSameParentSubpageWithSameSlugResponse,
        subpagesWithSameSlugAndDontBelongToParentSubpageResponse,
        parentSubpagesWithSameSlugResponse,
      ] = await Promise.all([
        parentSubpageId
          ? cma.entry.getMany({
              query: {
                locale: sdk.field.locale,
                content_type: 'organizationSubpage',
                'fields.slug': value,
                'sys.id[ne]': entryId,
                'sys.archivedVersion[exists]': false,
                limit: 1,
                'fields.organizationParentSubpage.sys.id': parentSubpageId,
              },
            })
          : { items: [] },
        getSubpagesServedAtShortUrl(value, entryId),
        cma.entry.getMany({
          query: {
            locale: sdk.field.locale,
            content_type: 'organizationParentSubpage',
            'fields.slug': value,
            'sys.archivedVersion[exists]': false,
            limit: 1,
            'fields.organizationPage.sys.id': organizationPageId,
            'sys.id[ne]': parentSubpageId,
          },
        }),
      ])

      if (
        siblingPagesUnderSameParentSubpageWithSameSlugResponse.items.length > 0
      ) {
        setIsValid(false)
        return
      }

      if (parentSubpagesWithSameSlugResponse.items.length > 0) {
        setIsValid(false)
        return
      }

      if (
        subpagesWithSameSlugAndDontBelongToParentSubpageResponse.items.length >
        0
      ) {
        setIsValid(false)
        return
      }

      setIsValid(true)
    },
    DEBOUNCE_TIME,
    [value, organizationPageId],
  )

  useDebounce(
    () => {
      if (isValid) {
        sdk.field.setValue(value)
      } else {
        sdk.field.setValue(null) // Set to null to prevent entry publish
      }
      sdk.field.setInvalid(!isValid)
    },
    DEBOUNCE_TIME,
    [isValid, value],
  )

  const isInvalid = value.length === 0 || !isValid

  return (
    <Stack spacing="spacingXs" flexDirection="column" alignItems="flex-start">
      <TextInput
        value={value}
        onChange={(ev) => {
          setValue(ev.target.value)
        }}
        isInvalid={isInvalid}
      />
      {value.length === 0 && sdk.field.locale === defaultLocale && (
        <Text fontColor="red400">Invalid slug</Text>
      )}
      {value.length > 0 && isInvalid && (
        <Text fontColor="red400">
          Another page already exists with this slug
        </Text>
      )}
    </Stack>
  )
}

export default OrganizationSubpageSlugField
