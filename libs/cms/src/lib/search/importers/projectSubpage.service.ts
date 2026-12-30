import { Injectable } from '@nestjs/common'
import isCircular from 'is-circular'
import { MappedData } from '@island.is/content-search-indexer/types'
import { getProjectPageUrlPrefix } from '@island.is/shared/utils'
import { logger } from '@island.is/logging'
import { mapProjectSubpage } from '../../models/projectSubpage.model'
import type { SliceUnion } from '../../unions/slice.union'
import { CmsSyncProvider, processSyncDataInput } from '../cmsSync.service'
import { IProjectSubpage } from '../../generated/contentfulTypes'
import {
  extractStringsFromObject,
  pruneNonSearchableSliceUnionFields,
  extractChildEntryIds,
  extractProjectSubpageClickableGenericListIds,
  createShowsGenericListTag,
} from './utils'

@Injectable()
export class ProjectSubpageSyncService
  implements CmsSyncProvider<IProjectSubpage>
{
  processSyncData(entries: processSyncDataInput<IProjectSubpage>) {
    const entriesToUpdate: IProjectSubpage[] = []
    const entriesToDelete: string[] = []

    for (const entry of entries) {
      if (entry.sys.contentType.sys.id !== 'projectSubpage') {
        continue
      }

      if (
        !!entry.fields.title &&
        !!entry.fields.slug &&
        !!entry.fields.projectPage?.fields?.slug
      )
        entriesToUpdate.push(entry as IProjectSubpage)
      else entriesToDelete.push(entry.sys.id)
    }

    return {
      entriesToUpdate,
      entriesToDelete,
    }
  }

  doMapping(entries: IProjectSubpage[]) {
    if (entries.length > 0) {
      logger.info('Mapping project subpage', { count: entries.length })
    }

    return entries
      .map<MappedData | boolean>((entry) => {
        try {
          const projectPage = entry.fields.projectPage
          const projectSlug = projectPage?.fields?.slug?.trim()
          if (!projectPage || !projectSlug) {
            return false
          }

          const mapped = mapProjectSubpage(entry)

          if (isCircular(mapped)) {
            logger.warn('Failed to import project subpage due to circularity', {
              id: entry?.sys?.id,
            })
            return false
          }

          const content = extractStringsFromObject(
            [
              ...(mapped.content ?? []),
              ...mapped.slices,
              ...(mapped.bottomSlices ?? []),
            ]
              .filter((slice): slice is typeof SliceUnion => Boolean(slice))
              .map(pruneNonSearchableSliceUnionFields),
          )

          // Tag the document with the ids of its children so we can later look up what document a child belongs to.
          // The project page is only added by its id, so a new project slug updates the subpage
          // without every entry the project page links to being counted as a child
          const childEntryIds = [
            projectPage.sys.id,
            ...extractChildEntryIds({
              ...entry,
              fields: { ...entry.fields, projectPage: undefined },
            }),
          ]

          return {
            _id: mapped.id,
            title: mapped.title,
            content,
            contentWordCount: content.split(/\s+/).length,
            type: 'webProjectSubpage',
            response: JSON.stringify({
              ...mapped,
              typename: 'ProjectSubpage',
            }),
            tags: [
              {
                key: mapped.slug,
                type: 'slug',
              },
              {
                key: projectSlug,
                type: 'project',
              },
              ...childEntryIds.map((id) => ({
                key: id,
                type: 'hasChildEntryWithId',
              })),
              // Lets the site search find the items of lists shown on this page.
              // A chapter of a parent subpage redirects to its url under the parent subpage
              ...extractProjectSubpageClickableGenericListIds(entry.fields).map(
                (id) =>
                  createShowsGenericListTag(id, {
                    href: `/${getProjectPageUrlPrefix(
                      entry.sys.locale,
                    )}/${projectSlug}/${mapped.slug}`,
                    title: mapped.title,
                  }),
              ),
            ],
            dateCreated: entry.sys.createdAt,
            dateUpdated: new Date().getTime().toString(),
          }
        } catch (error) {
          logger.warn('Failed to import project subpage', {
            error: error.message,
            id: entry?.sys?.id,
          })
          return false
        }
      })
      .filter((value): value is MappedData => Boolean(value))
  }
}
