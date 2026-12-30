import { FormSystemForm } from '@island.is/api/schema'
import {
  ApplicantTypesEnum,
  AssetTypes,
  FieldTypesEnum,
  SectionTypes,
} from '@island.is/form-system/enums'
import {
  createPreviewState,
  getPreviewSections,
  getPreviewSteps,
  getRestrictedPreviewStart,
  updatePreviewFields,
  updateRestrictedPreview,
} from './previewState'
import { getHiddenMultisetFieldIds } from '@island.is/form-system/shared'
import { hasFieldValueError } from '@island.is/form-system/ui'

jest.mock('@island.is/form-system/ui', () => ({
  hasFieldValueError: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/lib/hasFieldValueError',
  ).hasFieldValueError,
  getPreviewPopulatedField: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/lib/previewMockData',
  ).getPreviewPopulatedField,
  applyDependencyVisibility: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/lib/applyDependencyVisibility',
  ).applyDependencyVisibility,
}))

it('updates restricted sections, screens, and fields when the preview login changes', () => {
  const state = createPreviewState({
    ...form,
    sections: [
      ...(form.sections ?? []),
      { id: 'login-section', sectionType: SectionTypes.INPUT },
    ],
    dependencies: [
      {
        parentProp: ApplicantTypesEnum.INDIVIDUAL,
        childProps: ['login-section', 'dependent-screen', 'grandchild'],
      },
    ],
  })
  const init = { type: 'INITIALIZE' }
  const denied = updateRestrictedPreview(state, init, [
    ApplicantTypesEnum.LEGAL_GUARDIAN,
  ])
  const allowed = updateRestrictedPreview(denied, init, [
    ApplicantTypesEnum.INDIVIDUAL,
  ])
  for (const [result, hidden] of [
    [denied, true],
    [allowed, false],
  ] as const) {
    const sections = getPreviewSections(result, true)
    expect(sections.find(({ id }) => id === 'login-section')?.isHidden).toBe(
      hidden,
    )
    const screens = sections.find(({ id }) => id === 'input')?.screens
    expect(
      screens?.find((screen) => screen?.id === 'dependent-screen')?.isHidden,
    ).toBe(hidden)
    expect(
      screens?.[0]?.fields?.find((field) => field?.id === 'grandchild')
        ?.isHidden,
    ).toBe(hidden)
  }
  expect(
    getPreviewSections(denied, false).find(({ id }) => id === 'login-section')
      ?.isHidden,
  ).toBeUndefined()
})

it('scopes restricted preview dependencies by row and updates external dependents after row removal', () => {
  const state = createPreviewState({
    ...form,
    screens: [{ id: 'first', sectionId: 'input', isMulti: true }],
    fields: [
      {
        id: 'parent',
        screenId: 'first',
        name: { is: 'Parent' },
        isRequired: false,
        fieldType: FieldTypesEnum.CHECKBOX,
        isPartOfMultiset: true,
        values: [
          { json: { checkboxValue: false } },
          { json: { checkboxValue: true } },
        ],
      },
      {
        id: 'local',
        screenId: 'first',
        name: { is: 'Local' },
        isRequired: true,
        fieldType: FieldTypesEnum.TEXTBOX,
        isPartOfMultiset: true,
      },
      {
        id: 'external',
        screenId: 'first',
        name: { is: 'External' },
        isRequired: false,
        fieldType: FieldTypesEnum.TEXTBOX,
        isPartOfMultiset: false,
      },
    ],
    dependencies: [{ parentProp: 'parent', childProps: ['local', 'external'] }],
  })
  const selected = updateRestrictedPreview(state, { type: 'INITIALIZE' })
  const screen = getPreviewSections(selected, true)[1].screens?.[0] ?? {}
  expect(
    getHiddenMultisetFieldIds(screen, selected.dependencies, 0).has('local'),
  ).toBe(true)
  expect(
    getHiddenMultisetFieldIds(screen, selected.dependencies, 1).has('local'),
  ).toBe(false)
  expect(
    selected.fields.find((field) => field.id === 'external')?.isHidden,
  ).toBe(false)

  const removed = updateRestrictedPreview(selected, {
    type: 'REMOVE_MULTISET_ITEM',
    payload: { id: 'parent', valueIndex: 1 },
  })
  expect(removed.dependencies[0].isSelected).toBe(false)
  expect(
    removed.fields.find((field) => field.id === 'external')?.isHidden,
  ).toBe(true)
})

