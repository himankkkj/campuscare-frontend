// Reported vs fixed, as devl's metric card: the headline is issues fixed in the chosen range (or the
// week under the crosshair) on odometer digits, a badge says whether the backlog went down or up,
// range tabs (4 weeks / 12 weeks / 6 months), legend chips that hide a line, and a smooth chart
// whose curve never overshoots the real weekly values (monotone, so no fake dips below zero).
// Colours: --chart-1 / --chart-2, validated with the dataviz skill in both themes. Same numbers as
// a table under "Show as table".
import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useId, useState } from 'react'
import { Tabs, TabsList, TabsTab } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { niceStep, Roll, useWidth } from './Roll'

const SERIES = [
  { key: 'reported', label: 'Reported', color: 'var(--color-chart-1)' },
  { key: 'fixed', label: 'Fixed', color: 'var(--color-chart-2)' },
]
const RANGES = [
  { id: '4w', label: '4W', weeks: 4, caption: 'Last 4 weeks' },
  { id: '12w', label: '12W', weeks: 12, caption: 'Last 12 weeks' },
  { id: '26w', label: '6M', weeks: 26, caption: 'Last 6 months' },
]

const PAD_TOP = 10
const PAD_BOTTOM = 22
const AXIS = 30
const END = 28 // room for the end values
const SAMPLES = 120

const weekLabel = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

// Monotone cubic (Fritsch–Carlson) sampled evenly: smooth, but it never swings past a data point.
export function sampleMonotone(values, count) {
  const n = values.length
  if (n === 1) return Array(count).fill(values[0])
  const d = values.slice(1).map((v, i) => v - values[i])
  const m = values.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2))
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
    } else {
      const a = m[i] / d[i]
      const b = m[i + 1] / d[i]
      const s = a * a + b * b
      if (s > 9) {
        m[i] = (3 * a * d[i]) / Math.sqrt(s)
        m[i + 1] = (3 * b * d[i]) / Math.sqrt(s)
      }
    }
  }
  return Array.from({ length: count }, (_, k) => {
    const u = (k / (count - 1)) * (n - 1)
    const i = Math.min(n - 2, Math.floor(u))
    const t = u - i
    const t2 = t * t
    const t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * values[i] + (t3 - 2 * t2 + t) * m[i] + (-2 * t3 + 3 * t2) * values[i + 1] + (t3 - t2) * m[i + 1]
  })
}

function Backlog({ net, instant }) {
  const Icon = net > 0 ? ArrowDownRightIcon : net < 0 ? ArrowUpRightIcon : MinusIcon
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium tabular-nums',
        net > 0 ? 'bg-success/10 text-success-foreground' : net < 0 ? 'bg-destructive/10 text-destructive-foreground' : 'bg-muted text-muted-foreground',
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {net === 0 ? (
        'Backlog steady'
      ) : (
        <>
          Backlog {net > 0 ? 'down' : 'up'}&nbsp;
          <Roll text={String(Math.abs(net))} instant={instant} />
        </>
      )}
    </span>
  )
}

