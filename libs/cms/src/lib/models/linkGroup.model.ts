import { Field, ID, ObjectType } from '@nestjs/graphql'
import { CacheField } from '@island.is/nest/graphql'
import {
  getOrganizationPageUrlPrefix,
  getProjectPageUrlPrefix,
} from '@island.is/shared/utils'
import {
  ILink,
  ILinkGroup,
  ILinkGroupFields,
  IOrganizationParentSubpage,
  IOrganizationSubpage,
  IProjectPage,
  IProjectParentSubpage,
  IProjectSubpage,
} from '../generated/contentfulTypes'
import { Link, mapLink } from './link.model'

@ObjectType()
export class LinkGroup {
  @Field(() => ID)
  id!: string

  @Field()
  name!: string

  @CacheField(() => Link, { nullable: true })
  primaryLink!: Link | null

  @CacheField(() => [Link])
  childrenLinks?: Array<Link>
}

type PageAbove = IProjectPage

type LinkType = Omit<
  | ILink
  | IOrganizationSubpage
  | IProjectSubpage
  | IOrganizationParentSubpage
  | IProjectParentSubpage,
  'update' | 'toPlainObject'
>

export type ILinkGroupModel = {
  fields: Omit<ILinkGroupFields, 'primaryLink' | 'childrenLinks'> & {
    /** Primary Link */
    primaryLink: LinkType

    /** Children Links */
    childrenLinks?: LinkType[] | undefined
  }
  sys: ILinkGroup['sys']
  pageAbove?: PageAbove
}

export const mapLinkGroup = ({
  fields,
  sys,
  pageAbove,
}: ILinkGroupModel): LinkGroup => ({
  id: sys.id,
  name: fields.name ?? '',
  primaryLink: mapLinkWrapper(fields.primaryLink, pageAbove),
  childrenLinks: (fields.childrenLinks ?? [])
    .map((link) => mapLinkWrapper(link, pageAbove))
    .filter((childLink): childLink is Link => Boolean(childLink)),
})

const mapLinkWrapper = (link: LinkType, pageAbove: PageAbove | undefined) => {
  const contentTypeId = link?.sys?.contentType?.sys?.id

  if (
    contentTypeId === 'organizationSubpage' ||
    contentTypeId === 'organizationParentSubpage'
  ) {
    return generateOrganizationSubpageLink(
      link as IOrganizationSubpage | IOrganizationParentSubpage,
    )
  } else if (
    contentTypeId === 'projectSubpage' ||
    contentTypeId === 'projectParentSubpage'
  ) {
    return generateProjectSubpageLink(
      link as IProjectSubpage | IProjectParentSubpage,
      pageAbove,
    )
  } else if (contentTypeId === 'link') {
    return mapLink(link as ILink)
  }
  return null
}

export const generateOrganizationSubpageLink = (
  subpage: IOrganizationSubpage | IOrganizationParentSubpage,
) => {
  if (
    !subpage?.fields?.organizationPage?.fields?.slug ||
    !subpage?.fields?.slug
  )
    return null

  const prefix = getOrganizationPageUrlPrefix(subpage.sys.locale)

  // A subpage of a published parent subpage is served under the parent's url
  // (links to unpublished parents aren't resolved, so those stay standalone)
  const parentSubpageSlug =
    'organizationParentSubpage' in subpage.fields
      ? subpage.fields.organizationParentSubpage?.fields?.slug
      : undefined

  return mapLink({
    ...subpage,
    sys: {
      ...subpage.sys,
      contentType: {
        sys: {
          ...subpage.sys.contentType.sys,
          id: 'link',
        },
      },
    },
    fields: {
      text: subpage.fields.shortTitle || subpage.fields.title,
      url: `/${prefix}/${subpage.fields.organizationPage.fields.slug}/${
        parentSubpageSlug ? `${parentSubpageSlug}/` : ''
      }${subpage.fields.slug}`,
    },
  })
}

export const generateProjectSubpageLink = (
  subpage: IProjectSubpage | IProjectParentSubpage,
  pageAbove?: PageAbove,
) => {
  const prefix = getProjectPageUrlPrefix(subpage.sys.locale)

  // A chapter of a published parent subpage is served under the parent's url
  // (links to unpublished parents aren't resolved, so those stay standalone)
  const parentSubpageSlug =
    'projectParentSubpage' in subpage.fields
      ? subpage.fields.projectParentSubpage?.fields?.slug?.trim()
      : undefined

  return mapLink({
    ...subpage,
    sys: {
      ...subpage.sys,
      contentType: {
        sys: {
          ...subpage.sys.contentType.sys,
          id: 'link',
        },
      },
    },
    fields: {
      text: subpage.fields.shortTitle || subpage.fields.title,
      url: `/${prefix}/${pageAbove?.fields.slug}/${
        parentSubpageSlug ? `${parentSubpageSlug}/` : ''
      }${subpage.fields.slug}`,
    },
  })
}
