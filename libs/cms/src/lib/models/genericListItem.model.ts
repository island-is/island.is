import { CacheField } from '@island.is/nest/graphql'
import { getOrganizationPageUrlPrefix } from '@island.is/shared/utils'
import { Field, ID, ObjectType } from '@nestjs/graphql'
import { documentToPlainTextString } from '@contentful/rich-text-plain-text-renderer'
import { SliceUnion, mapDocument } from '../unions/slice.union'
import { GenericList, mapGenericList } from './genericList.model'
import { IGenericListItem } from '../generated/contentfulTypes'
import { GenericTag, mapGenericTag } from './genericTag.model'
import { Image, mapImage } from './image.model'

/**
 * Generic lists whose items should show up in the site search when it is
 * filtered by the list's organization. Items are only linked to an
 * organization through the organization subpage the list is displayed on,
 * so that subpage is listed here as well.
 */
export const ORGANIZATION_SEARCHABLE_GENERIC_LISTS: Record<
  string,
  {
    organizationSlug: string
    organizationSubpageSlug: { is: string; en: string }
  }
> = {
  // Landspítali - Fræðsluefni
  '57Iw2zlW6IS8TGrnr948JL': {
    organizationSlug: 'landspitali',
    organizationSubpageSlug: {
      is: 'fraedsluefni',
      en: 'patient-guides-and-brochures',
    },
  },
}

const getHref = ({ fields, sys }: IGenericListItem) => {
  const list = fields.genericList?.sys?.id
    ? ORGANIZATION_SEARCHABLE_GENERIC_LISTS[fields.genericList.sys.id]
    : undefined
  if (!list || !fields.slug) {
    return null
  }
  const subpageSlug =
    sys.locale === 'en'
      ? list.organizationSubpageSlug.en
      : list.organizationSubpageSlug.is
  return `/${getOrganizationPageUrlPrefix(sys.locale)}/${
    list.organizationSlug
  }/${subpageSlug}/${fields.slug}`
}

@ObjectType()
export class GenericListItem {
  @Field(() => ID)
  id!: string

  @CacheField(() => GenericList, { nullable: true })
  genericList?: GenericList

  @Field()
  title!: string

  @Field(() => String, { nullable: true })
  date?: string | null

  @CacheField(() => [SliceUnion])
  cardIntro: Array<typeof SliceUnion> = []

  /** Plain text version of cardIntro, used as the description in search results */
  @Field(() => String, { nullable: true })
  cardIntroText?: string | null

  @CacheField(() => [SliceUnion], { nullable: true })
  content?: Array<typeof SliceUnion>

  @Field(() => String, { nullable: true })
  slug?: string

  @Field(() => String, { nullable: true })
  assetUrl?: string

  @Field(() => String, { nullable: true })
  externalUrl?: string

  @CacheField(() => [GenericTag], { nullable: true })
  filterTags?: GenericTag[]

  @CacheField(() => Image, { nullable: true })
  image?: Image | null

  @Field(() => Boolean, { nullable: true })
  fullWidthImageInContent?: boolean

  /** Link to the item's detail page, only set for lists in ORGANIZATION_SEARCHABLE_GENERIC_LISTS */
  @Field(() => String, { nullable: true })
  href?: string | null
}

export const mapGenericListItem = (
  entry: IGenericListItem,
): GenericListItem => {
  const { fields, sys } = entry
  let assetUrl = fields.asset?.fields?.file?.url ?? ''

  // The asset url might not contain a protocol that's why we prepend https:
  // https://www.contentful.com/developers/docs/concepts/images/
  if (assetUrl.startsWith('//')) {
    assetUrl = `https:${assetUrl}`
  }

  return {
    id: sys.id,
    genericList: fields.genericList
      ? mapGenericList(fields.genericList)
      : undefined,
    title: fields.title ?? '',
    date: fields.date || null,
    cardIntro: fields.cardIntro
      ? mapDocument(fields.cardIntro, `${sys.id}:cardIntro`)
      : [],
    cardIntroText: fields.cardIntro
      ? documentToPlainTextString(fields.cardIntro)
      : null,
    content: fields.content
      ? mapDocument(fields.content, `${sys.id}:content`)
      : [],
    slug: fields.slug,
    assetUrl,
    externalUrl: fields.externalLink?.fields?.url ?? '',
    filterTags: fields.filterTags ? fields.filterTags.map(mapGenericTag) : [],
    image: fields.image ? mapImage(fields.image) : null,
    fullWidthImageInContent: fields.fullWidthImageInContent ?? true,
    href: getHref(entry),
  }
}
