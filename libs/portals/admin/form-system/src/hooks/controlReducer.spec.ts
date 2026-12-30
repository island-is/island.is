import {
  FormSystemField,
  FormSystemScreen,
  FormSystemSection,
} from '@island.is/api/schema'
import {
  FamilyTypes,
  FieldTypesEnum,
  SectionTypes,
} from '@island.is/form-system/enums'
import { describe, expect, it, jest } from '@jest/globals'
import { ControlState, controlReducer } from './controlReducer'

const createState = (sections: FormSystemSection[] = []): ControlState => ({
  activeItem: { type: 'Section', data: undefined },
  activeListItem: null,
  form: {
    id: 'form',
    name: { is: '' },
    status: 'IN_DEVELOPMENT',
    created: '2026-01-01T00:00:00Z',
    modified: '2026-01-01T00:00:00Z',
    allowProceedOnValidationFail: false,
    draftDaysToLive: 0,
    enableApplicationPdfDownload: false,
    hasSummaryScreen: false,
    isInaccessible: false,
    isTranslated: false,
    submissionDaysToLive: 0,
    validateEligibility: false,
    sections,
  },
  organizationNationalId: null,
  isReadOnly: false,
})

it('applies a saved requirement to its original field after navigation', () => {
  const state = createState()
  state.form.fields = [
    {
      id: 'group',
      name: {},
      fieldType: FieldTypesEnum.CHECKBOX,
      screenId: 'screen',
      isRequired: false,
      isPartOfMultiset: false,
      list: [{ id: 'option' }, { id: 'other' }],
    },
  ]
  const updated = controlReducer(state, {
    type: 'CHANGE_LIST_ITEM',
    payload: {
      fieldId: 'group',
      id: 'option',
      property: 'isRequired',
      value: true,
    },
  })
  expect(updated.activeItem).toBe(state.activeItem)
  expect(updated.form.fields?.[0]?.list).toEqual([
    { id: 'option', isRequired: true },
    { id: 'other' },
  ])
})

it.each(['missing option', 'different field', 'non-field selection'])(
  'ignores stale list-item changes for %s',
  (change) => {
    const state = createState()
    const field: FormSystemField = {
      id: 'field',
      name: {},
      screenId: 'screen',
      isRequired: false,
      isPartOfMultiset: false,
      list: [{ id: 'option', subLabel: { en: 'Manual edit' } }],
    }
    if (change !== 'non-field selection')
      state.activeItem = { type: 'Field', data: field }
    state.form.fields = [field]
    expect(
      controlReducer(state, {
        type: 'CHANGE_LIST_ITEM',
        payload: {
          property: 'subLabel',
          lang: 'en',
          value: 'Translated',
          id: change === 'missing option' ? 'removed' : 'option',
          fieldId: change === 'different field' ? 'different' : 'field',
        },
      }),
    ).toBe(state)
  },
)

it('keeps other default selections when checking a checkbox-group option', () => {
  const state = createState()
  const field: FormSystemField = {
    id: 'field',
    name: { is: 'Field' },
    screenId: 'screen',
    fieldType: FieldTypesEnum.CHECKBOX,
    isRequired: false,
    isPartOfMultiset: false,
    fieldSettings: { isCheckboxGroup: true },
    list: [
      { id: 'email', isSelected: true },
      { id: 'sms', isSelected: false },
    ],
  }
  state.activeItem = { type: 'Field', data: field }
  state.form.fields = [field]

  const result = controlReducer(state, {
    type: 'SET_LIST_ITEM_SELECTED',
    payload: { id: 'sms' },
  })

  expect(result.form.fields?.[0]?.list).toEqual([
    { id: 'email', isSelected: true },
    { id: 'sms', isSelected: true },
  ])
})

