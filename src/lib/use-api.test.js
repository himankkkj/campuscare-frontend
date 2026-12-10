import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { api } from './api'
import { useApi } from './use-api'

vi.mock('./api', () => ({ api: vi.fn() }))

// Each request resolves only when the test says so, to look at the in-between state.
let pending
beforeEach(() => {
  pending = {}
  api.mockImplementation((path) => new Promise((resolve, reject) => (pending[path] = { resolve, reject })))
})

describe('useApi', () => {
  test('loads, then holds the data', async () => {
    const { result } = renderHook(() => useApi('/a'))
    expect(result.current).toMatchObject({ loading: true, data: undefined })
    await act(() => pending['/a'].resolve([1]))
    expect(result.current).toMatchObject({ loading: false, data: [1], error: null })
  })

  test('without keep, a new path drops to loading', async () => {
    const { result, rerender } = renderHook(({ path }) => useApi(path), { initialProps: { path: '/a' } })
    await act(() => pending['/a'].resolve([1]))
    rerender({ path: '/b' })
    expect(result.current).toMatchObject({ loading: true, data: undefined })
  })

  test('with keep, the old data stays on screen while the new path loads', async () => {
    const { result, rerender } = renderHook(({ path }) => useApi(path, { keep: true }), { initialProps: { path: '/a' } })
    await act(() => pending['/a'].resolve([1]))
    rerender({ path: '/b' })
    expect(result.current).toMatchObject({ loading: false, refreshing: true, data: [1] })
    await act(() => pending['/b'].resolve([2]))
    expect(result.current).toMatchObject({ loading: false, refreshing: false, data: [2] })
  })

  test('errors are kept, and reload asks again', async () => {
    const { result } = renderHook(() => useApi('/a'))
    await act(() => pending['/a'].reject(new Error('offline')))
    expect(result.current.error.message).toBe('offline')
    act(() => result.current.reload())
    await waitFor(() => expect(api).toHaveBeenCalledTimes(2))
  })

  test('no path, no request', () => {
    const { result } = renderHook(() => useApi(null))
    expect(result.current.loading).toBe(false)
    expect(api).not.toHaveBeenCalled()
  })
})
