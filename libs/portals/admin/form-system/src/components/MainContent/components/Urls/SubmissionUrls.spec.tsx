import { FormSystemField, FormSystemForm } from '@island.is/api/schema'
import { UpdateFormResponse } from '@island.is/form-system/shared'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { toast } from '@island.is/island-ui/core'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  useState,
} from 'react'
import { IntlProvider } from 'react-intl'
import {
  ControlContext,
  IControlContext,
} from '../../../../context/ControlContext'
import { Premises } from '../Premises/Premises'
import { SubmissionUrls } from './SubmissionUrls'

const mockMutation = jest
  .fn<(options: unknown) => Promise<{ data: Record<string, unknown> }>>()
  .mockResolvedValue({ data: {} })
const mockGetZendeskInstance = jest
  .fn<() => Promise<{ data: Record<string, unknown> }>>()
  .mockResolvedValue({ data: {} })

jest.mock('@apollo/client', () => ({
  ...jest.requireActual<typeof import('@apollo/client')>('@apollo/client'),
  useMutation: () => [mockMutation],
  useLazyQuery: () => [mockGetZendeskInstance],
}))

jest.mock('@island.is/form-system/ui', () => ({
  m: {
    addFormUrl: { id: 'add', defaultMessage: 'Add URL' },
    newFormUrlButton: { id: 'new', defaultMessage: 'New URL' },
    urlReuseEncouragement: { id: 'reuse', defaultMessage: 'Reuse URL' },
    zendeskPrivate: { id: 'private', defaultMessage: 'Private Zendesk' },
    switchToZendeskTitle: {
      id: 'switch',
      defaultMessage: 'Switch to Zendesk?',
    },
    switchToZendeskMessage: {
      id: 'warning',
      defaultMessage: 'All Populate and Validate connections will be lost.',
    },
    switchToZendeskError: { id: 'error', defaultMessage: 'Switch failed' },
    switchToExternalServiceTitle: {
      id: 'external',
      defaultMessage: 'Choose external service?',
    },
    switchToExternalServiceMessage: {
      id: 'remove-mappings',
      defaultMessage: 'Zendesk custom field mappings will be deleted.',
    },
    preview: { id: 'preview', defaultMessage: 'Preview' },
    screenValidate: { id: 'validate', defaultMessage: 'Validate eligibility' },
    cancel: { id: 'cancel', defaultMessage: 'Cancel' },
    confirm: { id: 'confirm', defaultMessage: 'Confirm' },
  },
}))

jest.mock('@island.is/island-ui/core', () => {
  const Container = ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  )
  const Choice = ({
    label,
    id,
    name,
    checked,
    disabled,
    onChange,
    type,
  }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) => (
    <label>
      {label}
      <input
        id={id}
        name={name}
        type={type}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
    </label>
  )
  return {
    toast: { error: jest.fn() },
    Box: Container,
    GridColumn: Container,
    GridRow: Container,
    Stack: Container,
    Text: Container,
    LinkV2: Container,
    Icon: () => null,
    Input: () => null,
    Button: ({
      children,
      onClick,
      disabled,
    }: ButtonHTMLAttributes<HTMLButtonElement>) => (
      <button onClick={onClick} disabled={disabled}>
        {children}
      </button>
    ),
    RadioButton: (
      props: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode },
    ) => <Choice {...props} type="radio" />,
    Checkbox: (
      props: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode },
    ) => <Choice {...props} type="checkbox" />,
    ModalBase: ({
      isVisible,
      modalLabel,
      onVisibilityChange,
      children,
    }: {
      isVisible: boolean
      modalLabel: string
      onVisibilityChange: (visible: boolean) => void
      children: (props: { closeModal: () => void }) => ReactNode
    }) =>
      isVisible ? (
        <div role="dialog" aria-label={modalLabel}>
          {children({ closeModal: () => onVisibilityChange(false) })}
        </div>
      ) : null,
  }
})

const field: FormSystemField = {
  id: 'field',
  name: { is: 'Field' },
  screenId: 'screen',
  fieldType: 'TEXTBOX',
  isRequired: false,
  isPartOfMultiset: false,
}

