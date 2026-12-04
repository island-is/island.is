import { useMutation } from '@apollo/client'
import { FormSystemField, FormSystemScreen } from '@island.is/api/schema'
import { ApplicationStatus, FieldTypesEnum } from '@island.is/form-system/enums'
import type { Action, ApplicationState } from '@island.is/form-system/ui'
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
    sectionId: 'section',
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
    screens: [earlier, target],
  }
  mockState = {
    application: {
      id: 'application',
      status: ApplicationStatus.DRAFT,
      submissionServiceUrl: 'service',
      dependencies: [],
    },
    sections: [section],
    screens: [earlier, target],
    currentSection: { index: 0, data: section },
    currentScreen: { index: 1, data: target },
    populatedOptions: { [independentDropdown.id]: unrelatedOptions },
  }
  mockNotify.mockResolvedValue(response())
  jest
    .mocked(useMutation)
    .mockReturnValue([mockNotify, { loading: false }] as never)
})

const visit = (index: number) => {
  mockState = {
    ...mockState,
    currentScreen: {
      index,
      data: mockState.sections[0].screens?.[index] ?? undefined,
    },
  }
}

it.each(['connected', 'unrelated'])(
  'refreshes only dropdowns connected to the changed %s answer on revisit',
  async (id) => {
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
