import { useMutation } from '@apollo/client'
import { FormSystemDependency, FormSystemField } from '@island.is/api/schema'
import {
  ApplicationStatus,
  NotificationCommands,
  SectionTypes,
} from '@island.is/form-system/enums'
import { ExternalDataAgreement } from '@island.is/form-system/ui'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react'
import { useApplicationContext } from '../../context/ApplicationProvider'
import { Footer } from '../Footer/Footer'
import { Field } from './components/Field/Field'
import { Screen } from './Screen'

jest.mock('../../context/ApplicationProvider', () => ({
  useApplicationContext: jest.fn(),
}))
jest.mock('@apollo/client', () => ({ useMutation: jest.fn() }))
jest.mock('@island.is/form-system/graphql', () => ({
  removeTypename: (value: unknown) => value,
}))
jest.mock('@island.is/shared/components', () => ({
  Markdown: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
jest.mock('@island.is/form-system/ui', () => ({
  ExternalDataAgreement: ({
    onChange,
    disabled,
  }: ComponentProps<typeof ExternalDataAgreement>) => (
    <input
      type="checkbox"
      onChange={(event) => onChange?.(event.target.checked)}
      disabled={disabled}
    />
  ),
  SectionTypes: jest.requireActual<
    typeof import('@island.is/form-system/enums')
  >('@island.is/form-system/enums').SectionTypes,
  m: {
    addMulti: 'Add',
    removeMulti: 'Remove',
    basicErrorMessage: 'Generic error',
  },
}))
jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: string) => message,
  }),
}))
jest.mock('react-intl', () => ({
  defineMessages: (messages: Record<string, { defaultMessage: string }>) =>
    Object.fromEntries(
      Object.entries(messages).map(([key, message]) => [
        key,
        message.defaultMessage,
      ]),
    ),
  useIntl: () => ({ formatMessage: (message: string) => message }),
}))
jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  GridColumn: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  SkeletonLoader: () => <div data-testid="populate-skeleton" />,
  AlertMessage: ({
    type,
    title,
    message,
  }: {
    type: string
    title?: ReactNode
    message?: ReactNode
  }) => (
    <div role="alert" data-type={type}>
      {title}
      {message}
    </div>
  ),
  Icon: () => null,
  Stack: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Button: ({
    children,
    onClick,
    disabled,
  }: ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}))
jest.mock('../Footer/Footer', () => ({
  Footer: ({
    externalDataAgreement,
    onConfirmPremises,
    isValidateEligibilityError,
    hasPopulationError,
  }: ComponentProps<typeof Footer>) => {
    return externalDataAgreement ? (
      <button
        disabled={isValidateEligibilityError}
        onClick={async () => mockConfirmation(await onConfirmPremises?.())}
      >
        Confirm
      </button>
    ) : (
      <div data-testid="population-error" data-has-error={hasPopulationError} />
    )
  },
}))
jest.mock('./components/Applicants/Applicants', () => ({
  Applicants: () => null,
}))
jest.mock('./components/Completed/Completed', () => ({ Completed: () => null }))
jest.mock('./components/Payment/Payment', () => ({ Payment: () => null }))
jest.mock('./components/Summary/Summary', () => ({ Summary: () => null }))
jest.mock('./components/Field/Field', () => ({
  Field: ({
    field,
    valueIndex = 0,
    groupNumber,
    isMultisetItem,
  }: ComponentProps<typeof Field>) => (
    <output
      data-group-number={groupNumber}
      data-multiset-item={isMultisetItem}
    >{`${field.id}:${valueIndex}`}</output>
  ),
}))

const field = (
  id: string,
  isPartOfMultiset: boolean,
  count = 1,
): FormSystemField => ({
  id,
  screenId: 'screen',
  name: { is: id },
  isRequired: false,
  isPartOfMultiset,
  values: Array.from({ length: count }, () => ({ json: { text: 'value' } })),
})
const dispatch = jest.fn()
const notifyExternal = jest.fn()
const mockConfirmation = jest.fn()

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  notifyExternal.mockResolvedValue({
    data: {
      notifyFormSystemExternalSystem: {
        operationSuccessful: true,
        screenError: { hasError: false },
      },
    },
  })
  jest
    .mocked(useMutation)
    .mockReturnValue([notifyExternal, { loading: false }] as never)
})

afterEach(() => {
  jest.restoreAllMocks()
})

