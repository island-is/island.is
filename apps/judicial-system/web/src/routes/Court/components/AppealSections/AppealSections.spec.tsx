import type { Dispatch, FC, SetStateAction } from 'react'
import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import {
  AppealCaseState,
  AppealDecisionPartyRole,
  CaseAppealDecision,
  CaseType,
  SessionArrangements,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { mockCase } from '@island.is/judicial-system-web/src/utils/mocks'
import { IntlProviderWrapper } from '@island.is/judicial-system-web/src/utils/testHelpers'
import { caseLevelAppealDecision } from '@island.is/judicial-system-web/src/utils/utils'

import AppealSections from './AppealSections'

const mockUpdateCaseAppealDecision = jest.fn()

jest.mock(
  '@island.is/judicial-system-web/src/utils/hooks/useCaseAppealDecision',
  () => ({
    __esModule: true,
    default: () => ({ updateCaseAppealDecision: mockUpdateCaseAppealDecision }),
  }),
)

const mockAnnouncementOnChange = jest.fn()
const mockAnnouncementOnBlur = jest.fn()
let mockAnnouncementValue = ''

jest.mock('./useDebouncedAppealAnnouncement', () => ({
  __esModule: true,
  default: () => ({
    value: mockAnnouncementValue,
    onChange: mockAnnouncementOnChange,
    onBlur: mockAnnouncementOnBlur,
  }),
}))

describe('AppealSections', () => {
  const baseCase = {
    ...mockCase(CaseType.CUSTODY),
    sessionArrangements: SessionArrangements.ALL_PRESENT,
    defendants: [{ id: 'defendant_id' }],
  } as WorkingCase

  const renderComponent = (workingCase: WorkingCase) =>
    render(
      <IntlProviderWrapper>
        <AppealSections workingCase={workingCase} setWorkingCase={jest.fn()} />
      </IntlProviderWrapper>,
    )

  // Every radio and both announcement inputs share one derived `disabled`, so
  // asserting on the whole set is what actually pins the behaviour.
  const expectAllControlsDisabled = (disabled: boolean) => {
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(8)
    radios.forEach((radio) => {
      if (disabled) {
        expect(radio).toBeDisabled()
      } else {
        expect(radio).not.toBeDisabled()
      }
    })

    const announcements = [
      screen.getByTestId('accusedAppealAnnouncement'),
      screen.getByTestId('prosecutorAppealAnnouncement'),
    ]
    announcements.forEach((input) => {
      if (disabled) {
        expect(input).toBeDisabled()
      } else {
        expect(input).not.toBeDisabled()
      }
    })
  }

  const outOfCourtMessage =
    'Úrskurðurinn hefur verið kærður utan þinghalds og því er ekki hægt að breyta ákvörðun um kæru.'
  const progressedMessage =
    'Kæra úrskurðarins er komin til Landsréttar og því er ekki hægt að breyta ákvörðun um kæru.'

  it('is editable when the case has not been appealed', () => {
    renderComponent(baseCase)

    expectAllControlsDisabled(false)
    expect(screen.queryByText(outOfCourtMessage)).not.toBeInTheDocument()
    expect(screen.queryByText(progressedMessage)).not.toBeInTheDocument()
  })

  it('is editable while an in-court appeal is still at the district court', () => {
    renderComponent({
      ...baseCase,
      appealCase: {
        id: 'appeal_id',
        appealState: AppealCaseState.APPEALED,
        appealedOutOfCourt: false,
      },
    } as WorkingCase)

    expectAllControlsDisabled(false)
    expect(screen.queryByText(outOfCourtMessage)).not.toBeInTheDocument()
    expect(screen.queryByText(progressedMessage)).not.toBeInTheDocument()
  })

  // The court record did not create this appeal, so correcting it cannot take the
  // appeal away - editing the decisions would only put the two out of step.
  it('is disabled when a party appealed out of court', () => {
    renderComponent({
      ...baseCase,
      appealCase: {
        id: 'appeal_id',
        appealState: AppealCaseState.APPEALED,
        appealedOutOfCourt: true,
      },
    } as WorkingCase)

    expectAllControlsDisabled(true)
    expect(screen.getByText(outOfCourtMessage)).toBeInTheDocument()
  })

  // The decisions are already part of the record the Court of Appeals received.
  it('is disabled once the appeal has been received', () => {
    renderComponent({
      ...baseCase,
      appealCase: {
        id: 'appeal_id',
        appealState: AppealCaseState.RECEIVED,
        appealedOutOfCourt: false,
      },
    } as WorkingCase)

    expectAllControlsDisabled(true)
    expect(screen.getByText(progressedMessage)).toBeInTheDocument()
  })

  it('is disabled once the appeal has been completed', () => {
    renderComponent({
      ...baseCase,
      appealCase: {
        id: 'appeal_id',
        appealState: AppealCaseState.COMPLETED,
        appealedOutOfCourt: false,
      },
    } as WorkingCase)

    expectAllControlsDisabled(true)
    expect(screen.getByText(progressedMessage)).toBeInTheDocument()
  })

  describe('announcement input', () => {
    const renderWithHandlers = () => {
      const onChange = jest.fn()
      const onAnnouncementBlur = jest.fn()
      render(
        <IntlProviderWrapper>
          <AppealSections
            workingCase={baseCase}
            setWorkingCase={jest.fn()}
            onChange={onChange}
            onAnnouncementBlur={onAnnouncementBlur}
          />
        </IntlProviderWrapper>,
      )

      return { onChange, onAnnouncementBlur }
    }

    beforeEach(() => {
      mockAnnouncementOnChange.mockReset()
      mockAnnouncementOnBlur.mockReset()
      mockAnnouncementValue = ''
    })

    it.each([['accusedAppealAnnouncement'], ['prosecutorAppealAnnouncement']])(
      'passes typed %s to the parent on every keystroke',
      (field) => {
        const { onChange } = renderWithHandlers()

        fireEvent.change(screen.getByTestId(field), {
          target: { value: 'Yfirlýsing' },
        })

        expect(mockAnnouncementOnChange).toHaveBeenCalledWith('Yfirlýsing')
        expect(onChange).toHaveBeenCalledTimes(1)
        expect(onChange).toHaveBeenCalledWith({ [field]: 'Yfirlýsing' })
      },
    )

    it.each([['accusedAppealAnnouncement'], ['prosecutorAppealAnnouncement']])(
      'flushes both saves when %s loses focus',
      (field) => {
        const { onAnnouncementBlur } = renderWithHandlers()

        fireEvent.blur(screen.getByTestId(field))

        expect(mockAnnouncementOnBlur).toHaveBeenCalledTimes(1)
        expect(onAnnouncementBlur).toHaveBeenCalledTimes(1)
      },
    )

    it.each([['accusedAppealAnnouncement'], ['prosecutorAppealAnnouncement']])(
      'tells the parent %s is empty before flushing when it is whitespace only',
      (field) => {
        mockAnnouncementValue = '   '
        const { onChange, onAnnouncementBlur } = renderWithHandlers()

        fireEvent.blur(screen.getByTestId(field))

        expect(onChange).toHaveBeenCalledTimes(1)
        expect(onChange).toHaveBeenCalledWith({ [field]: '' })
        expect(onChange.mock.invocationCallOrder[0]).toBeLessThan(
          onAnnouncementBlur.mock.invocationCallOrder[0],
        )
      },
    )

    it('does not tell the parent anything on blur when the announcement has text', () => {
      mockAnnouncementValue = 'Yfirlýsing'
      const { onChange, onAnnouncementBlur } = renderWithHandlers()

      fireEvent.blur(screen.getByTestId('prosecutorAppealAnnouncement'))

      expect(onChange).not.toHaveBeenCalled()
      expect(onAnnouncementBlur).toHaveBeenCalledTimes(1)
    })
  })

  // The court record step is validated against the working case, so a decision
  // that never reached the server must not stay in it - otherwise the judge can
  // continue and complete the case with an incomplete court record.
  describe('when the save fails', () => {
    // Holds the working case the way FormProvider does, so the component's
    // optimistic update and its rollback can be observed.
    const Harness: FC<{
      initialCase: WorkingCase
      onWorkingCase: (workingCase: WorkingCase) => void
      onSetWorkingCase: (set: Dispatch<SetStateAction<WorkingCase>>) => void
      onChange?: jest.Mock
    }> = ({ initialCase, onWorkingCase, onSetWorkingCase, onChange }) => {
      const [workingCase, setWorkingCase] = useState(initialCase)
      onWorkingCase(workingCase)
      onSetWorkingCase(setWorkingCase)

      return (
        <IntlProviderWrapper>
          <AppealSections
            workingCase={workingCase}
            setWorkingCase={setWorkingCase}
            onChange={onChange}
          />
        </IntlProviderWrapper>
      )
    }

    const renderHarness = (initialCase: WorkingCase) => {
      let latest = initialCase
      let setWorkingCase: Dispatch<SetStateAction<WorkingCase>> = () =>
        undefined
      const onChange = jest.fn()
      render(
        <Harness
          initialCase={initialCase}
          onWorkingCase={(workingCase) => {
            latest = workingCase
          }}
          onSetWorkingCase={(set) => {
            setWorkingCase = set
          }}
          onChange={onChange}
        />,
      )

      return {
        workingCase: () => latest,
        // What FormProvider does when the route moves to another case
        switchToCase: (theCase: WorkingCase) =>
          act(() => setWorkingCase(theCase)),
        onChange,
      }
    }

    const prosecutorDecision = () =>
      document.getElementById('prosecutor-appeal') as HTMLInputElement
    const prosecutorAcceptRadio = () =>
      document.getElementById('prosecutor-accept') as HTMLInputElement

    beforeEach(() => {
      mockUpdateCaseAppealDecision.mockReset()
    })

    it('keeps the decision and tells the parent when the save succeeds', async () => {
      mockUpdateCaseAppealDecision.mockResolvedValue({
        decision: CaseAppealDecision.APPEAL,
      })
      const { workingCase, onChange } = renderHarness(baseCase)

      fireEvent.click(prosecutorDecision())

      // The parent derives and persists the end-of-session text from the
      // decision, so it is only told once the decision is on the server
      await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          prosecutorAppealDecision: CaseAppealDecision.APPEAL,
        }),
      )
      expect(mockUpdateCaseAppealDecision).toHaveBeenCalledTimes(1)
      expect(
        caseLevelAppealDecision(
          workingCase().appealDecisions,
          AppealDecisionPartyRole.PROSECUTOR,
        ),
      ).toBe(CaseAppealDecision.APPEAL)
      expect(prosecutorDecision()).toBeChecked()
    })

    it('drops a decision the party did not have before and does not tell the parent', async () => {
      mockUpdateCaseAppealDecision.mockResolvedValue(undefined)
      const { workingCase, onChange } = renderHarness(baseCase)

      fireEvent.click(prosecutorDecision())

      await waitFor(() =>
        expect(mockUpdateCaseAppealDecision).toHaveBeenCalledTimes(1),
      )
      await waitFor(() =>
        expect(
          caseLevelAppealDecision(
            workingCase().appealDecisions,
            AppealDecisionPartyRole.PROSECUTOR,
          ),
        ).toBeUndefined(),
      )
      expect(prosecutorDecision()).not.toBeChecked()
      expect(onChange).not.toHaveBeenCalled()
    })

    // Saves for a party run one at a time, so a second click waits for the
    // first save to settle. Its failure then rolls nothing back - the newer
    // save decides - and the newer decision survives.
    it('lets a newer successful save stand when the save before it fails', async () => {
      let failFirstSave: (value: undefined) => void = () => undefined
      mockUpdateCaseAppealDecision
        .mockImplementationOnce(
          () =>
            new Promise<undefined>((resolve) => {
              failFirstSave = resolve
            }),
        )
        .mockResolvedValueOnce({ decision: CaseAppealDecision.ACCEPT })
      const { workingCase, onChange } = renderHarness(baseCase)

      fireEvent.click(prosecutorDecision())
      fireEvent.click(prosecutorAcceptRadio())

      // The second save is queued behind the first
      expect(mockUpdateCaseAppealDecision).toHaveBeenCalledTimes(1)

      await act(async () => {
        failFirstSave(undefined)
      })

      await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
      expect(mockUpdateCaseAppealDecision).toHaveBeenCalledTimes(2)
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          prosecutorAppealDecision: CaseAppealDecision.ACCEPT,
        }),
      )
      expect(
        caseLevelAppealDecision(
          workingCase().appealDecisions,
          AppealDecisionPartyRole.PROSECUTOR,
        ),
      ).toBe(CaseAppealDecision.ACCEPT)
      expect(prosecutorAcceptRadio()).toBeChecked()
    })

    // The first decision was never on the server, so it must not be what the
    // second failure falls back to.
    it('falls back to the confirmed decision when two quick saves both fail', async () => {
      let failFirstSave: (value: undefined) => void = () => undefined
      mockUpdateCaseAppealDecision
        .mockImplementationOnce(
          () =>
            new Promise<undefined>((resolve) => {
              failFirstSave = resolve
            }),
        )
        .mockResolvedValueOnce(undefined)
      const { workingCase, onChange } = renderHarness(baseCase)

      fireEvent.click(prosecutorDecision())
      fireEvent.click(prosecutorAcceptRadio())

      await act(async () => {
        failFirstSave(undefined)
      })

      await waitFor(() =>
        expect(mockUpdateCaseAppealDecision).toHaveBeenCalledTimes(2),
      )
      await waitFor(() =>
        expect(
          caseLevelAppealDecision(
            workingCase().appealDecisions,
            AppealDecisionPartyRole.PROSECUTOR,
          ),
        ).toBeUndefined(),
      )
      expect(prosecutorDecision()).not.toBeChecked()
      expect(prosecutorAcceptRadio()).not.toBeChecked()
      expect(onChange).not.toHaveBeenCalled()
    })

    // The page is reused across cases, so a save that fails after the judge
    // has moved on must leave the new case alone.
    it('does not roll back into another case', async () => {
      let failSave: (value: undefined) => void = () => undefined
      mockUpdateCaseAppealDecision.mockImplementationOnce(
        () =>
          new Promise<undefined>((resolve) => {
            failSave = resolve
          }),
      )
      const { workingCase, switchToCase, onChange } = renderHarness(baseCase)
      const otherCase = {
        ...baseCase,
        id: 'other_case_id',
        appealDecisions: [
          {
            partyRole: AppealDecisionPartyRole.PROSECUTOR,
            rulingFileId: null,
            decision: CaseAppealDecision.ACCEPT,
          },
        ],
      } as WorkingCase

      fireEvent.click(prosecutorDecision())
      await switchToCase(otherCase)

      await act(async () => {
        failSave(undefined)
      })

      expect(workingCase()).toBe(otherCase)
      expect(
        caseLevelAppealDecision(
          workingCase().appealDecisions,
          AppealDecisionPartyRole.PROSECUTOR,
        ),
      ).toBe(CaseAppealDecision.ACCEPT)
      expect(onChange).not.toHaveBeenCalled()
    })

    it('puts the previously saved decision back', async () => {
      mockUpdateCaseAppealDecision.mockResolvedValue(undefined)
      const { workingCase } = renderHarness({
        ...baseCase,
        appealDecisions: [
          {
            partyRole: AppealDecisionPartyRole.PROSECUTOR,
            rulingFileId: null,
            decision: CaseAppealDecision.ACCEPT,
          },
        ],
      } as WorkingCase)

      fireEvent.click(prosecutorDecision())

      await waitFor(() =>
        expect(
          caseLevelAppealDecision(
            workingCase().appealDecisions,
            AppealDecisionPartyRole.PROSECUTOR,
          ),
        ).toBe(CaseAppealDecision.ACCEPT),
      )
      expect(prosecutorAcceptRadio()).toBeChecked()
      expect(prosecutorDecision()).not.toBeChecked()
    })

    it('leaves the other party alone', async () => {
      mockUpdateCaseAppealDecision.mockResolvedValue(undefined)
      const { workingCase } = renderHarness({
        ...baseCase,
        appealDecisions: [
          {
            partyRole: AppealDecisionPartyRole.DEFENDANT,
            rulingFileId: null,
            decision: CaseAppealDecision.POSTPONE,
          },
        ],
      } as WorkingCase)

      fireEvent.click(prosecutorDecision())

      await waitFor(() =>
        expect(
          caseLevelAppealDecision(
            workingCase().appealDecisions,
            AppealDecisionPartyRole.PROSECUTOR,
          ),
        ).toBeUndefined(),
      )
      expect(
        caseLevelAppealDecision(
          workingCase().appealDecisions,
          AppealDecisionPartyRole.DEFENDANT,
        ),
      ).toBe(CaseAppealDecision.POSTPONE)
    })
  })
})
