/**
 * @jest-environment node
 */
import { IGenericListItem } from '../generated/contentfulTypes'
import { GenericListItemSyncService } from '../search/importers/genericListItem.service'
import { mapGenericListItem } from './genericListItem.model'

const LANDSPITALI_LIST_ID = '57Iw2zlW6IS8TGrnr948JL'

const createItem = (listId: string, locale = 'is-IS') =>
  ({
    sys: { id: 'item-id', locale, createdAt: '2026-01-01T00:00:00.000Z' },
    fields: {
      title: 'Botnlangataka',
      slug: 'botnlangataka',
      genericList: { sys: { id: listId }, fields: {} },
    },
  } as unknown as IGenericListItem)

describe('mapGenericListItem', () => {
  it('links items of an organization searchable list to the organization subpage', () => {
    expect(mapGenericListItem(createItem(LANDSPITALI_LIST_ID)).href).toBe(
      '/s/landspitali/fraedsluefni/botnlangataka',
    )
    expect(mapGenericListItem(createItem(LANDSPITALI_LIST_ID, 'en')).href).toBe(
      '/en/o/landspitali/patient-guides-and-brochures/botnlangataka',
    )
  })

  it('does not link items of other lists', () => {
    expect(mapGenericListItem(createItem('other-list')).href).toBeNull()
  })
})

describe('GenericListItemSyncService', () => {
  const service = new GenericListItemSyncService()

  const getOrganizationTags = (listId: string) => {
    const [document] = service.doMapping([createItem(listId)])
    return document.tags?.filter((tag) => tag.type === 'organization')
  }

  it('tags items of an organization searchable list with the organization', () => {
    expect(getOrganizationTags(LANDSPITALI_LIST_ID)).toEqual([
      { type: 'organization', key: 'landspitali' },
    ])
  })

  it('does not tag items of other lists with an organization', () => {
    expect(getOrganizationTags('other-list')).toEqual([])
  })
})