const renderScreen = (
  isMulti = true,
  fieldOverrides?: FormSystemField[],
  dependencies?: FormSystemDependency[],
  submissionServiceUrl?: string,
) => {
  const fields = fieldOverrides ?? [
    field('standalone-first', false, 4),
    field('repeated-first', true, 2),
    field('standalone-second', false),
    field('repeated-second', true, 2),
    field('standalone-last', false),
  ]
  const section = { sectionType: SectionTypes.INPUT, isCompleted: false }
  jest.mocked(useApplicationContext).mockReturnValue({
    state: {
      currentScreen: {
        index: 0,
        data: {
          id: 'screen',
          sectionId: 'section',
          name: { is: 'Skref' },
          isMulti,
          multiMax: 3,
          fields,
        },
      },
      currentSection: { index: 0, data: section },
      sections: [section],
      application: {
        id: 'application',
        status: ApplicationStatus.DRAFT,
        submissionServiceUrl,
        dependencies,
      },
    },
    dispatch,
  } as unknown as ReturnType<typeof useApplicationContext>)
  return render(<Screen />)
}

it('scrolls to the top after a screen error is rendered, but not on normal renders', () => {
  const { rerender } = renderScreen(false)
  const context = useApplicationContext()
  expect(window.scrollTo).not.toHaveBeenCalled()

  jest.mocked(window.scrollTo).mockImplementation(() => {
    expect(screen.getByRole('alert').textContent).toContain('Could not submit')
  })
  const failedContext = {
    ...context,
    state: {
      ...context.state,
      screenError: {
        hasError: true,
        title: { is: 'Could not submit' },
        message: { is: 'Please try again' },
      },
    },
  }
  jest.mocked(useApplicationContext).mockReturnValue(failedContext)
  rerender(<Screen />)

  expect(window.scrollTo).toHaveBeenCalledTimes(1)
  expect(window.scrollTo).toHaveBeenCalledWith({
    top: 0,
    behavior: 'smooth',
  })

  rerender(<Screen />)
  expect(window.scrollTo).toHaveBeenCalledTimes(1)

  jest.mocked(useApplicationContext).mockReturnValue(context)
  rerender(<Screen />)
  expect(window.scrollTo).toHaveBeenCalledTimes(1)
})

it('waits for submission to finish and scrolls again when a retry returns the same error', () => {
  const { rerender } = renderScreen(false)
  const context = useApplicationContext()
  const failedContext = {
    ...context,
    state: {
      ...context.state,
      isNavigating: false,
      screenError: { hasError: true },
    },
  }
  const submittingContext = {
    ...failedContext,
    state: { ...failedContext.state, isNavigating: true },
  }

  jest.mocked(useApplicationContext).mockReturnValue(submittingContext)
  rerender(<Screen />)
  expect(window.scrollTo).not.toHaveBeenCalled()

  jest.mocked(useApplicationContext).mockReturnValue(failedContext)
  rerender(<Screen />)
  expect(window.scrollTo).toHaveBeenCalledTimes(1)

  jest.mocked(useApplicationContext).mockReturnValue(submittingContext)
  rerender(<Screen />)
  expect(window.scrollTo).toHaveBeenCalledTimes(1)

  jest.mocked(useApplicationContext).mockReturnValue(failedContext)
  rerender(<Screen />)
  expect(window.scrollTo).toHaveBeenCalledTimes(2)
})

it('loads each marked field and does not retry an empty successful result on rerender', async () => {
  const first: FormSystemField = {
    ...field('first', false),
    fieldType: 'TEXTBOX',
    values: [],
    fieldSettings: { shouldPopulate: true },
  }
  const second = { ...first, id: 'second' }
  const saved = {
    ...first,
    id: 'saved',
    values: [{ displayMetadata: {}, json: { text: 'saved' } }],
  }
  const normal = field('normal', false)
  notifyExternal.mockImplementation(({ variables }) =>
    Promise.resolve({
      data: {
        notifyFormSystemExternalSystem: {
          operationSuccessful: true,
          screen: {
            id: 'screen',
            fields: [{ id: variables.input.fieldId, values: [] }],
          },
        },
      },
    }),
  )

  const { rerender } = renderScreen(
    false,
    [first, second, saved, normal],
    undefined,
    'service',
  )
  expect(screen.getAllByTestId('populate-skeleton')).toHaveLength(2)
  expect(screen.getByText('normal:0')).toBeTruthy()
  await waitFor(() =>
    expect(screen.queryAllByTestId('populate-skeleton')).toHaveLength(0),
  )
  const requests = notifyExternal.mock.calls.map(([{ variables }]) => ({
    command: variables.input.command,
    fieldId: variables.input.fieldId,
  }))
  expect(requests).toEqual([
    { command: NotificationCommands.POPULATE, fieldId: 'first' },
    { command: NotificationCommands.POPULATE, fieldId: 'second' },
  ])
  rerender(<Screen />)
  expect(notifyExternal).toHaveBeenCalledTimes(2)
})

