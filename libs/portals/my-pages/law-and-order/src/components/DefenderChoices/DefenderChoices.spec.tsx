import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import { LawAndOrderDefenseChoiceEnum } from '@island.is/api/schema'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import DefenderChoices from './DefenderChoices'
import {
  GetLawyersDocument,
  PostDefenseChoiceDocument,
} from './Lawyers.generated'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (descriptor: { defaultMessage?: string; id: string }) =>
      descriptor.defaultMessage ?? descriptor.id,
  }),
  useNamespaces: jest.fn(),
}))

jest.mock('@island.is/shared/form-fields', () => ({
  SelectController: ({ label }: { label: string }) => (
    <div data-testid="lawyer-select">{label}</div>
  ),
}))

const choiceLabels: Record<LawAndOrderDefenseChoiceEnum, string> = {
  [LawAndOrderDefenseChoiceEnum.WAIVE]: 'Ég óska ekki eftir verjanda',
  [LawAndOrderDefenseChoiceEnum.CHOOSE]: 'Ég vel verjanda',
  [LawAndOrderDefenseChoiceEnum.DELAY]: 'Ég tek frest',
  [LawAndOrderDefenseChoiceEnum.DELEGATE]: 'Dómari velur verjanda',
}

const lawyersMock: MockedResponse = {
  request: { query: GetLawyersDocument, variables: { locale: 'is' } },
  result: {
    data: {
      lawAndOrderLawyers: {
        __typename: 'LawAndOrderLawyers',
        lawyers: [
          {
            __typename: 'LawAndOrderLawyer',
            title: 'Anna, Lögstofan',
            nationalId: '1111111119',
          },
        ],
        choices: Object.values(LawAndOrderDefenseChoiceEnum).map((id) => ({
          __typename: 'LawAndOrderChoice',
          cacheId: `${id}is`,
          id,
          label: choiceLabels[id],
        })),
      },
    },
  },
}

const postMock = (choice: LawAndOrderDefenseChoiceEnum) => {
  const result = jest.fn(() => ({
    data: {
      lawAndOrderDefenseChoicePost: {
        __typename: 'LawAndOrderDefenseChoice',
        caseId: 'case-1',
      },
    },
  }))
  const mock: MockedResponse = {
    request: {
      query: PostDefenseChoiceDocument,
      variables: {
        input: { caseId: 'case-1', choice, lawyersNationalId: undefined },
        locale: 'is',
      },
    },
    result,
  }
  return { mock, result }
}

const renderChoices = (
  props: Partial<React.ComponentProps<typeof DefenderChoices>> = {},
  mocks: MockedResponse[] = [lawyersMock],
) =>
  render(
    <MockedProvider mocks={mocks}>
      <DefenderChoices id="case-1" {...props} />
    </MockedProvider>,
  )

const radio = (label: string) =>
  screen.getByLabelText(label) as HTMLInputElement

describe('DefenderChoices', () => {
  it('renders the choices from the API and preselects DELAY by default', async () => {
    renderChoices()

    await screen.findByLabelText(choiceLabels.DELAY)

    Object.values(choiceLabels).forEach((label) =>
      expect(radio(label)).toBeTruthy(),
    )
    expect(radio(choiceLabels.DELAY).checked).toBe(true)
  })

  it('preselects the choice the user already made', async () => {
    renderChoices({ choice: LawAndOrderDefenseChoiceEnum.WAIVE })

    await screen.findByLabelText(choiceLabels.WAIVE)

    expect(radio(choiceLabels.WAIVE).checked).toBe(true)
    expect(radio(choiceLabels.DELAY).checked).toBe(false)
  })

  it('shows the lawyer list only when CHOOSE is selected', async () => {
    renderChoices()

    await screen.findByLabelText(choiceLabels.CHOOSE)
    expect(screen.queryByTestId('lawyer-select')).toBeNull()

    fireEvent.click(radio(choiceLabels.CHOOSE))

    expect(screen.getByTestId('lawyer-select').textContent).toBe(
      'Listi af verjendum',
    )
  })

  it('submits the preselected choice and refetches on success', async () => {
    const { mock, result } = postMock(LawAndOrderDefenseChoiceEnum.DELAY)
    const refetch = jest.fn()
    renderChoices({ refetch }, [lawyersMock, mock])

    await screen.findByLabelText(choiceLabels.DELAY)
    fireEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

    await waitFor(() => expect(refetch).toHaveBeenCalled())
    expect(result).toHaveBeenCalledTimes(1)
  })

  describe('in a pop up', () => {
    it('closes the pop up when cancelled', async () => {
      const setPopUp = jest.fn()
      renderChoices({ popUp: { setPopUp } })

      await screen.findByLabelText(choiceLabels.DELAY)
      fireEvent.click(screen.getByRole('button', { name: 'Hætta við' }))

      expect(setPopUp).toHaveBeenCalledWith(false)
    })

    it('closes the pop up after a successful submit', async () => {
      const { mock } = postMock(LawAndOrderDefenseChoiceEnum.WAIVE)
      const setPopUp = jest.fn()
      renderChoices(
        { popUp: { setPopUp }, choice: LawAndOrderDefenseChoiceEnum.WAIVE },
        [lawyersMock, mock],
      )

      await screen.findByLabelText(choiceLabels.WAIVE)
      fireEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

      await waitFor(() => expect(setPopUp).toHaveBeenCalledWith(false))
    })
  })
})
