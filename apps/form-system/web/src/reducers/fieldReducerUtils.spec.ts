import { FormSystemField, FormSystemSection } from '@island.is/api/schema'
import { SectionTypes } from '@island.is/form-system/enums'
import {
  ApplicationState,
  FieldTypesEnum,
  hasFieldValueError,
} from '@island.is/form-system/ui'
import { setFieldValue } from './fieldReducerUtils'
import { fieldReducer } from './fieldReducer'

jest.mock('@island.is/form-system/ui', () => ({
  applyDependencyVisibility: jest.requireActual(
    '../../../../../libs/portals/form-system/ui-components/src/lib/applyDependencyVisibility',
  ).applyDependencyVisibility,
  FieldTypesEnum: {
    CHECKBOX: 'CHECKBOX',
    DROPDOWN_LIST: 'DROPDOWN_LIST',
    RADIO_BUTTONS: 'RADIO_BUTTONS',
    TEXTBOX: 'TEXTBOX',
  },
  SectionTypes: jest.requireActual('@island.is/form-system/enums').SectionTypes,
  hasFieldValueError: jest.requireActual(
    '../../../../../libs/portals/form-system/ui-components/src/lib/hasFieldValueError',
  ).hasFieldValueError,
}))

const createField = (id: string, fieldType: string): FormSystemField => ({
  id,
  screenId: 'screen',
  name: { is: id, en: id },
  isPartOfMultiset: false,
  isRequired: false,
  fieldType,
  values: [0, 1].map((index) => ({
    id: `${id}-${index}`,
    json:
      fieldType === FieldTypesEnum.CHECKBOX
        ? { checkboxValue: true }
        : { label: { is: 'Selected', en: 'Selected' }, value: 'selected' },
  })),
  list: [{ id: `${id}-option`, label: { is: 'Selected', en: 'Selected' } }],
})

const createState = (
  fieldType: string,
  hiddenTarget: string,
): ApplicationState => {
  const sections: FormSystemSection[] = [
    {
      id: 'controls',
      sectionType: SectionTypes.INPUT,
      screens: [
        {
          id: 'controls-screen',
          sectionId: 'controls',
          fields: [createField('controller', FieldTypesEnum.CHECKBOX)],
        },
      ],
    },
    {
      id: 'section',
      sectionType: SectionTypes.INPUT,
      screens: [
        {
          id: 'screen',
          sectionId: 'section',
          fields: [
            createField('choice', fieldType),
            {
              ...createField('text', FieldTypesEnum.TEXTBOX),
              values: [{ id: 'text-value', json: { text: 'Keep this' } }],
            },
          ],
        },
      ],
    },
  ]

  return {
    application: {
      id: 'application',
      sections,
      dependencies: [
        {
          parentProp: 'controller',
          childProps: [hiddenTarget],
          isSelected: true,
        },
      ],
    },
    sections,
    screens: [],
    currentSection: { index: 0, data: sections[0] },
    currentScreen: { index: 0, data: sections[0].screens?.[0] ?? undefined },
    errors: [],
    screenError: {
      hasError: false,
      title: { is: '', en: '' },
      message: { is: '', en: '' },
    },
  }
}

const choiceField = (state: ApplicationState) =>
  state.sections[1].screens?.[0]?.fields?.[0]

it.each([false, true])(
  'updates one checkbox-group row and enforces its required mode (all: %s)',
  (requireAllCheckboxes) => {
    const state = createState(FieldTypesEnum.CHECKBOX, 'unrelated')
    state.currentSection = { index: 1, data: state.sections[1] }
    state.currentScreen = {
      index: 0,
      data: state.sections[1].screens?.[0] ?? undefined,
    }
    const field = choiceField(state)
    if (!field) throw new Error('Missing checkbox-group fixture')
    field.fieldSettings = { isCheckboxGroup: true, requireAllCheckboxes }
    field.list = [
      { id: 'email', value: 'email', label: { is: 'Email' } },
      { id: 'sms', value: 'sms', label: { is: 'SMS' } },
    ]
    field.values = [
      {
        id: 'email-answer',
        order: 0,
        json: { checkboxValue: false, value: 'email' },
      },
      {
        id: 'sms-answer',
        order: 1,
        json: { checkboxValue: false, value: 'sms' },
      },
    ]
    expect(hasFieldValueError(field)).toBe(true)

    const updated = fieldReducer(state, {
      type: 'SET_CHECKBOX_VALUE',
      payload: { id: field.id, valueIndex: 1, value: true },
    })
    const updatedField = choiceField(updated)
    if (!updatedField) throw new Error('Missing updated checkbox-group fixture')
    expect(updatedField.values).toEqual([
      field.values[0],
      { ...field.values[1], json: { checkboxValue: true, value: 'sms' } },
    ])
    expect(hasFieldValueError(updatedField, 0)).toBe(requireAllCheckboxes)
    expect(hasFieldValueError(updatedField, 1)).toBe(requireAllCheckboxes)
  },
)

