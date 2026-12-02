import { act, renderHook } from '@testing-library/react'

import { ServiceRequirement } from '@island.is/judicial-system-web/src/graphql/schema'

import useAppealVerdict from './index'

const mockUpdateMutation = jest.fn()

jest.mock('./updateAppealVerdict.generated', () => ({
  useUpdateAppealVerdictMutation: () => [mockUpdateMutation],
}))

jest.mock('./sendAppealVerdictToService.generated', () => ({
  useSendAppealVerdictToServiceMutation: () => [jest.fn(), { loading: false }],
}))

jest.mock('./syncAppealVerdictServiceStatuses.generated', () => ({
  useSyncAppealVerdictServiceStatusesMutation: () => [
    jest.fn(),
    { loading: false },
  ],
}))

jest.mock('./confirmAppealVerdictServiceDecision.generated', () => ({
  useConfirmAppealVerdictServiceDecisionMutation: () => [
    jest.fn(),
    { loading: false },
  ],
}))

jest.mock('./clearAppealVerdictServiceDecisionConfirmation.generated', () => ({
  useClearAppealVerdictServiceDecisionConfirmationMutation: () => [
    jest.fn(),
    { loading: false },
  ],
}))

jest.mock('./updateAppealVerdictAcquittal.generated', () => ({
  useUpdateAppealVerdictAcquittalMutation: () => [jest.fn()],
}))

jest.mock('@island.is/judicial-system-web/src/utils/toast', () => ({
  toast: { error: jest.fn() },
}))

type MutationResult = {
  data?: { updateAppealVerdict: { id: string; defendantId: string } }
  errors?: unknown
}

const deferredUpdate = () => {
  let settle: (value: MutationResult) => void = () => undefined

  const mutate = jest.fn(
    () =>
      new Promise<MutationResult>((resolve) => {
        settle = resolve
      }),
  )

  return {
    mutate,
    settle: (value: MutationResult) => settle(value),
  }
}

// The update queue starts on a microtask (previous.then(run)).
const flushQueue = async () => {
  await act(async () => {
    await Promise.resolve()
  })
}

describe('useAppealVerdict.updateAppealVerdict', () => {
  beforeEach(() => {
    mockUpdateMutation.mockReset()
  })

  it('runs overlapping updates for one defendant in order', async () => {
    const first = deferredUpdate()
    const second = deferredUpdate()
    mockUpdateMutation
      .mockImplementationOnce(first.mutate)
      .mockImplementationOnce(second.mutate)

    const { result } = renderHook(() => useAppealVerdict())

    let firstPromise: Promise<unknown>
    let secondPromise: Promise<unknown>

    await act(async () => {
      firstPromise = result.current.updateAppealVerdict({
        caseId: 'case-id',
        defendantId: 'defendant-id',
        serviceRequirement: ServiceRequirement.REQUIRED,
      })
      secondPromise = result.current.updateAppealVerdict({
        caseId: 'case-id',
        defendantId: 'defendant-id',
        serviceInformationForDefendant: [],
      })
    })

    await flushQueue()

    expect(first.mutate).toHaveBeenCalledTimes(1)
    expect(second.mutate).not.toHaveBeenCalled()

    await act(async () => {
      first.settle({
        data: {
          updateAppealVerdict: {
            id: 'v1',
            defendantId: 'defendant-id',
          },
        },
      })
    })

    await flushQueue()

    expect(second.mutate).toHaveBeenCalledTimes(1)

    await act(async () => {
      second.settle({
        data: {
          updateAppealVerdict: {
            id: 'v1',
            defendantId: 'defendant-id',
          },
        },
      })
    })

    expect(await firstPromise!).toMatchObject({ kind: 'ok', superseded: true })
    expect(await secondPromise!).toMatchObject({ kind: 'ok' })
  })

  it('marks a failed earlier update as stale when a later one is queued', async () => {
    const first = deferredUpdate()
    const second = deferredUpdate()
    mockUpdateMutation
      .mockImplementationOnce(first.mutate)
      .mockImplementationOnce(second.mutate)

    const { result } = renderHook(() => useAppealVerdict())

    let firstPromise: Promise<unknown>
    let secondPromise: Promise<unknown>

    await act(async () => {
      firstPromise = result.current.updateAppealVerdict({
        caseId: 'case-id',
        defendantId: 'defendant-id',
        serviceRequirement: ServiceRequirement.REQUIRED,
      })
      secondPromise = result.current.updateAppealVerdict({
        caseId: 'case-id',
        defendantId: 'defendant-id',
        serviceRequirement: ServiceRequirement.REQUIRED,
        serviceInformationForDefendant: [],
      })
    })

    await flushQueue()

    await act(async () => {
      first.settle({ data: undefined })
    })
    await flushQueue()

    await act(async () => {
      second.settle({
        data: {
          updateAppealVerdict: {
            id: 'v1',
            defendantId: 'defendant-id',
          },
        },
      })
    })

    expect(await firstPromise!).toEqual({ kind: 'stale' })
    expect(await secondPromise!).toMatchObject({ kind: 'ok' })
  })

  it('fails the latest update when both queued updates fail', async () => {
    const first = deferredUpdate()
    const second = deferredUpdate()
    mockUpdateMutation
      .mockImplementationOnce(first.mutate)
      .mockImplementationOnce(second.mutate)

    const { result } = renderHook(() => useAppealVerdict())

    let firstPromise: Promise<unknown>
    let secondPromise: Promise<unknown>

    await act(async () => {
      firstPromise = result.current.updateAppealVerdict({
        caseId: 'case-id',
        defendantId: 'defendant-id',
        serviceRequirement: ServiceRequirement.REQUIRED,
      })
      secondPromise = result.current.updateAppealVerdict({
        caseId: 'case-id',
        defendantId: 'defendant-id',
        serviceInformationForDefendant: [],
      })
    })

    await flushQueue()

    await act(async () => {
      first.settle({ data: undefined })
    })
    await flushQueue()

    await act(async () => {
      second.settle({ data: undefined })
    })

    expect(await firstPromise!).toEqual({ kind: 'stale' })
    expect(await secondPromise!).toEqual({ kind: 'fail' })
  })
})