it.each([
  {
    values: [
      {
        id: 'value',
        order: 0,
        json: { name: 'Selected child', nationalId: '0101202989' },
      },
    ],
  },
  { values: [] },
])('updates selected child values in preview (case %#)', ({ values }) => {
  const { fields } = createPreviewState(form)

  const updated = updatePreviewFields(fields, {
    type: 'SET_FIELD_VALUES',
    payload: { id: 'child', values },
  })

  expect(updated.find((field) => field.id === 'child')?.values).toEqual(values)
  expect(updated[0]).toBe(fields[0])
  expect(fields.find((field) => field.id === 'child')?.values).toBeUndefined()
})

const form = {
  sections: [
    { id: 'applicants', sectionType: SectionTypes.PARTIES },
    { id: 'input', sectionType: SectionTypes.INPUT },
  ],
  screens: [
    { id: 'applicant-screen', sectionId: 'applicants' },
    { id: 'first', sectionId: 'input' },
    { id: 'dependent-screen', sectionId: 'input' },
  ],
  fields: [
    { id: 'parent', screenId: 'first', fieldType: FieldTypesEnum.CHECKBOX },
    {
      id: 'child',
      screenId: 'dependent-screen',
      fieldType: FieldTypesEnum.CHECKBOX,
    },
    { id: 'grandchild', screenId: 'first', fieldType: FieldTypesEnum.TEXTBOX },
  ],
  dependencies: [
    {
      parentProp: 'parent',
      childProps: ['dependent-screen'],
      isSelected: false,
    },
    { parentProp: 'child', childProps: ['grandchild'], isSelected: false },
  ],
} as unknown as FormSystemForm

it('initializes population only in preview state, separating options from saved answers', () => {
  const fields = [
    {
      id: 'dropdown',
      screenId: 'first',
      fieldType: FieldTypesEnum.DROPDOWN_LIST,
      fieldSettings: { shouldPopulate: true },
      values: [{ json: {} }],
    },
    {
      id: 'asset',
      screenId: 'first',
      fieldType: FieldTypesEnum.ASSETS,
      fieldSettings: {
        shouldPopulate: true,
        assetType: AssetTypes.REAL_ESTATE,
        isDropdown: true,
      },
      values: [{ json: {} }],
    },
    {
      id: 'saved',
      screenId: 'first',
      fieldType: FieldTypesEnum.NATIONAL_ID,
      fieldSettings: { shouldPopulate: true },
      values: [{ json: { nationalId: '0101302989', name: 'Saved name' } }],
    },
    {
      id: 'ordinary',
      screenId: 'first',
      fieldType: FieldTypesEnum.TEXTBOX,
      fieldSettings: { shouldPopulate: false },
    },
  ]
  const state = createPreviewState({ ...form, fields })
  expect(state.fields[0].values?.[0]?.json?.value).toBe('option-1')
  expect(state.fields[0].values).toHaveLength(1)
  expect(state.fields[1].values).toEqual([])
  expect(state.fields[2]).toBe(fields[2])
  expect(state.fields[3]).toBe(fields[3])
  expect(fields[0].values).toEqual([{ json: {} }])
  const edited = updateRestrictedPreview(state, {
    type: 'SET_LIST_VALUE',
    payload: {
      id: 'dropdown',
      value: { label: { is: 'Valkostur 2' }, value: 'option-2' },
    },
  })
  expect(edited.fields[0].values?.[0]?.json?.value).toBe('option-2')
  expect(state.fields[0].values?.[0]?.json?.value).toBe('option-1')
})