it('fetches dropdown options after reload even when an answer is saved', async () => {
  const saved = {
    ...field('dropdown', false),
    fieldType: 'DROPDOWN_LIST',
    values: [{ id: 'answer', json: { value: 'a', label: { en: 'A' } } }],
    fieldSettings: { shouldPopulate: true },
  }
  const options = [{ json: { value: 'b', label: { en: 'B' } } }]
  notifyExternal.mockResolvedValue({
    data: {
      notifyFormSystemExternalSystem: {
        operationSuccessful: true,
        screen: { id: 'screen', fields: [saved] },
        populationOptions: options,
      },
    },
  })

  const first = renderScreen(false, [saved], undefined, 'service')
  await screen.findByText('dropdown:0')
  expect(dispatch).toHaveBeenCalledWith({
    type: 'APPLY_POPULATED_VALUES',
    payload: {
      id: saved.id,
      screenId: 'screen',
      values: saved.values,
      options,
    },
  })
  first.unmount()
  renderScreen(false, [saved], undefined, 'service')
  await screen.findByText('dropdown:0')
  expect(notifyExternal).toHaveBeenCalledTimes(2)
})

it('does not populate a marked Zendesk field', () => {
  renderScreen(
    false,
    [
      {
        ...field('marked', false),
        fieldType: 'TEXTBOX',
        fieldSettings: { shouldPopulate: true },
      },
    ],
    undefined,
    'zendesk',
  )
  expect(screen.getByText('marked:0')).toBeTruthy()
  expect(notifyExternal).not.toHaveBeenCalled()
})

it('requests a cleared national ID again only when the screen is reopened', async () => {
  const updatedValue = {
    displayMetadata: {},
    json: { nationalId: '0101302399', name: 'Test Person' },
  }
  const nationalIdField = {
    ...field('national-id', false),
    fieldType: 'NATIONAL_ID',
    fieldSettings: { shouldPopulate: true },
    values: [],
  }
  notifyExternal.mockResolvedValue({
    data: {
      notifyFormSystemExternalSystem: {
        operationSuccessful: true,
        screen: {
          id: 'screen',
          fields: [{ id: nationalIdField.id, values: [updatedValue] }],
        },
      },
    },
  })
  const { rerender } = renderScreen(
    false,
    [nationalIdField],
    undefined,
    'service',
  )
  await screen.findByText('national-id:0')
  const context = useApplicationContext()
  const showValue = (json: typeof updatedValue.json) => {
    jest.mocked(useApplicationContext).mockReturnValue({
      ...context,
      state: {
        ...context.state,
        currentScreen: {
          index: 0,
          data: {
            id: 'screen',
            sectionId: 'section',
            fields: [
              { ...nationalIdField, values: [{ ...updatedValue, json }] },
            ],
          },
        },
      },
    })
    rerender(<Screen />)
  }

  showValue(updatedValue.json)
  showValue({ nationalId: '', name: updatedValue.json.name })
  expect(notifyExternal).toHaveBeenCalledTimes(1)
  showValue({ nationalId: '', name: '' })
  expect(screen.getByText('national-id:0')).toBeTruthy()
  expect(notifyExternal).toHaveBeenCalledTimes(1)

  jest.mocked(useApplicationContext).mockReturnValue({
    ...context,
    state: { ...context.state, currentScreen: undefined },
  })
  rerender(<Screen />)
  showValue({ nationalId: '', name: '' })
  expect(screen.getByTestId('populate-skeleton')).toBeTruthy()
  await screen.findByText('national-id:0')
  rerender(<Screen />)
  expect(notifyExternal).toHaveBeenCalledTimes(2)
})