it('updates only the populated upload slot that received a file', () => {
  const state = createState('FILE', 'choice')
  state.currentSection = { index: 1, data: state.sections[1] }
  state.currentScreen = {
    index: 0,
    data: state.sections[1].screens?.[0] ?? undefined,
  }
  const field = choiceField(state)
  if (!field) throw new Error('Missing upload field fixture')
  field.values = [
    { id: 'first', json: { s3Key: ['first.pdf'] } },
    {
      id: 'second',
      json: {},
      displayMetadata: { label: { en: 'Second' } },
    },
  ]

  const updated = fieldReducer(state, {
    type: 'SET_FILES',
    payload: { id: field.id, valueIndex: 1, value: ['second.pdf'] },
  })
  expect(choiceField(updated)?.values).toEqual([
    field.values[0],
    { ...field.values[1], json: { s3Key: ['second.pdf'] } },
  ])
})

it('keeps external dependents visible until the last selected repeated parent is cleared', () => {
  const state = createState(FieldTypesEnum.TEXTBOX, 'choice')
  const screen = state.currentScreen?.data
  const parent = screen?.fields?.[0]
  if (!screen || !parent) throw new Error('Missing controller fixture')
  screen.isMulti = true
  parent.isPartOfMultiset = true

  const firstOff = setFieldValue(state, 'checkboxValue', 'controller', false, 0)
  expect(firstOff.application.dependencies?.[0]?.isSelected).toBe(true)
  expect(choiceField(firstOff)?.isHidden).toBe(false)

  const allOff = setFieldValue(
    firstOff,
    'checkboxValue',
    'controller',
    false,
    1,
  )
  expect(allOff.application.dependencies?.[0]?.isSelected).toBe(false)
  expect(choiceField(allOff)?.isHidden).toBe(true)

  const restored = setFieldValue(allOff, 'checkboxValue', 'controller', true, 0)
  const unchanged = setFieldValue(
    restored,
    'checkboxValue',
    'controller',
    true,
    0,
  )
  expect(unchanged.application.dependencies?.[0]?.isSelected).toBe(true)
  expect(choiceField(unchanged)?.isHidden).toBe(false)
})

it.each([
  {
    values: [
      {
        id: 'child',
        order: 0,
        json: { name: 'Selected child', nationalId: '0101202989' },
      },
    ],
  },
  { values: [] },
])(
  'replaces field values throughout the screen-save state (case %#)',
  ({ values }) => {
    const state = createState(FieldTypesEnum.TEXTBOX, 'choice')
    state.currentSection = { index: 1, data: state.sections[1] }
    state.currentScreen = {
      index: 0,
      data: state.sections[1].screens?.[0] ?? undefined,
    }

    const updated = fieldReducer(state, {
      type: 'SET_FIELD_VALUES',
      payload: { id: 'choice', values },
    })

    expect(choiceField(updated)?.values).toEqual(values)
    expect(updated.application.sections).toBe(updated.sections)
    expect(updated.currentScreen?.data).toBe(updated.sections[1].screens?.[0])
    expect(updated.currentSection.data).toBe(updated.sections[1])
    expect(updated.sections[1].screens?.[0]?.fields?.[1]).toBe(
      state.sections[1].screens?.[0]?.fields?.[1],
    )
    expect(choiceField(state)?.values).toHaveLength(2)
  },
)