const renderSubmissionUrls = (
  form: Partial<FormSystemForm> = {},
  options: {
    submissionUrlInput?: string
    submissionUrls?: string[]
    withPremises?: boolean
  } = {},
) => {
  const controlDispatch = jest.fn<IControlContext['controlDispatch']>()
  const formUpdate = jest
    .fn<IControlContext['formUpdate']>()
    .mockResolvedValue({})
  const Settings = () => {
    const [
      isSwitchingSubmissionService,
      setIsSwitchingSubmissionService,
    ] = useState(false)
    const [showPremises, setShowPremises] = useState(false)
    return (
      <IntlProvider locale="en">
        <ControlContext.Consumer>
          {(context) => (
            <ControlContext.Provider
              value={{
                ...context,
                control: {
                  activeItem: { type: 'Section', data: undefined },
                  activeListItem: null,
                  organizationNationalId: null,
                  isReadOnly: false,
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
                    submissionServiceUrl: 'external',
                    validateEligibility: false,
                    fields: [],
                    screens: [],
                    ...form,
                  },
                },
                controlDispatch,
                formUpdate,
                submissionUrls: options.submissionUrls ?? ['external'],
                setSubmissionUrls: jest.fn(),
                submissionUrlInput: options.submissionUrlInput ?? '',
                isSwitchingSubmissionService,
                setIsSwitchingSubmissionService,
              }}
            >
              {options.withPremises && (
                <button onClick={() => setShowPremises(!showPremises)}>
                  {showPremises ? 'URLs tab' : 'Premises tab'}
                </button>
              )}
              {showPremises ? (
                <Premises onPreview={jest.fn()} />
              ) : (
                <SubmissionUrls />
              )}
            </ControlContext.Provider>
          )}
        </ControlContext.Consumer>
      </IntlProvider>
    )
  }
  render(<Settings />)
  return { controlDispatch, formUpdate }
}

beforeEach(() => {
  jest.clearAllMocks()
})

it('does not offer a form-wide Validate checkbox for an external service', () => {
  renderSubmissionUrls()
  expect(screen.queryByRole('checkbox')).toBeNull()
})

