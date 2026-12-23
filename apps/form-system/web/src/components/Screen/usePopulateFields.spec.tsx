import { useMutation } from '@apollo/client'
import { FormSystemField, FormSystemScreen } from '@island.is/api/schema'
import {
  ApplicationStatus,
  AssetTypes,
  FieldTypesEnum,
} from '@island.is/form-system/enums'
import type { Action, ApplicationState } from '@island.is/form-system/ui'
import { applyDependencyVisibility } from '@island.is/form-system/ui'
import { act, renderHook, waitFor } from '@testing-library/react'
import { fieldReducer } from '../../reducers/fieldReducer'
import { applicationReducer } from '../../reducers/applicationReducer'
import { usePopulateFields } from './usePopulateFields'

let mockState: ApplicationState
const mockNotify = jest.fn()
const mockDispatch = jest.fn()

jest.mock('../../context/ApplicationProvider', () => ({
  useApplicationContext: () => ({ state: mockState, dispatch: mockDispatch }),
}))
jest.mock('@apollo/client', () => ({ useMutation: jest.fn() }))
jest.mock('@island.is/form-system/graphql', () => ({
  removeTypename: (value: unknown) => value,
}))
jest.mock('@island.is/form-system/ui', () => ({
  ...jest.requireActual('@island.is/form-system/enums'),
  applyDependencyVisibility: jest.requireActual(
    '../../../../../../libs/portals/form-system/ui-components/src/lib/applyDependencyVisibility',
  ).applyDependencyVisibility,
}))

const dropdown: FormSystemField = {
  id: 'dropdown',
  screenId: 'target',
  fieldType: FieldTypesEnum.DROPDOWN_LIST,
  fieldSettings: { shouldPopulate: true, inputFieldIds: ['connected'] },
  values: [{ id: 'answer', json: { value: 'saved' } }],
}
const initialOptions = [{ json: { value: 'old' } }]
const freshOptions = [{ json: { value: 'new' } }]
const unrelatedOptions = [{ json: { value: 'unrelated' } }]
const independentDropdown: FormSystemField = {
  ...dropdown,
  id: 'independent-dropdown',
  fieldSettings: { shouldPopulate: true },
  values: [{ id: 'independent-answer', json: { value: 'independent-saved' } }],
}
const response = (options = initialOptions) => ({
  data: {
    notifyFormSystemExternalSystem: {
      operationSuccessful: true,
      screen: { id: 'target', fields: [dropdown] },
      populationOptions: options,
    },
  },
})

beforeEach(() => {
  jest.clearAllMocks()
  mockDispatch.mockImplementation((action: Action) => {
    mockState = fieldReducer(applicationReducer(mockState, action), action)
  })
  const earlier: FormSystemScreen = {
    id: 'earlier',
    sectionId: 'earlier-section',
    isHidden: false,
    fields: ['connected', 'unrelated'].map((id) => ({
      id,
      screenId: 'earlier',
      fieldType: FieldTypesEnum.TEXTBOX,
      isHidden: false,
      values: [{ json: { text: 'original' } }],
    })),
  }
  const target: FormSystemScreen = {
    id: 'target',
    sectionId: 'section',
    isHidden: false,
    fields: [dropdown, independentDropdown],
  }
  const section = {
    id: 'section',
    isHidden: false,
    screens: [target],
  }
  mockState = {
    application: {
      id: 'application',
      status: ApplicationStatus.DRAFT,
      submissionServiceUrl: 'service',
      dependencies: [],
    },
    sections: [
      { id: 'earlier-section', isHidden: false, screens: [earlier] },
      section,
    ],
    screens: [earlier, target],
    currentSection: { index: 1, data: section },
    currentScreen: { index: 0, data: target },
    populatedOptions: { [independentDropdown.id]: unrelatedOptions },
  }
  mockNotify.mockResolvedValue(response())
  jest
    .mocked(useMutation)
    .mockReturnValue([mockNotify, { loading: false }] as never)
})