describe.each([
  FieldTypesEnum.CHECKBOX,
  FieldTypesEnum.DROPDOWN_LIST,
  FieldTypesEnum.RADIO_BUTTONS,
])('hidden %s values', (fieldType) => {
  it.each(['choice', 'screen', 'section'])(
    'clears all selections when %s is hidden and leaves them cleared when shown',
    (hiddenTarget) => {
      const state = createState(fieldType, hiddenTarget)
      const hidden = setFieldValue(state, 'checkboxValue', 'controller', false)
      const resetJson =
        fieldType === FieldTypesEnum.CHECKBOX
          ? { checkboxValue: false }
          : { label: null, value: null }

      expect(choiceField(hidden)?.values).toEqual([
        { id: 'choice-0', json: resetJson },
        { id: 'choice-1', json: resetJson },
      ])
      expect(hidden.sections[1].screens?.[0]?.fields?.[1]?.values).toEqual([
        { id: 'text-value', json: { text: 'Keep this' } },
      ])
      expect(hidden.application.sections).toBe(hidden.sections)
      expect(hidden.currentScreen?.data).toBe(hidden.sections[0].screens?.[0])
      expect(choiceField(state)?.values?.[0]?.json).not.toEqual(resetJson)

      const shown = setFieldValue(hidden, 'checkboxValue', 'controller', true)
      expect(shown.sections[1].isHidden).toBe(false)
      expect(shown.sections[1].screens?.[0]?.isHidden).toBe(false)
      expect(choiceField(shown)?.isHidden).toBe(false)
      expect(choiceField(shown)?.values).toEqual(choiceField(hidden)?.values)
    },
  )

  it.each(['choice', 'screen', 'section'])(
    'turns off dependencies controlled by choices inside hidden %s',
    (hiddenTarget) => {
      const state = createState(fieldType, hiddenTarget)
      state.sections[0].screens?.[0]?.fields?.push(
        createField('dependent', FieldTypesEnum.CHECKBOX),
        createField('nested', FieldTypesEnum.DROPDOWN_LIST),
      )
      const parentProp =
        fieldType === FieldTypesEnum.CHECKBOX ? 'choice' : 'choice-option'
      state.application.dependencies?.push(
        { parentProp, childProps: ['dependent'], isSelected: true },
        { parentProp: 'dependent', childProps: ['nested'], isSelected: true },
      )

      const hidden = setFieldValue(state, 'checkboxValue', 'controller', false)
      expect(
        hidden.application.dependencies?.every((dep) => !dep?.isSelected),
      ).toBe(true)
      const fields = hidden.currentScreen?.data?.fields
      expect(fields?.find((field) => field?.id === 'dependent')).toMatchObject({
        isHidden: true,
        values: [
          { json: { checkboxValue: false } },
          { json: { checkboxValue: false } },
        ],
      })
      expect(fields?.find((field) => field?.id === 'nested')).toMatchObject({
        isHidden: true,
        values: [
          { json: { label: null, value: null } },
          { json: { label: null, value: null } },
        ],
      })
    },
  )

  it.each(['dependent-section', 'dependent-screen', 'dependent'])(
    'hides and resets downstream choices when a hidden choice controls %s',
    (dependentTarget) => {
      const state = createState(fieldType, 'choice')
      const parentProp =
        fieldType === FieldTypesEnum.CHECKBOX ? 'choice' : 'choice-option'
      state.sections.push({
        id: 'dependent-section',
        sectionType: SectionTypes.INPUT,
        screens: [
          {
            id: 'dependent-screen',
            sectionId: 'dependent-section',
            fields: [createField('dependent', fieldType)],
          },
        ],
      })
      state.sections[0].screens?.[0]?.fields?.push(
        createField('last', FieldTypesEnum.CHECKBOX),
      )
      const dependentParent =
        fieldType === FieldTypesEnum.CHECKBOX ? 'dependent' : 'dependent-option'
      state.application.dependencies?.push(
        { parentProp, childProps: [dependentTarget], isSelected: true },
        { parentProp: dependentParent, childProps: ['last'], isSelected: true },
      )

      const hidden = setFieldValue(state, 'checkboxValue', 'controller', false)
      const dependentSection = hidden.sections[2]
      const dependentScreen = dependentSection.screens?.[0]
      const dependentField = dependentScreen?.fields?.[0]
      const resetJson =
        fieldType === FieldTypesEnum.CHECKBOX
          ? { checkboxValue: false }
          : { label: null, value: null }

      expect(dependentSection.isHidden).toBe(
        dependentTarget === 'dependent-section',
      )
      expect(dependentScreen?.isHidden).toBe(dependentTarget !== 'dependent')
      expect(dependentField).toMatchObject({
        isHidden: true,
        values: [{ json: resetJson }, { json: resetJson }],
      })
      expect(
        hidden.currentScreen?.data?.fields?.find(
          (field) => field?.id === 'last',
        ),
      ).toMatchObject({
        isHidden: true,
        values: [
          { json: { checkboxValue: false } },
          { json: { checkboxValue: false } },
        ],
      })
      expect(
        hidden.application.dependencies?.every(
          (dependency) => !dependency?.isSelected,
        ),
      ).toBe(true)

      const shown = setFieldValue(hidden, 'checkboxValue', 'controller', true)
      expect(choiceField(shown)?.isHidden).toBe(false)
      expect(shown.sections[2].screens?.[0]?.fields?.[0]).toEqual(
        dependentField,
      )
      expect(
        shown.currentScreen?.data?.fields?.find(
          (field) => field?.id === 'last',
        ),
      ).toMatchObject({ isHidden: true })
    },
  )

  it('preserves choices and their dependencies when another parent keeps them visible', () => {
    const state = createState(fieldType, 'choice')
    const parentProp =
      fieldType === FieldTypesEnum.CHECKBOX ? 'choice' : 'choice-option'
    state.application.dependencies?.push(
      { parentProp: 'other', childProps: ['choice'], isSelected: true },
      { parentProp, childProps: ['text'], isSelected: true },
    )

    const updated = setFieldValue(state, 'checkboxValue', 'controller', false)
    expect(choiceField(updated)?.isHidden).toBe(false)
    expect(choiceField(updated)?.values).toEqual(choiceField(state)?.values)
    expect(
      updated.application.dependencies?.find(
        (dependency) => dependency?.parentProp === parentProp,
      )?.isSelected,
    ).toBe(true)
  })
})
