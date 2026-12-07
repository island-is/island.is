import type { MappedData } from '@island.is/content-search-indexer/types'
import { logger } from '@island.is/logging'
import { Injectable } from '@nestjs/common'
import isCircular from 'is-circular'
import type { IProjectSubpage } from '../../generated/contentfulTypes'
import { mapProjectSubpage } from '../../models/projectSubpage.model'
import type { CmsSyncProvider, processSyncDataInput } from '../cmsSync.service'
import { extractChildEntryIds, extractStringsFromSlices } from './utils'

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
        entry.fields.title?.trim() &&
        entry.fields.slug?.trim() &&
        entry.fields.projectPage?.fields?.slug?.trim()
      ) {
        entriesToUpdate.push(entry as IProjectSubpage)
      } else {
        entriesToDelete.push(entry.sys.id)
      }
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
            throw new Error('Project subpage is circular')
          }

          const content = extractStringsFromSlices([
            ...(mapped.content ?? []),
            ...(mapped.slices ?? []),
            ...(mapped.bottomSlices ?? []),
          ]).trim()

          // The project page is added by its id only, so a new project slug updates the subpage.
          // It isn't traversed, since the entries it links to aren't part of the subpage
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
            contentWordCount: content ? content.split(/\s+/).length : 0,
            type: 'webProjectSubpage',
            response: JSON.stringify({
              typename: 'ProjectSubpage',
              id: mapped.id,
              title: mapped.title,
              slug: mapped.slug,
              projectSlug,
            }),
            tags: [
              { key: mapped.slug, type: 'slug' },
              { key: projectSlug, type: 'project' },
              ...childEntryIds.map((id) => ({
                key: id,
                type: 'hasChildEntryWithId',
              })),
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