it('repopulates cleared real estate on reopening the screen, not while editing', async () => {
  const saved = {
    ...field('real-estate', false),
    fieldType: 'ASSETS',
    fieldSettings: { shouldPopulate: true, assetType: 'REAL_ESTATE' },
    values: [
      {
        displayMetadata: {},
        json: { propertyNumber: '1234567', address: 'First street' },
      },
    ],
  }
  notifyExternal.mockResolvedValue({
    data: {
      notifyFormSystemExternalSystem: {
        operationSuccessful: true,
        screen: { id: 'screen', fields: [saved] },
      },
    },
  })
  const { rerender } = renderScreen(false, [saved], undefined, 'service')
  const context = useApplicationContext()
  const clearedContext = {
    ...context,
    state: {
      ...context.state,
      currentScreen: {
        index: 0,
        data: {
          id: 'screen',
          sectionId: 'section',
          fields: [{ ...saved, values: [{ displayMetadata: {}, json: {} }] }],
        },
      },
    },
  }
  jest.mocked(useApplicationContext).mockReturnValue(clearedContext)
  rerender(<Screen />)
  expect(screen.getByText('real-estate:0')).toBeTruthy()
  expect(notifyExternal).not.toHaveBeenCalled()

  jest.mocked(useApplicationContext).mockReturnValue({
    ...context,
    state: { ...context.state, currentScreen: undefined },
  })
  rerender(<Screen />)
  jest.mocked(useApplicationContext).mockReturnValue(clearedContext)
  rerender(<Screen />)
  expect(screen.getByTestId('populate-skeleton')).toBeTruthy()
  await screen.findByText('real-estate:0')
  expect(notifyExternal).toHaveBeenCalledTimes(1)
})

