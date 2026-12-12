import { ApplicationMapper } from './application.mapper'
import {
  ApplicantTypesEnum,
  FieldTypesEnum,
  getHiddenMultisetFieldIds,
  SectionTypes,
} from '@island.is/form-system/shared'
import { Form } from '../../forms/models/form.model'
import { Application } from './application.model'
import { FieldDto } from '../../fields/models/dto/field.dto'
import { ScreenDto } from '../../screens/models/dto/screen.dto'
import { SectionDto } from '../../sections/models/dto/section.dto'

jest.mock('@island.is/form-system/shared', () => {
  const actual = jest.requireActual<
    typeof import('@island.is/form-system/shared')
  >('@island.is/form-system/shared')
  return {
    ...actual,
    getHiddenMultisetFieldIds: jest.fn(actual.getHiddenMultisetFieldIds),
  }
})

describe('ApplicationMapper application JSON', () => {
  it.each([
    [FieldTypesEnum.CHECKBOX, true, true, false],
    [FieldTypesEnum.CHECKBOX, false, true, true],
    [FieldTypesEnum.TEXTBOX, true, true, true],
    [FieldTypesEnum.RADIO_BUTTONS, true, true, true],
    [FieldTypesEnum.TEXTBOX, true, false, false],
  ])(
    'maps %s group=%s multiset=%s to multiset=%s',
    (fieldType, isCheckboxGroup, isPartOfMultiset, expected) => {
      const form = {
        sections: [
          {
            id: 'section',
            sectionType: SectionTypes.INPUT,
            screens: [
              {
                id: 'screen',
                fields: [
                  {
                    fieldType,
                    fieldSettings: { isCheckboxGroup },
                    isPartOfMultiset,
                  },
                ],
              },
            ],
          },
        ],
      } as Form
      const mapped = new ApplicationMapper().mapFormToApplicationDto(
        form,
        {} as Application,
      )
      expect(
        mapped.sections?.[0]?.screens?.[0]?.fields?.[0]?.isPartOfMultiset,
      ).toBe(expected)
    },
  )

  it.each([
    {
      submissionServiceUrl: 'external',
      shouldValidate: true,
    },
    {
      submissionServiceUrl: 'zendesk',
      shouldValidate: false,
    },
  ])(
    'maps per-screen validation for $submissionServiceUrl',
    ({ submissionServiceUrl, shouldValidate }) => {
      const form = {
        submissionServiceUrl,
        sections: [
          {
            id: 'section',
            sectionType: SectionTypes.INPUT,
            screens: [
              { id: 'enabled', shouldValidate: true },
              { id: 'disabled', shouldValidate: false },
            ],
          },
        ],
      } as Form
      const mapped = new ApplicationMapper().mapFormToApplicationDto(
        form,
        {} as Application,
      )

      expect(
        mapped.sections?.[0]?.screens?.map((s) => s.shouldValidate),
      ).toEqual([shouldValidate, false])
    },
  )

  it.each(['', 'shared-value'])(
    'exports configured checkbox labels from the list when option values are %j',
    (optionValue) => {
      const mapper = new ApplicationMapper()
      const labels = [
        { is: '', en: 'Email' },
        { is: 'SMS', en: '' },
        { is: 'Post', en: 'Post' },
      ]
      const values = [
        { order: 0, json: { checkboxValue: true, value: optionValue } },
        { order: 1, json: { checkboxValue: false, value: optionValue } },
      ]
      const screen = Object.assign(new ScreenDto(), {
        identifier: 'screen',
        fields: [
          Object.assign(new FieldDto(), {
            id: 'field-id',
            identifier: 'notifications',
            name: { is: 'Notifications', en: 'Notifications' },
            fieldType: FieldTypesEnum.CHECKBOX,
            fieldSettings: { isCheckboxGroup: true },
            list: labels.map((label, displayOrder) => ({
              id: `option-${displayOrder}`,
              label,
              displayOrder,
              value: optionValue,
              subLabel: { is: 'Description', en: 'Description' },
              tooltip: { is: 'Help', en: 'Help' },
            })),
            values,
          }),
        ],
      })
      const original = JSON.stringify(screen)
      const expectedValues = labels.map((label, order) => ({
        ...(values[order] ?? { order, json: { checkboxValue: false } }),
        displayMetadata: { label },
      }))
      const exports = [
        mapper.mapScreenToNotificationFields(screen),
        mapper.mapApplicationDtoToApplicationJsonDto({
          sections: [Object.assign(new SectionDto(), { screens: [screen] })],
        }).fields,
      ]
      for (const fields of exports) {
        expect(
          fields.map(({ identifier, fieldTitle, values }) => ({
            identifier,
            fieldTitle,
            values,
          })),
        ).toEqual([
          {
            identifier: 'notifications',
            fieldTitle: { is: 'Notifications', en: 'Notifications' },
            values: expectedValues,
          },
        ])
      }
      expect(JSON.stringify(screen)).toBe(original)
    },
  )

  it.each([FieldTypesEnum.CHECKBOX, FieldTypesEnum.FILE])(
    'exports each %s item label as displayMetadata beside its answer',
    (fieldType) => {
      const mapper = new ApplicationMapper()
      const values = [0, 1].map((order) => ({
        order,
        json:
          fieldType === FieldTypesEnum.CHECKBOX
            ? { checkboxValue: order === 0, value: `option-${order}` }
            : {
                value: `slot-${order}`,
                s3Key: [`application/${order}_document.pdf`],
              },
        displayMetadata: {
          label: {
            is: order === 0 ? ` Heiti ${order} ` : '',
            en: order === 0 ? '' : `Label ${order}`,
          },
          subLabel: { is: 'Undirtexti', en: 'Sublabel' },
          tooltip: { is: 'Hjálp', en: 'Help' },
        },
      }))
      const original = JSON.stringify(values)
      const expected = values.map(({ order, json, displayMetadata }) => ({
        order,
        json,
        displayMetadata: { label: displayMetadata.label },
      }))
      const screen = Object.assign(new ScreenDto(), {
        identifier: 'screen',
        fields: [
          Object.assign(new FieldDto(), {
            identifier: 'field',
            fieldType,
            values,
          }),
        ],
      })
      expect(mapper.mapScreenToNotificationFields(screen)[0].values).toEqual(
        expected,
      )
      const application = {
        sections: [Object.assign(new SectionDto(), { screens: [screen] })],
      }
      expect(
        mapper.mapApplicationDtoToApplicationJsonDto(application).fields[0]
          .values,
      ).toEqual(expected)
      expect(JSON.stringify(values)).toBe(original)
      for (const value of values) {
        expect(value.json).not.toHaveProperty('label')
      }
    },
  )

  it.each([FieldTypesEnum.CHECKBOX, FieldTypesEnum.FILE])(
    'omits %s export metadata when its label is missing, empty, or whitespace-only',
    (fieldType) => {
      const mapper = new ApplicationMapper()
      const values = [
        undefined,
        { is: '', en: '' },
        { is: ' \n', en: '\t' },
      ].map((label, order) => ({
        order,
        json:
          fieldType === FieldTypesEnum.CHECKBOX
            ? { checkboxValue: false }
            : { s3Key: [] },
        displayMetadata: { label, tooltip: { is: 'Hjálp', en: 'Help' } },
      }))
      const screen = Object.assign(new ScreenDto(), {
        fields: [Object.assign(new FieldDto(), { fieldType, values })],
      })
      const expected = values.map(({ order, json }) => ({ order, json }))
      expect(mapper.mapScreenToNotificationFields(screen)[0].values).toEqual(
        expected,
      )
      expect(
        mapper.mapApplicationDtoToApplicationJsonDto({
          sections: [Object.assign(new SectionDto(), { screens: [screen] })],
        }).fields[0].values,
      ).toEqual(expected)
    },
  )

  it.each([
    {
      fieldType: FieldTypesEnum.DROPDOWN_LIST,
      json: {
        value: 'option-1',
        label: { is: 'Valkostur 1', en: 'Option 1' },
        text: null,
        number: null,
        nationalId: null,
        checkboxValue: null,
      },
      expected: {
        value: 'option-1',
        label: { is: 'Valkostur 1', en: 'Option 1' },
      },
    },
    {
      fieldType: FieldTypesEnum.NUMBERBOX,
      json: {
        number: 0,
        checkboxValue: false,
        text: '',
        months: [],
        date: null,
        label: undefined,
      },
      expected: { number: 0, checkboxValue: false, text: '', months: [] },
    },
  ])(
    'omits null placeholders from $fieldType notification values without changing stored or submitted answers',
    ({ fieldType, json, expected }) => {
      const mapper = new ApplicationMapper()
      const screen = Object.assign(new ScreenDto(), {
        id: 'screen',
        sectionId: 'section',
        identifier: 'screen',
        fields: [
          Object.assign(new FieldDto(), {
            id: 'field',
            identifier: 'field',
            fieldType,
            values: [{ order: 0, json }],
          }),
        ],
      })
      expect(mapper.mapScreenToNotificationFields(screen)[0].values).toEqual([
        { order: 0, json: expected },
      ])
      expect(screen.fields[0].values[0].json).toEqual(json)
      expect(
        mapper.mapApplicationDtoToApplicationJsonDto({
          sections: [Object.assign(new SectionDto(), { screens: [screen] })],
        }).fields[0].values,
      ).toEqual([{ order: 0, json }])
    },
  )

  it('sends only selected visible earlier answers, with their original screen identifiers', () => {
    const mapper = new ApplicationMapper()
    const createScreen = (
      id: string,
      sectionId: string,
      displayOrder: number,
      isHidden = false,
    ) =>
      Object.assign(new ScreenDto(), {
        id,
        identifier: `${id}-identifier`,
        sectionId,
        displayOrder,
        isHidden,
        fields: [
          Object.assign(new FieldDto(), {
            id: `${id}-field`,
            identifier: `${id}-answer`,
            fieldType: FieldTypesEnum.TEXTBOX,
            values: [{ order: 0, json: { text: id } }],
          }),
          Object.assign(new FieldDto(), {
            id: `${id}-hidden`,
            fieldType: FieldTypesEnum.TEXTBOX,
            isHidden: true,
            values: [{ order: 0, json: { text: 'Hidden answer' } }],
          }),
        ],
      })
    const application = {
      sections: [
        Object.assign(new SectionDto(), {
          id: 'current-section',
          displayOrder: 1,
          screens: [
            createScreen('next', 'current-section', 2),
            createScreen('current', 'current-section', 1),
            createScreen('previous', 'current-section', 0),
          ],
        }),
        Object.assign(new SectionDto(), {
          id: 'earlier-section',
          displayOrder: 0,
          screens: [
            createScreen('earlier', 'earlier-section', 9),
            createScreen('hidden-screen', 'earlier-section', 10, true),
          ],
        }),
        Object.assign(new SectionDto(), {
          id: 'hidden-section',
          displayOrder: -1,
          isHidden: true,
          screens: [createScreen('hidden-section-screen', 'hidden-section', 0)],
        }),
      ],
    }
    const fields = mapper.mapConnectedFieldsToApplicationJsonFields(
      application,
      'current',
      [
        'previous-field',
        'earlier-field',
        'current-field',
        'next-field',
        'earlier-hidden',
        'hidden-screen-field',
        'hidden-section-screen-field',
        'deleted-field',
        'previous-field',
      ],
    )
    expect(
      fields.map(({ identifier, screenIdentifier, values }) => ({
        identifier,
        screenIdentifier,
        values,
      })),
    ).toEqual([
      {
        identifier: 'earlier-answer',
        screenIdentifier: 'earlier-identifier',
        values: [{ order: 0, json: { text: 'earlier' } }],
      },
      {
        identifier: 'previous-answer',
        screenIdentifier: 'previous-identifier',
        values: [{ order: 0, json: { text: 'previous' } }],
      },
    ])
    expect(
      mapper.mapConnectedFieldsToApplicationJsonFields(
        application,
        'current',
        [],
      ),
    ).toEqual([])
  })

  it('evaluates selected multiset answers against unselected parent values', () => {
    const mapper = new ApplicationMapper()
    const application = {
      dependencies: [
        {
          parentProp: 'parent',
          childProps: ['child'],
          isSelected: true,
        },
      ],
      sections: [
        Object.assign(new SectionDto(), {
          id: 'section',
          screens: [
            Object.assign(new ScreenDto(), {
              id: 'previous',
              sectionId: 'section',
              displayOrder: 0,
              isMulti: true,
              fields: [
                Object.assign(new FieldDto(), {
                  id: 'parent',
                  fieldType: FieldTypesEnum.CHECKBOX,
                  isPartOfMultiset: true,
                  values: [
                    { order: 0, json: { checkboxValue: false } },
                    { order: 1, json: { checkboxValue: true } },
                  ],
                }),
                Object.assign(new FieldDto(), {
                  id: 'child',
                  identifier: 'child',
                  fieldType: FieldTypesEnum.TEXTBOX,
                  isPartOfMultiset: true,
                  values: [
                    { order: 0, json: { text: 'Hidden' } },
                    { order: 1, json: { text: 'Visible' } },
                  ],
                }),
              ],
            }),
            Object.assign(new ScreenDto(), {
              id: 'current',
              sectionId: 'section',
              displayOrder: 1,
            }),
          ],
        }),
      ],
    }
    expect(
      mapper.mapConnectedFieldsToApplicationJsonFields(application, 'current', [
        'child',
      ]),
    ).toEqual([
      expect.objectContaining({
        identifier: 'child',
        values: [{ order: 1, json: { text: 'Visible' } }],
      }),
    ])
  })

  it('omits answers under a login-restricted section for the wrong login', () => {
    const mapper = new ApplicationMapper()
    const form = {
      sections: [
        {
          id: 'restricted-section',
          sectionType: SectionTypes.INPUT,
          screens: [
            {
              id: 'screen',
              fields: [
                {
                  id: 'answer',
                  identifier: 'answer',
                  fieldType: FieldTypesEnum.TEXTBOX,
                  values: [{ order: 0, json: { text: 'Answer' } }],
                },
              ],
            },
          ],
        },
      ],
    } as Form
    const application = {
      dependencies: [
        {
          parentProp: ApplicantTypesEnum.LEGAL_GUARDIAN,
          childProps: ['restricted-section'],
          isSelected: true,
        },
      ],
    } as Application
    const withLogin = (type: string) =>
      mapper.mapApplicationDtoToApplicationJsonDto(
        mapper.mapFormToApplicationDto(form, application, [type]),
      ).fields

    expect(withLogin(ApplicantTypesEnum.INDIVIDUAL)).toEqual([])
    expect(withLogin(ApplicantTypesEnum.LEGAL_GUARDIAN)).toEqual([
      expect.objectContaining({ identifier: 'answer' }),
    ])
  })

  it.each([
    [FieldTypesEnum.RADIO_BUTTONS, 'zendesk', true, true, false],
    [FieldTypesEnum.RADIO_BUTTONS, '/service', true, true, true],
    [FieldTypesEnum.DROPDOWN_LIST, '/service', true, true, true],
    [FieldTypesEnum.TEXTBOX, '/service', true, true, false],
    [FieldTypesEnum.RADIO_BUTTONS, '/service', true, false, true],
    [FieldTypesEnum.RADIO_BUTTONS, '/service', false, true, true],
  ] as const)(
    'maps effective population mode for %s on %s, multi=%s, multiset=%s',
    (
      fieldType,
      submissionServiceUrl,
      isMulti,
      isPartOfMultiset,
      shouldPopulate,
    ) => {
      const fieldSettings = {
        shouldPopulate: true,
        inputFieldIds: ['connected'],
      }
      const values = [
        {
          id: 'answer',
          order: 0,
          json: { label: { is: 'Configured option' } },
        },
      ]
      const form = {
        submissionServiceUrl,
        sections: [
          {
            id: 'section',
            sectionType: SectionTypes.INPUT,
            screens: [
              {
                id: 'screen',
                isMulti,
                fields: [
                  {
                    id: 'radio',
                    fieldType,
                    fieldSettings,
                    isPartOfMultiset,
                    values,
                  },
                ],
              },
            ],
          },
        ],
      } as Form
      const mapped = new ApplicationMapper().mapFormToApplicationDto(
        form,
        {} as Application,
      )
      const field = mapped.sections?.[0]?.screens?.[0]?.fields?.[0]
      expect(field?.fieldSettings).toEqual({
        shouldPopulate,
        inputFieldIds: ['connected'],
      })
      expect(field?.values).toMatchObject(values)
      expect(fieldSettings.shouldPopulate).toBe(true)
    },
  )

  it.each([false, true])(
    'filters values and caches row visibility only for multiset=%s',
    (isMulti) => {
      jest.mocked(getHiddenMultisetFieldIds).mockClear()
      const mapper = new ApplicationMapper()
      const fields = [
        Object.assign(new FieldDto(), {
          id: 'parent',
          identifier: 'parent',
          fieldType: FieldTypesEnum.CHECKBOX,
          isPartOfMultiset: true,
          values: [
            { order: 0, json: { checkboxValue: false } },
            { order: 1, json: { checkboxValue: true } },
          ],
        }),
        Object.assign(new FieldDto(), {
          id: 'child',
          identifier: 'child',
          fieldType: FieldTypesEnum.TEXTBOX,
          isPartOfMultiset: true,
          values: [
            { order: 0, json: { text: 'Hidden answer' } },
            { order: 1, json: { text: 'Visible answer' } },
          ],
        }),
        Object.assign(new FieldDto(), {
          id: 'standalone',
          identifier: 'standalone',
          fieldType: FieldTypesEnum.TEXTBOX,
          isPartOfMultiset: false,
          values: [{ order: 0, json: { text: 'Standalone answer' } }],
        }),
      ]
      const json = mapper.mapApplicationDtoToApplicationJsonDto({
        dependencies: [
          {
            parentProp: 'parent',
            childProps: ['child', 'standalone'],
            isSelected: true,
          },
        ],
        sections: [
          Object.assign(new SectionDto(), {
            screens: [Object.assign(new ScreenDto(), { isMulti, fields })],
          }),
        ],
      })
      expect(
        json.fields.find((field) => field.identifier === 'child')?.values,
      ).toEqual(
        isMulti
          ? [{ order: 1, json: { text: 'Visible answer' } }]
          : fields[1].values,
      )
      expect(
        json.fields.find((field) => field.identifier === 'standalone')?.values,
      ).toHaveLength(1)
      expect(fields[1].values).toHaveLength(2)
      expect(getHiddenMultisetFieldIds).toHaveBeenCalledTimes(isMulti ? 2 : 0)
    },
  )

  it('includes the localized form name in the X-Road JSON', () => {
    const mapper = new ApplicationMapper()

    const applicationJson = mapper.mapApplicationDtoToApplicationJsonDto({
      id: 'application-id',
      slug: 'form-slug',
      formName: { is: 'Heiti eyðublaðs', en: 'Form name' },
      sections: [],
    })

    expect(JSON.parse(JSON.stringify(applicationJson))).toMatchObject({
      id: 'application-id',
      slug: 'form-slug',
      formName: { is: 'Heiti eyðublaðs', en: 'Form name' },
    })
  })
})
