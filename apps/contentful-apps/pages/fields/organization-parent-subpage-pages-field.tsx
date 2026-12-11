import { useEffect } from 'react'
import type { EntryProps } from 'contentful-management'
import type { FieldExtensionSDK } from '@contentful/app-sdk'
import {
  CombinedLinkActions,
  MultipleEntryReferenceEditor,
} from '@contentful/field-editor-reference'
import { useCMA, useSDK } from '@contentful/react-apps-toolkit'

import { DEFAULT_LOCALE } from '../../constants'
import {
  getSubpageIdsReferencingParent,
  syncPublishedParentReference,
} from '../../utils/parentSubpageReference'

const OrganizationParentSubpagePagesField = () => {
  const sdk = useSDK<FieldExtensionSDK>()
  const cma = useCMA()

  useEffect(() => {
    let publishedVersion = sdk.entry.getSys().publishedVersion
    // Syncs run one at a time so a later publish always wins over an earlier one
    let syncQueue = Promise.resolve()

    const syncSubpages = async (pageIds: string[]) => {
      const parentId = sdk.entry.getSys().id

      // Subpages removed from the pages list keep their reference in the draft until
      // this page is published, so they can be found here even after the editor was closed
      const referencingIds = await getSubpageIdsReferencingParent(cma, parentId)
      const removedIds = referencingIds.filter((id) => !pageIds.includes(id))

      const results = await Promise.allSettled([
        ...pageIds.map((id) =>
          syncPublishedParentReference(cma, id, parentId, parentId),
        ),
        ...removedIds.map((id) =>
          syncPublishedParentReference(cma, id, parentId, null),
        ),
      ])

      const notLiveTitles: string[] = []
      const failedTitles: string[] = []
      let failedCount = 0

      for (const result of results) {
        if (result.status === 'rejected') failedCount += 1
        else if (result.value.status === 'notLive')
          notLiveTitles.push(result.value.title)
        else if (result.value.status === 'publishFailed')
          failedTitles.push(result.value.title)
      }

      if (notLiveTitles.length > 0) {
        sdk.notifier.warning(
          `These subpages have unpublished changes, so their connection to this page goes live once they are published: ${notLiveTitles.join(
            ', ',
          )}`,
        )
      }
      if (failedTitles.length > 0) {
        sdk.notifier.warning(
          `These subpages could not be published, so their connection to this page isn't live yet: ${failedTitles.join(
            ', ',
          )}`,
        )
      }
      if (failedCount > 0) {
        sdk.notifier.warning(
          `${failedCount} subpage(s) could not be updated. They will be tried again the next time this page is published.`,
        )
      }
    }

    // The subpages' reference to this page is synced when this page gets published,
    // so they don't change on the website before the pages list does
    return sdk.entry.onSysChanged((sys) => {
      if (!sys.publishedVersion || sys.publishedVersion === publishedVersion) {
        return
      }
      publishedVersion = sys.publishedVersion
      // The pages list as it was published, before any later edits
      const pageIds: string[] = (sdk.field.getValue() ?? []).map(
        (page: { sys: { id: string } }) => page.sys.id,
      )
      syncQueue = syncQueue
        .then(() => syncSubpages(pageIds))
        .catch(() => {
          sdk.notifier.warning(
            'Subpages could not be synced. They will be tried again the next time this page is published.',
          )
        })
    })
  }, [cma, sdk.entry, sdk.field, sdk.notifier])

  useEffect(() => {
    const unregister = sdk.field.onValueChanged((items) => {
      if (items?.length > 1) {
        sdk.window.startAutoResizer()
      } else {
        if (!items?.length) {
          sdk.window.stopAutoResizer()
          sdk.window.updateHeight(210)
        } else {
          sdk.window.stopAutoResizer()
          sdk.window.updateHeight(300)
        }
      }
    })

    return () => {
      unregister()
    }
  }, [sdk.field, sdk.window])

  return (
    <MultipleEntryReferenceEditor
      hasCardEditActions={false}
      viewType="link"
      sdk={sdk}
      isInitiallyDisabled={false}
      parameters={{
        instance: {
          showCreateEntityAction: true,
          // Link-existing is enforced by the entry picker (read) and the
          // back-reference update below (update), both scoped by the editor's
          // tag-based role policy. No need to gate the action on space admin.
          showLinkEntityAction: true,
        },
      }}
      renderCustomActions={(props) => (
        <CombinedLinkActions
          {...props}
          onLinkExisting={async () => {
            let entries: EntryProps[] = await sdk.dialogs.selectSingleEntry({
              contentTypes: ['organizationSubpage'],
            })
            entries = Array.isArray(entries) ? entries : [entries]
            entries = entries.filter((entry) => entry?.sys?.id) // Make sure the entries are non-empty

            const parentId =
              entries[0]?.fields?.organizationParentSubpage?.[DEFAULT_LOCALE]
                ?.sys?.id

            if (parentId) {
              const parentEntry = await cma.entry
                .get({
                  entryId: parentId,
                })
                .catch((error) => {
                  if (!error?.message?.includes('not be found')) {
                    sdk.notifier.warning(error.message)
                    throw error
                  }
                })

              if (
                parentEntry &&
                parentEntry.fields?.pages?.[DEFAULT_LOCALE]?.some(
                  (page) => page.sys.id === entries[0]?.sys.id,
                )
              ) {
                sdk.notifier.warning(
                  'Subpage could not be linked since it is already linked to a parent page',
                )
                return
              }
            }

            if (entries.length > 0) {
              const selectedEntry = entries[0]
              try {
                const entry = await cma.entry.get({
                  entryId: selectedEntry.sys.id,
                })
                entry.fields.organizationParentSubpage = {
                  [DEFAULT_LOCALE]: {
                    sys: { id: sdk.entry.getSys().id, linkType: 'Entry' },
                  },
                }
                await cma.entry.update(
                  {
                    entryId: entry.sys.id,
                  },
                  entry,
                )
                props.onLinkedExisting(entries)
              } catch (error) {
                sdk.notifier.warning(
                  error instanceof Error
                    ? error.message
                    : 'Subpage could not be linked. You might not have permission to edit it.',
                )
              }
            }
          }}
          onCreate={(contentTypeId) => {
            return cma.entry
              .create(
                {
                  contentTypeId: contentTypeId as string,
                  spaceId: sdk.ids.space,
                  environmentId: sdk.ids.environment,
                },
                {
                  fields: {
                    organizationParentSubpage: {
                      [DEFAULT_LOCALE]: {
                        sys: { id: sdk.entry.getSys().id, linkType: 'Entry' },
                      },
                    },
                  },
                },
              )
              .then((entry) => {
                props.onCreated(entry)
                sdk.navigator.openEntry(entry.sys.id, { slideIn: true })
              })
          }}
        />
      )}
    />
  )
}

export default OrganizationParentSubpagePagesField