it('clears only field-parent dependencies when enabling checkbox group mode', () => {
  const state = createState()
  const field: FormSystemField = {
    id: 'field',
    name: {},
    screenId: 'screen',
    fieldType: FieldTypesEnum.CHECKBOX,
    isRequired: false,
    isPartOfMultiset: false,
    fieldSettings: { isCheckboxGroup: false },
    list: [{ id: 'option' }],
  }
  state.activeItem = { type: 'Field', data: field }
  state.form.fields = [field]
  const dependencies = [
    { parentProp: field.id, childProps: ['child'] },
    { parentProp: 'option', childProps: ['option-child'] },
    { parentProp: 'other-parent', childProps: [field.id, 'other-child'] },
  ]
  state.form.dependencies = dependencies
  const update = jest.fn()
  const group = controlReducer(state, {
    type: 'SET_FIELD_SETTINGS',
    payload: { property: 'isCheckboxGroup', value: true, update },
  })
  expect(group.form.dependencies).toEqual(dependencies.slice(1))
  expect(state.form.dependencies).toEqual(dependencies)
  expect(state.form.dependencies).toHaveLength(3)
  expect(update).toHaveBeenCalledWith({
    type: 'Field',
    data: expect.objectContaining({
      fieldSettings: expect.objectContaining({ isCheckboxGroup: true }),
    }),
  })

  const single = controlReducer(group, {
    type: 'SET_FIELD_SETTINGS',
    payload: { property: 'isCheckboxGroup', value: false, update },
  })
  expect(single.form.dependencies).toEqual(dependencies.slice(2))
  expect(single.form.fields?.[0]?.list).toEqual([])
  expect(single.activeListItem).toBeNull()
  expect(field.list).toEqual([{ id: 'option' }])
})

it.each([false, true])(
  'removes field-parent dependencies only when enabling Populate (enabled: %s)',
  (shouldPopulate) => {
    const state = createState()
    const field: FormSystemField = {
      id: 'field',
      name: {},
      screenId: 'screen',
      fieldType: FieldTypesEnum.CHECKBOX,
      isRequired: false,
      isPartOfMultiset: false,
      fieldSettings: { shouldPopulate: false },
    }
    const dependencies = [
      { parentProp: field.id, childProps: ['child'] },
      { parentProp: 'option', childProps: ['option-child'] },
      { parentProp: 'other-parent', childProps: [field.id] },
    ]
    state.activeItem = { type: 'Field', data: field }
    state.form.fields = [field]
    state.form.dependencies = dependencies
    const update = jest.fn()
    const result = controlReducer(state, {
      type: 'SET_ANY_FIELD_SETTING',
      payload: { property: 'shouldPopulate', value: shouldPopulate, update },
    })
    expect(result.form.dependencies).toEqual(
      shouldPopulate ? dependencies.slice(1) : dependencies,
    )
    expect(state.form.dependencies).toEqual(dependencies)
    expect(state.form.dependencies).toHaveLength(3)
    expect(update).toHaveBeenCalledWith({
      type: 'Field',
      data: expect.objectContaining({
        fieldSettings: expect.objectContaining({ shouldPopulate }),
      }),
    })
  },
)

it('clears checkbox list items and only their parent dependencies when enabling Populate', () => {
  const state = createState()
  const field: FormSystemField = {
    id: 'field',
    name: {},
    screenId: 'screen',
    fieldType: FieldTypesEnum.CHECKBOX,
    isRequired: true,
    isPartOfMultiset: false,
    fieldSettings: { isCheckboxGroup: true },
    list: [{ id: 'option' }],
  }
  const dependencies = [
    { parentProp: field.id, childProps: ['child'] },
    { parentProp: 'option', childProps: ['option-child'] },
    { parentProp: 'other-parent', childProps: [field.id] },
  ]
  state.activeItem = { type: 'Field', data: field }
  state.activeListItem = { id: 'option' }
  state.form.fields = [field]
  state.form.dependencies = dependencies
  const update = jest.fn()
  const populated = controlReducer(state, {
    type: 'SET_ANY_FIELD_SETTING',
    payload: { property: 'shouldPopulate', value: true, update },
  })
  expect(populated.form.dependencies).toEqual(dependencies.slice(2))
  expect(populated.form.fields?.[0]).toMatchObject({
    list: [],
    fieldSettings: {
      shouldPopulate: true,
      isCheckboxGroup: false,
    },
  })
  expect(populated.activeListItem).toBeNull()
  expect(update).toHaveBeenCalledWith({
    type: 'Field',
    data: expect.objectContaining({
      list: [],
      fieldSettings: expect.objectContaining({
        isCheckboxGroup: false,
        shouldPopulate: true,
      }),
    }),
  })
  expect(state.form.dependencies).toEqual(dependencies)
  expect(field.list).toEqual([{ id: 'option' }])
  const restored = controlReducer(populated, {
    type: 'SET_ANY_FIELD_SETTING',
    payload: { property: 'shouldPopulate', value: false, update },
  })
  expect(restored.form.fields?.[0]?.list).toEqual([])
  expect(restored.form.fields?.[0]?.fieldSettings?.isCheckboxGroup).toBe(false)
  expect(restored.form.dependencies).toEqual(dependencies.slice(2))
})

