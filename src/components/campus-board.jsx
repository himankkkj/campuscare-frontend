// Campus board: a split-flap departures board for campus issues.
// Adapted from devl.dev "Departures" (MIT): same flap engine, CampusCare columns and statuses.
// Reusable: the login demo drives it with sample rows; the public dashboard can feed real ones.
import { CheckIcon, ClipboardListIcon } from 'lucide-react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export const statusMeta = {
  reported: { label: 'Reported', text: 'text-info-foreground' },
  assigned: { label: 'Assigned', text: 'text-foreground' },
  fixing: { label: 'Fixing', text: 'text-success-foreground' },
  fixed: { label: 'Fixed', text: 'text-muted-foreground' },
  overdue: { label: 'Overdue', text: 'text-amber-800 dark:text-warning-foreground' }, // amber-700 is 4.3:1 on the light overdue row
}

const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.-#/'
const FLIP_MS = 62
const RIPPLE_MS = 12
const MAX_TURNS = 4

// Column widths in characters, and the order their ripple starts in.
const W = { age: 3, code: 4, issue: 10, spot: 4, status: 8 }
const START = { status: 0, age: 1, code: 3, issue: 5, spot: 9 }

// The letters a flap passes through on its way from one character to another.
function route(from, to) {
  const a = DRUM.indexOf(from)
  const b = DRUM.indexOf(to)
  if (from === to) return []
  if (a < 0 || b < 0) return [to]
  const n = Math.min((b - a + DRUM.length) % DRUM.length, MAX_TURNS)
  return Array.from({ length: n }, (_, i) => DRUM[(b - n + 1 + i + DRUM.length) % DRUM.length])
}

function Half({ c, top, tone }) {
  return (
    <span className={cn('absolute inset-x-0 h-1/2 overflow-hidden bg-(--flap)', top ? 'top-0 rounded-t-[3px]' : 'bottom-0 rounded-b-[3px]', tone)}>
      <span className={cn('absolute inset-x-0 h-[22px] text-center leading-[22px]', top ? 'top-0' : 'bottom-0')}>{c === ' ' ? ' ' : c}</span>
    </span>
  )
}

function Flap({ char, tone, delay }) {
  const reduce = useReducedMotion()
  const [s, setS] = useState({ cur: char, prev: char, tone, prevTone: tone, n: 0 })
  const cur = useRef({ char, tone })

  useEffect(() => {
    const seq = reduce ? [] : route(cur.current.char, char)
    if (!seq.length) {
      cur.current = { char, tone }
      setS((p) => (p.cur === char && p.tone === tone ? p : { cur: char, prev: char, tone, prevTone: tone, n: p.n }))
      return
    }
    let i = 0
    let t = 0
    const flip = () => {
      const prev = cur.current
      const next = { char: seq[i++], tone }
      cur.current = next
      setS((p) => ({ cur: next.char, prev: prev.char, tone, prevTone: prev.tone, n: p.n + 1 }))
      if (i < seq.length) t = window.setTimeout(flip, FLIP_MS)
    }
    t = window.setTimeout(flip, delay)
    return () => window.clearTimeout(t)
  }, [char, tone, delay, reduce])

  return (
    <span aria-hidden className="relative h-[22px] w-3.5 shrink-0 [perspective:80px]">
      <Half c={s.cur} tone={s.tone} top />
      <Half c={s.n ? s.prev : s.cur} tone={s.n ? s.prevTone : s.tone} />
      {s.n > 0 && !reduce && (
        <Fragment key={s.n}>
          <motion.span animate={{ rotateX: -90 }} className="absolute inset-0" initial={{ rotateX: 0 }} transition={{ duration: 0.055, ease: [0.55, 0, 1, 0.45] }}>
            <Half c={s.prev} tone={s.prevTone} top />
            <motion.span animate={{ opacity: 0.28 }} className="absolute inset-x-0 top-0 h-1/2 rounded-t-[3px] bg-black" initial={{ opacity: 0 }} transition={{ duration: 0.055, ease: 'easeIn' }} />
          </motion.span>
          <motion.span animate={{ rotateX: 0 }} className="absolute inset-0" initial={{ rotateX: 90 }} transition={{ delay: 0.05, duration: 0.11, ease: [0.3, 1.45, 0.55, 1] }}>
            <Half c={s.cur} tone={s.tone} />
            <motion.span animate={{ opacity: 0 }} className="absolute inset-x-0 bottom-0 h-1/2 rounded-b-[3px] bg-black" initial={{ opacity: 0.22 }} transition={{ delay: 0.05, duration: 0.11, ease: 'easeOut' }} />
          </motion.span>
        </Fragment>
      )}
      <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-foreground/10 dark:bg-card/80" />
    </span>
  )
}

function Word({ text, size, start, tone, className }) {
  const chars = (text ?? '').toUpperCase().padEnd(size).slice(0, size).split('')
  return (
    <span className={cn('flex gap-px', className)}>
      {chars.map((c, i) => (
        <Flap char={c} delay={(start + i) * RIPPLE_MS} key={i} tone={tone} />
      ))}
    </span>
  )
}

