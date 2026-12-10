// Fixes per day for the last year (devl's streak heatmap): one square per day, darker = more fixes,
// in the "fixed" green only (one hue, light to dark). Streaks count working days, Monday to Saturday:
// maintenance doesn't work Sundays, so a Sunday neither breaks a streak nor adds to it.
// Callouts highlight their days; arrow keys move day by day and a screen reader hears each one.
import { FlameIcon, StarIcon, TrophyIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { useWidth } from './Roll'

const DAY = 86400000
const GAP = 2
const LABEL_W = 28
const MONTH_H = 16
const WEEKS = 53
const MIX = [0, 30, 52, 76, 100]
const SUNDAY = 6 // rows run Monday (0) to Sunday (6)
const COLOR = 'var(--color-chart-2)'

const toUtc = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
const fmtDate = (t, opts) => new Date(t).toLocaleDateString('en-IN', { timeZone: 'UTC', ...opts })
// Day and month; the year too when it is not this one.
const short = (t, now = Date.now()) =>
  fmtDate(t, { day: 'numeric', month: 'short', year: new Date(t).getUTCFullYear() === new Date(now).getUTCFullYear() ? undefined : 'numeric' })
const fixes = (n) => (n === 1 ? 'fix' : 'fixes')
// Today on the campus calendar.
export const campusToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
const fill = (level) =>
  level === 0 ? 'color-mix(in oklab, var(--color-foreground) 7%, var(--color-card))' : `color-mix(in oklab, ${COLOR} ${MIX[level]}%, var(--color-card))`

export function buildYear(days, today) {
  const counts = new Map(days.map((d) => [d.date, d.count]))
  const endT = toUtc(today)
  const endDow = (new Date(endT).getUTCDay() + 6) % 7
  const firstT = endT - (endDow + (WEEKS - 1) * 7) * DAY
  const sorted = days.map((d) => d.count).filter((c) => c > 0).sort((a, b) => a - b)
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 1
  const cuts = [q(0.25), q(0.55), q(0.85)]
  const cells = Array.from({ length: WEEKS * 7 }, (_, i) => {
    const t = firstT + i * DAY
    const count = counts.get(new Date(t).toISOString().slice(0, 10)) ?? 0
    const level = count <= 0 ? 0 : count <= cuts[0] ? 1 : count <= cuts[1] ? 2 : count <= cuts[2] ? 3 : 4
    return { t, count, level, col: Math.floor(i / 7), row: i % 7, future: t > endT }
  })
  const endIdx = cells.findIndex((c) => c.t === endT)

  // Runs of working days with at least one fix.
  const runs = []
  const runOf = new Map() // cell index → { run, day } (day = 1-based working day within the run)
  let run = null
  for (let i = 0; i <= endIdx; i++) {
    if (cells[i].row === SUNDAY) continue
    if (cells[i].count > 0) {
      if (!run) runs.push((run = { start: i, end: i, length: 0 }))
      run.end = i
      run.length++
      runOf.set(i, { run, day: run.length })
    } else run = null
  }
  const workdays = cells.slice(0, endIdx + 1).flatMap((c, i) => (c.row === SUNDAY ? [] : [i]))
  const tail = runs.at(-1)
  // Still running if it reached today, or yesterday's working day (today's fixes may not be in yet).
  const current = tail && workdays.slice(-2).includes(tail.end) ? tail : null
  const longest = runs.reduce((best, r) => (!best || r.length > best.length ? r : best), null)
  const best = cells.slice(0, endIdx + 1).reduce((b, c, i) => (c.count > cells[b].count ? i : b), 0)
  const total = cells.reduce((sum, c) => sum + c.count, 0)

  const months = []
  for (let col = 0; col < WEEKS; col++) {
    const first = cells.slice(col * 7, col * 7 + 7).find((c) => new Date(c.t).getUTCDate() === 1)
    if (!first) continue
    if (months.length && col - months.at(-1).col < 3) months.pop()
    months.push({ col, label: fmtDate(first.t, { month: 'short' }) })
  }
  return { cells, endIdx, runOf, current, longest, best, total, months, firstT, endT }
}

function Callout({ label, short, value, detail, icon, tone, active, onFocusChange }) {
  return (
    <button
      type="button"
      aria-label={`${label}: ${value}, ${detail}. Highlights it on the calendar.`}
      onFocus={() => onFocusChange(true)}
      onBlur={() => onFocusChange(false)}
      onPointerEnter={() => onFocusChange(true)}
      onPointerLeave={() => onFocusChange(false)}
      className={cn(
        'flex min-w-0 cursor-default flex-col items-start gap-0.5 rounded-xl border border-transparent bg-muted/60 px-3 py-2.5 text-left outline-none transition-[background-color,border-color,scale] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] @max-[26rem]:px-2 dark:bg-muted',
        active && 'border-border bg-background dark:bg-accent',
      )}
    >
      <span className="flex w-full min-w-0 items-center gap-1 text-muted-foreground text-xs">
        <span className={cn('shrink-0 [&_svg]:size-3.5', tone)}>{icon}</span>
        <span className="truncate @max-[26rem]:hidden">{label}</span>
        <span className="truncate @min-[26rem]:hidden">{short}</span>
      </span>
      <span className="font-heading font-semibold text-base tabular-nums tracking-tight">{value}</span>
      <span className="w-full truncate text-muted-foreground text-xs tabular-nums">{detail}</span>
    </button>
  )
}

export function FixHeatmap({ days, today = campusToday() }) {
  const reduce = useReducedMotion()
  const [scroller, width] = useWidth(560)
  const [active, setActive] = useState(null)
  const [focus, setFocus] = useState(null) // { key, cells: Set }
  const [announce, setAnnounce] = useState('')
  const [scrollX, setScrollX] = useState(0)
  const model = useMemo(() => buildYear(days, today), [days, today])
  const { cells, endIdx, runOf, current, longest, best, total, months } = model

  // Start at today, the right-hand end, on screens too narrow for the whole year.
  useEffect(() => {
    const el = scroller.current
    el.scrollLeft = el.scrollWidth
  }, [scroller])

  const cell = Math.max(8, Math.min(16, (width + GAP) / WEEKS - GAP))
  const pitch = cell + GAP
  const svgW = WEEKS * pitch - GAP
  const svgH = MONTH_H + 7 * pitch - GAP
  const radius = Math.max(2, Math.round(cell / 4))
  const span = (run) => new Set(run ? Array.from({ length: run.end - run.start + 1 }, (_, k) => run.start + k) : [])
  const runLabel = (run) => (run ? `${short(cells[run.start].t)} – ${run.end === endIdx ? 'today' : short(cells[run.end].t)}` : 'No run yet')
  const describe = (i) =>
    `${cells[i].count || 'No'} ${fixes(cells[i].count)} on ${fmtDate(cells[i].t, { weekday: 'long', day: 'numeric', month: 'long' })}`

  const move = (i) => {
    const next = Math.max(0, Math.min(endIdx, i))
    setActive(next)
    setAnnounce(describe(next))
    const el = scroller.current
    const x = cells[next].col * pitch
    if (x < el.scrollLeft) el.scrollLeft = x - pitch
    else if (x + pitch > el.scrollLeft + el.clientWidth) el.scrollLeft = x + pitch * 2 - el.clientWidth
  }
  const onKeyDown = (e) => {
    const cur = active ?? endIdx
    const next = { ArrowRight: cur + 7, ArrowLeft: cur - 7, ArrowDown: cur + 1, ArrowUp: cur - 1, Home: 0, End: endIdx }[e.key]
    if (e.key === 'Escape') return setActive(null)
    if (next === undefined) return
    e.preventDefault()
    move(next)
  }

  const activeCell = active === null ? null : cells[active]
  const activeRun = active === null ? undefined : runOf.get(active)
  const tipX = activeCell ? activeCell.col * pitch + cell / 2 : 0
  const tipY = activeCell ? MONTH_H + activeCell.row * pitch : 0
  const visibleX = LABEL_W + tipX - scrollX
  const align = visibleX < 90 ? 'start' : visibleX > LABEL_W + width - 90 ? 'end' : 'center'
  const highlight = focus?.cells ?? null

  return (
    <div className="@container flex flex-col gap-4">
      <p className="text-muted-foreground text-xs tabular-nums">
        <span className="font-medium text-foreground">{total}</span> {fixes(total)} in the last year
      </p>

      <div className="grid grid-cols-3 gap-2 @max-[26rem]:gap-1.5">
        <Callout
          label="Current streak"
          short="Streak"
          value={`${current?.length ?? 0} ${current?.length === 1 ? 'day' : 'days'}`}
          detail={current ? `Since ${short(cells[current.start].t)}` : 'No run right now'}
          icon={<FlameIcon />}
          tone="text-orange-600 dark:text-orange-400"
          active={focus?.key === 'current'}
          onFocusChange={(on) => setFocus(on ? { key: 'current', cells: span(current) } : null)}
        />
        <Callout
          label="Longest streak"
          short="Longest"
          value={`${longest?.length ?? 0} ${longest?.length === 1 ? 'day' : 'days'}`}
          detail={runLabel(longest)}
          icon={<TrophyIcon />}
          tone="text-amber-600 dark:text-amber-400"
          active={focus?.key === 'longest'}
          onFocusChange={(on) => setFocus(on ? { key: 'longest', cells: span(longest) } : null)}
        />
        <Callout
          label="Best day"
          short="Best day"
          value={cells[best].count ? `${cells[best].count} ${fixes(cells[best].count)}` : '–'}
          detail={cells[best].count ? short(cells[best].t) : 'No fixes yet'}
          icon={<StarIcon />}
          tone="text-sky-600 dark:text-sky-400"
          active={focus?.key === 'best'}
          onFocusChange={(on) => setFocus(on ? { key: 'best', cells: new Set([best]) } : null)}
        />
      </div>

      <div className="relative flex">
        <svg aria-hidden="true" className="block shrink-0" width={LABEL_W} height={svgH}>
          {['Mon', '', 'Wed', '', 'Fri', '', ''].map((d, r) =>
            d ? (
              <text key={d} x={0} y={MONTH_H + r * pitch + cell / 2} dominantBaseline="central" className="fill-muted-foreground text-[10px]">
                {d}
              </text>
            ) : null,
          )}
        </svg>
        <div
          ref={scroller}
          tabIndex={0}
          role="group"
          aria-label="Fixes per day, last year. Use the arrow keys to move between days."
          className="-m-[3px] min-w-0 flex-1 overflow-x-auto overscroll-x-contain rounded-md p-[3px] outline-none ring-offset-2 ring-offset-card [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-ring"
          onFocus={(e) => e.target === e.currentTarget && active === null && move(endIdx)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
          onPointerLeave={() => setActive(null)}
          onScroll={(e) => setScrollX(e.currentTarget.scrollLeft)}
        >
          <svg aria-hidden="true" className="block" width={svgW} height={svgH}>
            {months.map((m) => (
              <text key={`${m.col}-${m.label}`} x={m.col * pitch} y={10} className="fill-muted-foreground text-[10px]">
                {m.label}
              </text>
            ))}
            {Array.from({ length: WEEKS }, (_, col) => (
              <motion.g
                key={col}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: reduce ? 0 : 0.3, delay: reduce ? 0 : Math.min(0.45, col * 0.008), ease: 'easeOut' }}
              >
                {cells.slice(col * 7, col * 7 + 7).map((c, r) =>
                  c.future ? null : (
                    <rect
                      key={c.t}
                      x={col * pitch}
                      y={MONTH_H + r * pitch}
                      width={cell}
                      height={cell}
                      rx={radius}
                      style={{ fill: fill(c.level) }}
                      opacity={highlight && !highlight.has(col * 7 + r) ? 0.22 : 1}
                      className="transition-opacity duration-150 ease-out"
                      onPointerEnter={() => setActive(col * 7 + r)}
                    />
                  ),
                )}
              </motion.g>
            ))}
            {activeCell && (
              <rect
                x={tipX - cell / 2 - 1}
                y={tipY - 1}
                width={cell + 2}
                height={cell + 2}
                rx={radius + 1}
                strokeWidth={1.5}
                className="pointer-events-none fill-none stroke-foreground"
              />
            )}
          </svg>
        </div>

        <div
          aria-hidden="true"
          className={cn('pointer-events-none absolute inset-y-0 w-5 bg-linear-to-r from-card to-transparent transition-opacity duration-150', scrollX > 2 ? 'opacity-100' : 'opacity-0')}
          style={{ left: LABEL_W }}
        />
        <AnimatePresence>
          {activeCell && (
            <motion.div
              initial={{ opacity: 0, scale: reduce ? 1 : 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.1 } }}
              transition={{ duration: reduce ? 0 : 0.14, ease: [0.23, 1, 0.32, 1] }}
              className={cn(
                'pointer-events-none absolute z-10 -translate-y-full whitespace-nowrap rounded-lg border bg-popover px-2.5 py-1.5 text-popover-foreground text-xs shadow-md/5',
                align === 'center' && '-translate-x-1/2',
                align === 'end' && '-translate-x-full',
              )}
              style={{
                left: visibleX + (align === 'start' ? -cell / 2 - 4 : align === 'end' ? cell / 2 + 4 : 0),
                top: tipY - 8,
                originX: align === 'start' ? 0 : align === 'end' ? 1 : 0.5,
                originY: 1,
              }}
            >
              <p className="tabular-nums">
                <span className="font-medium">
                  {activeCell.count || 'No'} {fixes(activeCell.count)}
                </span>
                <span className="text-muted-foreground"> · {fmtDate(activeCell.t, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              </p>
              {activeRun && activeRun.run.length >= 3 && (
                <p className="mt-0.5 text-muted-foreground">
                  Day {activeRun.day} of a {activeRun.run.length}-day streak
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <span aria-live="polite" className="sr-only">
          {announce}
        </span>
      </div>

      <div className="flex items-center justify-between gap-3 text-muted-foreground text-xs">
        <span className="tabular-nums">
          {fmtDate(model.firstT, { month: 'short', year: 'numeric' })} – {fmtDate(model.endT, { month: 'short', year: 'numeric' })}
        </span>
        <div className="flex items-center gap-1.5">
          <span>Fewer</span>
          <div className="flex gap-0.5" onPointerLeave={() => setFocus(null)}>
            {MIX.map((_, level) => (
              <span
                key={level}
                aria-hidden="true"
                className="size-2.5 rounded-[3px] transition-transform duration-150 ease-out hover:scale-125"
                style={{ background: fill(level) }}
                onPointerEnter={() =>
                  setFocus({ key: `level-${level}`, cells: new Set(cells.flatMap((c, i) => (c.level === level && !c.future ? [i] : []))) })
                }
              />
            ))}
          </div>
          <span>More</span>
        </div>
      </div>
    </div>
  )
}
