import type {
  ContextType,
  Dispatch,
  FC,
  PropsWithChildren,
  SetStateAction,
} from 'react'
import { useState } from 'react'
import { act, renderHook } from '@testing-library/react'

import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import { FormContext } from '@island.is/judicial-system-web/src/components'
import {
  AppealDecisionPartyRole,
  CaseAppealDecision,
  CaseType,
} from '@island.is/judicial-system-web/src/graphql/schema'

import useAppealEndOfSessionBookings from './useAppealEndOfSessionBookings'

const mockUpdateCase = jest.fn()

jest.mock('@island.is/judicial-system-web/src/utils/hooks/useCase', () => ({
  __esModule: true,
  default: () => ({ updateCase: mockUpdateCase }),
}))

const DELAY = 500

describe('useAppealEndOfSessionBookings', () => {
  const caseId = 'case-1'

  const custodyCase = {
    id: caseId,
    type: CaseType.CUSTODY,
    appealDecisions: [],
    endOfSessionBookings: '',
  } as unknown as WorkingCase

  let setWorkingCase: Dispatch<SetStateAction<WorkingCase>> = () => undefined

  const makeWrapper = (initialCase: WorkingCase) => {
    const Wrapper: FC<PropsWithChildren> = ({ children }) => {
      const [workingCase, setCase] = useState(initialCase)
      setWorkingCase = setCase

      return (
        <FormContext.Provider
          value={
            { workingCase, setWorkingCase: setCase } as unknown as ContextType<
              typeof FormContext
            >
          }
        >
          {children}
        </FormContext.Provider>
      )
    }

    return Wrapper
  }

  const renderBookings = (
    initialCase: WorkingCase = custodyCase,
    populateExtra?: (
      workingCase: WorkingCase,
      endOfSessionBookings: string[],
    ) => void,
  ) =>
    renderHook(() => useAppealEndOfSessionBookings(populateExtra), {
      wrapper: makeWrapper(initialCase),
    })

  const savedText = (call: number) => {
    const [id, update] = mockUpdateCase.mock.calls[call]

    expect(id).toBe(caseId)

    return update.endOfSessionBookings as string
  }

  const announcement = 'Sækjandi tekur sér lögboðinn frest til kæru.'

  beforeEach(() => {
    jest.useFakeTimers()
    jest.clearAllMocks()
  })

  afterEach(() => jest.useRealTimers())

  it('saves a burst of announcement keystrokes once, with the final text', () => {
    const { result } = renderBookings()
    const keystrokes = announcement.slice(0, 35)

    for (let i = 1; i <= keystrokes.length; i++) {
      act(() =>
        result.current.onAppealChange({
          prosecutorAppealAnnouncement: keystrokes.slice(0, i),
        }),
      )
    }

    act(() => {
      jest.advanceTimersByTime(DELAY)
    })

    expect(mockUpdateCase).toHaveBeenCalledTimes(1)
    expect(savedText(0).endsWith(`${keystrokes}\n\n`)).toBe(true)
  })

  it('does not save before the delay', () => {
    const { result } = renderBookings()

    act(() =>
      result.current.onAppealChange({
        prosecutorAppealAnnouncement: announcement,
      }),
    )
    act(() => {
      jest.advanceTimersByTime(DELAY - 1)
    })

    expect(mockUpdateCase).not.toHaveBeenCalled()
  })

  it('updates the bookings text on every keystroke', () => {
    const { result } = renderBookings()

    for (let i = 1; i <= 5; i++) {
      const typed = announcement.slice(0, i)

      act(() =>
        result.current.onAppealChange({ prosecutorAppealAnnouncement: typed }),
      )

      expect(
        result.current.endOfSessionBookingsInput.value.endsWith(`${typed}\n\n`),
      ).toBe(true)
    }
  })

  it('saves a pending edit at once when an announcement loses focus', () => {
    const { result } = renderBookings()

    act(() =>
      result.current.onAppealChange({
        prosecutorAppealAnnouncement: announcement,
      }),
    )
    act(() => result.current.onAnnouncementBlur())

    expect(mockUpdateCase).toHaveBeenCalledTimes(1)
    expect(savedText(0).endsWith(`${announcement}\n\n`)).toBe(true)

    act(() => {
      jest.advanceTimersByTime(DELAY)
    })

    expect(mockUpdateCase).toHaveBeenCalledTimes(1)
  })

  it('saves a pending edit on unmount', () => {
    const { result, unmount } = renderBookings()

    act(() =>
      result.current.onAppealChange({
        prosecutorAppealAnnouncement: announcement,
      }),
    )
    unmount()

    expect(mockUpdateCase).toHaveBeenCalledTimes(1)
    expect(savedText(0).endsWith(`${announcement}\n\n`)).toBe(true)
  })

  it('saves a decision at once and drops the pending typed save', () => {
    const { result } = renderBookings()
    const accusedAnnouncement = 'Varnaraðili íhugar'

    // Typing writes the announcement to the working case as well as reporting it
    act(() =>
      setWorkingCase((prev) => ({
        ...prev,
        appealDecisions: [
          {
            partyRole: AppealDecisionPartyRole.DEFENDANT,
            rulingFileId: null,
            announcement: accusedAnnouncement,
          },
        ],
      })),
    )
    act(() =>
      result.current.onAppealChange({
        accusedAppealAnnouncement: accusedAnnouncement,
      }),
    )
    act(() =>
      result.current.onAppealChange({
        prosecutorAppealDecision: CaseAppealDecision.APPEAL,
        prosecutorAppealAnnouncement: announcement,
      }),
    )

    expect(mockUpdateCase).toHaveBeenCalledTimes(1)
    expect(savedText(0)).toContain(announcement)
    expect(savedText(0)).toContain(accusedAnnouncement)

    act(() => {
      jest.advanceTimersByTime(DELAY)
    })

    expect(mockUpdateCase).toHaveBeenCalledTimes(1)
  })

  it('builds a late decision change from the latest working case', () => {
    const { result } = renderBookings()
    const onAppealChangeAtClick = result.current.onAppealChange
    const accusedAnnouncement = 'Varnaraðili tekur sér frest.'

    act(() =>
      setWorkingCase((prev) => ({
        ...prev,
        appealDecisions: [
          {
            partyRole: AppealDecisionPartyRole.DEFENDANT,
            rulingFileId: null,
            announcement: accusedAnnouncement,
          },
        ],
      })),
    )
    act(() =>
      onAppealChangeAtClick({
        prosecutorAppealDecision: CaseAppealDecision.APPEAL,
        prosecutorAppealAnnouncement: announcement,
      }),
    )

    expect(mockUpdateCase).toHaveBeenCalledTimes(1)
    expect(savedText(0)).toContain(announcement)
    expect(savedText(0)).toContain(accusedAnnouncement)
  })

  it.each([
    {
      partyRole: AppealDecisionPartyRole.PROSECUTOR,
      change: {
        prosecutorAppealDecision: CaseAppealDecision.APPEAL,
        prosecutorAppealAnnouncement: announcement,
      },
    },
    {
      partyRole: AppealDecisionPartyRole.DEFENDANT,
      change: {
        accusedAppealDecision: CaseAppealDecision.APPEAL,
        accusedAppealAnnouncement: announcement,
      },
    },
  ])(
    'keeps an announcement typed while the $partyRole decision save was pending',
    ({ partyRole, change }) => {
      const { result } = renderBookings()
      const onAppealChangeAtClick = result.current.onAppealChange
      const typedAnnouncement = 'Kært er og krafist gæsluvarðhalds.'

      act(() =>
        setWorkingCase((prev) => ({
          ...prev,
          appealDecisions: [
            {
              partyRole,
              rulingFileId: null,
              decision: CaseAppealDecision.APPEAL,
              announcement: typedAnnouncement,
            },
          ],
        })),
      )
      act(() => onAppealChangeAtClick(change))

      expect(mockUpdateCase).toHaveBeenCalledTimes(1)
      expect(savedText(0)).toContain(typedAnnouncement)
      expect(savedText(0)).not.toContain(announcement)
    },
  )

  it('saves nothing when no text is generated', () => {
    const { result } = renderBookings({
      id: caseId,
      type: CaseType.SEARCH_WARRANT,
      isCompletedWithoutRuling: true,
      appealDecisions: [],
      endOfSessionBookings: 'Bókun dómara',
    } as unknown as WorkingCase)

    act(() =>
      result.current.onAppealChange({ prosecutorAppealAnnouncement: '' }),
    )
    act(() => result.current.onAnnouncementBlur())
    act(() => {
      jest.advanceTimersByTime(DELAY)
    })

    expect(mockUpdateCase).not.toHaveBeenCalled()
    expect(result.current.endOfSessionBookingsInput.value).toBe('Bókun dómara')
  })

  it('includes the text added by populateExtra', () => {
    const populateExtra = jest.fn(
      (_workingCase: WorkingCase, endOfSessionBookings: string[]) => {
        endOfSessionBookings.push('Aukabókun.')
      },
    )
    const { result } = renderBookings(custodyCase, populateExtra)

    act(() =>
      result.current.onAppealChange({
        prosecutorAppealAnnouncement: announcement,
      }),
    )
    act(() => result.current.onAnnouncementBlur())

    expect(populateExtra).toHaveBeenCalledWith(
      expect.objectContaining({ id: caseId }),
      expect.any(Array),
    )
    expect(savedText(0).endsWith(`${announcement}\n\nAukabókun.`)).toBe(true)
  })
})
