import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import {
  LawAndOrderAppealSummonsChoice,
  LawAndOrderAppealSummonsRole,
} from '@island.is/api/schema'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  GetCourtOfAppealsLawyersDocument,
  PostAppealSummonsChoiceDocument,
} from '../../screens/AppealSummons/AppealSummons.generated'
import AppealSummonsChoices from './AppealSummonsChoices'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (descriptor: { defaultMessage?: string; id: string }) =>
      descriptor.defaultMessage ?? descriptor.id,
  }),
  useNamespaces: jest.fn(),
}))

jest.mock('@island.is/shared/form-fields', () => ({
  SelectController: ({
    label,
    error,
    onSelect,
    required,
  }: {
    label: string
    error?: string
    onSelect: (option: { value: string }) => void
    required?: boolean
  }) => (
    <div data-testid="lawyer-select" data-required={String(Boolean(required))}>
      <button type="button" onClick={() => onSelect({ value: '1111111119' })}>
        {label}
      </button>
      {error && <p>{error}</p>}
    </div>
  ),
}))

const labels = {
  [LawAndOrderAppealSummonsRole.DEFENDANT]: {
    WAIVE: 'Ég óska ekki eftir verjanda',
    CHOOSE: 'Ég óska þess að valinn lögmaður verði skipaður verjandi minn',
  },
  [LawAndOrderAppealSummonsRole.CIVIL_CLAIMANT]: {
    WAIVE: 'Ég óska ekki eftir réttargæslumanni',
    CHOOSE:
      'Ég óska þess að valinn lögmaður verði skipaður réttargæslumaður minn',
  },
}

const lawyersMock = (role: LawAndOrderAppealSummonsRole): MockedResponse => ({
  request: {
    query: GetCourtOfAppealsLawyersDocument,
    variables: { input: { role }, locale: 'is' },
  },
  result: {
    data: {
      lawAndOrderCourtOfAppealsLawyers: {
        __typename: 'LawAndOrderLawyers',
        lawyers: [
          {
            __typename: 'LawAndOrderLawyer',
            title: 'Eva Dóra Kolbrúnardóttir, Lögstofan',
            nationalId: '1111111119',
          },
        ],
        choices: [
          LawAndOrderAppealSummonsChoice.WAIVE,
          LawAndOrderAppealSummonsChoice.CHOOSE,
        ].map((id) => ({
          __typename: 'LawAndOrderLawyerChoices',
          cacheId: `${role}-${id}-is`,
          id,
          label: labels[role][id],
        })),
      },
    },
  },
})

const postMock = (
  choice: LawAndOrderAppealSummonsChoice,
  lawyersNationalId?: string,
) => {
  const result = jest.fn(() => ({
    data: {
      lawAndOrderAppealSummonsChoicePost: {
        __typename: 'LawAndOrderAppealSummons',
        cacheId: 'case-1-is',
        caseId: 'case-1',
        hasChosen: true,
        choice,
        chosenLawyer: null,
        canEditChoice: true,
        confirmation: null,
      },
    },
  }))
  const mock: MockedResponse = {
    request: {
      query: PostAppealSummonsChoiceDocument,
      variables: {
        input: { caseId: 'case-1', choice, lawyersNationalId },
        locale: 'is',
      },
    },
    result,
  }
  return { mock, result }
}

const renderChoices = (
  props: Partial<React.ComponentProps<typeof AppealSummonsChoices>> = {},
  mocks: MockedResponse[] = [
    lawyersMock(LawAndOrderAppealSummonsRole.DEFENDANT),
  ],
) =>
  render(
    <MockedProvider mocks={mocks}>
      <AppealSummonsChoices
        caseId="case-1"
        role={LawAndOrderAppealSummonsRole.DEFENDANT}
        choice={LawAndOrderAppealSummonsChoice.WAIVE}
        {...props}
      />
    </MockedProvider>,
  )

const radio = (label: string) =>
  screen.getByLabelText(label) as HTMLInputElement

const defendant = labels[LawAndOrderAppealSummonsRole.DEFENDANT]
const civilClaimant = labels[LawAndOrderAppealSummonsRole.CIVIL_CLAIMANT]

