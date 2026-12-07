import { BadGatewayException } from '@nestjs/common'
import { FieldTypesEnum } from '@island.is/form-system/shared'
import { parsePopulation } from './population'

describe('parsePopulation', () => {
  it('accepts a plain prefill and an empty successful item list', () => {
    const value = { nationalId: '1234567890' }
    const empty = { items: [] }
    expect(
      parsePopulation({ items: [{ value }] }, FieldTypesEnum.NATIONAL_ID),
    ).toEqual({ items: [{ value, displayMetadata: {} }] })
    expect(parsePopulation(empty, FieldTypesEnum.FILE)).toEqual(empty)
  })

  it('accepts metadata-only upload slots and initializes blank values', () => {
    const displayMetadata = { label: { is: 'Skjal', en: 'Document' } }
    expect(
      parsePopulation({ items: [{ displayMetadata }] }, FieldTypesEnum.FILE),
    ).toEqual({
      items: [{ value: {}, displayMetadata }],
    })
  })

  it.each([
    {},
    { items: {} },
    { kind: 'value', value: { nationalId: '1234567890' } },
    { kind: 'items', items: [] },
  ])('rejects invalid population response %j', (payload) => {
    expect(() => parsePopulation(payload, FieldTypesEnum.NATIONAL_ID)).toThrow(
      BadGatewayException,
    )
  })

  it.each([
    { file: { filename: 'document.pdf', base64: 'ZmlsZQ==' } },
    { s3Key: ['application/document.pdf'] },
  ])(
    'rejects file contents or stored file references in an upload slot',
    (value) => {
      expect(() =>
        parsePopulation({ items: [{ value }] }, FieldTypesEnum.FILE),
      ).toThrow(BadGatewayException)
    },
  )

  it('rejects a response with values belonging to a different field type', () => {
    expect(() =>
      parsePopulation(
        { items: [{ value: { text: '1234567890' } }] },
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
    expect(parsePopulation({ items: [{ value }] }, fieldType)).toEqual({
      items: [{ value, displayMetadata: {} }],
    })
  })
})