const visit = (index: number) => {
  const screen = mockState.sections.flatMap((section) => section.screens ?? [])[
    index
  ]
  const sectionIndex = mockState.sections.findIndex(
    (section) => section.id === screen?.sectionId,
  )
  const section = mockState.sections[sectionIndex]
  if (!screen || !section) throw new Error('Missing screen fixture')
  mockState = {
    ...mockState,
    currentSection: { index: sectionIndex, data: section },
    currentScreen: {
      index: section.screens?.findIndex((item) => item?.id === screen.id) ?? 0,
      data: screen,
    },
  }
}

it('populates once with the unsaved Tengja answer when a field becomes visible', async () => {
  const toggle: FormSystemField = {
    id: 'toggle',
    screenId: 'target',
    name: { is: 'Toggle' },
    isRequired: false,
    isPartOfMultiset: false,
    fieldType: FieldTypesEnum.CHECKBOX,
    values: [{ json: { checkboxValue: false } }],
  }
  mockState.application.dependencies = [
    { parentProp: toggle.id, childProps: [dropdown.id], isSelected: false },
  ]
  const { rerender } = renderHook(
    (fields: FormSystemField[]) => usePopulateFields(fields),
    { initialProps: [toggle] },
  )
  expect(mockNotify).not.toHaveBeenCalled()
  const selected = { ...toggle, values: [{ json: { checkboxValue: true } }] }
  rerender([selected, dropdown])
  await waitFor(() =>
    expect(mockState.populatedOptions?.dropdown).toEqual(initialOptions),
  )
  rerender([selected, dropdown])
  expect(mockNotify).toHaveBeenCalledTimes(1)
  expect(mockNotify.mock.calls[0][0].variables.input).toMatchObject({
    fieldId: dropdown.id,
    screenDto: { id: 'target', fields: [selected] },
  })
})

it.each([FieldTypesEnum.DROPDOWN_LIST, FieldTypesEnum.RADIO_BUTTONS])(
  'loads options once for repeated %s without replacing its row answers',
  async (fieldType) => {
    const field = {
      ...dropdown,
      fieldType,
      isPartOfMultiset: true,
      values: [
        { id: 'answer', json: { value: 'first-row' } },
        { id: 'second-answer', json: { value: 'second-row' } },
      ],
    }
    const target = {
      ...mockState.screens[1],
      isMulti: true,
      fields: [field],
    }
    mockState.sections[1].screens = [target]
    visit(1)

    const { result } = renderHook(() => usePopulateFields([field]))

    await waitFor(() => expect(result.current.statusFor(field)).toBe('done'))
    expect(mockNotify).toHaveBeenCalledTimes(1)
    expect(mockState.populatedOptions?.[field.id]).toEqual(initialOptions)
    expect(mockState.currentScreen?.data?.fields?.[0]?.values).toEqual(
      field.values,
    )
  },
)

