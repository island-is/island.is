/**
 * @jest-environment node
 */
import {
  IGenericTag,
  IGenericTagGroup,
  ITeamList,
  ITeamMember,
} from '../generated/contentfulTypes'
import { mapTeamList } from './teamList.model'

const buildGroup = (id: string): IGenericTagGroup =>
  ({
    sys: { id },
    fields: { title: `Group ${id}`, slug: `group-${id}` },
  } as unknown as IGenericTagGroup)

const buildTag = (id: string, group: IGenericTagGroup): IGenericTag =>
  ({
    sys: { id },
    fields: { title: `Tag ${id}`, slug: `tag-${id}`, genericTagGroup: group },
  } as unknown as IGenericTag)

const buildMember = (id: string, filterTags: IGenericTag[]): ITeamMember =>
  ({
    sys: { id, createdAt: '2026-01-01T00:00:00.000Z' },
    fields: { name: `Member ${id}`, title: 'Title', filterTags },
  } as unknown as ITeamMember)

const buildTeamList = (
  teamMembers: ITeamMember[],
  filterGroups: IGenericTagGroup[],
): ITeamList =>
  ({
    sys: { id: 'teamList' },
    fields: { teamMembers, filterGroups, variant: 'accordion' },
  } as unknown as ITeamList)

const department = buildGroup('department')
const location = buildGroup('location')
const advisors = buildGroup('advisors')
const unlisted = buildGroup('unlisted')

const members = [
  buildMember('1', [
    buildTag('department-a', department),
    buildTag('location-a', location),
  ]),
  buildMember('2', [
    buildTag('advisors-a', advisors),
    buildTag('department-b', department),
    buildTag('unlisted-a', unlisted),
  ]),
  buildMember('3', [
    buildTag('location-b', location),
    buildTag('advisors-b', advisors),
  ]),
]

const filterTagIds = (teamList: ITeamList) =>
  mapTeamList(teamList).filterTags?.map((tag) => tag.id)

describe('mapTeamList filterTags', () => {
  it('orders tags by the filter group order and keeps first-seen order within a group', () => {
    expect(
      filterTagIds(buildTeamList(members, [location, department, advisors])),
    ).toEqual([
      'location-a',
      'location-b',
      'department-a',
      'department-b',
      'advisors-a',
      'advisors-b',
    ])
  })

  it('follows a reordering of the filter groups', () => {
    expect(
      filterTagIds(buildTeamList(members, [advisors, location, department])),
    ).toEqual([
      'advisors-a',
      'advisors-b',
      'location-a',
      'location-b',
      'department-a',
      'department-b',
    ])
  })

  it('leaves out tags whose group is not a filter group', () => {
    expect(filterTagIds(buildTeamList(members, [department]))).toEqual([
      'department-a',
      'department-b',
    ])
  })

  it('orders each member tag group by the filter group order', () => {
    const teamList = mapTeamList(
      buildTeamList(members, [advisors, location, department]),
    )
    expect(
      teamList.teamMembers?.[1].tagGroups?.map((group) => group.groupId),
    ).toEqual(['advisors', 'department'])
  })
})
