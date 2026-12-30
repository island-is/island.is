import { toast } from '@island.is/island-ui/core'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { ButtonHTMLAttributes, ReactNode, useContext, useState } from 'react'
import { ControlContext } from '../../../context/ControlContext'
import { partiesStep } from '../../../lib/utils/customSections'
import type { ApplicantNames } from '../../MainContent/components/RelevantParties/useApplicantNames'
import { MainContentColumn } from './MainColumns'

const mockUpdateField = jest.fn()

jest.mock('./MainColumn.css', () => ({}))
jest.mock('@apollo/client', () => ({
  useMutation: (mutation: string) => [
    mutation === 'UPDATE_FIELD' ? mockUpdateField : jest.fn(),
  ],
}))
jest.mock('@island.is/form-system/graphql', () => ({
  DELETE_FIELD: 'DELETE_FIELD',
  DELETE_SCREEN: 'DELETE_SCREEN',
  DELETE_SECTION: 'DELETE_SECTION',
  UPDATE_FIELD: 'UPDATE_FIELD',
}))
jest.mock('../../../context/ControlContext', () => ({
  ControlContext: jest.requireActual('react').createContext({
    control: {
      activeItem: {
        type: 'Section',
        data: { id: 'premises', sectionType: 'PREMISES' },
      },
      form: {},
      isReadOnly: true,
    },
    inSettings: true,
  }),
}))
jest.mock('react-intl', () => ({
  useIntl: () => ({
    formatMessage: (message: { defaultMessage: string }) =>
      message.defaultMessage,
  }),
}))
jest.mock('@island.is/form-system/ui', () => ({
  m: {
    preview: { defaultMessage: 'Skoða skjá' },
    previewWithRestrictions: { defaultMessage: 'Skoða með tengingum' },
    saveApplicantNameError: { defaultMessage: 'Could not save applicant name' },
    screenValidate: { defaultMessage: 'Senda til yfirferðar' },
    delete: { defaultMessage: 'Eyða' },
  },
}))
jest.mock('@island.is/island-ui/core', () => {
  const Container = ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  )
  return {
    Box: Container,
    Text: Container,
    Stack: Container,
    GridRow: Container,
    GridColumn: Container,
    toast: { error: jest.fn() },
    Checkbox: ({
      label,
      checked,
      disabled,
      onChange,
    }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) => (
      <label>
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={onChange}
        />
        {label}
      </label>
    ),
    Button: ({
      children,
      onClick,
    }: ButtonHTMLAttributes<HTMLButtonElement>) => (
      <button onClick={onClick}>{children}</button>
    ),
  }
})
jest.mock('./DeleteButton', () => ({
  DeleteButton: ({ label }: { label: string }) => <button>{label}</button>,
}))
jest.mock('../../MainContent/MainContent', () => ({
  MainContent: ({
    openPreview,
    enforcePreviewRestrictions,
    onPreviewScreen,
    applicantNames,
  }: {
    openPreview: boolean
    enforcePreviewRestrictions: boolean
    onPreviewScreen: () => void
    applicantNames: ApplicantNames
  }) => {
    const { useContext } = jest.requireActual('react')
    const { ControlContext } = jest.requireMock(
      '../../../context/ControlContext',
    )
    const { inSettings, control } = useContext(ControlContext)
    const { Premises } = jest.requireActual(
      '../../MainContent/components/Premises/Premises',
    )
    const applicant = control.form.fields?.[0]
    return openPreview ? (
      <div role="dialog" data-restricted={enforcePreviewRestrictions}>
        {applicant?.name?.en ?? 'Gagnaöflun'}
      </div>
    ) : applicant ? (
      <>
        <input
          aria-label="English heading"
          defaultValue={applicant.name?.en}
          onBlur={(event) =>
            applicantNames.saveName(applicant, {
              is: applicant.name?.is ?? '',
              en: event.target.value,
            })
          }
        />
        <button onClick={onPreviewScreen}>Skoða skjá</button>
      </>
    ) : inSettings ? (
      <Premises onPreview={onPreviewScreen} />
    ) : null
  },
}))

