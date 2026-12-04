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
  isNotFoundError,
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
  const [hasLoadFailed, setHasLoadFailed] = useState(false)
  const [isDisabled, setIsDisabled] = useState(sdk.field.getIsDisabled())
  const [childDisplayField, setChildDisplayField] = useState<string>()
  const fetchCounter = useRef(0)

  useEffect(() => {
    return sdk.field.onIsDisabledChanged(setIsDisabled)
  }, [sdk.field])

  // The subpage content type's "Entry title" field, so cards show what Contentful shows
  useEffect(() => {
    if (!config) return
    cma.contentType
      .get({ contentTypeId: config.childContentTypeId })
      .then((contentType) => setChildDisplayField(contentType.displayField))
      .catch(() => setChildDisplayField(undefined))
  }, [cma.contentType, config])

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
      // A list that was already loaded stays visible if a refresh fails
      if (fetchId === fetchCounter.current) setHasLoadFailed(true)
      sdk.notifier.error(
        getErrorMessage(error, 'Could not fetch the subpages of this page'),
      )
      return
    }
    // Ignore responses that arrive after a newer fetch was started
    if (fetchId === fetchCounter.current) {
      setHasLoadFailed(false)
      setChildren(items)
    }
  }, [cma.entry, config, parentId, sdk.notifier])

  useEffect(() => {
    fetchChildren()
  }, [fetchChildren])

  const orderedChildren = useMemo(
    () => (children ? orderParentSubpageChildren(pages, children) : []),
    [children, pages],
  )

  // Changes made after a dialog or request are applied to the latest order,
  // not the one captured when the editor clicked
  const orderedChildIds = useRef<string[]>([])
  orderedChildIds.current = orderedChildren.map((child) => child.sys.id)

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

  // Membership and order can only change once the list has loaded
  const canEdit = !isDisabled && !isBusy && children !== null

  /** Store the order of the children. Entries in `pages` that don't point back to this parent aren't shown and get dropped here */
  const saveOrder = async (getChildIds: (currentIds: string[]) => string[]) => {
    const value = getChildIds(orderedChildIds.current).map(toEntryLink)
    setPages(value)
    try {
      await sdk.field.setValue(value)
      return true
    } catch (error) {
      setPages(sdk.field.getValue() ?? [])
      sdk.notifier.error(
        getErrorMessage(error, 'The order of the subpages could not be saved'),
      )
      return false
    }
  }

  const moveChild = (childId: string, offset: number) =>
    saveOrder((ids) => {
      const index = ids.indexOf(childId)
      const newIndex = index + offset
      if (index < 0 || newIndex < 0 || newIndex >= ids.length) return ids
      const next = [...ids]
      next.splice(index, 1)
      next.splice(newIndex, 0, childId)
      return next
    })

  const openChild = async (childId: string) => {
    await sdk.navigator.openEntry(childId, { slideIn: { waitForClose: true } })
    await fetchChildren()
    // Edits made right before the slide-in closed may not have been saved yet
    setTimeout(fetchChildren, REFETCH_DELAY_IN_MS)
  }

  // The content type's "Entry title" field, the same one Contentful shows for the entry
  const getTitle = (entry: EntryProps) => {
    const displayField =
      entry.sys.contentType?.sys?.id === config.childContentTypeId
        ? childDisplayField
        : sdk.contentType.displayField
    return (
      (displayField && entry.fields[displayField]?.[defaultLocale]) ||
      entry.fields.title?.[defaultLocale] ||
      'Untitled'
    )
  }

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
    } else if (result === 'conflict') {
      sdk.notifier.warning(
        'The subpage was moved to another parent subpage in the meantime, so nothing was changed',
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
    if (!canEdit) return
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
    // The subpage exists even if its place in the order couldn't be saved,
    // it then shows at the bottom and the order can be saved by dragging
    await saveOrder((ids) => [
      ...ids.filter((id) => id !== child.sys.id),
      child.sys.id,
    ])
    setIsBusy(false)
    await openChild(child.sys.id)
  }

  const linkExistingChild = async () => {
    if (!canEdit) return
    const selected: EntryProps | null = await sdk.dialogs.selectSingleEntry({
      contentTypes: [config.childContentTypeId],
    })
    if (!selected?.sys?.id || sdk.field.getIsDisabled()) return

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
        // A deleted parent leaves nothing to move the subpage from
        const currentParent = await cma.entry
          .get({ entryId: currentParentId })
          .catch((error) => {
            if (isNotFoundError(error)) return null
            throw error
          })
        if (currentParent) {
          const confirmed = await sdk.dialogs.openConfirm({
            title: 'Move subpage',
            message: `"${getTitle(child)}" is a subpage of "${getTitle(
              currentParent,
            )}"${
              currentParent.sys.archivedVersion ? ' (archived)' : ''
            }. Do you want to move it here? It moves on the website right away.`,
            confirmLabel: 'Move here',
            cancelLabel: 'Cancel',
          })
          if (!confirmed) return
        }
      }

      const result = await publishParentReference({
        cma,
        entryId: child.sys.id,
        parentReferenceFieldId: config.parentReferenceFieldId,
        parentId,
        locale: defaultLocale,
        pageFieldId: config.pageFieldId,
        // The editor confirmed moving the subpage from the parent it had then
        expectedParentId: currentParentId ?? null,
      })
      if (result === 'conflict') {
        notifyResult(result, 'Subpage added')
        await fetchChildren()
        return
      }

      // A subpage that was already in the list keeps its place
      await saveOrder((ids) =>
        ids.includes(child.sys.id) ? ids : [...ids, child.sys.id],
      )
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
    if (!canEdit) return
    const confirmed = await sdk.dialogs.openConfirm({
      title: 'Remove subpage',
      message:
        'The subpage will no longer belong to this page and becomes a standalone subpage. This takes effect on the website right away.',
      confirmLabel: 'Remove',
      cancelLabel: 'Cancel',
      intent: 'negative',
    })
    if (!confirmed || sdk.field.getIsDisabled()) return

    setIsBusy(true)
    try {
      // Leave the subpage alone if it was moved to another parent in the meantime
      const result = await publishParentReference({
        cma,
        entryId: childId,
        parentReferenceFieldId: config.parentReferenceFieldId,
        parentId: null,
        locale: defaultLocale,
        expectedParentId: parentId,
      })
      if (result === 'conflict') {
        notifyResult(result, 'Subpage removed')
        await fetchChildren()
        return
      }
      // Responses of fetches started before the removal must not bring it back
      fetchCounter.current += 1
      setChildren((prev) =>
        (prev ?? []).filter((entry) => entry.sys.id !== childId),
      )
      await saveOrder((ids) => ids.filter((id) => id !== childId))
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
      {children === null && hasLoadFailed ? (
        <Note variant="negative">
          <Stack
            flexDirection="column"
            alignItems="flex-start"
            spacing="spacingS"
          >
            <Text>The subpages of this page could not be fetched.</Text>
            <Button size="small" onClick={() => fetchChildren()}>
              Try again
            </Button>
          </Stack>
        </Note>
      ) : children === null ? (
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
            if (!canEdit) return
            saveOrder(() => items.map((item) => item.id))
          }}
          renderItem={({ id }) => {
            const index = orderedChildren.findIndex(
              (entry) => entry.sys.id === id,
            )
            const child = orderedChildren[index]
            if (!child) return null
            const belongsToAnotherPage =
              child.fields[config.pageFieldId]?.[defaultLocale]?.sys?.id !==
              pageId
            return (
              <Box key={id} marginBottom="spacingS">
                <SortableEntryCard
                  id={id}
                  isDragDisabled={!canEdit}
                  hideDragHandle={isDisabled}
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
                      key="up"
                      isDisabled={!canEdit || index === 0}
                      onClick={() => moveChild(id, -1)}
                    >
                      Move up
                    </MenuItem>,
                    <MenuItem
                      key="down"
                      isDisabled={
                        !canEdit || index === orderedChildren.length - 1
                      }
                      onClick={() => moveChild(id, 1)}
                    >
                      Move down
                    </MenuItem>,
                    <MenuItem
                      key="remove"
                      isDisabled={!canEdit}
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
          isDisabled={!canEdit}
          onClick={createChild}
        >
          Add new subpage
        </Button>
        <Button isDisabled={!canEdit} onClick={linkExistingChild}>
          Add existing subpage
        </Button>
      </Stack>
    </Stack>
  )
}
