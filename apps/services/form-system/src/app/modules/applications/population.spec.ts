import { BadGatewayException } from '@nestjs/common'
import { AssetTypes, FieldTypesEnum } from '@island.is/form-system/shared'
import { getLocalPopulationMock, parsePopulation } from './population'

describe('getLocalPopulationMock', () => {
  it.each([
    { isTest: true, nodeEnv: 'development', name: 'local', allowed: true },
    { isTest: false, nodeEnv: 'development', name: 'local', allowed: false },
    { isTest: true, nodeEnv: 'development', name: undefined, allowed: true },
    { isTest: false, nodeEnv: 'development', name: undefined, allowed: false },
    { isTest: true, nodeEnv: 'development', name: 'dev', allowed: false },
    { isTest: true, nodeEnv: 'production', name: 'local', allowed: false },
    { isTest: true, nodeEnv: 'test', name: 'local', allowed: false },
  ])(
    'allows mocks only for local test applications: %j',
    ({ isTest, nodeEnv, name, allowed }) => {
      const environment: NodeJS.ProcessEnv = {
        ...process.env,
        NODE_ENV: nodeEnv,
      }
      if (name === undefined) {
        delete environment.name
      } else {
        environment.name = name
      }
      const env = jest.replaceProperty(process, 'env', environment)
      try {
        const mock = getLocalPopulationMock(
          FieldTypesEnum.RADIO_BUTTONS,
          isTest,
        )
        if (allowed) {
          expect(mock?.items.length).toBeGreaterThan(0)
        } else {
          expect(mock).toBeUndefined()
        }
      } finally {
        env.restore()
      }
    },
  )
})

