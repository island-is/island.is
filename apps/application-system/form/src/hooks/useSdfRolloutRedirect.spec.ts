import { renderHook } from '@testing-library/react'

import {
  ApplicationCard,
  ApplicationStatus,
} from '@island.is/application/types'
import { useFeatureFlag } from '@island.is/react/feature-flags'

import { replaceLocation } from '../lib/replaceLocation'
import { useSdfRolloutRedirect } from './useSdfRolloutRedirect'

jest.mock('@island.is/react/feature-flags', () => ({
  Features: { fireCompensationAppraisalSdfRollout: 'rollout-flag' },
  useFeatureFlag: jest.fn(),
}))
jest.mock('../lib/replaceLocation', () => ({ replaceLocation: jest.fn() }))

const mockedUseFeatureFlag = useFeatureFlag as jest.Mock
const mockedReplaceLocation = replaceLocation as jest.Mock

const LEGACY_SLUG = 'endurmat-brunabotamats'
const card = (status: ApplicationStatus) => ({ status } as ApplicationCard)

const setFlag = (value: boolean, loading = false) =>
  mockedUseFeatureFlag.mockReturnValue({ value, loading })

describe('useSdfRolloutRedirect', () => {
  beforeEach(() => {
    setFlag(true)
    window.history.replaceState(null, '', '/?delegationChecked=true')
  })

  afterEach(() => {
    jest.clearAllMocks()
    window.history.replaceState(null, '', '/')
  })

  it('redirects to the SDF slug, keeping the query string, once everything is decided', () => {
    const { result } = renderHook(() =>
      useSdfRolloutRedirect(LEGACY_SLUG, [], false, true),
    )

    expect(mockedReplaceLocation).toHaveBeenCalledWith(
      '/umsoknir/sdf/endurmat-brunabotamats-sdf?delegationChecked=true',
    )
    expect(result.current.redirecting).toBe(true)
  })

  it('does not redirect, nor block the UI, while the delegations are unchecked', () => {
    const { result } = renderHook(() =>
      useSdfRolloutRedirect(LEGACY_SLUG, [], false, false),
    )

    expect(mockedReplaceLocation).not.toHaveBeenCalled()
    expect(result.current.redirecting).toBe(false)
  })

  it('redirects once the delegations turn checked', () => {
    const { rerender } = renderHook(
      ({ checked }) => useSdfRolloutRedirect(LEGACY_SLUG, [], false, checked),
      { initialProps: { checked: false } },
    )
    expect(mockedReplaceLocation).not.toHaveBeenCalled()

    rerender({ checked: true })

    expect(mockedReplaceLocation).toHaveBeenCalledTimes(1)
  })

  it('blocks the UI without redirecting while the cards load', () => {
    const { result } = renderHook(() =>
      useSdfRolloutRedirect(LEGACY_SLUG, undefined, true, true),
    )

    expect(mockedReplaceLocation).not.toHaveBeenCalled()
    expect(result.current.redirecting).toBe(true)
  })

  it('blocks the UI without redirecting while the flag loads', () => {
    setFlag(false, true)

    const { result } = renderHook(() =>
      useSdfRolloutRedirect(LEGACY_SLUG, [], false, true),
    )

    expect(mockedReplaceLocation).not.toHaveBeenCalled()
    expect(result.current.redirecting).toBe(true)
  })

  it.each([ApplicationStatus.DRAFT, ApplicationStatus.IN_PROGRESS])(
    'does not redirect a user with a %s application',
    (status) => {
      const { result } = renderHook(() =>
        useSdfRolloutRedirect(LEGACY_SLUG, [card(status)], false, true),
      )

      expect(mockedReplaceLocation).not.toHaveBeenCalled()
      expect(result.current.redirecting).toBe(false)
    },
  )

  it('redirects a user whose applications are all finished', () => {
    renderHook(() =>
      useSdfRolloutRedirect(
        LEGACY_SLUG,
        [card(ApplicationStatus.COMPLETED)],
        false,
        true,
      ),
    )

    expect(mockedReplaceLocation).toHaveBeenCalledTimes(1)
  })

  it('does not redirect when the rollout flag is off', () => {
    setFlag(false)

    const { result } = renderHook(() =>
      useSdfRolloutRedirect(LEGACY_SLUG, [], false, true),
    )

    expect(mockedReplaceLocation).not.toHaveBeenCalled()
    expect(result.current.redirecting).toBe(false)
  })

  it('ignores a slug that has no SDF version', () => {
    const { result } = renderHook(() =>
      useSdfRolloutRedirect('some-other-application', [], false, true),
    )

    expect(mockedReplaceLocation).not.toHaveBeenCalled()
    expect(result.current.redirecting).toBe(false)
  })
})
