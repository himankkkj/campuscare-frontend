// App error page, ported from devl.dev "Something Went Wrong": a 1-bit dithered ?! glyph,
// Try again that shakes when it fails and turns into a check when it works, copyable error
// details and a quiet "Report this". NotFound reuses the dither for a "404" with a searchlight.
import { ChevronDownIcon, CopyIcon, FlagIcon, HouseIcon, RotateCwIcon } from 'lucide-react'
import { AnimatePresence, MotionConfig, motion, useAnimationControls, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'

const ease = [0.23, 1, 0.32, 1]
const CELL = 3
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]
const QUESTION = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..']
const BANG = ['#', '#', '#', '#', '#', '.', '#']
const CHECK = ['......##', '.....##.', '##..##..', '.####...', '..##....']
const FOUR = ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.']
const ZERO = ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.']

function stamp(cells, w, rows, ox, oy, scale = 2) {
  rows.forEach((row, y) => {
    ;[...row].forEach((ch, x) => {
      if (ch !== '#') return
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) cells.add((oy + y * scale + dy) * w + ox + x * scale + dx)
      }
    })
  })
  return cells
}

const SMALL = { w: 34, h: 17 }
const WIDE = { w: 40, h: 17 }
const ERROR_INK = stamp(stamp(new Set(), SMALL.w, QUESTION, 10, 1), SMALL.w, BANG, 22, 1)
const CHECK_INK = stamp(new Set(), SMALL.w, CHECK, 9, 3)
const LOST_INK = [2, 15, 28].reduce((cells, ox, i) => stamp(cells, WIDE.w, i === 1 ? ZERO : FOUR, ox, 1), new Set())

function hash(x, y, seed) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

function nearInk(ink, w, h, x, y) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx
      const ny = y + dy
      if (nx >= 0 && nx < w && ny >= 0 && ny < h && ink.has(ny * w + nx)) return true
    }
  }
  return false
}

// The dithered picture: ink cells solid, a Bayer-dithered glow around a centre that can move.
function DitherArt({ ink, size, strength = 1.15, every, center, className }) {
  const reduce = useReducedMotion()
  const [tick, setTick] = useState(0)
  const { w, h } = size

  useEffect(() => {
    if (reduce || !every) return
    const t = setInterval(() => setTick((n) => n + 1), every)
    return () => clearInterval(t)
  }, [every, reduce])

  const cells = useMemo(() => {
    const [cx, cy] = center ? center(reduce ? 0 : tick, w, h) : [(w - 1) / 2, (h - 1) / 2]
    const out = []
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (x - cx) / (w / 2)
        const dy = (y - cy) / (h / 2)
        const glow = Math.max(0, 1 - Math.hypot(dx, dy)) * strength
        const noise = (hash(x, y, tick) - 0.5) * 0.14
        let kind = 'off'
        if (ink.has(y * w + x)) kind = 'ink'
        else if (!nearInk(ink, w, h, x, y) && (BAYER[y % 4][x % 4] + 0.5) / 16 < glow + noise) kind = 'dot'
        out.push({ x, y, kind, delay: center ? 0 : Math.round(hash(x, y, 7) * 260) })
      }
    }
    return out
  }, [ink, w, h, strength, center, tick, reduce])

  return (
    <svg aria-hidden="true" className={cn('h-auto overflow-visible', className)} viewBox={`0 0 ${w * CELL} ${h * CELL}`}>
      {cells.map((c) => (
        <rect
          className={cn('transition-opacity duration-300 ease-out motion-reduce:transition-none', c.kind === 'ink' ? 'fill-foreground' : 'fill-foreground/35')}
          height={c.kind === 'ink' ? CELL + 0.02 : CELL - 1}
          key={`${c.x}-${c.y}`}
          style={{ opacity: c.kind === 'off' ? 0 : 1, transitionDelay: `${c.delay}ms` }}
          shapeRendering="crispEdges"
          width={c.kind === 'ink' ? CELL + 0.02 : CELL - 1}
          x={c.x * CELL + (c.kind === 'ink' ? 0 : 0.5)}
          y={c.y * CELL + (c.kind === 'ink' ? 0 : 0.5)}
        />
      ))}
    </svg>
  )
}

