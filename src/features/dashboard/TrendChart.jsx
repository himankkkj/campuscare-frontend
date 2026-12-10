// Reported vs fixed per week: two 2px lines on one axis, a legend, end values where they don't
// collide, a crosshair that snaps to the nearest week (pointer or arrow keys) with one tooltip
// for both series, and the same numbers as a table. Colors: --chart-1 / --chart-2, validated
// with the dataviz skill for colour-blind separation and contrast in both themes.
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

const SERIES = [
  { key: 'reported', label: 'Reported', color: 'var(--color-chart-1)' },
  { key: 'fixed', label: 'Fixed', color: 'var(--color-chart-2)' },
]
const PAD = { top: 12, right: 44, bottom: 26, left: 30 }
const HEIGHT = 220

const weekLabel = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

// A clean top for the y axis: 4, 8, 10, 20, 40, 50, 100...
function niceMax(v) {
  if (v <= 4) return 4
  const step = 10 ** Math.floor(Math.log10(v))
  return [1, 2, 4, 5, 10].map((m) => m * step).find((m) => m >= v)
}

function LineKey({ color }) {
  return <span aria-hidden="true" className="inline-block h-0.5 w-3.5 rounded-full" style={{ background: color }} />
}

export function TrendChart({ weeks }) {
  const wrap = useRef(null)
  const [width, setWidth] = useState(600)
  const [active, setActive] = useState(null) // index of the week under the crosshair

  useEffect(() => {
    const el = wrap.current
    const observer = new ResizeObserver(([entry]) => entry.contentRect.width && setWidth(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const max = niceMax(Math.max(...weeks.flatMap((w) => [w.reported, w.fixed])))
  const plotW = width - PAD.left - PAD.right
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const x = (i) => PAD.left + (weeks.length > 1 ? (i / (weeks.length - 1)) * plotW : plotW / 2)
  const y = (v) => PAD.top + plotH - (v / max) * plotH
  const path = (key) => weeks.map((w, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(w[key]).toFixed(1)}`).join(' ')
  const last = weeks.length - 1
  // End values only when they sit apart; otherwise the legend and tooltip carry them.
  const endsApart = Math.abs(y(weeks[last].reported) - y(weeks[last].fixed)) >= 14

  const nearest = (clientX) => {
    const box = wrap.current.getBoundingClientRect()
    const i = Math.round(((clientX - box.left - PAD.left) / plotW) * last)
    return Math.min(last, Math.max(0, i))
  }
  const w = active === null ? null : weeks[active]

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground text-xs" aria-hidden="true">
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <LineKey color={s.color} />
            {s.label}
          </span>
        ))}
      </div>

      <div
        ref={wrap}
        className="relative min-w-0 overflow-hidden outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
        tabIndex={0}
        role="group"
        aria-label="Issues reported and fixed per week, last 8 weeks. Use the arrow keys to read each week."
        onPointerMove={(e) => setActive(nearest(e.clientX))}
        onPointerLeave={() => setActive(null)}
        onFocus={() => setActive((a) => a ?? last)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setActive((a) => Math.max(0, (a ?? last) - 1))
          if (e.key === 'ArrowRight') setActive((a) => Math.min(last, (a ?? last) + 1))
        }}
      >
        <svg width={width} height={HEIGHT} className="block overflow-visible" aria-hidden="true">
          {[0, max / 2, max].map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="stroke-border" strokeWidth="1" />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                {t}
              </text>
            </g>
          ))}
          {weeks.map((wk, i) =>
            i % 2 === last % 2 || weeks.length <= 4 ? (
              <text key={wk.week} x={x(i)} y={HEIGHT - 6} textAnchor="middle" className="fill-muted-foreground text-[11px] tabular-nums">
                {weekLabel(wk.week)}
              </text>
            ) : null,
          )}
          {active !== null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plotH} className="stroke-foreground/30" strokeWidth="1" />}
          {SERIES.map((s) => (
            <path key={s.key} d={path(s.key)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {SERIES.map((s) => {
            const i = active ?? last
            return <circle key={s.key} cx={x(i)} cy={y(weeks[i][s.key])} r="4" fill={s.color} stroke="var(--color-card)" strokeWidth="2" />
          })}
          {endsApart &&
            active === null &&
            SERIES.map((s) => (
              <text key={s.key} x={x(last) + 10} y={y(weeks[last][s.key])} dy="0.32em" className="fill-foreground font-medium text-[11px] tabular-nums">
                {weeks[last][s.key]}
              </text>
            ))}
        </svg>

        {w && (
          <div
            role="status"
            className={cn(
              'pointer-events-none absolute top-1 z-10 min-w-36 rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg/10',
              active > last / 2 ? '-translate-x-full' : '',
            )}
            style={{ left: x(active) + (active > last / 2 ? -12 : 12) }}
          >
            <p className="mb-1 text-muted-foreground">Week of {weekLabel(w.week)}</p>
            {SERIES.map((s) => (
              <p key={s.key} className="flex items-center gap-2">
                <LineKey color={s.color} />
                {/* Real spaces, so a screen reader says "9 reported", not "9reported". */}
                <span className="font-semibold text-foreground tabular-nums">{w[s.key]}</span>{' '}
                <span className="text-muted-foreground">{s.label.toLowerCase()}</span>{' '}
              </p>
            ))}
          </div>
        )}
      </div>

      <details className="text-xs">
        <summary className="w-fit cursor-pointer rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          Show as table
        </summary>
        <table className="mt-2 w-full max-w-sm text-left tabular-nums">
          <caption className="sr-only">Issues reported and fixed per week</caption>
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">Week of</th>
              <th className="py-1 text-right font-medium">Reported</th>
              <th className="py-1 text-right font-medium">Fixed</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {weeks.map((wk) => (
              <tr key={wk.week}>
                <td className="py-1">{weekLabel(wk.week)}</td>
                <td className="py-1 text-right">{wk.reported}</td>
                <td className="py-1 text-right">{wk.fixed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
