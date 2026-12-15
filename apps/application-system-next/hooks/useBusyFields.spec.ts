import { act, renderHook } from '@testing-library/react'

import { useBusyFields } from './useBusyFields'

describe('useBusyFields', () => {
  it('is not busy until a field reports it', () => {
    const { result } = renderHook(() => useBusyFields())

    expect(result.current.hasBusyField).toBe(false)
  })

  it('stays busy until every busy field has finished', () => {
    const { result } = renderHook(() => useBusyFields())

    act(() => result.current.setFieldBusy('photos', true))
    act(() => result.current.setFieldBusy('documents', true))
    expect(result.current.hasBusyField).toBe(true)

    act(() => result.current.setFieldBusy('photos', false))
    expect(result.current.hasBusyField).toBe(true)

    act(() => result.current.setFieldBusy('documents', false))
    expect(result.current.hasBusyField).toBe(false)
  })

  it('counts a field once when it reports busy twice', () => {
    const { result } = renderHook(() => useBusyFields())

    act(() => result.current.setFieldBusy('photos', true))
    act(() => result.current.setFieldBusy('photos', true))
    act(() => result.current.setFieldBusy('photos', false))

    expect(result.current.hasBusyField).toBe(false)
  })

  it('keeps the same setter between renders', () => {
    const { result, rerender } = renderHook(() => useBusyFields())
    const first = result.current.setFieldBusy

    rerender()

    expect(result.current.setFieldBusy).toBe(first)
  })
})