it('blocks forward navigation after a POPULATE failure and retries only on a new screen visit', async () => {
  notifyExternal
    .mockResolvedValueOnce({
      data: {
        notifyFormSystemExternalSystem: {
          operationSuccessful: false,
        },
      },
    })
    .mockResolvedValueOnce({
      data: {
        notifyFormSystemExternalSystem: {
          operationSuccessful: true,
          screen: { id: 'screen', fields: [{ id: 'marked', values: [] }] },
        },
      },
    })
  const { rerender } = renderScreen(
    false,
    [
      {
        ...field('marked', false),
        fieldType: 'TEXTBOX',
        fieldSettings: { shouldPopulate: true },
      },
    ],
    undefined,
    'service',
  )

  const [screenAlert, fieldAlert] = await screen.findAllByRole('alert')
  const heading = screen.getByText('Skref')
  expect(screenAlert.compareDocumentPosition(heading)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  )
  expect(heading.compareDocumentPosition(fieldAlert)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  )
  expect(fieldAlert.textContent).toBe(
    'Ekki tókst að sækja gögn fyrir þennan reit.',
  )
  expect(screenAlert.getAttribute('data-type')).toBe('error')
  expect(fieldAlert.getAttribute('data-type')).toBe('warning')
  expect(screenAlert.textContent).toContain(
    'Ekki tókst að sækja öll gögn fyrir þetta skref.',
  )
  expect(screenAlert.textContent).toContain('Reyndu að endurhlaða síðunni')
  expect(screenAlert.textContent).not.toContain('island@island.is')
  expect(
    screen.getByTestId('population-error').getAttribute('data-has-error'),
  ).toBe('true')
  expect(screen.queryByRole('button', { name: 'Reyna aftur' })).toBeNull()
  rerender(<Screen />)
  expect(notifyExternal).toHaveBeenCalledTimes(1)

  const context = useApplicationContext()
  jest.mocked(useApplicationContext).mockReturnValue({
    ...context,
    state: { ...context.state, currentScreen: undefined },
  })
  rerender(<Screen />)
  jest.mocked(useApplicationContext).mockReturnValue(context)
  rerender(<Screen />)

  await waitFor(() => {
    expect(
      screen.getByTestId('population-error').getAttribute('data-has-error'),
    ).toBe('false')
    expect(screen.getByText('marked:0')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
  expect(notifyExternal).toHaveBeenCalledTimes(2)
})

it('shows one screen error when multiple fields fail to populate', async () => {
  notifyExternal
    .mockRejectedValueOnce(new Error('Provider request failed'))
    .mockResolvedValueOnce({
      data: { notifyFormSystemExternalSystem: { operationSuccessful: false } },
    })
  renderScreen(
    false,
    ['first', 'second'].map((id) => ({
      ...field(id, false),
      fieldType: 'TEXTBOX',
      fieldSettings: { shouldPopulate: true },
    })),
    undefined,
    'service',
  )

  await waitFor(() => {
    expect(
      screen
        .getAllByRole('alert')
        .map((alert) => alert.getAttribute('data-type')),
    ).toEqual(['error', 'warning', 'warning'])
  })
  const errorAlert = screen.getAllByRole('alert')[0]
  expect(errorAlert.textContent).toContain(
    '* Reyndu að endurhlaða síðunni\n* Ef vandamálið heldur áfram skaltu reyna aftur síðar',
  )
  expect(errorAlert.textContent?.match(/\*/g)).toHaveLength(2)
  expect(errorAlert.textContent).not.toContain('island@island.is')
})

it('renders only the matching repeated dependent row while retaining standalone dependents', () => {
  renderScreen(
    true,
    [
      field('child', true, 2),
      {
        ...field('parent', true, 2),
        fieldType: 'CHECKBOX',
        values: [
          { json: { checkboxValue: false } },
          { json: { checkboxValue: true } },
        ],
      },
      field('external', false),
    ],
    [
      {
        parentProp: 'parent',
        childProps: ['child', 'external'],
        isSelected: true,
      },
    ],
  )

  expect(screen.queryByText('child:0')).toBeNull()
  expect(screen.getByText('child:1')).toBeTruthy()
  expect(screen.getByText('external:0')).toBeTruthy()
  expect(
    screen
      .getAllByRole('status')
      .filter((item) => item.hasAttribute('data-group-number'))
      .map((item) => [
        item.textContent,
        item.getAttribute('data-group-number'),
      ]),
  ).toEqual([
    ['parent:0', '1'],
    ['child:1', '2'],
  ])
})

it('keeps leading fields above the multiset and moves interleaved standalone fields below its controls', () => {
  renderScreen()
  expect(
    screen
      .getAllByRole('status')
      .filter(
        (element) => element.getAttribute('data-multiset-item') === 'true',
      )
      .map((element) => element.textContent),
  ).toEqual([
    'repeated-first:0',
    'repeated-second:0',
    'repeated-first:1',
    'repeated-second:1',
  ])
  expect(
    Array.from(document.querySelectorAll('output, button')).map(
      (element) => element.textContent,
    ),
  ).toEqual([
    'standalone-first:0',
    'repeated-first:0',
    'repeated-second:0',
    'repeated-first:1',
    'repeated-second:1',
    'Remove',
    'Add',
    'standalone-second:0',
    'standalone-last:0',
  ])

  fireEvent.click(screen.getByRole('button', { name: 'Add' }))
  expect(screen.getByText('repeated-second:2')).toBeTruthy()
  expect(dispatch).toHaveBeenCalledWith({
    type: 'ADD_MULTISET_ITEM',
    payload: {},
  })
  expect(
    screen.getByRole('button', { name: 'Add' }).hasAttribute('disabled'),
  ).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
  expect(screen.queryByText('repeated-second:2')).toBeNull()
  expect(dispatch).toHaveBeenCalledWith({
    type: 'REMOVE_MULTISET_ITEM',
    payload: {},
  })
})

it('preserves field order and renders no multiset controls on ordinary screens', () => {
  renderScreen(false)
  expect(
    screen
      .getAllByRole('status')
      .some((element) => element.getAttribute('data-multiset-item') === 'true'),
  ).toBe(false)
  expect(
    screen.getAllByRole('status').map((element) => element.textContent),
  ).toEqual([
    'standalone-first:0',
    'repeated-first:0',
    'standalone-second:0',
    'repeated-second:0',
    'standalone-last:0',
  ])
  expect(screen.queryByRole('button')).toBeNull()
})

it.each([
  {
    validateEligibility: true,
    submissionServiceUrl: 'service',
    shouldNotify: true,
  },
  {
    validateEligibility: false,
    submissionServiceUrl: 'service',
    shouldNotify: false,
  },
  {
    validateEligibility: true,
    submissionServiceUrl: 'zendesk',
    shouldNotify: false,
  },
])(
  'notifies eligibility only on premises confirmation with eligibility=$validateEligibility and service=$submissionServiceUrl',
  async ({ validateEligibility, submissionServiceUrl, shouldNotify }) => {
    const section = { sectionType: SectionTypes.PREMISES, isCompleted: false }
    jest.mocked(useApplicationContext).mockReturnValue({
      state: {
        currentScreen: { data: { id: 'screen', fields: [] } },
        currentSection: { index: 0, data: section },
        sections: [section],
        application: { id: 'application', submissionServiceUrl },
      },
      dispatch,
      validateEligibility,
    } as unknown as ReturnType<typeof useApplicationContext>)

    render(<Screen />)
    expect(notifyExternal).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('checkbox'))
    expect(notifyExternal).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(mockConfirmation).toHaveBeenCalledWith(true))
    expect(notifyExternal).toHaveBeenCalledTimes(shouldNotify ? 1 : 0)
    if (shouldNotify) {
      expect(notifyExternal).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            applicationId: 'application',
            command: NotificationCommands.VALIDATE_ELIGIBILITY,
          }),
        },
      })
    }
  },
)