const ease = [0.23, 1, 0.32, 1]
// Narrow boards (under 580px) show age · issue · status; wide ones add the issue code and building.
const rowGrid =
  "grid grid-cols-[auto_1fr_auto] gap-x-3 [grid-template-areas:'age_issue_status'_'rm_rm_rm'] @min-[580px]:grid-cols-[auto_auto_1fr_auto_auto] @min-[580px]:[grid-template-areas:'age_code_issue_spot_status'_'._rm_rm_rm_rm']"

function Remark({ row }) {
  return (
    <div className="flex min-h-7 items-center font-normal font-sans text-muted-foreground text-sm [grid-area:rm]">
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          animate={{ opacity: 1, y: 0 }}
          className={cn('flex min-w-0 items-center gap-1.5', row.status === 'overdue' && 'text-amber-800 dark:text-warning-foreground')}
          exit={{ opacity: 0, y: -2, transition: { duration: 0.09, ease: 'easeOut' } }}
          initial={{ opacity: 0, y: 3 }}
          key={row.remark ?? ''}
          transition={{ duration: 0.2, ease }}
        >
          {row.status === 'fixed' && <CheckIcon aria-hidden className="size-3.5 shrink-0 text-success-foreground" />}
          <span className="truncate">{row.remark}</span>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Clock() {
  const now = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const [time, setTime] = useState(now)
  useEffect(() => {
    const t = setInterval(() => setTime(now()), 15_000)
    return () => clearInterval(t)
  }, [])
  return <Word className="font-medium font-mono text-[13px]" size={5} start={0} text={time} tone="text-foreground" />
}

// rows: [{ id, age, code, issue, spot, status, remark }]. A row with no status renders as blank flaps.
export function CampusBoard({ rows, title = 'Campus board', badge, className }) {
  const visible = rows.filter((r) => r.status)
  const open = visible.filter((r) => r.status !== 'fixed').length
  const overdue = visible.filter((r) => r.status === 'overdue').length

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label={title}
        className={cn('@container w-full rounded-2xl border bg-card text-card-foreground shadow-xs/5 [--flap:color-mix(in_srgb,var(--color-card)_86%,var(--color-foreground))] dark:[--flap:color-mix(in_srgb,var(--color-card)_92%,var(--color-foreground))]', className)}

      >
        <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 font-medium text-sm">
              <ClipboardListIcon aria-hidden className="size-4 text-muted-foreground" />
              <span className="truncate">{title}</span>
              {badge}
            </h3>
            <p className="mt-0.5 text-muted-foreground text-xs tabular-nums">
              {open} open
              {overdue > 0 && (
                <>
                  {' · '}
                  <span className="text-warning-foreground">{overdue} overdue</span>
                </>
              )}
            </p>
          </div>
          <Clock />
        </header>

        <div className="p-2">
          <div aria-hidden className={cn(rowGrid, 'hidden px-2 pb-1 font-medium text-xs text-muted-foreground uppercase tracking-wider @min-[580px]:grid')}>
            <span className="[grid-area:age]">Age</span>
            <span className="[grid-area:code]">No.</span>
            <span className="[grid-area:issue]">Issue</span>
            <span className="[grid-area:spot]">Where</span>
            <span className="[grid-area:status]">Status</span>
          </div>
          <ol className="flex flex-col gap-0.5">
            {rows.map((r) => {
              const m = statusMeta[r.status] ?? { label: '', text: 'text-muted-foreground' }
              const ink = r.status === 'fixed' ? 'text-muted-foreground' : 'text-foreground'
              return (
                <li
                  className={cn(
                    rowGrid,
                    'gap-y-1.5 rounded-xl px-2 pt-2 pb-0.5 font-semibold font-mono text-sm transition-colors duration-300 ease-out',
                    r.status === 'overdue' ? 'bg-warning/10' : 'bg-transparent',
                  )}
                  key={r.id}
                >
                  {r.status && (
                    <span className="sr-only">
                      {r.issue}, {r.spot}, {r.age} old, {m.label}. {r.remark}
                    </span>
                  )}
                  <Word className="[grid-area:age]" size={W.age} start={START.age} text={r.age} tone={ink} />
                  <Word className="hidden [grid-area:code] @min-[580px]:flex" size={W.code} start={START.code} text={r.code} tone="text-muted-foreground" />
                  <Word className="[grid-area:issue]" size={W.issue} start={START.issue} text={r.issue} tone={ink} />
                  <Word className="hidden [grid-area:spot] @min-[580px]:flex" size={W.spot} start={START.spot} text={r.spot} tone="text-muted-foreground" />
                  <Word className="justify-self-end [grid-area:status]" size={W.status} start={START.status} text={m.label} tone={m.text} />
                  <Remark row={r} />
                </li>
              )
            })}
          </ol>
        </div>
      </section>
    </MotionConfig>
  )
}