it('does not mock unsupported asset types or repeating multiset fields', () => {
  const fields = [
    {
      id: 'unsupported-asset',
      screenId: 'first',
      fieldType: FieldTypesEnum.ASSETS,
      fieldSettings: {
        shouldPopulate: true,
        assetType: 'UNSUPPORTED',
      },
    },
    {
      id: 'repeated',
      screenId: 'first',
      fieldType: FieldTypesEnum.TEXTBOX,
      fieldSettings: { shouldPopulate: true },
      isPartOfMultiset: true,
    },
  ]
  const state = createPreviewState({
    ...form,
    screens: [{ id: 'first', sectionId: 'input', isMulti: true }],
    fields,
  })
  expect(state.fields[0]).toBe(fields[0])
  expect(state.fields[1]).toEqual({
    ...fields[1],
    fieldSettings: { shouldPopulate: false },
  })
  expect(fields[1].fieldSettings.shouldPopulate).toBe(true)
})

it.each([
  ['zendesk', false, false, false],
  ['/service', true, true, true],
  ['/service', true, false, true],
  ['/service', false, true, true],
] as const)(
  'validates preview radio answers in effective population mode for %s, multi=%s, multiset=%s',
  (submissionServiceUrl, isMulti, isPartOfMultiset, populationActive) => {
    const field = {
      id: 'radio',
      screenId: 'first',
      name: { is: 'Radio' },
      fieldType: FieldTypesEnum.RADIO_BUTTONS,
      isRequired: true,
      isPartOfMultiset,
      fieldSettings: { shouldPopulate: true },
      list: [{ id: 'configured', label: { is: 'Configured option' } }],
      values: [{ json: { label: { is: 'Configured option' } } }],
    }
    const { fields } = createPreviewState({
      ...form,
      submissionServiceUrl,
      screens: [{ id: 'first', sectionId: 'input', isMulti }],
      fields: [field],
    })
    expect(fields[0].fieldSettings?.shouldPopulate).toBe(populationActive)
    expect(
      hasFieldValueError({
        ...fields[0],
        values: [{ json: { label: { is: 'Configured option' } } }],
      }),
    ).toBe(populationActive)
    expect(
      hasFieldValueError({
        ...fields[0],
        values: [
          {
            json: {
              value: 'provider-option',
              label: { en: 'Provider option' },
            },
          },
        ],
      }),
    ).toBe(!populationActive)
    if (!populationActive) expect(fields[0].values).toEqual(field.values)
    expect(field.fieldSettings.shouldPopulate).toBe(true)
  },
)

it('initializes vehicle previews without overwriting saved vehicle answers', () => {
  const fields = [false, true].map((isDropdown) => ({
    id: `vehicle-${isDropdown}`,
    screenId: 'first',
    fieldType: FieldTypesEnum.ASSETS,
    fieldSettings: {
      shouldPopulate: true,
      assetType: AssetTypes.VEHICLE,
      isDropdown,
    },
    values: [{ json: {} }],
  }))
  const saved = {
    ...fields[0],
    id: 'saved-vehicle',
    values: [{ json: { registrationNumber: 'ZZ999', model: 'Saved model' } }],
  }
  const state = createPreviewState({ ...form, fields: [...fields, saved] })
  expect(
    state.fields[0].values?.map((value) => value?.json?.registrationNumber),
  ).toEqual(['AB123', 'CD456'])
  expect(state.fields[1].values).toEqual([])
  expect(state.fields[2]).toBe(saved)
  expect(fields[0].values).toEqual([{ json: {} }])
})