it('updates screen request connections without changing dependencies or the previous state', () => {
  const state = createState()
  const screen: FormSystemScreen = {
    id: 'screen',
    sectionId: 'section',
    shouldValidate: true,
    inputFieldIds: ['old-field'],
  }
  state.activeItem = { type: 'Screen', data: screen }
  state.form.screens = [screen]
  const result = controlReducer(state, {
    type: 'SET_SCREEN_INPUT_FIELD_IDS',
    payload: { value: ['previous-field'] },
  })
  expect(result.form.screens?.[0]?.inputFieldIds).toEqual(['previous-field'])
  expect(result.activeItem.data).toBe(result.form.screens?.[0])
  expect(result.form.dependencies).toBe(state.form.dependencies)
  expect(screen.inputFieldIds).toEqual(['old-field'])
})

describe('CHANGE_SUBMISSION_URL', () => {
  const setup = () => {
    const state = createState()
    const field: FormSystemField = {
      id: 'field',
      name: { is: 'Field' },
      screenId: 'screen',
      fieldType: FieldTypesEnum.RADIO_BUTTONS,
      isRequired: false,
      isPartOfMultiset: false,
      fieldSettings: {
        shouldPopulate: true,
        inputFieldIds: ['input'],
        isReadonly: true,
        isSingleColumn: true,
      },
    }
    const applicant: FormSystemField = {
      ...field,
      id: 'applicant',
      fieldType: FieldTypesEnum.APPLICANT,
      fieldSettings: {
        shouldPopulate: false,
        inputFieldIds: [],
        isPhoneRequired: false,
        isEmailRequired: false,
        applicantType: 'INDIVIDUAL',
      },
    }
    const screen: FormSystemScreen = {
      id: 'screen',
      sectionId: 'section',
      shouldValidate: true,
      inputFieldIds: ['input'],
    }
    state.form.submissionServiceUrl = 'external'
    state.form.validateEligibility = true
    state.form.fields = [
      field,
      applicant,
      { ...field, id: 'no-settings', fieldSettings: null },
    ]
    state.form.screens = [screen]
    return { state, field, applicant, screen }
  }

  it.each(['Field', 'Screen'] as const)(
    'removes population settings and connections from the form and active %s without mutating saved data',
    (type) => {
      const { state, field, applicant, screen } = setup()
      state.activeItem = { type, data: type === 'Field' ? field : screen }
      const result = controlReducer(state, {
        type: 'CHANGE_SUBMISSION_URL',
        payload: { value: 'zendesk' },
      })

      expect(result.form.screens?.[0]).toMatchObject({
        inputFieldIds: [],
        shouldValidate: false,
      })
      expect(result.form.fields?.[0]?.fieldSettings).toEqual({
        isSingleColumn: true,
      })
      expect(result.form.fields?.[1]?.fieldSettings).toEqual({
        isPhoneRequired: false,
        isEmailRequired: true,
        applicantType: 'INDIVIDUAL',
      })
      expect(result.form.fields?.[2]?.fieldSettings).toBeNull()
      expect(result.activeItem.data).toBe(
        type === 'Field' ? result.form.fields?.[0] : result.form.screens?.[0],
      )
      expect(result.form.validateEligibility).toBe(false)
      expect(field.fieldSettings?.shouldPopulate).toBe(true)
      expect(field.fieldSettings?.inputFieldIds).toEqual(['input'])
      expect(applicant.fieldSettings?.isEmailRequired).toBe(false)
      expect(screen.inputFieldIds).toEqual(['input'])
      expect(screen.shouldValidate).toBe(true)

      const switchedBack = controlReducer(result, {
        type: 'CHANGE_SUBMISSION_URL',
        payload: { value: 'external' },
      })
      expect(switchedBack.form.fields).toBe(result.form.fields)
      expect(switchedBack.form.screens).toBe(result.form.screens)
    },
  )

  it('removes only Zendesk mappings when choosing an external URL on a copy', () => {
    const { state, field } = setup()
    state.form.submissionServiceUrl = ''
    const settings = { ...field.fieldSettings, zendeskTicketFieldId: '123' }
    field.fieldSettings = {
      ...settings,
      zendeskIsCustomField: true,
      zendeskCustomFieldId: '456',
    }
    state.activeItem = { type: 'Field', data: field }
    const result = controlReducer(state, {
      type: 'CHANGE_SUBMISSION_URL',
      payload: { value: 'external' },
    })
    expect(result.form.fields?.[0]?.fieldSettings).toEqual(settings)
    expect(result.activeItem.data).toBe(result.form.fields?.[0])
    expect(result.form.screens).toBe(state.form.screens)
    expect(result.form.validateEligibility).toBe(true)
  })

  it('preserves connections when switching between non-Zendesk services', () => {
    const { state } = setup()
    const result = controlReducer(state, {
      type: 'CHANGE_SUBMISSION_URL',
      payload: { value: 'other-service' },
    })
    expect(result.form.fields).toBe(state.form.fields)
    expect(result.form.screens).toBe(state.form.screens)
  })
})

