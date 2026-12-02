import { CacheField } from '@island.is/nest/graphql'
import { Field, ID, ObjectType } from '@nestjs/graphql'
import {
  getOrganizationPageUrlPrefix,
  orderParentSubpageChildren,
} from '@island.is/shared/utils'
import type { SystemMetadata } from '@island.is/shared/types'
import type {
  IOrganizationParentSubpage,
  IOrganizationSubpage,
} from '../generated/contentfulTypes'

@ObjectType()
class OrganizationSubpageLink {
  @Field(() => String, { nullable: true })
  id?: string | null

  @Field()
  label!: string

  @Field()
  href!: string
}

@ObjectType()
export class OrganizationParentSubpage {
  @Field(() => ID)
  id!: string

  @Field()
  title!: string

  @Field(() => String, { nullable: true })
  shortTitle?: string

  @CacheField(() => [OrganizationSubpageLink])
  childLinks!: OrganizationSubpageLink[]

  @Field(() => String, { nullable: true })
  href?: string

  @Field(() => String, { nullable: true })
  organizationPageTitle?: string

  @Field(() => String, { nullable: true })
  intro?: string
}

/**
 * @param children Subpages whose parent reference points to this parent
 * subpage, the parent's `pages` field only decides their order
 */
export const mapOrganizationParentSubpage = (
  { sys, fields }: IOrganizationParentSubpage,
  children: IOrganizationSubpage[],
): SystemMetadata<OrganizationParentSubpage> => {
  const organizationPageSlug = fields.organizationPage?.fields?.slug
  let href = undefined
  if (organizationPageSlug) {
    href = `/${getOrganizationPageUrlPrefix(
      sys.locale,
    )}/${organizationPageSlug}/${fields.slug ?? ''}`
  }

  const orderedChildren = orderParentSubpageChildren(fields.pages, children)

  return {
    typename: 'OrganizationParentSubpage',
    id: sys.id,
    title: fields.title ?? '',
    shortTitle: fields.shortTitle ?? '',
    href,
    organizationPageTitle: fields.organizationPage?.fields?.title ?? '',
    intro: '', // Populated by search (includes the highlighted content that matched the search query)
    childLinks: organizationPageSlug
      ? orderedChildren
          .filter(
            (page) =>
              // Child pages should belong to the same organization page
              page.fields?.organizationPage?.sys?.id ===
                fields.organizationPage?.sys?.id &&
              Boolean(page.fields.slug) &&
              Boolean(page.fields.title),
          )
          .map((page) => ({
            id: page.sys.id,
            label: page.fields.title,
            href: `/${getOrganizationPageUrlPrefix(
              sys.locale,
            )}/${organizationPageSlug}/${fields.slug}/${page.fields.slug}`,
          }))
      : [],
  }
}
