import { LocaleEnum } from '@island.is/nest/graphql'

import { mapToEstateCollection, mapToEstatesCase } from './mapper'

const BASE_URL = 'https://download.test'

describe('mapToEstateCollection', () => {
  it('skips estates missing caseId or deceased name', () => {
    const complete = {
      caseId: 'c1',
      deceased: { name: 'Jón' },
    }

    const result = mapToEstateCollection([
      complete,
      { ...complete, caseId: null },
      { ...complete, deceased: {} },
    ])

    expect(result.map((e) => e.id)).toEqual(['c1'])
  })

  it('derives isFinished from status.isOpen', () => {
    const complete = {
      caseId: 'c1',
      deceased: { name: 'Jón', sid: '0000000000' },
    }

    const result = mapToEstateCollection([
      { ...complete, status: { isOpen: false } },
      { ...complete, status: { isOpen: true } },
      complete,
    ])

    expect(result.map((e) => e.isFinished)).toEqual([true, false, undefined])
  })
})

describe('mapToEstatesCase', () => {
  it('builds id from the requested caseId and locale', () => {
    const result = mapToEstatesCase({}, 'c1', LocaleEnum.En, BASE_URL)

    expect(result.id).toBe('c1-en')
  })

  it.each([
    [LocaleEnum.En, { icelandic: 'Opið', english: 'Open' }, 'Open'],
    [LocaleEnum.En, { icelandic: 'Opið', english: '' }, 'Opið'],
    [LocaleEnum.Is, { icelandic: 'Opið', english: 'Open' }, 'Opið'],
    [LocaleEnum.Is, { icelandic: '', english: '' }, undefined],
  ])('resolves %s text %o to %s', (locale, text, expected) => {
    const result = mapToEstatesCase(
      { status: { text } },
      'c1',
      locale,
      BASE_URL,
    )

    expect(result.status?.text).toBe(expected)
  })

  it('drops the 0001-01-01 completedDate sentinel', () => {
    const result = mapToEstatesCase(
      {
        progress: {
          steps: [
            { completedDate: new Date('0001-01-01T00:00:00Z') },
            { completedDate: new Date('2026-01-15T00:00:00Z') },
          ],
        },
      },
      'c1',
      LocaleEnum.Is,
      BASE_URL,
    )

    expect(result.progress?.steps?.map((s) => s.completedDate)).toEqual([
      undefined,
      new Date('2026-01-15T00:00:00Z'),
    ])
  })

  it('passes inheritors through with their national id', () => {
    const result = mapToEstatesCase(
      {
        inheritors: [
          {
            person: { name: 'Anna', sid: '0000000000' },
            relation: { code: 'C', text: { icelandic: 'Barn' } },
          },
        ],
      },
      'c1',
      LocaleEnum.Is,
      BASE_URL,
    )

    expect(result.inheritors).toEqual([
      {
        name: 'Anna',
        nationalId: '0000000000',
        relation: { code: 'C', text: 'Barn' },
      },
    ])
  })

  it('omits deceased when the name value is missing', () => {
    const result = mapToEstatesCase(
      { deceased: { name: {}, sid: { value: '0000000000' } } },
      'c1',
      LocaleEnum.Is,
      BASE_URL,
    )

    expect(result.deceased).toBeUndefined()
  })

  it('maps deceased nationalId and dateOfDeath when present', () => {
    const dateOfDeath = new Date('2025-02-01T00:00:00Z')
    const result = mapToEstatesCase(
      {
        deceased: {
          name: { value: 'Jón' },
          sid: { value: '0000000000' },
          dateOfDeath: { value: dateOfDeath },
        },
      },
      'c1',
      LocaleEnum.Is,
      BASE_URL,
    )

    expect(result.deceased?.nationalId).toEqual({
      label: '',
      value: '0000000000',
    })
    expect(result.deceased?.dateOfDeath).toEqual({
      label: '',
      value: dateOfDeath,
    })
  })

  it('builds downloadServiceUrl only for documents with an islandIsDocumentId', () => {
    const result = mapToEstatesCase(
      {
        documents: [{ islandIsDocumentId: 'd1' }, { name: 'Án auðkennis' }],
      },
      'c1',
      LocaleEnum.Is,
      BASE_URL,
    )

    expect(result.documents?.map((d) => d.downloadServiceUrl)).toEqual([
      `${BASE_URL}/download/v1/estates/document/d1`,
      undefined,
    ])
  })

  it('sorts documents newest first with undated documents last', () => {
    const result = mapToEstatesCase(
      {
        documents: [
          { documentDate: new Date('2026-01-01T00:00:00Z') },
          {},
          { documentDate: new Date('2026-03-01T00:00:00Z') },
        ],
      },
      'c1',
      LocaleEnum.Is,
      BASE_URL,
    )

    expect(result.documents?.map((d) => d.documentDate)).toEqual([
      new Date('2026-03-01T00:00:00Z'),
      new Date('2026-01-01T00:00:00Z'),
      undefined,
    ])
  })
})