describe('CHANGE_FIELD_TEXT', () => {
  const field: FormSystemField = {
    id: 'field',
    name: { is: 'Field' },
    screenId: 'screen',
    isRequired: false,
    isPartOfMultiset: false,
    informationText: { is: 'Instructions', en: 'English instructions' },
    tooltip: { is: 'Help', en: 'English help' },
    fieldSettings: {
      isLarge: true,
      subLabel: { is: 'Sublabel', en: 'English sublabel' },
    },
  }

  it.each(['informationText', 'tooltip', 'subLabel'] as const)(
    'updates localized %s in both the active field and form without losing other content',
    (property) => {
      const state = createState()
      state.activeItem = { type: 'Field', data: field }
      state.form.fields = [field]

      const result = controlReducer(state, {
        type: 'CHANGE_FIELD_TEXT',
        payload: { property, lang: 'is', newValue: 'Updated' },
      })
      const updated = result.form.fields?.[0]
      const text =
        property === 'subLabel'
          ? updated?.fieldSettings?.subLabel
          : updated?.[property]
      expect(text?.is).toBe('Updated')
      expect(text?.en).toBe(
        property === 'subLabel'
          ? field.fieldSettings?.subLabel?.en
          : field[property]?.en,
      )
      expect(result.activeItem.data).toBe(updated)
      expect(updated?.fieldSettings?.isLarge).toBe(true)
      expect(field.informationText?.is).toBe('Instructions')
      expect(field.tooltip?.is).toBe('Help')
      expect(field.fieldSettings?.subLabel?.is).toBe('Sublabel')
    },
  )

  it('updates applicant content without replacing the selected section', () => {
    const state = createState()
    state.activeItem = { type: 'Section', data: { id: 'parties' } }
    state.form.fields = [field]

    const result = controlReducer(state, {
      type: 'CHANGE_FIELD_TEXT',
      payload: {
        property: 'informationText',
        fieldId: field.id,
        lang: 'is',
        newValue: 'Applicant instructions',
      },
    })

    expect(result.activeItem).toBe(state.activeItem)
    expect(result.form.fields?.[0]?.informationText?.is).toBe(
      'Applicant instructions',
    )
  })
})

