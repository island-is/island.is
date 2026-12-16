import { mapToLandRegistryEntry } from './mapper'

describe('mapToLandRegistryEntry', () => {
  it('builds a composite id from farmId and owner nationalId', () => {
    const owner = {
      details: { farmId: '123', nationalId: '0000000000', name: 'Jón' },
      list: [],
    }

    expect(mapToLandRegistryEntry(owner)).toEqual({
      id: '123:0000000000',
      name: 'Jón',
      ownerName: 'Jón',
      ownerNationalId: '0000000000',
      properties: [],
    })
  })

  it('returns undefined when details is missing', () => {
    expect(mapToLandRegistryEntry({ list: [] })).toBeUndefined()
  })

  it.each([
    [{ details: { nationalId: '0000000000', name: 'Jón' } }],
    [{ details: { farmId: '123', name: 'Jón' } }],
    [{ details: { farmId: '123', nationalId: '0000000000' } }],
  ])('returns undefined when one owner field is missing: %o', (owner) => {
    expect(mapToLandRegistryEntry(owner)).toBeUndefined()
  })

  it('returns empty properties when list is missing', () => {
    const owner = {
      details: { farmId: '123', nationalId: '0000000000', name: 'Jón' },
    }

    expect(mapToLandRegistryEntry(owner)?.properties).toEqual([])
  })

  it('drops empty property items and keeps items with usage', () => {
    const owner = {
      details: { farmId: '123', nationalId: '0000000000', name: 'Jón' },
      list: [{}, { usage: 'Íbúð' }],
    }

    expect(mapToLandRegistryEntry(owner)?.properties).toEqual([
      { ownershipType: undefined, usage: 'Íbúð', share: undefined },
    ])
  })

  it('parses share as a float and leaves empty share undefined', () => {
    const owner = {
      details: { farmId: '123', nationalId: '0000000000', name: 'Jón' },
      list: [
        { ownerType: 'Eigandi', usage: 'Tún', share: '33.5' },
        { ownerType: 'Eigandi', usage: 'Tún', share: '0' },
        { ownerType: 'Eigandi', usage: 'Tún', share: '' },
      ],
    }

    expect(mapToLandRegistryEntry(owner)?.properties).toEqual([
      { ownershipType: 'Eigandi', usage: 'Tún', share: 33.5 },
      { ownershipType: 'Eigandi', usage: 'Tún', share: 0 },
      { ownershipType: 'Eigandi', usage: 'Tún', share: undefined },
    ])
  })
})