it('only offers the unrestricted data-collection preview in read-only settings', () => {
  render(<MainContentColumn />)

  expect(
    screen.queryByRole('button', { name: 'Skoða með tengingum' }),
  ).toBeNull()

  const headingRow = screen.getByText('Gagnaöflun').parentElement
  if (!headingRow) {
    throw new Error('Missing data-collection heading row')
  }
  expect(
    within(headingRow)
      .getByRole('button', { name: 'Skoða skjá' })
      .compareDocumentPosition(screen.getByText('Gagnaöflun')) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(
    within(headingRow).getByRole('button', { name: 'Skoða skjá' }),
  ).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Skoða skjá' }))

  expect(screen.getByRole('dialog').getAttribute('data-restricted')).toBe(
    'false',
  )
  expect(screen.queryByRole('button', { name: 'Skoða skjá' })).toBeNull()
})

it.each(['external', 'zendesk'])(
  'only offers eligibility validation for non-Zendesk data collection settings (%s)',
  (submissionServiceUrl) => {
    const DataCollectionSettings = () => {
      const context = useContext(ControlContext)
      return (
        <ControlContext.Provider
          value={{
            ...context,
            control: {
              ...context.control,
              form: { ...context.control.form, submissionServiceUrl },
            },
          }}
        >
          <MainContentColumn />
        </ControlContext.Provider>
      )
    }
    render(<DataCollectionSettings />)
    const checkbox = screen.queryByRole('checkbox', {
      name: 'Senda til yfirferðar',
    })
    if (submissionServiceUrl === 'zendesk') {
      expect(checkbox).toBeNull()
    } else {
      expect(checkbox).toHaveProperty('disabled', true)
    }
  },
)

it('offers only the restricted preview for the pinned Aðilar step', () => {
  const EditablePartiesStep = () => {
    const context = useContext(ControlContext)
    return (
      <ControlContext.Provider
        value={{
          ...context,
          inSettings: false,
          control: {
            ...context.control,
            isReadOnly: false,
            activeItem: { type: 'Section', data: partiesStep },
          },
        }}
      >
        <MainContentColumn />
      </ControlContext.Provider>
    )
  }
  render(<EditablePartiesStep />)
  expect(screen.queryByRole('button', { name: 'Eyða' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Skoða skjá' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Skoða með tengingum' }))
  expect(screen.getByRole('dialog').getAttribute('data-restricted')).toBe(
    'true',
  )
})

it.each([false, true])(
  'opens preview after a heading save settles (failed: %s)',
  async (fails) => {
    jest.clearAllMocks()
    const Editor = () => {
      const context = useContext(ControlContext)
      const [english, setEnglish] = useState('Applicant')
      return (
        <ControlContext.Provider
          value={{
            ...context,
            control: {
              ...context.control,
              isReadOnly: false,
              activeItem: {
                type: 'Section',
                data: { id: 'applicants', sectionType: 'PARTIES' },
              },
              form: {
                ...context.control.form,
                fields: [
                  {
                    id: 'applicant',
                    screenId: 'screen',
                    isRequired: true,
                    isPartOfMultiset: false,
                    name: { is: 'Umsækjandi', en: english },
                  },
                ],
              },
            },
            controlDispatch: (action) => {
              if (
                action.type === 'CHANGE_APPLICANT_NAME' &&
                action.payload.lang === 'en'
              ) {
                setEnglish(action.payload.newValue)
              }
            },
          }}
        >
          <MainContentColumn />
        </ControlContext.Provider>
      )
    }
    let settleSave: () => void = () => {
      throw new Error('Save did not start')
    }
    mockUpdateField.mockImplementationOnce(
      () =>
        new Promise((resolve, reject) => {
          settleSave = () =>
            fails ? reject(new Error('Save failed')) : resolve({})
        }),
    )
    render(<Editor />)
    fireEvent.blur(screen.getByLabelText('English heading'), {
      target: { value: 'New applicant' },
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Skoða skjá' }))
    })
    expect(mockUpdateField).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).toBeNull()

    await act(async () => settleSave())
    expect(screen.getByRole('dialog').textContent).toBe(
      fails ? 'Applicant' : 'New applicant',
    )
    expect(mockUpdateField).toHaveBeenCalledTimes(1)
    expect(toast.error).toHaveBeenCalledTimes(fails ? 1 : 0)
  },
)
