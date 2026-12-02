import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { EntryProps } from 'contentful-management'
import type { FieldExtensionSDK } from '@contentful/app-sdk'
import {
  Box,
  Button,
  MenuItem,
  Note,
  Spinner,
  Stack,
  Text,
} from '@contentful/f36-components'
import { PlusIcon } from '@contentful/f36-icons'
import { useCMA, useSDK } from '@contentful/react-apps-toolkit'

import { orderParentSubpageChildren } from '@island.is/shared/utils'

import { CustomSortableContext } from '../sortable/CustomSortableContext'
import { SortableEntryCard } from '../sortable/SortableEntryCard'
import {
  type EntryLink,
  getEntryStatus,
  PARENT_SUBPAGE_CONFIG,
  toEntryLink,
} from './config'
import {
  publishParentReference,
  type PublishParentReferenceResult,
} from './publishParentReference'

const REFETCH_DELAY_IN_MS = 2000

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback

/**
 * Field editor for the `pages` field of organization and project parent subpages.
 *
 * A subpage belongs to the parent subpage its own parent reference field points
 * to, so the list shows the subpages that point to this entry. The `pages`
 * field only stores their order.
 */
export const ParentSubpagePagesField = () => {
  const sdk = useSDK<FieldExtensionSDK>()
  const cma = useCMA()

  const config = PARENT_SUBPAGE_CONFIG[sdk.contentType.sys.id]
  const parentId = sdk.entry.getSys().id
  const defaultLocale = sdk.locales.default

  const [children, setChildren] = useState<EntryProps[] | null>(null)
  const [pages, setPages] = useState<EntryLink[]>(sdk.field.getValue() ?? [])
  const [isBusy, setIsBusy] = useState(false)
  const fetchCounter = useRef(0)

  useEffect(() => {
    sdk.window.startAutoResizer()
    return () => sdk.window.stopAutoResizer()
  }, [sdk.window])

  useEffect(() => {
    return sdk.field.onValueChanged((value) => {
      setPages(value ?? [])
    })
  }, [sdk.field])

  const fetchChildren = useCallback(async () => {
    if (!config) return
    const fetchId = ++fetchCounter.current
    const items: EntryProps[] = []
    let total = Infinity
    try {
      while (items.length < total) {
        const response = await cma.entry.getMany({
          query: {
            content_type: config.childContentTypeId,
            [`fields.${config.parentReferenceFieldId}.sys.id`]: parentId,
            'sys.archivedAt[exists]': false,
            limit: 1000,
            skip: items.length,
          },
        })
        items.push(...response.items)
        total = response.total
        if (response.items.length === 0) break
      }
    } catch (error) {
      sdk.notifier.error(
        getErrorMessage(error, 'Could not fetch the subpages of this page'),
      )
      return
    }
    // Ignore responses that arrive after a newer fetch was started
    if (fetchId === fetchCounter.current) setChildren(items)
  }, [cma.entry, config, parentId, sdk.notifier])

  useEffect(() => {
    fetchChildren()
  }, [fetchChildren])

  const orderedChildren = useMemo(
    () => (children ? orderParentSubpageChildren(pages, children) : []),
    [children, pages],
  )

  const ignoredPageCount = useMemo(() => {
    if (!children) return 0
    const childIds = new Set(children.map((child) => child.sys.id))
    return pages.filter((page) => !childIds.has(page?.sys?.id)).length
  }, [children, pages])

  if (!config) {
    return (
      <Note variant="negative">
        This field editor does not support the {sdk.contentType.sys.id} content
        type
      </Note>
    )
  }

  const pageId: string | undefined =
    sdk.entry.fields[config.pageFieldId]?.getValue()?.sys?.id

  /** Store the order of the children, entries in `pages` that aren't children get dropped */
  const saveOrder = async (childIds: string[]) => {
    const value = childIds.map(toEntryLink)
    setPages(value)
    await sdk.field.setValue(value)
  }

  const openChild = async (childId: string) => {
    await sdk.navigator.openEntry(childId, { slideIn: { waitForClose: true } })
    await fetchChildren()
    // Edits made right before the slide-in closed may not have been saved yet
    setTimeout(fetchChildren, REFETCH_DELAY_IN_MS)
  }

  const getTitle = (entry: EntryProps) =>
    entry.fields.title?.[defaultLocale] ||
    entry.fields.internalTitle?.[defaultLocale] ||
    'Untitled'

  const notifyResult = (result: PublishParentReferenceResult, done: string) => {
    if (result === 'published') {
      sdk.notifier.success(`${done}, the change is live on the website`)
    } else if (result === 'published-reference-only') {
      sdk.notifier.success(
        `${done}, the change is live on the website. The subpage's other unpublished changes are still a draft.`,
      )
    } else if (result === 'not-published') {
      sdk.notifier.success(
        `${done}. The subpage hasn't been published yet, so it shows on the website once it is.`,
      )
    }
  }

  const notifyError = (error: unknown, fallback: string) => {
    sdk.notifier.error(
      `${fallback}: ${getErrorMessage(
        error,
        'you might not have permission to edit or publish it',
      )}`,
    )
  }

  const createChild = async () => {
    setIsBusy(true)
    let child: EntryProps
    try {
      child = await cma.entry.create(
        {
          contentTypeId: config.childContentTypeId,
          spaceId: sdk.ids.space,
          environmentId: sdk.ids.environment,
        },
        {
          fields: {
            [config.parentReferenceFieldId]: {
              [defaultLocale]: toEntryLink(parentId),
            },
            ...(pageId
              ? {
                  [config.pageFieldId]: {
                    [defaultLocale]: toEntryLink(pageId),
                  },
                }
              : {}),
          },
          // Owner roles are tag based, so the subpage gets the same tags as its parent
          metadata: { tags: sdk.entry.getMetadata()?.tags ?? [] },
        },
      )
    } catch (error) {
      sdk.notifier.error(
        getErrorMessage(error, 'Could not create a new subpage'),
      )
      setIsBusy(false)
      return
    }
    setChildren((prev) => [...(prev ?? []), child])
    await saveOrder([
      ...orderedChildren.map((entry) => entry.sys.id),
      child.sys.id,
    ])
    setIsBusy(false)
    await openChild(child.sys.id)
  }

  const linkExistingChild = async () => {
    const selected: EntryProps | null = await sdk.dialogs.selectSingleEntry({
      contentTypes: [config.childContentTypeId],
    })
    if (!selected?.sys?.id) return

    setIsBusy(true)
    try {
      const child = await cma.entry.get({ entryId: selected.sys.id })
      const childPageId =
        child.fields[config.pageFieldId]?.[defaultLocale]?.sys?.id
      if (childPageId !== pageId) {
        sdk.notifier.warning(
          'The subpage belongs to another page, only subpages of the same page can be added',
        )
        return
      }

      const currentParentId =
        child.fields[config.parentReferenceFieldId]?.[defaultLocale]?.sys?.id

      if (currentParentId && currentParentId !== parentId) {
        const currentParent = await cma.entry
          .get({ entryId: currentParentId })
          .catch(() => null)
        const confirmed = await sdk.dialogs.openConfirm({
          title: 'Move subpage',
          message: `"${getTitle(child)}" is a subpage of "${
            currentParent ? getTitle(currentParent) : currentParentId
          }". Do you want to move it here? It moves on the website right away.`,
          confirmLabel: 'Move here',
          cancelLabel: 'Cancel',
        })
        if (!confirmed) return
      }

      const result = await publishParentReference({
        cma,
        entryId: child.sys.id,
        parentReferenceFieldId: config.parentReferenceFieldId,
        parentId,
        locale: defaultLocale,
      })

      await saveOrder([
        ...orderedChildren
          .map((entry) => entry.sys.id)
          .filter((id) => id !== child.sys.id),
        child.sys.id,
      ])
      await fetchChildren()
      notifyResult(result, 'Subpage added')
    } catch (error) {
      notifyError(error, 'Could not add the subpage')
      await fetchChildren()
    } finally {
      setIsBusy(false)
    }
  }

  const removeChild = async (childId: string) => {
    const confirmed = await sdk.dialogs.openConfirm({
      title: 'Remove subpage',
      message:
        'The subpage will no longer belong to this page and becomes a standalone subpage. This takes effect on the website right away.',
      confirmLabel: 'Remove',
      cancelLabel: 'Cancel',
      intent: 'negative',
    })
    if (!confirmed) return

    setIsBusy(true)
    try {
      const child = await cma.entry.get({ entryId: childId })
      // Leave the subpage alone if it was moved to another parent in the meantime
      const result =
        child.fields[config.parentReferenceFieldId]?.[defaultLocale]?.sys
          ?.id === parentId
          ? await publishParentReference({
              cma,
              entryId: childId,
              parentReferenceFieldId: config.parentReferenceFieldId,
              parentId: null,
              locale: defaultLocale,
            })
          : 'unchanged'
      setChildren((prev) =>
        (prev ?? []).filter((entry) => entry.sys.id !== childId),
      )
      await saveOrder(
        orderedChildren
          .map((entry) => entry.sys.id)
          .filter((id) => id !== childId),
      )
      notifyResult(result, 'Subpage removed')
    } catch (error) {
      notifyError(error, 'Could not remove the subpage')
      await fetchChildren()
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <Stack flexDirection="column" alignItems="stretch" spacing="spacingM">
      <Text fontColor="gray700">
        Subpages whose parent is this page. Adding, moving and removing a
        subpage takes effect on the website right away. Drag to change the
        order, which shows on the website when this page is published.
      </Text>

      {ignoredPageCount > 0 && (
        <Note variant="warning">
          {ignoredPageCount === 1
            ? "1 entry in the stored order isn't a subpage of this page, so it's ignored. It's dropped the next time the order changes."
            : `${ignoredPageCount} entries in the stored order aren't subpages of this page, so they're ignored. They're dropped the next time the order changes.`}
        </Note>
      )}

      {children === null ? (
        <Box style={{ display: 'flex', justifyContent: 'center' }}>
          <Spinner />
        </Box>
      ) : orderedChildren.length === 0 ? (
        <Text>No subpages yet</Text>
      ) : (
        <CustomSortableContext
          containerClassName=""
          items={orderedChildren.map((child) => ({ id: child.sys.id }))}
          updateItems={(items) => {
            saveOrder(items.map((item) => item.id))
          }}
          renderItem={({ id }) => {
            const child = orderedChildren.find((entry) => entry.sys.id === id)
            if (!child) return null
            const belongsToAnotherPage =
              child.fields[config.pageFieldId]?.[defaultLocale]?.sys?.id !==
              pageId
            return (
              <Box key={id} marginBottom="spacingS">
                <SortableEntryCard
                  id={id}
                  contentType={config.childContentTypeLabel}
                  title={getTitle(child)}
                  description={
                    belongsToAnotherPage
                      ? 'Belongs to another page and is not shown on the website'
                      : child.fields.slug?.[defaultLocale] ?? ''
                  }
                  status={getEntryStatus(child)}
                  onClick={() => openChild(id)}
                  actions={[
                    <MenuItem key="edit" onClick={() => openChild(id)}>
                      Edit
                    </MenuItem>,
                    <MenuItem
                      key="remove"
                      isDisabled={isBusy}
                      onClick={() => removeChild(id)}
                    >
                      Remove from this page
                    </MenuItem>,
                  ]}
                />
              </Box>
            )
          }}
        />
      )}

      <Stack spacing="spacingS">
        <Button
          startIcon={<PlusIcon />}
          isDisabled={isBusy}
          onClick={createChild}
        >
          Add new subpage
        </Button>
        <Button isDisabled={isBusy} onClick={linkExistingChild}>
          Add existing subpage
        </Button>
      </Stack>
    </Stack>
  )
}
