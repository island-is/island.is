import { Injectable } from '@nestjs/common'
import { ManagementClientService } from '../../cms/managementClient/managementClient.service'
import type { SitemapUrl, SitemapUrlFetcher } from '../../../web-sitemap/utils'
import { EN_LOCALE, LOCALE } from '../../../constants'
import { getOrganizationPageUrlPrefix } from '@island.is/shared/utils'

@Injectable()
export class OrganizationParentSubpageRepository implements SitemapUrlFetcher {
  constructor(private readonly managementClient: ManagementClientService) {}

  async getSitemapUrls(
    itemsPerPage: number,
    pageIndex: number,
  ): Promise<{
    urls: SitemapUrl[]
    nextPageIndex: number
  }> {
    const parentSubpageResponse = await this.managementClient.getEntries({
      content_type: 'organizationParentSubpage',
      limit: itemsPerPage,
      skip: pageIndex * itemsPerPage,
      select: 'fields.slug,fields.title,fields.organizationPage,sys',
      'fields.organizationPage.sys.contentType.sys.id': 'organizationPage',
      'sys.publishedAt[exists]': true,
    })
    if (!parentSubpageResponse.ok) throw parentSubpageResponse.error

    const organizationPageIds: string[] = []
    const parentSubpageIds: string[] = []

    for (const parentSubpage of parentSubpageResponse.data.items) {
      parentSubpageIds.push(parentSubpage.sys.id)
      const orgPageId = parentSubpage.fields.organizationPage?.[LOCALE]?.sys?.id
      if (orgPageId) organizationPageIds.push(orgPageId)
    }

    // A subpage belongs to the parent subpage its organizationParentSubpage field points to
    const childrenByParentSubpageId = new Map<
      string,
      {
        slug: { [LOCALE]: string; [EN_LOCALE]: string }
        title: { [LOCALE]: string; [EN_LOCALE]: string }
        organizationPageId: string | undefined
        publishedAt: string | undefined
      }[]
    >()

    const organizationPageMap = new Map<
      string,
      {
        slug: { [LOCALE]: string; [EN_LOCALE]: string }
        title: { [LOCALE]: string; [EN_LOCALE]: string }
      }
    >()

    while (organizationPageIds.length > 0) {
      const ids = organizationPageIds.splice(0, 15)
      const organizationPageResponse = await this.managementClient.getEntries({
        content_type: 'organizationPage',
        select: 'fields.slug,fields.title,sys',
        'sys.id[in]': ids.join(','),
        'sys.publishedAt[exists]': true,
      })
      if (!organizationPageResponse.ok) throw organizationPageResponse.error
      for (const organizationPage of organizationPageResponse.data.items) {
        organizationPageMap.set(organizationPage.sys.id, {
          slug: organizationPage.fields.slug,
          title: organizationPage.fields.title,
        })
      }
    }

    while (parentSubpageIds.length > 0) {
      const ids = parentSubpageIds.splice(0, 15)
      let skip = 0
      let total = Infinity
      while (skip < total) {
        const organizationSubpageResponse =
          await this.managementClient.getEntries({
            content_type: 'organizationSubpage',
            select:
              'fields.slug,fields.title,fields.organizationPage,fields.organizationParentSubpage,sys',
            'fields.organizationParentSubpage.sys.id[in]': ids.join(','),
            'sys.publishedAt[exists]': true,
            skip,
          })
        if (!organizationSubpageResponse.ok)
          throw organizationSubpageResponse.error
        const { items } = organizationSubpageResponse.data
        total = organizationSubpageResponse.data.total
        skip += items.length
        if (items.length === 0) break
        for (const organizationSubpage of items) {
          const parentSubpageId =
            organizationSubpage.fields.organizationParentSubpage?.[LOCALE]?.sys
              ?.id
          if (!parentSubpageId) continue
          const children = childrenByParentSubpageId.get(parentSubpageId) ?? []
          children.push({
            slug: organizationSubpage.fields.slug,
            title: organizationSubpage.fields.title,
            organizationPageId:
              organizationSubpage.fields.organizationPage?.[LOCALE]?.sys?.id,
            publishedAt: organizationSubpage.sys.publishedAt,
          })
          childrenByParentSubpageId.set(parentSubpageId, children)
        }
      }
    }

    const urls: SitemapUrl[] = []

    for (const parentSubpage of parentSubpageResponse.data.items) {
      const organizationPage = organizationPageMap.get(
        parentSubpage.fields.organizationPage?.[LOCALE]?.sys?.id,
      )
      if (!organizationPage) continue

      const organizationPageSlug = organizationPage.slug?.[LOCALE]
      const organizationPageEnSlug = organizationPage.slug?.[EN_LOCALE]
      if (!organizationPageSlug && !organizationPageEnSlug) continue
      const slug = parentSubpage.fields.slug?.[LOCALE]
      const enSlug = parentSubpage.fields.slug?.[EN_LOCALE]
      if (!slug && !enSlug) continue

      for (const organizationSubpage of childrenByParentSubpageId.get(
        parentSubpage.sys.id,
      ) ?? []) {
        // Child pages should belong to the same organization page
        if (
          organizationSubpage.organizationPageId !==
          parentSubpage.fields.organizationPage?.[LOCALE]?.sys?.id
        )
          continue
        const organizationSubpageSlug = organizationSubpage.slug?.[LOCALE]
        const organizationSubpageEnSlug = organizationSubpage.slug?.[EN_LOCALE]
        if (!organizationSubpageSlug && !organizationSubpageEnSlug) continue
        urls.push({
          loc: {
            [LOCALE]:
              organizationPageSlug && organizationSubpageSlug && slug
                ? `https://island.is/${getOrganizationPageUrlPrefix(
                    LOCALE,
                  )}/${organizationPageSlug}/${slug}/${organizationSubpageSlug}`
                : '',
            [EN_LOCALE]:
              organizationPageEnSlug && organizationSubpageEnSlug && enSlug
                ? `https://island.is/${getOrganizationPageUrlPrefix(
                    EN_LOCALE,
                  )}/${organizationPageEnSlug}/${enSlug}/${organizationSubpageEnSlug}`
                : '',
          },
          lastmod: organizationSubpage.publishedAt ?? null,
        })
      }
    }

    return {
      urls,
      nextPageIndex:
        parentSubpageResponse.data.total > (pageIndex + 1) * itemsPerPage
          ? pageIndex + 1
          : -1,
    }
  }
}