export function TrendChart({ weeks }) {
  const reduce = useReducedMotion()
  const uid = useId().replace(/:/g, '')
  const [wrap, width] = useWidth(600)
  const [rangeId, setRangeId] = useState('12w')
  const [hidden, setHidden] = useState(() => new Set())
  const [active, setActive] = useState(null) // index of the week under the crosshair
  const [scrubbing, setScrubbing] = useState(false)
  const [announce, setAnnounce] = useState('')

  const range = RANGES.find((r) => r.id === rangeId)
  const points = weeks.slice(-range.weeks)
  const n = points.length
  const last = n - 1
  const shown = SERIES.filter((s) => !hidden.has(s.key))

  const HEIGHT = width < 500 ? 200 : 290 // shorter on phones
  const plotW = width - AXIS - END
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM
  const rawMax = Math.max(1, ...points.flatMap((p) => shown.map((s) => p[s.key])))
  const step = niceStep(rawMax / 3)
  const max = Math.ceil(rawMax / step) * step
  const grid = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step)
  const x = (i) => AXIS + (n === 1 ? plotW / 2 : (i / last) * plotW)
  const y = (v) => PAD_TOP + plotH - (Math.min(max, Math.max(0, v)) / max) * plotH
  const curve = (key) => {
    const line = sampleMonotone(points.map((p) => p[key]), SAMPLES)
      .map((v, k) => `${k ? 'L' : 'M'}${(AXIS + (k / (SAMPLES - 1)) * plotW).toFixed(2)} ${y(v).toFixed(2)}`)
      .join(' ')
    return { line, area: `${line} L${AXIS + plotW} ${PAD_TOP + plotH} L${AXIS} ${PAD_TOP + plotH} Z` }
  }
  const spring = reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 30 }

  // Headline: fixes in the range, or in the week under the crosshair.
  const sum = (key) => points.reduce((total, p) => total + p[key], 0)
  const focus = active === null ? null : points[active]
  const fixed = focus ? focus.fixed : sum('fixed')
  const net = focus ? focus.fixed - focus.reported : sum('fixed') - sum('reported')
  const endsApart = shown.length === 2 && Math.abs(y(points[last].reported) - y(points[last].fixed)) >= 14
  const xLabels = n > 2 ? [0, Math.floor(last / 2), last] : points.map((_, i) => i)
  const flip = active !== null && x(active) > width * 0.58

  const show = (i) => {
    setScrubbing(true)
    setActive(i)
  }
  const onKeyDown = (e) => {
    const next = { ArrowLeft: Math.max(0, (active ?? n) - 1), ArrowRight: Math.min(last, (active ?? -1) + 1), Home: 0, End: last }[e.key]
    if (e.key === 'Escape') return setActive(null)
    if (next === undefined) return
    e.preventDefault()
    show(next)
    const p = points[next]
    setAnnounce(`Week of ${weekLabel(p.week)}: ${shown.map((s) => `${p[s.key]} ${s.label.toLowerCase()}`).join(', ')}`)
  }

  return (
    <figure className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-muted-foreground text-sm">Issues fixed</span>
          <Roll className="font-heading font-semibold text-3xl tracking-tight" text={String(fixed)} instant={scrubbing} />
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Backlog net={net} instant={scrubbing} />
            <span className="text-muted-foreground">{focus ? `Week of ${weekLabel(focus.week)}` : range.caption}</span>
          </div>
        </div>
        <Tabs
          value={rangeId}
          onValueChange={(v) => {
            setScrubbing(false)
            setActive(null)
            setRangeId(v)
          }}
        >
          <TabsList aria-label="Range">
            {RANGES.map((r) => (
              <TabsTab key={r.id} value={r.id} aria-label={r.caption} className="px-2 text-muted-foreground text-xs tabular-nums sm:text-xs">
                {r.label}
              </TabsTab>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div
        ref={wrap}
        className="relative min-w-0 cursor-crosshair touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        tabIndex={0}
        role="group"
        aria-label={`Issues reported and fixed per week, ${range.caption.toLowerCase()}. Use the arrow keys to read each week.`}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          show(Math.min(last, Math.max(0, Math.round(((e.clientX - box.left - AXIS) / plotW) * last))))
        }}
        onPointerLeave={() => setActive(null)}
        onBlur={() => {
          setActive(null)
          setScrubbing(false)
        }}
        onKeyDown={onKeyDown}
      >
        <svg width={width} height={HEIGHT} className="block overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-fill`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" style={{ stopColor: SERIES[1].color, stopOpacity: 0.2 }} />
              <stop offset="100%" style={{ stopColor: SERIES[1].color, stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          {grid.map((v) => (
            <motion.g key={v} initial={{ y: y(v), opacity: 0 }} animate={{ y: y(v), opacity: 1 }} transition={spring}>
              <line x1={AXIS} x2={AXIS + plotW} className="stroke-border" />
              <text x={AXIS - 8} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                {v}
              </text>
            </motion.g>
          ))}
          {xLabels.map((i, k) => (
            <text
              key={`${range.id}-${i}`}
              x={x(i)}
              y={HEIGHT - 4}
              textAnchor={k === 0 ? 'start' : k === xLabels.length - 1 ? 'end' : 'middle'}
              className="fill-muted-foreground text-[11px] tabular-nums"
            >
              {weekLabel(points[i].week)}
            </text>
          ))}
          <motion.path
            d={curve('fixed').area}
            initial={false}
            animate={{ d: curve('fixed').area, opacity: hidden.has('fixed') ? 0 : 1 }}
            transition={spring}
            fill={`url(#${uid}-fill)`}
          />
          {SERIES.map((s) => (
            <motion.path
              key={s.key}
              d={curve(s.key).line}
              initial={{ pathLength: 0 }}
              animate={{ d: curve(s.key).line, opacity: hidden.has(s.key) ? 0 : 1, pathLength: 1 }}
              transition={{ ...spring, pathLength: reduce ? { duration: 0 } : { duration: 0.6, ease: [0.23, 1, 0.32, 1] } }}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {active !== null && (
            <g>
              <line x1={x(active)} x2={x(active)} y1={PAD_TOP - 4} y2={PAD_TOP + plotH} className="stroke-foreground/25" strokeDasharray="3 3" />
              {shown.map((s) => (
                <circle key={s.key} cx={x(active)} cy={y(points[active][s.key])} r="4" fill={s.color} stroke="var(--color-card)" strokeWidth="2" />
              ))}
            </g>
          )}
          {active === null &&
            shown.map((s) => (
              <g key={s.key}>
                <circle cx={x(last)} cy={y(points[last][s.key])} r="4" fill={s.color} stroke="var(--color-card)" strokeWidth="2" />
                {(endsApart || shown.length === 1) && (
                  <text x={x(last) + 9} y={y(points[last][s.key])} dy="0.32em" className="fill-foreground font-medium text-[11px] tabular-nums">
                    {points[last][s.key]}
                  </text>
                )}
              </g>
            ))}
        </svg>

        <AnimatePresence>
          {focus && (
            <motion.div
              role="status"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: reduce ? 0 : 0.1 } }}
              transition={{ duration: reduce ? 0 : 0.12 }}
              className={cn(
                'pointer-events-none absolute top-0 z-10 min-w-36 rounded-xl border bg-popover p-2.5 text-popover-foreground text-xs shadow-md/5',
                flip && '-translate-x-full',
              )}
              style={{ left: x(active) + (flip ? -12 : 12), originX: flip ? 1 : 0, originY: 0 }}
            >
              <p className="mb-1.5 font-medium">Week of {weekLabel(focus.week)}</p>
              {shown.map((s) => (
                <p key={s.key} className="flex items-center gap-2">
                  <span aria-hidden="true" className="size-2 rounded-full" style={{ background: s.color }} />
                  {/* Real spaces, so a screen reader says "9 reported", not "9reported". */}
                  <span className="text-muted-foreground">{s.label}</span>{' '}
                  <span className="ms-auto font-medium tabular-nums">{focus[s.key]}</span>{' '}
                </p>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        <span aria-live="polite" className="sr-only">
          {announce}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {SERIES.map((s) => {
            const on = !hidden.has(s.key)
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setScrubbing(false)
                  setHidden((prev) => {
                    const next = new Set(prev)
                    if (next.has(s.key)) next.delete(s.key)
                    else if (next.size < SERIES.length - 1) next.add(s.key) // always keep one line
                    return next
                  })
                }}
                className={cn(
                  'relative inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs outline-none transition-[opacity,background-color,scale] duration-150 ease-out hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring motion-safe:active:scale-[0.97] pointer-coarse:after:absolute pointer-coarse:after:-inset-2',
                  !on && 'opacity-50',
                )}
              >
                <motion.span
                  className="size-2 rounded-full"
                  style={{ background: s.color }}
                  animate={{ scale: on ? 1 : 0.5 }}
                  transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.25, bounce: 0 }}
                />
                {s.label}
              </button>
            )
          })}
        </div>

        <details className="text-xs">
          <summary className="w-fit cursor-pointer rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            Show as table
          </summary>
          <table className="mt-2 w-full max-w-sm text-left tabular-nums">
            <caption className="sr-only">Issues reported and fixed per week</caption>
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pe-4 font-medium">Week of</th>
                <th className="py-1 pe-4 text-right font-medium">Reported</th>
                <th className="py-1 text-right font-medium">Fixed</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {points.map((p) => (
                <tr key={p.week}>
                  <td className="py-1 pe-4">{weekLabel(p.week)}</td>
                  <td className="py-1 pe-4 text-right">{p.reported}</td>
                  <td className="py-1 text-right">{p.fixed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
    </figure>
  )
}
