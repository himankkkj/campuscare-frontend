import { useEffect, useRef, useState } from 'react'

// Pull down at the top of a native scroller (touch only) to refresh, like Reddit or X.
// Unlike ElasticList it keeps the browser's own scrolling, so it is safe on long pages.
// Returns { pull: px to show the indicator, refreshing }.
export function usePullToRefresh(ref, onRefresh, threshold = 64) {
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const latest = useRef({ onRefresh, refreshing })
  useEffect(() => {
    latest.current = { onRefresh, refreshing }
  })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let startY = null
    let distance = 0 // tracked here, not via state, so a fast flick-and-release still counts
    const show = (px) => setPull((distance = px))
    const start = (e) => {
      startY = el.scrollTop <= 0 && !latest.current.refreshing ? e.touches[0].clientY : null
    }
    const move = (e) => {
      if (startY === null) return
      const dy = e.touches[0].clientY - startY
      if (dy <= 0 || el.scrollTop > 0) return show(0)
      e.preventDefault() // stop the page bouncing while we pull
      show(Math.min(threshold * 1.6, dy * 0.5)) // half speed feels like resistance
    }
    const end = async () => {
      if (startY === null) return
      startY = null
      if (distance < threshold) return show(0)
      setRefreshing(true)
      show(threshold * 0.75)
      // Keep the spinner up at least briefly so a fast network doesn't flash it
      await Promise.allSettled([latest.current.onRefresh(), new Promise((r) => setTimeout(r, 500))])
      setRefreshing(false)
      show(0)
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
    }
  }, [ref, threshold])

  return { pull, refreshing, ready: pull >= threshold }
}