it.each([false, true])(
  'allows retry after a connection failure but blocks an eligibility rejection with operationSuccessful=%s',
  async (operationSuccessful) => {
    notifyExternal.mockResolvedValueOnce({
      data: {
        notifyFormSystemExternalSystem: {
          operationSuccessful,
          screenError: { hasError: true },
        },
      },
    })
    const section = { sectionType: SectionTypes.PREMISES, isCompleted: false }
    jest.mocked(useApplicationContext).mockReturnValue({
      state: {
        currentScreen: { data: { id: 'screen', fields: [] } },
        currentSection: { index: 0, data: section },
        sections: [section],
        application: { id: 'application', submissionServiceUrl: 'service' },
      },
      dispatch,
      validateEligibility: true,
    } as unknown as ReturnType<typeof useApplicationContext>)

    render(<Screen />)
    const checkbox = screen.getByRole('checkbox')
    fireEvent.click(checkbox)
    const button = screen.getByRole('button', { name: 'Confirm' })
    fireEvent.click(button)
    await waitFor(() => expect(mockConfirmation).toHaveBeenCalledWith(false))
    expect(button.hasAttribute('disabled')).toBe(operationSuccessful)
    expect(checkbox.hasAttribute('disabled')).toBe(operationSuccessful)

    if (!operationSuccessful) {
      fireEvent.click(button)
      await waitFor(() => expect(mockConfirmation).toHaveBeenCalledWith(true))
      expect(notifyExternal).toHaveBeenCalledTimes(2)
    }
  },
)

it.each([false, true])(
  'replaces previous notification state with a generic error and permits retry when a request throws after operationSuccessful=%s',
  async (operationSuccessful) => {
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)
    try {
      notifyExternal
        .mockResolvedValueOnce({
          data: {
            notifyFormSystemExternalSystem: {
              operationSuccessful,
              screenError: {
                hasError: !operationSuccessful,
                title: { is: 'Previous error' },
                message: { is: 'Previous details' },
              },
            },
          },
        })
        .mockRejectedValueOnce(new Error('Connection failed'))
      const section = { sectionType: SectionTypes.PREMISES, isCompleted: false }
      jest.mocked(useApplicationContext).mockReturnValue({
        state: {
          currentScreen: { data: { id: 'screen', fields: [] } },
          currentSection: { index: 0, data: section },
          sections: [section],
          application: { id: 'application', submissionServiceUrl: 'service' },
        },
        dispatch,
        validateEligibility: true,
      } as unknown as ReturnType<typeof useApplicationContext>)

      render(<Screen />)
      const checkbox = screen.getByRole('checkbox')
      fireEvent.click(checkbox)
      const button = screen.getByRole('button', { name: 'Confirm' })
      fireEvent.click(button)
      await waitFor(() => expect(mockConfirmation).toHaveBeenCalledTimes(1))
      fireEvent.click(button)
      await waitFor(() => expect(mockConfirmation).toHaveBeenCalledTimes(2))

      expect(mockConfirmation).toHaveBeenLastCalledWith(false)
      expect(screen.getByRole('alert').getAttribute('data-type')).toBe('error')
      expect(screen.getByText('Generic error')).toBeTruthy()
      expect(screen.queryByText('Previous error')).toBeNull()
      expect(screen.queryByText('Previous details')).toBeNull()
      expect(button.hasAttribute('disabled')).toBe(false)
      expect(checkbox.hasAttribute('disabled')).toBe(false)
      expect(dispatch).not.toHaveBeenCalledWith(
        expect.objectContaining({ type: 'SAVE_FAILED' }),
      )

      fireEvent.click(button)
      await waitFor(() => expect(mockConfirmation).toHaveBeenCalledTimes(3))
      expect(mockConfirmation).toHaveBeenLastCalledWith(true)
      expect(screen.queryByRole('alert')).toBeNull()
    } finally {
      consoleError.mockRestore()
    }
  },
)