it.each(
  [
    {
      fieldType: FieldTypesEnum.ASSETS,
      savedValue: {
        registrationNumber: '',
        model: 'Saved model',
        color: { is: '', en: '' },
      },
      clearedValue: {
        registrationNumber: '',
        model: '',
        color: { is: '', en: '' },
      },
      populatedValue: { registrationNumber: 'AB123', model: 'Toyota' },
    },
    {
      fieldType: FieldTypesEnum.ISK_NUMBERBOX,
      savedValue: { iskNumber: '0' },
      clearedValue: { iskNumber: '' },
      populatedValue: { iskNumber: '125.000' },
    },
    {
      fieldType: FieldTypesEnum.EMAIL,
      savedValue: { email: 'saved@example.com' },
      clearedValue: { email: ' ' },
      populatedValue: { email: 'demo@example.com' },
    },
    {
      fieldType: FieldTypesEnum.PHONE_NUMBER,
      savedValue: { phoneNumber: '+3545551234' },
      clearedValue: { phoneNumber: '' },
      populatedValue: { phoneNumber: '+3545812345' },
    },
    {
      fieldType: FieldTypesEnum.NUMBERBOX,
      savedValue: { number: 0 },
      clearedValue: { number: null },
      populatedValue: { number: 125 },
    },
  ].flatMap((testCase) =>
    [false, true].map((hasSavedValue) => ({ ...testCase, hasSavedValue })),
  ),
)(
  'populates cleared $fieldType fields but preserves meaningful saved answers (saved: $hasSavedValue)',
  async ({
    fieldType,
    hasSavedValue,
    savedValue,
    clearedValue,
    populatedValue,
  }) => {
    const current = mockState.currentScreen
    if (!current?.data) throw new Error('Missing current screen')
    const populatedField: FormSystemField = {
      id: 'populated-field',
      screenId: 'target',
      fieldType,
      fieldSettings: {
        shouldPopulate: true,
        assetType: AssetTypes.VEHICLE,
        isDropdown: false,
      },
      values: [
        {
          json: hasSavedValue ? savedValue : clearedValue,
          displayMetadata: {},
        },
      ],
    }
    const target = { ...current.data, fields: [populatedField] }
    mockState = {
      ...mockState,
      currentScreen: { ...current, data: target },
      screens: mockState.screens.map((screen) =>
        screen?.id === target.id ? target : screen,
      ),
      sections: mockState.sections.map((section) => ({
        ...section,
        screens: section.screens?.map((screen) =>
          screen?.id === target.id ? target : screen,
        ),
      })),
    }
    mockNotify.mockResolvedValue({
      data: {
        notifyFormSystemExternalSystem: {
          operationSuccessful: true,
          screen: {
            ...target,
            fields: [
              {
                ...populatedField,
                values: [
                  {
                    json: populatedValue,
                    displayMetadata: {},
                  },
                ],
              },
            ],
          },
        },
      },
    })
    renderHook(() =>
      usePopulateFields(
        mockState.currentScreen?.data?.fields?.flatMap((field) =>
          field ? [field] : [],
        ) ?? [],
      ),
    )
    if (hasSavedValue) {
      expect(mockNotify).not.toHaveBeenCalled()
    } else {
      await waitFor(() =>
        expect(
          mockState.currentScreen?.data?.fields?.[0]?.values?.[0]?.json,
        ).toEqual(populatedValue),
      )
      expect(mockNotify).toHaveBeenCalledTimes(1)
    }
  },
)

it.each(
  [FieldTypesEnum.DROPDOWN_LIST, FieldTypesEnum.RADIO_BUTTONS].flatMap(
    (fieldType) => ['connected', 'unrelated'].map((id) => ({ fieldType, id })),
  ),
)(
  'refreshes only $fieldType options connected to the changed $id answer on revisit',
  async ({ fieldType, id }) => {
    const current = mockState.currentScreen
    if (!current?.data) throw new Error('Missing current screen')
    const target = {
      ...current.data,
      fields: current.data.fields?.map((field) =>
        field?.id === dropdown.id ? { ...field, fieldType } : field,
      ),
    }
    mockState = {
      ...mockState,
      currentScreen: { ...current, data: target },
      screens: mockState.screens.map((screen) =>
        screen?.id === target.id ? target : screen,
      ),
      sections: mockState.sections.map((section) => ({
        ...section,
        screens: section.screens?.map((screen) =>
          screen?.id === target.id ? target : screen,
        ),
      })),
    }
    const { rerender } = renderHook(() =>
      usePopulateFields(
        mockState.currentScreen?.data?.fields?.flatMap((field) =>
          field ? [field] : [],
        ) ?? [],
      ),
    )
    await waitFor(() =>
      expect(mockState.populatedOptions?.dropdown).toEqual(initialOptions),
    )
    visit(0)
    rerender()
    mockDispatch({
      type: 'SET_TEXT',
      payload: { id, valueIndex: 0, value: 'changed' },
    })
    rerender()
    expect(mockState.populatedOptions?.[independentDropdown.id]).toBe(
      unrelatedOptions,
    )
    expect(mockState.populatedOptions?.dropdown).toEqual(
      id === 'connected' ? undefined : initialOptions,
    )
    expect(mockNotify).toHaveBeenCalledTimes(1)

    mockNotify.mockResolvedValue(response(freshOptions))
    visit(1)
    rerender()
    await waitFor(() =>
      expect(mockNotify).toHaveBeenCalledTimes(id === 'connected' ? 2 : 1),
    )
    await waitFor(() =>
      expect(mockState.populatedOptions?.dropdown).toEqual(
        id === 'connected' ? freshOptions : initialOptions,
      ),
    )
    rerender()
    expect(mockNotify).toHaveBeenCalledTimes(id === 'connected' ? 2 : 1)
    expect(mockState.populatedOptions?.[independentDropdown.id]).toBe(
      unrelatedOptions,
    )
  },
)

