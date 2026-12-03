import { BadGatewayException } from '@nestjs/common'
import { FieldTypesEnum } from '@island.is/form-system/shared'
import { parsePopulation } from './population'

describe('parsePopulation', () => {
  it('accepts a plain prefill and an empty successful item list', () => {
    const scalar = { kind: 'value', value: { nationalId: '1234567890' } }
    const empty = { kind: 'items', items: [] }
    expect(parsePopulation(scalar, FieldTypesEnum.NATIONAL_ID)).toEqual(scalar)
    expect(parsePopulation(empty, FieldTypesEnum.FILE)).toEqual(empty)
  })

  it('accepts metadata-only upload slots and initializes blank values', () => {
    const displayMetadata = { label: { is: 'Skjal', en: 'Document' } }
    expect(
      parsePopulation(
        { kind: 'items', items: [{ displayMetadata }] },
        FieldTypesEnum.FILE,
      ),
    ).toEqual({
      kind: 'items',
      items: [{ value: {}, displayMetadata }],
    })
  })

  it('rejects a base64 file in a plain prefill', () => {
    const file = { filename: 'document.pdf', base64: 'ZmlsZQ==' }

    expect(() =>
      parsePopulation({ kind: 'value', value: { file } }, FieldTypesEnum.FILE),
    ).toThrow(BadGatewayException)
    expect(() =>
      parsePopulation(
        { kind: 'value', value: { text: 'Prefill', file } },
        FieldTypesEnum.TEXTBOX,
      ),
    ).toThrow(BadGatewayException)
  })

  it('rejects a plain file slot value outside an items response', () => {
    expect(() =>
      parsePopulation(
        { kind: 'value', value: { value: 'proof-of-identity' } },
        FieldTypesEnum.FILE,
      ),
    ).toThrow(BadGatewayException)
  })

  it.each([
    { file: { filename: 'document.pdf', base64: 'ZmlsZQ==' } },
    { s3Key: ['application/document.pdf'] },
  ])(
    'rejects file contents or stored file references in an upload slot',
    (value) => {
      expect(() =>
        parsePopulation(
          { kind: 'items', items: [{ value }] },
          FieldTypesEnum.FILE,
        ),
      ).toThrow(BadGatewayException)
    },
  )

  it('rejects a response with values belonging to a different field type', () => {
    expect(() =>
      parsePopulation(
        { kind: 'value', value: { text: '1234567890' } },
        FieldTypesEnum.NATIONAL_ID,
      ),
    ).toThrow(BadGatewayException)
  })

  it.each([
    [
      FieldTypesEnum.NATIONAL_ID,
      {
        nationalId: '1234567890',
        name: 'Test Person',
        address: 'Test Street',
        postalCode: '101',
        municipality: 'Test City',
      },
    ],
    [
      FieldTypesEnum.ASSETS,
      {
        propertyNumber: '1234567',
        address: 'Test Street',
        postalCode: '101',
        municipality: 'Test City',
        registrationNumber: 'ABC12',
        model: 'Example',
        color: { is: 'Blár', en: 'Blue' },
      },
    ],
  ])('accepts the factory value keys for %s', (fieldType, value) => {
    const population = { kind: 'value', value }
    expect(parsePopulation(population, fieldType)).toEqual(population)
  })
})
