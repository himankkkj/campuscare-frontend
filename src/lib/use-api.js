import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

// Last result per path, so coming back to a page shows it instantly and refreshes it quietly in
// the background (like Reddit or X) instead of flashing skeletons. Cleared when the signed-in
// user changes, so nobody sees the previous person's pages.
// ponytail: unbounded Map, fine for the few dozen paths one session visits; add an LRU if that grows.
const cache = new Map()
export const clearApiCache = () => cache.clear()

// GET `path` and keep { data, error, loading }. Re-fetches when `path` changes.
// `setData` allows optimistic updates (e.g. an upvote) without a refetch.
// With { keep: true } the previous path's data stays on screen while the new one loads
// (`refreshing`), instead of dropping to a loading state: for tabs and filters of one list.
export function useApi(path, { keep = false } = {}) {
  const [state, setState] = useState(() =>
    cache.has(path) ? { path, data: cache.get(path), error: null } : { path: null, data: undefined, error: null },
  )
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (!path) return
    let cancelled = false
    api(path)
      .then((data) => {
        if (cancelled) return
        cache.set(path, data)
        setState({ path, data, error: null })
      })
      .catch((error) => !cancelled && setState({ path, data: undefined, error }))
    return () => { cancelled = true }
  }, [path, nonce])

  const current = state.path === path
  const cached = Boolean(path) && !current && cache.has(path)
  const stale = Boolean(path) && !current && !cached && keep && state.data !== undefined
  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const setData = useCallback(
    (fn) =>
      setState((s) => {
        const data = typeof fn === 'function' ? fn(s.data) : fn
        if (s.path) cache.set(s.path, data)
        return { ...s, data }
      }),
    [],
  )
  return {
    data: current || stale ? state.data : cached ? cache.get(path) : undefined,
    error: current ? state.error : null,
    loading: Boolean(path) && !current && !stale && !cached,
    refreshing: stale,
    reload,
    setData,
  }
}
