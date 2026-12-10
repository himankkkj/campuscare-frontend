// What's being reported (or fixed), month by month, split by category, building or department
// (devl's stacked explorer). The four biggest get a colour, the rest fold into "Other"; colours
// follow the entity, not the measure, so switching Reported/Fixed never repaints a bar. Slots are
// the dataviz skill's validated order (blue, orange, aqua, yellow); the table under the chart carries
// every number, which light mode's contrast needs.
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { LiquidSegments } from '@/components/ui/liquid-segments'
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { niceStep, Roll, useWidth } from './Roll'

const MEASURES = [
  { id: 'reported', label: 'Reported' },
  { id: 'fixed', label: 'Fixed' },
]
const SLICES = [
  { id: 'category', label: 'Category' },
  { id: 'building', label: 'Building' },
  { id: 'department', label: 'Department' },
]
const COLORS = ['var(--color-chart-1)', 'var(--color-chart-3)', 'var(--color-chart-4)', 'var(--color-chart-5)']
const OTHER = 'var(--color-chart-other)'
const TOP = 4
const HEIGHT = 176
const AXIS = 30
const PAD_TOP = 8
const PAD_BOTTOM = 20
const GAP = 2

// The last six calendar months, oldest first, as "YYYY-MM" keys (UTC, like the database).
function lastMonths(now = new Date()) {
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1))
    return { key: d.toISOString().slice(0, 7), label: d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' }) }
  })
}

// Series for one slice: the biggest four (by reported + fixed, so both measures share colours) and "Other".
export function buildSeries(months, slice, measure, periods) {
  const inWindow = months.filter((r) => periods.some((m) => m.key === r.month.slice(0, 7)))
  const totals = new Map()
  for (const r of inWindow) totals.set(r[slice], (totals.get(r[slice]) ?? 0) + r.count)
  const ranked = [...totals.keys()].sort((a, b) => totals.get(b) - totals.get(a) || a.localeCompare(b))
  const named = ranked.slice(0, TOP)
  const series = named.map((name, i) => ({ name, color: COLORS[i], values: periods.map(() => 0) }))
  const other = { name: 'Other', color: OTHER, values: periods.map(() => 0) }
  for (const r of inWindow) {
    if (r.measure !== measure) continue
    const p = periods.findIndex((m) => m.key === r.month.slice(0, 7))
    ;(series[named.indexOf(r[slice])] ?? other).values[p] += r.count
  }
  if (ranked.length > TOP) series.push(other)
  return series
}