describe('AppealSummonsChoices', () => {
  it('shows the defender title and preselects the given choice for a defendant', async () => {
    renderChoices()

    await screen.findByLabelText(defendant.WAIVE)

    expect(screen.getByText('Val á verjanda')).toBeTruthy()
    expect(radio(defendant.WAIVE).checked).toBe(true)
    expect(radio(defendant.CHOOSE).checked).toBe(false)
  })

  it('fetches the lawyers and shows the legal representative title for a civil claimant', async () => {
    renderChoices(
      {
        role: LawAndOrderAppealSummonsRole.CIVIL_CLAIMANT,
        choice: LawAndOrderAppealSummonsChoice.CHOOSE,
      },
      [lawyersMock(LawAndOrderAppealSummonsRole.CIVIL_CLAIMANT)],
    )

    await screen.findByLabelText(civilClaimant.CHOOSE)

    expect(screen.getByText('Val á réttargæslumanni')).toBeTruthy()
    expect(radio(civilClaimant.CHOOSE).checked).toBe(true)
    expect(screen.getByText('Listi af réttargæslumönnum')).toBeTruthy()
  })

  it('shows the lawyer list only when CHOOSE is selected', async () => {
    renderChoices()

    await screen.findByLabelText(defendant.CHOOSE)
    expect(screen.queryByTestId('lawyer-select')).toBeNull()

    fireEvent.click(radio(defendant.CHOOSE))

    expect(screen.getByText('Listi af verjendum')).toBeTruthy()
  })

  it('marks the lawyer list as required', async () => {
    renderChoices()

    await screen.findByLabelText(defendant.CHOOSE)
    fireEvent.click(radio(defendant.CHOOSE))

    expect(
      screen.getByTestId('lawyer-select').getAttribute('data-required'),
    ).toBe('true')
  })

  it('submits WAIVE and refetches on success', async () => {
    const { mock, result } = postMock(LawAndOrderAppealSummonsChoice.WAIVE)
    const refetch = jest.fn()
    renderChoices({ refetch }, [
      lawyersMock(LawAndOrderAppealSummonsRole.DEFENDANT),
      mock,
    ])

    await screen.findByLabelText(defendant.WAIVE)
    fireEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

    await waitFor(() => expect(refetch).toHaveBeenCalled())
    expect(result).toHaveBeenCalledTimes(1)
  })

  it('does not report success when nothing was registered', async () => {
    const result = jest.fn(() => ({
      data: { lawAndOrderAppealSummonsChoicePost: null },
    }))
    const refetch = jest.fn()
    renderChoices({ refetch }, [
      lawyersMock(LawAndOrderAppealSummonsRole.DEFENDANT),
      {
        request: {
          query: PostAppealSummonsChoiceDocument,
          variables: {
            input: {
              caseId: 'case-1',
              choice: LawAndOrderAppealSummonsChoice.WAIVE,
            },
            locale: 'is',
          },
        },
        result,
      },
    ])

    await screen.findByLabelText(defendant.WAIVE)
    fireEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

    await waitFor(() => expect(result).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(refetch).not.toHaveBeenCalled()
  })

  it('does not submit CHOOSE without a lawyer', async () => {
    const { mock, result } = postMock(LawAndOrderAppealSummonsChoice.CHOOSE)
    renderChoices({}, [
      lawyersMock(LawAndOrderAppealSummonsRole.DEFENDANT),
      mock,
    ])

    await screen.findByLabelText(defendant.CHOOSE)
    fireEvent.click(radio(defendant.CHOOSE))
    fireEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

    expect(await screen.findByText('Vinsamlegast veljið verjanda')).toBeTruthy()
    expect(result).not.toHaveBeenCalled()
  })

  it('asks a civil claimant to choose a legal representative before submitting CHOOSE', async () => {
    const { mock, result } = postMock(LawAndOrderAppealSummonsChoice.CHOOSE)
    renderChoices({ role: LawAndOrderAppealSummonsRole.CIVIL_CLAIMANT }, [
      lawyersMock(LawAndOrderAppealSummonsRole.CIVIL_CLAIMANT),
      mock,
    ])

    await screen.findByLabelText(civilClaimant.CHOOSE)
    fireEvent.click(radio(civilClaimant.CHOOSE))
    fireEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

    expect(
      await screen.findByText('Vinsamlegast veljið réttargæslumann'),
    ).toBeTruthy()
    expect(result).not.toHaveBeenCalled()
  })

  it('submits CHOOSE with the selected lawyer for a civil claimant', async () => {
    const { mock, result } = postMock(
      LawAndOrderAppealSummonsChoice.CHOOSE,
      '1111111119',
    )
    renderChoices({ role: LawAndOrderAppealSummonsRole.CIVIL_CLAIMANT }, [
      lawyersMock(LawAndOrderAppealSummonsRole.CIVIL_CLAIMANT),
      mock,
    ])

    await screen.findByLabelText(civilClaimant.CHOOSE)
    fireEvent.click(radio(civilClaimant.CHOOSE))
    fireEvent.click(
      screen.getByRole('button', { name: 'Listi af réttargæslumönnum' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

    await waitFor(() => expect(result).toHaveBeenCalledTimes(1))
  })

  it('submits CHOOSE with the selected lawyer', async () => {
    const { mock, result } = postMock(
      LawAndOrderAppealSummonsChoice.CHOOSE,
      '1111111119',
    )
    renderChoices({}, [
      lawyersMock(LawAndOrderAppealSummonsRole.DEFENDANT),
      mock,
    ])

    await screen.findByLabelText(defendant.CHOOSE)
    fireEvent.click(radio(defendant.CHOOSE))
    fireEvent.click(screen.getByRole('button', { name: 'Listi af verjendum' }))
    fireEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

    await waitFor(() => expect(result).toHaveBeenCalledTimes(1))
  })

  it('closes the pop up when cancelled', async () => {
    const setPopUp = jest.fn()
    renderChoices({ popUp: { setPopUp } })

    await screen.findByLabelText(defendant.WAIVE)
    fireEvent.click(screen.getByRole('button', { name: 'Hætta við' }))

    expect(setPopUp).toHaveBeenCalledWith(false)
  })

  it('selects nothing and keeps confirm disabled until a choice is made', async () => {
    renderChoices({ choice: undefined })

    await screen.findByLabelText(defendant.WAIVE)
    const confirm = screen.getByRole('button', {
      name: 'Staðfesta',
    }) as HTMLButtonElement

    expect(radio(defendant.WAIVE).checked).toBe(false)
    expect(radio(defendant.CHOOSE).checked).toBe(false)
    expect(confirm.disabled).toBe(true)

    fireEvent.click(radio(defendant.WAIVE))

    expect(confirm.disabled).toBe(false)
  })
})