describe('ADD_SECTION', () => {
  it('inserts before summary and preserves the surrounding sections', () => {
    const state = createState([
      { id: 'parties', sectionType: SectionTypes.PARTIES, displayOrder: 0 },
      { id: 'input', sectionType: SectionTypes.INPUT, displayOrder: 1 },
      { id: 'summary', sectionType: SectionTypes.SUMMARY, displayOrder: 2 },
      { id: 'payment', sectionType: SectionTypes.INPUT, displayOrder: 3 },
    ])

    const result = controlReducer(state, {
      type: 'ADD_SECTION',
      payload: { section: { id: 'new', displayOrder: 4 } },
    })

    expect(result.form.sections?.map((section) => section?.id)).toEqual([
      'parties',
      'input',
      'new',
      'summary',
      'payment',
    ])
    expect(
      result.form.sections?.map((section) => section?.displayOrder),
    ).toEqual([0, 1, 2, 3, 4])
    expect(result.activeItem).toEqual({
      type: 'Section',
      data: { id: 'new', displayOrder: 2, sectionType: SectionTypes.INPUT },
    })
    expect(state.form.sections?.[2]?.displayOrder).toBe(2)
    expect(state.form.sections).toHaveLength(4)
  })

  it('appends when there is no summary', () => {
    const result = controlReducer(
      createState([{ id: 'input', sectionType: SectionTypes.INPUT }]),
      { type: 'ADD_SECTION', payload: { section: { id: 'new' } } },
    )

    expect(result.form.sections?.map((section) => section?.id)).toEqual([
      'input',
      'new',
    ])
    expect(result.activeItem.data?.displayOrder).toBe(1)
  })

  it('adds the first section to an empty form', () => {
    const result = controlReducer(createState(), {
      type: 'ADD_SECTION',
      payload: { section: { id: 'new' } },
    })

    expect(result.form.sections).toEqual([
      { id: 'new', displayOrder: 0, sectionType: SectionTypes.INPUT },
    ])
  })
})

describe('CHANGE_FIELD_TYPE', () => {
  it.each([FieldTypesEnum.TEXTBOX, FieldTypesEnum.PAYMENT_QUANTITY])(
    'resets multiset membership when switching from %s',
    (fieldType) => {
      const field: FormSystemField = {
        id: 'field',
        name: { is: 'Field' },
        screenId: 'screen',
        isRequired: false,
        isPartOfMultiset: true,
        fieldType,
      }
      const otherField = { ...field, id: 'other-field' }
      const state = createState()
      state.activeItem = { type: 'Field', data: field }
      state.form.fields = [field, otherField]
      const update = jest.fn()

      const result = controlReducer(state, {
        type: 'CHANGE_FIELD_TYPE',
        payload: {
          newValue: FieldTypesEnum.FILE,
          fieldSettings: {},
          update,
        },
      })

      expect(result.activeItem.data).toEqual(
        expect.objectContaining({
          fieldType: FieldTypesEnum.FILE,
          isPartOfMultiset: false,
        }),
      )
      expect(result.form.fields?.[0]).toBe(result.activeItem.data)
      expect(result.form.fields?.[1]).toBe(otherField)
      expect(field.isPartOfMultiset).toBe(true)
      expect(update).toHaveBeenCalledWith(result.activeItem)
    },
  )
})

it('clears read-only when Populate is disabled and does not restore it', () => {
  const state = createState()
  const field: FormSystemField = {
    id: 'email',
    fieldType: FieldTypesEnum.EMAIL,
    fieldSettings: { shouldPopulate: true, isReadonly: true },
  }
  state.activeItem = { type: 'Field', data: field }
  state.form.fields = [field]
  const update = jest.fn()

  const disabled = controlReducer(state, {
    type: 'SET_ANY_FIELD_SETTING',
    payload: { property: 'shouldPopulate', value: false, update },
  })
  expect(disabled.form.fields?.[0]?.fieldSettings).toEqual({
    shouldPopulate: false,
  })
  expect(update).toHaveBeenCalledWith(disabled.activeItem)

  const enabled = controlReducer(disabled, {
    type: 'SET_ANY_FIELD_SETTING',
    payload: { property: 'shouldPopulate', value: true, update },
  })
  expect(enabled.form.fields?.[0]?.fieldSettings).toEqual({
    shouldPopulate: true,
  })
})

