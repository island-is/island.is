import { Field, ObjectType, ID } from '@nestjs/graphql'
import { CacheField } from '@island.is/nest/graphql'

import { IProjectSubpage } from '../generated/contentfulTypes'
import {
  mapDocument,
  safelyMapSliceUnion,
  SliceUnion,
} from '../unions/slice.union'

@ObjectType()
export class ProjectSubpage {
  @Field(() => ID)
  id!: string

  @Field()
  title!: string

  @Field(() => String, { nullable: true })
  shortTitle?: string

  @Field()
  slug!: string

  // Only set on search results, where the subpage links to itself without its project page
  @Field(() => String, { nullable: true })
  projectSlug?: string

  @Field({ nullable: true })
  contentLastReviewed?: string

  @Field({ nullable: true })
  showDateOfTheMostRecentReview?: boolean

  @CacheField(() => [SliceUnion], { nullable: true })
  content?: Array<typeof SliceUnion>

  @Field(() => Boolean)
  renderSlicesAsTabs: boolean | undefined

  @CacheField(() => [SliceUnion])
  slices!: Array<typeof SliceUnion | null>

  @Field(() => Boolean)
  showTableOfContents?: boolean

  @CacheField(() => [SliceUnion], { nullable: true })
  bottomSlices?: Array<typeof SliceUnion | null> | null

  // Set when the subpage is a chapter of a published parent subpage,
  // the subpage is then only served under that parent subpage
  @Field(() => String, { nullable: true })
  parentSubpageSlug?: string | null
}

export const mapProjectSubpage = (
  { sys, fields }: IProjectSubpage,
  parentSubpageSlug: string | null = null,
): ProjectSubpage => ({
  id: sys.id,
  title: fields.title ?? '',
  shortTitle: fields.shortTitle || fields.title,
  slug: (fields.slug ?? '').trim(),
  contentLastReviewed: fields.contentLastReviewed,
  showDateOfTheMostRecentReview: fields.showDateOfTheLastReview,
  content: fields.content
    ? mapDocument(fields.content, sys.id + ':content')
    : [],
  renderSlicesAsTabs: fields.renderSlicesAsTabs ?? false,
  slices: (fields.slices ?? []).map(safelyMapSliceUnion).filter(Boolean),
  showTableOfContents: fields.showTableOfContents ?? false,
  bottomSlices: (fields.bottomSlices ?? [])
    .map(safelyMapSliceUnion)
    .filter(Boolean),
  parentSubpageSlug,
})