it('does not restore stale options from a response sent before a connected answer changed', async () => {
  let resolve: ((value: ReturnType<typeof response>) => void) | undefined
  mockNotify.mockReturnValue(
    new Promise<ReturnType<typeof response>>((done) => {
      resolve = done
    }),
  )
  const { rerender } = renderHook(() =>
    usePopulateFields(
      mockState.currentScreen?.data?.fields?.flatMap((field) =>
        field ? [field] : [],
      ) ?? [],
    ),
  )
  expect(mockState.loadingFieldIds).toContain(dropdown.id)
  visit(0)
  rerender()
  mockDispatch({
    type: 'SET_TEXT',
    payload: { id: 'connected', valueIndex: 0, value: 'changed' },
  })
  rerender()
  expect(mockState.loadingFieldIds).not.toContain(dropdown.id)
  await act(async () => {
    if (!resolve) throw new Error('Missing pending population request')
    resolve(response())
  })
  expect(mockState.populatedOptions?.dropdown).toBeUndefined()
  expect(
    mockDispatch.mock.calls.some(
      ([action]) => action.type === 'APPLY_POPULATED_VALUES',
    ),
  ).toBe(false)
  mockNotify.mockResolvedValue(response(freshOptions))
  visit(1)
  rerender()
  await waitFor(() =>
    expect(mockState.populatedOptions?.dropdown).toEqual(freshOptions),
  )
  expect(mockNotify).toHaveBeenCalledTimes(2)
})

it('rejects an older A response after A-B-A invalidation without clearing the newer loading state', async () => {
  const requests: ((value: ReturnType<typeof response>) => void)[] = []
  mockNotify.mockImplementation(
    () =>
      new Promise<ReturnType<typeof response>>((resolve) => {
        requests.push(resolve)
      }),
  )
  const { result, rerender } = renderHook(() =>
    usePopulateFields(
      mockState.currentScreen?.data?.fields?.flatMap((field) =>
        field ? [field] : [],
      ) ?? [],
    ),
  )
  for (const value of ['changed', 'original']) {
    visit(0)
    rerender()
    mockDispatch({
      type: 'SET_TEXT',
      payload: { id: 'connected', valueIndex: 0, value },
    })
    rerender()
    visit(1)
    rerender()
  }
  expect(requests).toHaveLength(3)
  await act(async () => {
    requests[0](response())
    requests[1](response())
  })
  expect(mockState.populatedOptions?.dropdown).toBeUndefined()
  expect(mockState.loadingFieldIds).toContain(dropdown.id)
  expect(result.current.statusFor(dropdown)).toBe('loading')
  expect(
    mockDispatch.mock.calls.some(
      ([action]) => action.type === 'APPLY_POPULATED_VALUES',
    ),
  ).toBe(false)
  await act(async () => {
    requests[2](response(freshOptions))
  })
  expect(mockState.populatedOptions?.dropdown).toEqual(freshOptions)
  expect(mockState.loadingFieldIds).not.toContain(dropdown.id)
  expect(result.current.statusFor(dropdown)).toBe('done')
})