export function BreakdownChart({ months }) {
  const reduce = useReducedMotion()
  const [wrap, width] = useWidth(460)
  const [measureId, setMeasureId] = useState('reported')
  const [sliceId, setSliceId] = useState('category')
  const [column, setColumn] = useState(null)
  const [hover, setHover] = useState(null) // series index
  const [scrubbing, setScrubbing] = useState(false)

  const measure = MEASURES.find((m) => m.id === measureId)
  const slice = SLICES.find((s) => s.id === sliceId)
  const periods = lastMonths()
  const series = buildSeries(months, slice.id, measure.id, periods)

  const stackTotals = periods.map((_, p) => series.reduce((sum, s) => sum + s.values[p], 0))
  const rawMax = Math.max(1, ...stackTotals)
  const step = niceStep(rawMax / 3)
  const max = Math.ceil(rawMax / step) * step
  const plotW = width - AXIS
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM
  const slot = plotW / periods.length
  const barW = Math.min(28, slot * 0.62)
  const scale = (v) => (v / max) * plotH
  const baseY = PAD_TOP + plotH
  const grid = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step)
  const spring = reduce ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 30 }

  const shown = series.map((s) => (column === null ? s.values.reduce((a, b) => a + b, 0) : s.values[column]))
  const shownTotal = shown.reduce((a, b) => a + b, 0)
  const tipX = column === null ? 0 : AXIS + slot * column + slot / 2
  const flip = tipX > width * 0.55
  const order = [...series.keys()].reverse() // top of the stack first, like the bars

  const pick = (fn) => (v) => {
    if (!v) return
    setScrubbing(false)
    setHover(null)
    fn(v)
  }

  return (
    <figure className="flex flex-col gap-4">
      {/* The heading has a fixed basis, so whether the controls wrap depends on the card's width,
          never on the words or the number (switching Reported/Fixed used to make them jump). */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 grow basis-40 flex-col gap-1.5">
          <span className="truncate text-muted-foreground text-sm">
            {measure.label} by {slice.label.toLowerCase()}
          </span>
          <Roll className="font-heading font-semibold text-3xl tracking-tight" text={String(shownTotal)} instant={scrubbing} />
          <span className="text-muted-foreground text-xs">
            {column === null ? `${periods[0].label} – ${periods.at(-1).label}` : periods[column].label}
          </span>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <LiquidSegments
            aria-label="Measure"
            size="sm"
            value={measure.id}
            onValueChange={pick(setMeasureId)}
            options={MEASURES.map((m) => ({ value: m.id, label: m.label }))}
          />
          <Select
            items={SLICES.map((s) => ({ value: s.id, label: `By ${s.label.toLowerCase()}` }))}
            value={slice.id}
            onValueChange={pick(setSliceId)}
          >
            <SelectTrigger aria-label="Split by" size="sm" className="w-auto min-w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectPopup>
              {SLICES.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  By {s.label.toLowerCase()}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </div>
      </div>

      <div
        ref={wrap}
        className="relative min-w-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        tabIndex={0}
        role="group"
        aria-label={`Issues ${measure.label.toLowerCase()} by ${slice.label.toLowerCase()}, per month. Use the arrow keys to read a month.`}
        onBlur={() => setColumn(null)}
        onPointerLeave={() => {
          setColumn(null)
          setHover(null)
        }}
        onKeyDown={(e) => {
          const n = periods.length
          if (e.key === 'Escape') return setColumn(null)
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
          e.preventDefault()
          setScrubbing(true)
          setColumn((c) => (e.key === 'ArrowRight' ? Math.min(n - 1, (c ?? -1) + 1) : Math.max(0, (c ?? n) - 1)))
        }}
      >
        <svg width={width} height={HEIGHT} className="block overflow-visible" aria-hidden="true">
          {grid.map((v) => (
            <motion.g key={v} initial={{ y: baseY - scale(v), opacity: 0 }} animate={{ y: baseY - scale(v), opacity: 1 }} transition={spring}>
              <line x1={AXIS} x2={width} className="stroke-border" />
              <text x={AXIS - 8} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                {v}
              </text>
            </motion.g>
          ))}
          {periods.map((period, p) => {
            const x = AXIS + slot * p + (slot - barW) / 2
            let acc = 0
            return (
              <g key={period.key}>
                <motion.g animate={{ opacity: column !== null && column !== p ? 0.35 : 1 }} transition={{ duration: reduce ? 0 : 0.18 }}>
                  <AnimatePresence initial={false}>
                    {series.map((s, i) => {
                      const h = scale(s.values[p])
                      const top = baseY - acc - h
                      acc += h
                      const segH = Math.max(0, h - GAP)
                      return (
                        <motion.rect
                          key={s.name}
                          x={x}
                          y={0}
                          width={barW}
                          height={segH}
                          rx={3}
                          fill={s.color}
                          initial={{ y: baseY, height: 0 }}
                          animate={{ y: top, height: segH, opacity: hover !== null && hover !== i ? 0.22 : 1 }}
                          exit={{ height: 0, opacity: 0, transition: { duration: reduce ? 0 : 0.18 } }}
                          transition={{ ...spring, delay: reduce ? 0 : p * 0.012 + i * 0.02 }}
                        />
                      )
                    })}
                  </AnimatePresence>
                </motion.g>
                <text
                  x={AXIS + slot * p + slot / 2}
                  y={HEIGHT - 4}
                  textAnchor="middle"
                  className={cn('fill-muted-foreground text-[11px] transition-colors', column === p && 'fill-foreground')}
                >
                  {period.label}
                </text>
                {/* The whole column is the hit target, taller and wider than the bar. */}
                <rect
                  x={AXIS + slot * p}
                  y={0}
                  width={slot}
                  height={baseY}
                  fill="transparent"
                  onPointerEnter={() => {
                    setScrubbing(true)
                    setColumn(p)
                  }}
                  onPointerMove={(e) => {
                    const fromBottom = e.currentTarget.getBoundingClientRect().bottom - e.clientY
                    let sum = 0
                    const hit = series.findIndex((s) => (sum += scale(s.values[p])) > fromBottom)
                    setHover(hit < 0 ? null : hit)
                  }}
                />
              </g>
            )
          })}
        </svg>

        <AnimatePresence>
          {column !== null && (
            <motion.div
              role="status"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: reduce ? 0 : 0.1 } }}
              transition={{ duration: reduce ? 0 : 0.12 }}
              className={cn(
                'pointer-events-none absolute top-0 z-10 min-w-40 rounded-xl border bg-popover p-2.5 text-popover-foreground text-xs shadow-md/5',
                flip && '-translate-x-full',
              )}
              style={{ left: flip ? tipX - barW / 2 - 10 : tipX + barW / 2 + 10, originX: flip ? 1 : 0, originY: 0 }}
            >
              <p className="mb-1.5 flex items-center justify-between gap-3 font-medium">
                <span>{periods[column].label}</span>{' '}
                <span className="tabular-nums">{stackTotals[column]}</span>
              </p>
              {order.map((i) => (
                <p key={series[i].name} className={cn('flex items-center gap-2 transition-opacity', hover !== null && hover !== i && 'opacity-40')}>
                  <span aria-hidden="true" className="size-2 rounded-[2px]" style={{ background: series[i].color }} />
                  <span className="text-muted-foreground">{series[i].name}</span>{' '}
                  <span className="ms-auto font-medium tabular-nums">{series[i].values[column]}</span>{' '}
                </p>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <table className="w-full text-sm">
        <caption className="sr-only">
          Issues {measure.label.toLowerCase()} by {slice.label.toLowerCase()}
          {column === null ? ', last 6 months' : `, ${periods[column].label}`}
        </caption>
        <thead>
          <tr className="border-b text-muted-foreground text-xs">
            <th scope="col" className="h-8 px-2 text-left font-medium">
              {slice.label}
            </th>
            <th scope="col" className="h-8 px-2 text-right font-medium">
              {column === null ? 'Total' : periods[column].label}
            </th>
            <th scope="col" className="h-8 w-28 px-2 text-right font-medium sm:w-32">
              Share
            </th>
          </tr>
        </thead>
        <tbody>
          {order.map((i) => {
            const share = shownTotal ? shown[i] / shownTotal : 0
            const lit = hover === i
            return (
              <tr
                key={series[i].name}
                tabIndex={0}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                className={cn(
                  'border-b outline-none transition-[background-color,opacity] last:border-0 focus-visible:bg-accent focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2',
                  lit && 'bg-accent',
                  hover !== null && !lit && 'opacity-45',
                )}
              >
                <td className="h-9 px-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[3px]" style={{ background: series[i].color }} />
                    <span className={cn('truncate', lit && 'font-medium')}>{series[i].name}</span>
                  </span>
                </td>
                <td className="h-9 px-2 text-right">
                  <Roll className="justify-end" text={String(shown[i])} instant={scrubbing} />
                </td>
                <td className="h-9 px-2">
                  <span className="flex items-center justify-end gap-2">
                    <span aria-hidden="true" className="h-1.5 w-10 overflow-hidden rounded-full bg-muted sm:w-16">
                      <motion.span
                        className="block size-full"
                        style={{ background: series[i].color }}
                        initial={false}
                        animate={{ clipPath: `inset(0px ${(100 - share * 100).toFixed(2)}% 0px 0px round 999px)` }}
                        transition={scrubbing ? { duration: reduce ? 0 : 0.12, ease: 'easeOut' } : spring}
                      />
                    </span>
                    <span className="w-9 text-right text-muted-foreground text-xs tabular-nums">{Math.round(share * 100)}%</span>
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </figure>
  )
}
