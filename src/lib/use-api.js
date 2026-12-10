import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

// GET `path` and keep { data, error, loading }. Re-fetches when `path` changes.
// `setData` allows optimistic updates (e.g. an upvote) without a refetch.
export function useApi(path) {
  const [state, setState] = useState({ path: null, data: undefined, error: null })
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (!path) return
    let cancelled = false
    api(path)
      .then((data) => !cancelled && setState({ path, data, error: null }))
      .catch((error) => !cancelled && setState({ path, data: undefined, error }))
    return () => { cancelled = true }
  }, [path, nonce])

  const current = state.path === path
  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const setData = useCallback((fn) => setState((s) => ({ ...s, data: typeof fn === 'function' ? fn(s.data) : fn })), [])
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : null,
    loading: Boolean(path) && !current,
    reload,
    setData,
  }
}