function DrawnCheck({ className }) {
  const reduce = useReducedMotion()
  return (
    <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24">
      <motion.path
        animate={{ pathLength: 1 }}
        d="M4.5 12.5l5 5L19.5 7"
        initial={{ pathLength: reduce ? 1 : 0 }}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.25}
        transition={{ duration: 0.32, ease }}
      />
    </svg>
  )
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // clipboard blocked: the details are still visible to select by hand
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1800)
  }

  return (
    <Button aria-label={copied ? 'Copied' : 'Copy error details'} className="text-muted-foreground" onClick={copy} size="icon-xs" variant="ghost">
      {copied ? <DrawnCheck className="size-3.5 text-success-foreground" /> : <CopyIcon className="size-3.5" />}
    </Button>
  )
}

const swap = {
  initial: { opacity: 0, y: 6, filter: 'blur(2px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -6, filter: 'blur(2px)' },
  transition: { duration: 0.22, ease },
}

const Frame = ({ className, children }) => (
  <section
    className={cn(
      'mx-auto flex w-full max-w-2xl flex-col items-center rounded-2xl border bg-card px-5 pt-14 pb-10 text-center text-card-foreground shadow-xs/5 sm:pt-20 sm:pb-12',
      className,
    )}
  >
    {children}
  </section>
)

export function SomethingWentWrong({
  title = 'Something went wrong',
  description = 'This page hit a problem. Nothing you saved was lost.',
  stillFailingDescription = "Still can't reach CampusCare. This usually clears up in a few minutes.",
  details,
  recovered = { title: 'You’re back', description: 'CampusCare is reachable again.', actionLabel: 'Continue' },
  homeLabel = 'Go to all issues',
  onRetry,
  onGoHome,
  onReport,
  onContinue,
  className,
}) {
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState('error')
  const [attempts, setAttempts] = useState(1)
  const [reported, setReported] = useState(false)
  const shake = useAnimationControls()
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const retry = async () => {
    setPhase('retrying')
    try {
      await onRetry?.()
      if (alive.current) setPhase('recovered')
    } catch {
      if (!alive.current) return
      setPhase('error')
      setAttempts((a) => a + 1)
      if (!reduce) shake.start({ x: [0, -7, 6, -4, 2, 0], transition: { duration: 0.42, ease: 'easeOut' } })
    }
  }

  const isRecovered = phase === 'recovered'
  const copyText = [
    `Error ID: ${details.id}`,
    details.status && `Status: ${details.status}`,
    details.request && `Page: ${details.request}`,
    details.time && `Time: ${details.time}`,
    `Attempts: ${attempts}`,
    ...(details.stack ?? []),
  ]
    .filter(Boolean)
    .join('\n')

  return (
    <MotionConfig reducedMotion="user">
      <Frame className={className}>
        <motion.div animate={shake} className="flex w-full flex-col items-center">
          <DitherArt
            className="w-36"
            ink={isRecovered ? CHECK_INK : ERROR_INK}
            size={SMALL}
            strength={isRecovered ? 0.85 : 1.15}
            every={isRecovered ? 0 : phase === 'retrying' ? 180 : 1400}
          />

          <div aria-live="polite" className="mt-7 grid w-full max-w-md place-items-center">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div className="flex flex-col items-center" key={isRecovered ? 'ok' : 'err'} {...swap}>
                <h2 className="text-balance font-semibold text-xl tracking-tight">{isRecovered ? recovered.title : title}</h2>
                <p className="mt-2 max-w-[26rem] text-pretty text-muted-foreground text-sm">
                  {isRecovered ? recovered.description : attempts > 1 ? stillFailingDescription : description}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <AnimatePresence initial={false} mode="popLayout">
              {isRecovered ? (
                <motion.div key="continue" {...swap}>
                  <Button className="active:scale-[0.97]" onClick={onContinue}>
                    {recovered.actionLabel}
                  </Button>
                </motion.div>
              ) : (
                <motion.div className="flex flex-wrap items-center justify-center gap-2" key="actions" {...swap}>
                  <Button className="min-w-28 active:scale-[0.97]" loading={phase === 'retrying'} onClick={retry}>
                    <RotateCwIcon />
                    Try again
                  </Button>
                  <Button className="active:scale-[0.97]" onClick={onGoHome} variant="outline">
                    <HouseIcon />
                    {homeLabel}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        <AnimatePresence initial={false}>
          {!isRecovered && (
            <motion.div
              animate={{ opacity: 1, height: 'auto' }}
              className="w-full max-w-md overflow-hidden"
              exit={{ opacity: 0, height: 0 }}
              initial={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease }}
            >
              <Collapsible className="mt-8 rounded-xl border bg-background text-left shadow-xs/5 dark:bg-input/16">
                <div className="flex items-center gap-2 pe-2">
                  <CollapsibleTrigger className="group flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-xl py-2.5 ps-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <ChevronDownIcon className="size-4 shrink-0 -rotate-90 text-muted-foreground transition-transform duration-200 group-data-panel-open:rotate-0" />
                    <span className="font-medium">Error details</span>
                    <span className="ms-auto truncate font-mono text-muted-foreground text-xs">{details.id}</span>
                  </CollapsibleTrigger>
                  <CopyButton text={copyText} />
                </div>
                <CollapsiblePanel>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t px-3.5 pt-3 pb-3 font-mono text-xs">
                    {details.status && (
                      <>
                        <dt className="text-muted-foreground">Status</dt>
                        <dd className="min-w-0 truncate">{details.status}</dd>
                      </>
                    )}
                    {details.request && (
                      <>
                        <dt className="text-muted-foreground">Page</dt>
                        <dd className="min-w-0 truncate">{details.request}</dd>
                      </>
                    )}
                    {details.time && (
                      <>
                        <dt className="text-muted-foreground">Time</dt>
                        <dd className="min-w-0 truncate tabular-nums">{details.time}</dd>
                      </>
                    )}
                    <dt className="text-muted-foreground">Attempts</dt>
                    <dd className="tabular-nums">{attempts}</dd>
                  </dl>
                  {details.stack?.length > 0 && (
                    <pre className="mx-3.5 mb-3.5 overflow-x-auto rounded-lg bg-muted/60 px-3 py-2.5 font-mono text-[0.6875rem] text-muted-foreground leading-5">
                      {details.stack.map((line, i) => (
                        <span className={cn('block', i === 0 && 'text-foreground')} key={`${i}-${line}`}>
                          {line}
                        </span>
                      ))}
                    </pre>
                  )}
                </CollapsiblePanel>
              </Collapsible>

              <div className="mt-3 flex h-7 justify-center">
                <AnimatePresence initial={false} mode="popLayout">
                  {reported ? (
                    <motion.p className="flex items-center gap-1.5 text-muted-foreground text-xs" key="done" role="status" {...swap}>
                      <DrawnCheck className="size-3.5 text-success-foreground" />
                      Reported. We’ll look into {details.id}.
                    </motion.p>
                  ) : (
                    <motion.div key="report" {...swap}>
                      <Button
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setReported(true)
                          onReport?.(details.id)
                        }}
                        size="xs"
                        variant="ghost"
                      >
                        <FlagIcon />
                        Report this
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Frame>
    </MotionConfig>
  )
}

// A searchlight sweeping slowly back and forth across "404", looking for the page.
const sweep = (tick, w, h) => [(w - 1) / 2 + Math.sin(tick / 9) * w * 0.38, (h - 1) / 2 + Math.cos(tick / 5) * h * 0.12]

export function NotFound({
  title = 'This page doesn’t exist',
  description = 'The link may be old, or the page was moved. Check the address, or start again from all issues.',
  path,
  actions,
  className,
}) {
  return (
    <Frame className={className}>
      <DitherArt className="w-44" ink={LOST_INK} size={WIDE} strength={1.3} every={90} center={sweep} />
      <h2 className="mt-7 text-balance font-semibold text-xl tracking-tight">{title}</h2>
      <p className="mt-2 max-w-[26rem] text-pretty text-muted-foreground text-sm">{description}</p>
      {path && <p className="mt-3 max-w-full truncate font-mono text-muted-foreground text-xs">{path}</p>}
      {actions && <div className="mt-6 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </Frame>
  )
}