it.each(['field', 'screen', 'section', 'multiset row'])(
  'refreshes options when connected input %s visibility changes, ignoring hidden answers',
  async (level) => {
    const source = () => {
      const screen = mockState.sections.find(
        (section) => section.id === 'earlier-section',
      )?.screens?.[0]
      const field = screen?.fields?.find((field) => field?.id === 'connected')
      if (!screen || !field) throw new Error('Missing connected field fixture')
      return { screen, field }
    }
    if (level === 'multiset row') {
      const { screen, field } = source()
      screen.isMulti = true
      field.isPartOfMultiset = true
      field.values = [
        { json: { text: 'original' } },
        { json: { text: 'other row' } },
      ]
      screen.fields = [
        ...(screen.fields ?? []),
        {
          id: 'visibility',
          screenId: screen.id,
          fieldType: FieldTypesEnum.CHECKBOX,
          isPartOfMultiset: true,
          values: [
            { json: { checkboxValue: true } },
            { json: { checkboxValue: true } },
          ],
        },
      ]
      mockState.application.dependencies = [
        {
          parentProp: 'visibility',
          childProps: ['connected'],
          isSelected: true,
        },
      ]
    } else {
      mockState.sections.unshift({
        id: 'controls',
        isHidden: false,
        screens: [
          {
            id: 'control-screen',
            sectionId: 'controls',
            isHidden: false,
            fields: [
              {
                id: 'visibility',
                screenId: 'control-screen',
                fieldType: FieldTypesEnum.CHECKBOX,
                values: [{ json: { checkboxValue: true } }],
              },
            ],
          },
        ],
      })
      mockState.currentSection = {
        ...mockState.currentSection,
        index: mockState.currentSection.index + 1,
      }
      mockState.application.dependencies = [
        {
          parentProp: 'visibility',
          childProps: [
            level === 'field'
              ? 'connected'
              : level === 'screen'
              ? 'earlier'
              : 'earlier-section',
          ],
          isSelected: true,
        },
      ]
    }
    const { rerender } = renderHook(() =>
      usePopulateFields(
        mockState.currentScreen?.data?.fields?.flatMap((field) =>
          field ? [field] : [],
        ) ?? [],
      ),
    )
    await waitFor(() =>
      expect(mockState.populatedOptions?.dropdown).toEqual(initialOptions),
    )
    mockNotify.mockResolvedValue(response(freshOptions))
    const setHidden = (hidden: boolean) => {
      const parent = mockState.sections
        .flatMap((section) =>
          (section.screens ?? []).flatMap((screen) => screen?.fields ?? []),
        )
        .find((field) => field?.id === 'visibility')?.values?.[0]?.json
      if (!parent) throw new Error('Missing visibility control fixture')
      parent.checkboxValue = !hidden
      const visibility = applyDependencyVisibility(
        mockState.sections,
        mockState.application.dependencies,
      )
      mockState = {
        ...mockState,
        sections: visibility.sections,
        application: {
          ...mockState.application,
          dependencies: visibility.dependencies,
        },
      }
      rerender()
    }
    setHidden(true)
    await waitFor(() =>
      expect(mockState.populatedOptions?.dropdown).toEqual(freshOptions),
    )
    expect(mockNotify).toHaveBeenCalledTimes(2)
    const json = source().field.values?.[0]?.json
    if (!json) throw new Error('Missing connected answer fixture')
    json.text = 'edited while hidden'
    mockState = { ...mockState, sections: [...mockState.sections] }
    rerender()
    expect(mockNotify).toHaveBeenCalledTimes(2)
    expect(mockState.populatedOptions?.[independentDropdown.id]).toBe(
      unrelatedOptions,
    )
    setHidden(false)
    await waitFor(() => expect(mockNotify).toHaveBeenCalledTimes(3))
    await waitFor(() =>
      expect(mockState.loadingFieldIds).not.toContain(dropdown.id),
    )
    expect(mockState.populatedOptions?.[independentDropdown.id]).toBe(
      unrelatedOptions,
    )
  },
)
