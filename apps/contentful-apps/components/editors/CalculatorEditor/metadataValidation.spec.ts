import { hasMetadataValidationError } from './metadataValidation'

jest.mock('../../../graphql/schema', () => ({
  TaxCalculatorInputFieldType: { Number: 'NUMBER', Select: 'SELECT' },
  TaxCalculatorOutputFieldType: {
    Number: 'NUMBER',
    Array: 'ARRAY',
    Object: 'OBJECT',
  },
}))

const inputContract = new Map([
  [
    'status',
    {
      key: 'status',
      type: 'SELECT',
      options: ['single', 'married'],
      required: false,
    },
  ],
]) as never

const outputContract = new Map()

const configWithField = (extra = {}) =>
  ({
    inputSections: [
      {
        key: 's1',
        fields: [
          {
            uid: 'u1',
            kind: 'field',
            key: 'status',
            size: 'large',
            label: { is: 'Hjúskaparstaða' },
            ...extra,
          },
        ],
      },
    ],
    outputTotal: { uid: 'hero', kind: 'value', key: '', label: { is: '' } },
    outputSections: [],
  } as never)

describe('hasMetadataValidationError', () => {
  it.each([undefined, { is: '' }, { is: '   ' }, { en: 'Status' }])(
    'fails when a selected input has no Icelandic label: %p',
    (label) => {
      expect(
        hasMetadataValidationError(
          configWithField({ label }),
          inputContract,
          outputContract,
        ),
      ).toBe(true)
    },
  )

  it('passes with an Icelandic label and no English translation', () => {
    expect(
      hasMetadataValidationError(
        configWithField(),
        inputContract,
        outputContract,
      ),
    ).toBe(false)
  })

  it('ignores an unselected draft input with no label', () => {
    expect(
      hasMetadataValidationError(
        configWithField({ key: '', label: undefined }),
        inputContract,
        outputContract,
      ),
    ).toBe(false)
  })

  it('passes when every option has an Icelandic label', () => {
    expect(
      hasMetadataValidationError(
        configWithField({
          optionLabelsEnabled: true,
          optionLabels: {
            single: { is: 'Einhleypur' },
            married: { is: 'Í hjónabandi' },
          },
        }),
        inputContract,
        outputContract,
      ),
    ).toBe(false)
  })

  it('fails when an option has no label', () => {
    expect(
      hasMetadataValidationError(
        configWithField({
          optionLabelsEnabled: true,
          optionLabels: { single: { is: 'Einhleypur' } },
        }),
        inputContract,
        outputContract,
      ),
    ).toBe(true)
  })

  it('fails when an option label is blank', () => {
    expect(
      hasMetadataValidationError(
        configWithField({
          optionLabelsEnabled: true,
          optionLabels: {
            single: { is: 'Einhleypur' },
            married: { is: '   ' },
          },
        }),
        inputContract,
        outputContract,
      ),
    ).toBe(true)
  })

  it('ignores option labels when they are disabled', () => {
    expect(
      hasMetadataValidationError(
        configWithField({ optionLabelsEnabled: false }),
        inputContract,
        outputContract,
      ),
    ).toBe(false)
  })

  describe('tokens', () => {
    const tokenOutputContract = new Map([
      ['total', { key: 'total', type: 'NUMBER' }],
    ]) as never

    const outputConfig = (field: object) =>
      ({
        inputSections: [],
        outputTotal: { uid: 'hero', key: '', label: { is: '' } },
        outputSections: [{ key: 'o1', fields: [field] }],
      } as never)

    it('fails for an unknown token in an output content row', () => {
      expect(
        hasMetadataValidationError(
          outputConfig({
            uid: 'c1',
            kind: 'content',
            content: { is: '{{output.nope}}' },
          }),
          inputContract,
          tokenOutputContract,
        ),
      ).toBe(true)
    })

    it('fails for an unknown token in an output label', () => {
      expect(
        hasMetadataValidationError(
          outputConfig({
            uid: 'v1',
            kind: 'value',
            key: 'total',
            label: { is: '{{output.nope}}' },
          }),
          inputContract,
          tokenOutputContract,
        ),
      ).toBe(true)
    })

    it('fails for an output token in an input content row', () => {
      expect(
        hasMetadataValidationError(
          {
            inputSections: [
              {
                key: 's1',
                fields: [
                  {
                    uid: 'c1',
                    kind: 'content',
                    content: { is: '{{output.total}}' },
                  },
                ],
              },
            ],
            outputTotal: { uid: 'hero', key: '', label: { is: '' } },
            outputSections: [],
          } as never,
          inputContract,
          tokenOutputContract,
        ),
      ).toBe(true)
    })

    it('passes when every token resolves', () => {
      expect(
        hasMetadataValidationError(
          {
            inputSections: [
              {
                key: 's1',
                fields: [
                  {
                    uid: 'u1',
                    kind: 'field',
                    key: 'status',
                    size: 'large',
                    label: { is: 'Hjúskaparstaða' },
                  },
                  {
                    uid: 'c1',
                    kind: 'content',
                    content: { is: 'Sjá {{input.status}}' },
                  },
                ],
              },
            ],
            outputTotal: { uid: 'hero', key: '', label: { is: '' } },
            outputSections: [
              {
                key: 'o1',
                fields: [
                  {
                    uid: 'v1',
                    kind: 'value',
                    key: 'total',
                    label: { is: 'Samtals' },
                  },
                  {
                    uid: 'c2',
                    kind: 'content',
                    content: { is: 'Samtals: {{output.total}}' },
                  },
                ],
              },
            ],
          } as never,
          inputContract,
          tokenOutputContract,
        ),
      ).toBe(false)
    })
  })

  describe('object outputs', () => {
    const objectOutputContract = new Map([
      [
        'periodOne',
        {
          key: 'periodOne',
          type: 'OBJECT',
          itemFields: [{ key: 'upphaed', type: 'NUMBER' }],
        },
      ],
    ]) as never

    const configWithItem = (itemKey: string) =>
      ({
        inputSections: [],
        outputTotal: { uid: 'hero', key: '', label: { is: '' } },
        outputSections: [
          {
            key: 'o',
            fields: [
              {
                uid: 'f1',
                kind: 'value',
                key: 'periodOne',
                itemFields: [{ uid: 'i1', key: itemKey }],
              },
            ],
          },
        ],
      } as never)

    it('passes when the item key exists on the object output', () => {
      expect(
        hasMetadataValidationError(
          configWithItem('upphaed'),
          new Map(),
          objectOutputContract,
        ),
      ).toBe(false)
    })

    it('fails when the item key is missing from the object output', () => {
      expect(
        hasMetadataValidationError(
          configWithItem('other'),
          new Map(),
          objectOutputContract,
        ),
      ).toBe(true)
    })
  })
})