it('shows eligibility and Zendesk settings before a service is selected', () => {
  renderSubmissionUrls(
    { submissionServiceUrl: '', validateEligibility: true },
    { withPremises: true },
  )
  expect(screen.getByRole('checkbox', { name: 'Private Zendesk' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Premises tab' }))
  expect(
    screen.getByRole('checkbox', { name: 'Validate eligibility' }),
  ).toHaveProperty('checked', true)
})

it.each([
  { submissionServiceUrl: '', url: 'external' },
  { submissionServiceUrl: null, url: 'custom' },
  { submissionServiceUrl: 'zendesk', url: 'external' },
])(
  'confirms removal of Zendesk mappings for %j',
  async ({ submissionServiceUrl, url }) => {
    const { controlDispatch, formUpdate } = renderSubmissionUrls(
      {
        submissionServiceUrl,
        fields: [{ ...field, fieldSettings: { zendeskCustomFieldId: '123' } }],
      },
      { submissionUrlInput: 'custom' },
    )
    const choice = screen.getByRole('radio', { name: url })
    fireEvent.click(choice)
    expect(
      screen.getByText('Zendesk custom field mappings will be deleted.'),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(formUpdate).not.toHaveBeenCalled()
    expect(controlDispatch).not.toHaveBeenCalled()
    fireEvent.click(choice)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() =>
      expect(controlDispatch).toHaveBeenCalledWith({
        type: 'CHANGE_SUBMISSION_URL',
        payload: { value: url },
      }),
    )
    expect(formUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ submissionServiceUrl: url }),
    )
  },
)

it('blocks Zendesk edits while switching to an external service', async () => {
  const { formUpdate, controlDispatch } = renderSubmissionUrls({
    submissionServiceUrl: 'zendesk',
    organizationZendeskInstance: { zendeskBrandId: '123;456' },
  })
  const brand = screen.getByRole('radio', { name: 'Brand Id: 456' })
  const internal = screen.getByRole('checkbox', { name: 'Private Zendesk' })
  expect(brand).toHaveProperty('disabled', false)
  expect(internal).toHaveProperty('disabled', false)

  fireEvent.click(screen.getByRole('radio', { name: 'external' }))
  expect(brand).toHaveProperty('disabled', true)
  expect(internal).toHaveProperty('disabled', true)

  await waitFor(() =>
    expect(controlDispatch).toHaveBeenCalledWith({
      type: 'CHANGE_SUBMISSION_URL',
      payload: { value: 'external' },
    }),
  )
  expect(formUpdate).toHaveBeenCalledTimes(1)
})

describe('switching to Zendesk', () => {
  it.each<Partial<FormSystemForm>>([
    { submissionServiceUrl: '', validateEligibility: true },
    {
      submissionServiceUrl: null,
      fields: [{ ...field, fieldSettings: { shouldPopulate: true } }],
    },
    { fields: [{ ...field, fieldSettings: { shouldPopulate: true } }] },
    {
      fields: [
        {
          ...field,
          fieldSettings: { shouldPopulate: false, inputFieldIds: ['input'] },
        },
      ],
    },
    { screens: [{ id: 'screen', sectionId: 'section', shouldValidate: true }] },
    {
      screens: [
        {
          id: 'screen',
          sectionId: 'section',
          shouldValidate: false,
          inputFieldIds: ['input'],
        },
      ],
    },
    { validateEligibility: true },
  ])('warns before changing a form with connections: %j', (form) => {
    const { controlDispatch, formUpdate } = renderSubmissionUrls(form)
    fireEvent.click(screen.getByRole('radio', { name: 'Zendesk' }))
    expect(
      screen.getByRole('dialog', { name: 'Switch to Zendesk?' }),
    ).toBeTruthy()
    expect(
      screen.getByText('All Populate and Validate connections will be lost.'),
    ).toBeTruthy()
    expect(controlDispatch).not.toHaveBeenCalled()
    expect(formUpdate).not.toHaveBeenCalled()
    expect(mockMutation).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(controlDispatch).not.toHaveBeenCalled()
    expect(formUpdate).not.toHaveBeenCalled()
    expect(mockMutation).not.toHaveBeenCalled()
    expect(screen.getByRole('radio', { name: 'external' })).toHaveProperty(
      'checked',
      form.submissionServiceUrl === undefined,
    )
  })

  it('switches and persists applicant requirements only after confirmation', async () => {
    const { controlDispatch, formUpdate } = renderSubmissionUrls({
      fields: [
        {
          ...field,
          fieldType: 'APPLICANT',
          fieldSettings: {
            shouldPopulate: true,
            inputFieldIds: ['input'],
            isPhoneRequired: false,
            isEmailRequired: false,
          },
        },
      ],
    })
    fireEvent.click(screen.getByRole('radio', { name: 'Zendesk' }))
    expect(mockMutation).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(mockMutation).toHaveBeenCalledTimes(1))
    expect(formUpdate).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(controlDispatch).toHaveBeenCalledWith({
      type: 'CHANGE_SUBMISSION_URL',
      payload: { value: 'zendesk' },
    })
    expect(formUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        submissionServiceUrl: 'zendesk',
        validateEligibility: false,
      }),
    )
    expect(mockMutation).toHaveBeenCalledWith({
      variables: {
        input: {
          id: field.id,
          updateFieldDto: {
            fieldSettings: { isPhoneRequired: false, isEmailRequired: true },
          },
        },
      },
    })
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Zendesk' })).toHaveProperty(
        'disabled',
        false,
      ),
    )
  })

  it('switches immediately when no configured connections would be lost', async () => {
    const { formUpdate } = renderSubmissionUrls({
      fields: [
        {
          ...field,
          fieldSettings: { shouldPopulate: false, inputFieldIds: [] },
        },
      ],
      screens: [
        {
          id: 'screen',
          sectionId: 'section',
          shouldValidate: false,
          inputFieldIds: [],
        },
      ],
    })
    fireEvent.click(screen.getByRole('radio', { name: 'Zendesk' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(formUpdate).toHaveBeenCalledTimes(1)
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Zendesk' })).toHaveProperty(
        'disabled',
        false,
      ),
    )
  })

  it('blocks competing URL and eligibility changes until the Zendesk transition completes', async () => {
    const { controlDispatch, formUpdate } = renderSubmissionUrls(
      { validateEligibility: true },
      {
        submissionUrls: ['external', 'other-service'],
        submissionUrlInput: 'custom-service',
        withPremises: true,
      },
    )
    let finish!: (response: UpdateFormResponse) => void
    const pending = new Promise<UpdateFormResponse>((resolve) => {
      finish = resolve
    })
    formUpdate.mockReturnValueOnce(pending)
    fireEvent.click(screen.getByRole('button', { name: 'Premises tab' }))
    expect(
      screen.getByRole('checkbox', { name: 'Validate eligibility' }),
    ).toHaveProperty('disabled', false)
    fireEvent.click(screen.getByRole('button', { name: 'URLs tab' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Zendesk' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))

    const otherUrl = screen.getByRole('radio', { name: 'other-service' })
    const customUrl = screen.getByRole('radio', { name: 'custom-service' })
    expect(otherUrl).toHaveProperty('disabled', true)
    expect(customUrl).toHaveProperty('disabled', true)
    expect(screen.getByRole('radio', { name: 'Zendesk' })).toHaveProperty(
      'disabled',
      true,
    )
    otherUrl.click()
    customUrl.click()
    fireEvent.click(screen.getByRole('button', { name: 'Premises tab' }))
    const eligibility = screen.getByRole('checkbox', {
      name: 'Validate eligibility',
    })
    expect(eligibility).toHaveProperty('disabled', true)
    eligibility.click()
    expect(formUpdate).toHaveBeenCalledTimes(1)
    expect(controlDispatch).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'URLs tab' }))

    await act(async () => {
      finish({})
      await pending
    })
    const remountedUrl = screen.getByRole('radio', { name: 'other-service' })
    await waitFor(() => expect(remountedUrl).toHaveProperty('disabled', false))
    expect(controlDispatch).toHaveBeenCalledTimes(1)
    expect(controlDispatch).toHaveBeenCalledWith({
      type: 'CHANGE_SUBMISSION_URL',
      payload: { value: 'zendesk' },
    })
    expect(formUpdate).toHaveBeenCalledTimes(1)

    fireEvent.click(remountedUrl)
    await waitFor(() =>
      expect(controlDispatch).toHaveBeenLastCalledWith({
        type: 'CHANGE_SUBMISSION_URL',
        payload: { value: 'other-service' },
      }),
    )
    expect(formUpdate).toHaveBeenCalledTimes(2)
  })

  it.each([false, true])(
    'leaves the form unchanged and reports a failed transition (request error: %s)',
    async (requestError) => {
      const { formUpdate, controlDispatch } = renderSubmissionUrls()
      const log = jest
        .spyOn(console, 'error')
        .mockImplementation(() => undefined)
      try {
        if (requestError) {
          formUpdate.mockRejectedValueOnce(new Error('Pending save failed'))
        } else {
          formUpdate.mockResolvedValueOnce({ updateSuccess: false })
        }
        fireEvent.click(screen.getByRole('radio', { name: 'Zendesk' }))
        await waitFor(() =>
          expect(toast.error).toHaveBeenCalledWith('Switch failed'),
        )
        expect(controlDispatch).not.toHaveBeenCalled()
        expect(mockMutation).not.toHaveBeenCalled()
        await waitFor(() =>
          expect(screen.getByRole('radio', { name: 'Zendesk' })).toHaveProperty(
            'disabled',
            false,
          ),
        )
      } finally {
        log.mockRestore()
      }
    },
  )

  it.each([{ submissionUrlInput: 'zendesk' }, { submissionUrls: ['zendesk'] }])(
    'also warns when selecting Zendesk from another URL input: %j',
    (options) => {
      const { formUpdate } = renderSubmissionUrls(
        { validateEligibility: true },
        options,
      )
      fireEvent.click(screen.getByRole('radio', { name: 'zendesk' }))
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(formUpdate).not.toHaveBeenCalled()
    },
  )
})