describe('family field requirements', () => {
  it.each([
    [FieldTypesEnum.FAMILY, FamilyTypes.SPOUSE, false],
    [FieldTypesEnum.FAMILY, FamilyTypes.APPLICANT_INFO, false],
    [FieldTypesEnum.FAMILY, FamilyTypes.CHILD, true],
    [FieldTypesEnum.FAMILY, FamilyTypes.NATIONAL_ID_ESTATE, true],
    [FieldTypesEnum.TEXTBOX, FamilyTypes.SPOUSE, true],
  ])(
    'updates Required for %s when selecting %s (expected: %s)',
    (fieldType, familyType, expectedRequired) => {
      const field: FormSystemField = {
        id: 'family',
        name: { is: 'Family' },
        screenId: 'screen',
        isRequired: true,
        isPartOfMultiset: false,
        fieldType,
        fieldSettings: { familyType: FamilyTypes.CHILD },
      }
      const state = createState()
      state.activeItem = { type: 'Field', data: field }
      state.form.fields = [field]
      const update = jest.fn()

      const result = controlReducer(state, {
        type: 'SET_ANY_FIELD_SETTING',
        payload: { property: 'familyType', value: familyType, update },
      })

      expect(result.form.fields?.[0]?.isRequired).toBe(expectedRequired)
      expect(result.form.fields?.[0]?.fieldSettings?.familyType).toBe(
        familyType,
      )
      expect(result.activeItem.data).toBe(result.form.fields?.[0])
      expect(update).toHaveBeenCalledWith(result.activeItem)
    },
  )
})

describe('child multiset membership', () => {
  const field: FormSystemField = {
    id: 'family',
    name: { is: 'Family' },
    screenId: 'screen',
    isRequired: false,
    isPartOfMultiset: true,
    fieldType: FieldTypesEnum.FAMILY,
    fieldSettings: { familyType: FamilyTypes.SPOUSE },
  }

  it.each([FamilyTypes.CHILD, FamilyTypes.SPOUSE])(
    'clears multiset membership only when selecting %s',
    (familyType) => {
      const state = createState()
      state.activeItem = { type: 'Field', data: field }
      state.form.fields = [field]
      const update = jest.fn()

      const result = controlReducer(state, {
        type: 'SET_ANY_FIELD_SETTING',
        payload: { property: 'familyType', value: familyType, update },
      })

      expect(result.form.fields?.[0]?.isPartOfMultiset).toBe(
        familyType !== FamilyTypes.CHILD,
      )
      expect(result.form.fields?.[0]?.fieldSettings?.familyType).toBe(
        familyType,
      )
      expect(result.activeItem.data).toBe(result.form.fields?.[0])
      expect(update).toHaveBeenCalledWith(result.activeItem)
    },
  )

  it.each([false, true])(
    'keeps child multiset membership disabled when toggled from %s',
    (isPartOfMultiset) => {
      const child = {
        ...field,
        isPartOfMultiset,
        fieldSettings: { familyType: FamilyTypes.CHILD },
      }
      const state = createState()
      state.activeItem = { type: 'Field', data: child }
      state.form.fields = [child]
      const update = jest.fn()

      const result = controlReducer(state, {
        type: 'CHANGE_IS_PART_OF_MULTI',
        payload: { update },
      })

      expect(result.form.fields?.[0]?.isPartOfMultiset).toBe(false)
      expect(result.activeItem.data).toBe(result.form.fields?.[0])
      expect(update).toHaveBeenCalledWith(result.activeItem)
    },
  )
})