describe('parsePopulation', () => {
  it('accepts radio options with one optional default and localized labels', () => {
    const items = [
      {
        value: { value: 'first', label: { is: 'Fyrsti', en: 'First' } },
        isSelected: true,
      },
      { value: { value: 'second' } },
    ]
    expect(parsePopulation({ items }, FieldTypesEnum.RADIO_BUTTONS)).toEqual({
      items: items.map((item) => ({ ...item, displayMetadata: {} })),
    })
    expect(
      parsePopulation({ items: [] }, FieldTypesEnum.RADIO_BUTTONS),
    ).toEqual({ items: [] })
  })

  it.each(
    [
      [{ value: {} }],
      [{ value: { value: '' } }],
      [{ value: { value: 'first', checkboxValue: false } }],
      [{ value: { value: 'first' } }, { value: { value: 'first' } }],
      [
        { value: { value: 'first' }, isSelected: true },
        { value: { value: 'second' }, isSelected: true },
      ],
    ].map((items) => ({ items })),
  )('rejects invalid radio options %j', ({ items }) => {
    expect(() =>
      parsePopulation({ items }, FieldTypesEnum.RADIO_BUTTONS),
    ).toThrow(BadGatewayException)
  })

  it.each([
    [FieldTypesEnum.EMAIL, { email: 'demo@example.com' }],
    [FieldTypesEnum.PHONE_NUMBER, { phoneNumber: '+3545812345' }],
    [FieldTypesEnum.PHONE_NUMBER, { phoneNumber: '+354 581-2345' }],
    [FieldTypesEnum.PHONE_NUMBER, { phoneNumber: '(354) 581-2345' }],
    [FieldTypesEnum.PHONE_NUMBER, { phoneNumber: '5812345' }],
    [FieldTypesEnum.NUMBERBOX, { number: 0 }],
    [FieldTypesEnum.NUMBERBOX, { number: -12.5 }],
  ])('accepts %s population value %j', (fieldType, value) => {
    expect(parsePopulation({ items: [{ value }] }, fieldType)).toEqual({
      items: [{ value, displayMetadata: {} }],
    })
  })

  it.each([
    [FieldTypesEnum.EMAIL, {}],
    [FieldTypesEnum.EMAIL, { email: '' }],
    [FieldTypesEnum.EMAIL, { email: 'invalid-email' }],
    [FieldTypesEnum.EMAIL, { email: 123 }],
    [FieldTypesEnum.EMAIL, { phoneNumber: '5812345' }],
    [FieldTypesEnum.PHONE_NUMBER, {}],
    [FieldTypesEnum.PHONE_NUMBER, { phoneNumber: '   ' }],
    [FieldTypesEnum.PHONE_NUMBER, { phoneNumber: '123' }],
    [FieldTypesEnum.PHONE_NUMBER, { phoneNumber: 'not-a-phone-number' }],
    [FieldTypesEnum.PHONE_NUMBER, { phoneNumber: '-------' }],
    [FieldTypesEnum.PHONE_NUMBER, { phoneNumber: '+++++++' }],
    [FieldTypesEnum.PHONE_NUMBER, { phoneNumber: '()()()()' }],
    [FieldTypesEnum.PHONE_NUMBER, { phoneNumber: 5812345 }],
    [FieldTypesEnum.PHONE_NUMBER, { email: 'demo@example.com' }],
    [FieldTypesEnum.NUMBERBOX, {}],
    [FieldTypesEnum.NUMBERBOX, { number: null }],
    [FieldTypesEnum.NUMBERBOX, { number: '125' }],
    [FieldTypesEnum.NUMBERBOX, { number: NaN }],
    [FieldTypesEnum.NUMBERBOX, { number: Infinity }],
    [FieldTypesEnum.NUMBERBOX, { iskNumber: '125' }],
  ])('rejects invalid %s population value %j', (fieldType, value) => {
    expect(() => parsePopulation({ items: [{ value }] }, fieldType)).toThrow(
      BadGatewayException,
    )
  })

  it.each(['0', '500', '125.000', '-100', '-125.000'])(
    'accepts formatted ISK amount %s',
    (iskNumber) => {
      expect(
        parsePopulation(
          { items: [{ value: { iskNumber } }] },
          FieldTypesEnum.ISK_NUMBERBOX,
        ),
      ).toEqual({
        items: [{ value: { iskNumber }, displayMetadata: {} }],
      })
    },
  )

  it.each([
    {},
    { iskNumber: '' },
    { iskNumber: '12.34' },
    { iskNumber: '-' },
    { iskNumber: '--100' },
    { iskNumber: '1,5' },
    { iskNumber: 100 },
    { text: '100' },
  ])('rejects invalid ISK population value %j', (value) => {
    expect(() =>
      parsePopulation({ items: [{ value }] }, FieldTypesEnum.ISK_NUMBERBOX),
    ).toThrow(BadGatewayException)
  })

  it('accepts vehicle registration, model, and localized color without a property number', () => {
    const value = {
      registrationNumber: 'AB123',
      model: 'Toyota Corolla',
      color: { is: 'Blár', en: 'Blue' },
    }
    expect(
      parsePopulation(
        { items: [{ value }] },
        FieldTypesEnum.ASSETS,
        AssetTypes.VEHICLE,
      ),
    ).toEqual({ items: [{ value, displayMetadata: {} }] })
  })

  it.each([
    { model: 'Toyota' },
    { registrationNumber: '  ' },
    { propertyNumber: '1234567' },
    { registrationNumber: 'AB123', propertyNumber: '1234567' },
  ])('rejects invalid vehicle population values %j', (value) => {
    expect(() =>
      parsePopulation(
        { items: [{ value }] },
        FieldTypesEnum.ASSETS,
        AssetTypes.VEHICLE,
      ),
    ).toThrow(BadGatewayException)
  })

  it('preserves real-estate population keys', () => {
    const value = {
      propertyNumber: '1234567',
      address: 'Test address',
      postalCode: '101',
      municipality: 'Test municipality',
    }
    expect(
      parsePopulation(
        { items: [{ value }] },
        FieldTypesEnum.ASSETS,
        AssetTypes.REAL_ESTATE,
      ),
    ).toEqual({ items: [{ value, displayMetadata: {} }] })
  })

  it('uses vehicle-shaped local mock data for vehicle assets', () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      NODE_ENV: 'development',
      name: 'local',
    })
    try {
      const mock = getLocalPopulationMock(
        FieldTypesEnum.ASSETS,
        true,
        AssetTypes.VEHICLE,
      )
      expect(
        parsePopulation(
          mock,
          FieldTypesEnum.ASSETS,
          AssetTypes.VEHICLE,
        ).items.map((item) => item.value.registrationNumber),
      ).toEqual(['AB123', 'CD456'])
    } finally {
      env.restore()
    }
  })

  it.each([
    [FieldTypesEnum.ASSETS, AssetTypes.VEHICLE],
    [FieldTypesEnum.ASSETS, AssetTypes.REAL_ESTATE],
    [FieldTypesEnum.DROPDOWN_LIST, undefined],
    [FieldTypesEnum.RADIO_BUTTONS, undefined],
  ] as const)(
    'omits local mock metadata labels for %s / %s',
    (fieldType, assetType) => {
      const env = jest.replaceProperty(process, 'env', {
        ...process.env,
        NODE_ENV: 'development',
        name: 'local',
      })
      try {
        const mock = getLocalPopulationMock(fieldType, true, assetType)
        expect(mock?.items.length).toBeGreaterThan(0)
        for (const item of mock?.items ?? []) {
          expect(item.displayMetadata ?? {}).not.toHaveProperty('label')
          if (fieldType !== FieldTypesEnum.RADIO_BUTTONS) {
            expect(item).not.toHaveProperty('displayMetadata')
          }
        }
        if (fieldType === FieldTypesEnum.RADIO_BUTTONS) {
          expect(mock?.items[0].displayMetadata).toHaveProperty('tooltip')
        }
        expect(() => parsePopulation(mock, fieldType, assetType)).not.toThrow()
      } finally {
        env.restore()
      }
    },
  )

  it('accepts a plain prefill and an empty successful item list', () => {
    const value = { nationalId: '1234567890' }
    const empty = { items: [] }
    expect(
      parsePopulation({ items: [{ value }] }, FieldTypesEnum.NATIONAL_ID),
    ).toEqual({ items: [{ value, displayMetadata: {} }] })
    expect(parsePopulation(empty, FieldTypesEnum.FILE)).toEqual(empty)
  })

  it('accepts empty upload slots and initializes blank values', () => {
    expect(parsePopulation({ items: [{}] }, FieldTypesEnum.FILE)).toEqual({
      items: [{ value: {}, displayMetadata: {} }],
    })
  })

  it.each([FieldTypesEnum.FILE, FieldTypesEnum.CHECKBOX])(
    'keeps %s mock labels only in metadata',
    (fieldType) => {
      const env = jest.replaceProperty(process, 'env', {
        ...process.env,
        NODE_ENV: 'development',
        name: 'local',
      })
      try {
        const mock = getLocalPopulationMock(fieldType, true)
        const items = parsePopulation(mock, fieldType).items
        expect(items.length).toBeGreaterThan(0)
        if (fieldType === FieldTypesEnum.CHECKBOX) {
          expect(
            items.filter((item) => item.displayMetadata.isRequired),
          ).toEqual([items[0]])
        }
        for (const item of items) {
          expect(item.value).not.toHaveProperty('label')
          expect(item.displayMetadata.label).toEqual({
            is: expect.any(String),
            en: expect.any(String),
          })
        }
      } finally {
        env.restore()
      }
    },
  )

  it('accepts only boolean requirements on checkbox metadata', () => {
    expect(() =>
      parsePopulation(
        {
          items: [
            {
              value: { checkboxValue: false },
              displayMetadata: { isRequired: 'true' },
            },
          ],
        },
        FieldTypesEnum.CHECKBOX,
      ),
    ).toThrow(BadGatewayException)
    expect(() =>
      parsePopulation(
        {
          items: [{ displayMetadata: { isRequired: true } }],
        },
        FieldTypesEnum.FILE,
      ),
    ).toThrow(BadGatewayException)
  })

  it.each([FieldTypesEnum.FILE, FieldTypesEnum.CHECKBOX])(
    'rejects misplaced %s value labels',
    (fieldType) => {
      expect(() =>
        parsePopulation(
          {
            items: [
              {
                value: {
                  value: 'option',
                  ...(fieldType === FieldTypesEnum.CHECKBOX && {
                    checkboxValue: false,
                  }),
                  label: { is: 'Label' },
                },
              },
            ],
          },
          fieldType,
        ),
      ).toThrow(BadGatewayException)
    },
  )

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