it('starts after applicants and skips hidden dependent screens', () => {
  const state = createPreviewState(form)
  const steps = getPreviewSteps(getPreviewSections(state, true))
  expect(steps.map((step) => step.screen?.id)).toEqual([
    'applicant-screen',
    'first',
  ])
  expect(getRestrictedPreviewStart(steps)).toBe(1)
  expect(getPreviewSteps(getPreviewSections(state, false))).toHaveLength(3)
})

it('tracks selections and clears hidden controllers and their cascading dependencies', () => {
  let state = createPreviewState(form)
  state = updateRestrictedPreview(state, {
    type: 'SET_CHECKBOX_VALUE',
    payload: { id: 'parent', value: true },
  })
  expect(getPreviewSteps(getPreviewSections(state, true))).toHaveLength(3)
  state = updateRestrictedPreview(state, {
    type: 'SET_CHECKBOX_VALUE',
    payload: { id: 'child', value: true },
  })
  expect(state.dependencies.every((dependency) => dependency.isSelected)).toBe(
    true,
  )
  state = updateRestrictedPreview(state, {
    type: 'SET_CHECKBOX_VALUE',
    payload: { id: 'parent', value: false },
  })
  expect(state.dependencies.every((dependency) => !dependency.isSelected)).toBe(
    true,
  )
  expect(
    state.fields.find((field) => field.id === 'child')?.values?.[0]?.json
      ?.checkboxValue,
  ).toBe(false)
  expect(form.dependencies?.[0]?.isSelected).toBe(false)
})

it('selects list-option dependencies and uses OR visibility for multiple parents', () => {
  const state = createPreviewState({
    ...form,
    fields: [
      {
        id: 'list',
        screenId: 'first',
        fieldType: FieldTypesEnum.RADIO_BUTTONS,
        list: [
          { id: 'yes', label: { is: 'Já' } },
          { id: 'no', label: { is: 'Nei' } },
        ],
      },
    ],
    dependencies: [
      {
        parentProp: 'yes',
        childProps: ['dependent-screen'],
        isSelected: false,
      },
      { parentProp: 'no', childProps: ['dependent-screen'], isSelected: false },
    ],
  })

  const next = updateRestrictedPreview(state, {
    type: 'SET_LIST_VALUE',
    payload: { id: 'list', value: { label: { is: 'Já' }, value: 'yes' } },
  })
  expect(next.dependencies.map((dependency) => dependency.isSelected)).toEqual([
    true,
    false,
  ])
  expect(getPreviewSteps(getPreviewSections(next, true))).toHaveLength(3)
})

it('updates restricted preview connections for individual checkbox options', () => {
  let state = createPreviewState({
    ...form,
    fields: [
      {
        id: 'list',
        screenId: 'first',
        fieldType: FieldTypesEnum.CHECKBOX,
        isPartOfMultiset: false,
        fieldSettings: { isCheckboxGroup: true },
        list: [{ id: 'yes' }, { id: 'no' }],
        values: [
          { json: { checkboxValue: false } },
          { json: { checkboxValue: false } },
        ],
      },
    ],
    dependencies: [
      {
        parentProp: 'yes',
        childProps: ['dependent-screen'],
        isSelected: false,
      },
      {
        parentProp: 'no',
        childProps: ['dependent-screen'],
        isSelected: false,
      },
    ],
  })
  state = updateRestrictedPreview(state, {
    type: 'SET_CHECKBOX_VALUE',
    payload: { id: 'list', value: true, valueIndex: 1 },
  })
  expect(state.dependencies.map((dependency) => dependency.isSelected)).toEqual(
    [false, true],
  )
  expect(getPreviewSteps(getPreviewSections(state, true))).toHaveLength(3)
  state = updateRestrictedPreview(state, {
    type: 'SET_CHECKBOX_VALUE',
    payload: { id: 'list', value: false, valueIndex: 1 },
  })
  expect(state.dependencies.map((dependency) => dependency.isSelected)).toEqual(
    [false, false],
  )
  expect(getPreviewSteps(getPreviewSections(state, true))).toHaveLength(2)
})