describe('currency sum selection cleanup', () => {
  const createField = (field: Partial<FormSystemField>): FormSystemField => ({
    id: 'field',
    name: { is: '' },
    screenId: 'screen',
    isRequired: false,
    isPartOfMultiset: false,
    fieldType: FieldTypesEnum.ISK_NUMBERBOX,
    ...field,
  })

  const setup = () => {
    const currency = createField({ id: 'currency' })
    const sum = createField({
      id: 'sum',
      fieldType: FieldTypesEnum.ISK_SUMBOX,
      fieldSettings: {
        fieldsToSum: ['currency', 'other'],
        zendeskCustomFieldId: 'custom',
      },
    })
    const lastMemberSum = createField({
      id: 'last-member-sum',
      fieldType: FieldTypesEnum.ISK_SUMBOX,
      fieldSettings: { fieldsToSum: ['currency'] },
    })
    const defaultSum = createField({
      id: 'default-sum',
      fieldType: FieldTypesEnum.ISK_SUMBOX,
      fieldSettings: { fieldsToSum: null },
    })
    const initialState = createState()
    const state: ControlState = {
      ...initialState,
      activeItem: { type: 'Field', data: currency },
      form: {
        ...initialState.form,
        fields: [currency, sum, lastMemberSum, defaultSum],
        dependencies: [],
      },
    }
    return { state, currency, sum, defaultSum }
  }

  it.each([false, true])(
    'removes deleted currency IDs with skipActiveItem=%s',
    (skipActiveItem) => {
      const { state, sum, defaultSum } = setup()
      const update = jest.fn()
      if (skipActiveItem) state.activeItem = { type: 'Field', data: sum }

      const result = controlReducer(state, {
        type: 'REMOVE_FIELD',
        payload: { id: 'currency', skipActiveItem, update },
      })

      expect(result.form.fields?.map((field) => field?.id)).toEqual([
        'sum',
        'last-member-sum',
        'default-sum',
      ])
      expect(result.form.fields?.[0]?.fieldSettings).toEqual({
        fieldsToSum: ['other'],
        zendeskCustomFieldId: 'custom',
      })
      expect(result.form.fields?.[1]?.fieldSettings?.fieldsToSum).toEqual([])
      expect(result.form.fields?.[2]).toBe(defaultSum)
      expect(sum.fieldSettings?.fieldsToSum).toEqual(['currency', 'other'])
      expect(update).toHaveBeenCalledTimes(2)
      expect(update).toHaveBeenCalledWith({
        type: 'Field',
        data: result.form.fields?.[0],
      })
      expect(update).toHaveBeenCalledWith({
        type: 'Field',
        data: result.form.fields?.[1],
      })
      if (skipActiveItem) {
        expect(result.activeItem.data).toBe(result.form.fields?.[0])
      } else {
        expect(result.activeItem.type).toBe('Screen')
      }
    },
  )

  it.each([FieldTypesEnum.TEXTBOX, FieldTypesEnum.ISK_NUMBERBOX])(
    'cleans sum selections only when currency fields change away to %s',
    (newValue) => {
      const { state, sum, defaultSum } = setup()
      const update = jest.fn()

      const result = controlReducer(state, {
        type: 'CHANGE_FIELD_TYPE',
        payload: { newValue, fieldSettings: {}, update },
      })

      expect(result.activeItem.data).toEqual(
        expect.objectContaining({ id: 'currency', fieldType: newValue }),
      )
      expect(result.form.fields?.[0]).toBe(result.activeItem.data)
      expect(result.form.fields?.[1]?.fieldSettings?.fieldsToSum).toEqual(
        newValue === FieldTypesEnum.ISK_NUMBERBOX
          ? ['currency', 'other']
          : ['other'],
      )
      expect(result.form.fields?.[2]?.fieldSettings?.fieldsToSum).toEqual(
        newValue === FieldTypesEnum.ISK_NUMBERBOX ? ['currency'] : [],
      )
      expect(result.form.fields?.[3]).toBe(defaultSum)
      expect(sum.fieldSettings?.fieldsToSum).toEqual(['currency', 'other'])
      expect(update).toHaveBeenCalledWith(result.activeItem)
      if (newValue !== FieldTypesEnum.ISK_NUMBERBOX) {
        expect(update).toHaveBeenCalledWith({
          type: 'Field',
          data: result.form.fields?.[1],
        })
        expect(update).toHaveBeenCalledWith({
          type: 'Field',
          data: result.form.fields?.[2],
        })
        expect(update).toHaveBeenCalledTimes(3)
      } else {
        expect(update).toHaveBeenCalledTimes(1)
      }
    },
  )
})
