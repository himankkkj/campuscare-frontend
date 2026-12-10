// The story side of the login card, built to devl.dev "Split Sign-up" measurements:
// a product glimpse in the middle (campus board + a notification card hanging off its corner)
// and, at the bottom, one rotating line in the quote slot that tells Report → Upvote → Track.
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { CampusBoard } from '@/components/campus-board'
import { cn } from '@/lib/utils'

const STEPS = [
  { title: 'Report', text: 'Snap a photo and pick the building and spot. It lands on the campus board in seconds.' },
  { title: 'Upvote', text: 'Same problem? Tap “Me too” instead of posting again. More votes push it up the queue.' },
  { title: 'Track', text: 'Every issue has a running clock. You confirm the fix, and ignored issues get escalated.' },
]

// Sample issues and people (not real data). Each scene is one moment of the story.
const wire = { id: 'wire', age: '06D', code: '0142', issue: 'Loose wire', spot: 'CSE' }
const door = { id: 'door', age: '15D', code: '0128', issue: 'Door stuck', spot: 'HSTL', status: 'overdue', remark: 'Open 15 days · escalated to the HOD' }
const tap = { id: 'tap', age: '00D', code: '0153', issue: 'Tap leak', spot: 'MAIN' }

const SCENES = [
  {
    step: 0,
    ms: 1500,
    activity: { who: 'AK', title: 'Asha is reporting an issue', detail: 'Main Building · F2 washroom' },
    rows: [{ ...wire, status: 'assigned', remark: 'Electrical · ▲ 24' }, door, { id: 'tap' }],
  },
  {
    step: 0,
    ms: 3300,
    activity: { who: 'AK', title: 'Asha reported a tap leak', detail: 'Main Building · just now' },
    rows: [{ ...wire, status: 'assigned', remark: 'Electrical · ▲ 24' }, door, { ...tap, status: 'reported', remark: 'Main Building · F2 washroom' }],
  },
  {
    step: 1,
    ms: 3600,
    activity: { who: 'RS', title: 'Rahul + 11 others said “me too”', detail: 'Tap leak · ▲ 12' },
    rows: [{ ...wire, status: 'assigned', remark: 'Electrical · ▲ 24' }, door, { ...tap, status: 'reported', remark: '▲ 12 · no duplicate posts' }],
  },
  {
    step: 2,
    ms: 4800,
    activity: { who: 'PL', title: 'Plumbing picked it up', detail: 'Tap leak · assigned on day 1' },
    rows: [{ ...wire, status: 'fixed', remark: 'Fixed in 6 days · confirmed' }, door, { ...tap, status: 'assigned', remark: 'Sent to Plumbing · ▲ 12' }],
  },
]

const firstSceneOf = (step) => SCENES.findIndex((s) => s.step === step)
const ease = [0.23, 1, 0.32, 1]

export function HowItWorks() {
  const reduce = useReducedMotion()
  // Reduced motion: no cycling; show the scene where everything has happened.
  const [scene, setScene] = useState(reduce ? SCENES.length - 1 : 0)
  const [paused, setPaused] = useState(false)
  const { step, rows, activity } = SCENES[scene]

  useEffect(() => {
    if (reduce || paused) return
    const t = setTimeout(() => setScene((scene + 1) % SCENES.length), SCENES[scene].ms)
    return () => clearTimeout(t)
  }, [scene, reduce, paused])

  return (
    <>
      {/* Product glimpse (hidden on phones, like the reference) */}
      <div className="hidden flex-1 items-center justify-center pt-4 pb-14 md:flex">
        <div className="relative mx-auto w-full max-w-[380px]">
          <CampusBoard rows={rows} badge={<span className="font-normal text-muted-foreground text-xs">· Sample</span>} />
          <div className="absolute -right-4 -bottom-14 lg:-right-8" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activity.title}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.15, ease: 'easeIn' } }}
                transition={{ duration: 0.2, ease }}
                className="flex items-center gap-2.5 rounded-xl border bg-card py-2 ps-2 pe-3.5 shadow-xs/5"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand/20 font-medium text-brand-ink text-xs">
                  {activity.who}
                </span>
                <span className="text-xs">
                  <span className="block font-medium">{activity.title}</span>
                  <span className="block text-muted-foreground">{activity.detail}</span>
                </span>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* The story, in the quote slot */}
      <figure
        className="relative"
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div className="grid">
          {/* Reserve the height of the longest step so nothing jumps */}
          {STEPS.map((s, i) => (
            <StepBody aria-hidden className="invisible col-start-1 row-start-1" key={s.title} item={s} index={i} />
          ))}
          <AnimatePresence initial={false} mode="wait">
            <motion.div
              key={step}
              className="col-start-1 row-start-1"
              initial={{ opacity: 0, y: reduce ? 0 : 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -6, transition: { duration: 0.15, ease: 'easeIn' } }}
              transition={{ duration: 0.2, ease }}
            >
              <StepBody item={STEPS[step]} index={step} />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="absolute right-0 bottom-2.5 flex gap-1">
          {STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              aria-label={`Step ${i + 1}: ${s.title}`}
              aria-current={i === step ? 'step' : undefined}
              onClick={() => setScene(firstSceneOf(i))}
              className="group relative flex size-6 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:after:absolute pointer-coarse:after:size-11"
            >
              <span
                className={cn(
                  'h-1.5 rounded-full transition-colors duration-200 ease-out',
                  i === step ? 'w-4 bg-foreground' : 'w-1.5 bg-foreground/20 group-hover:bg-foreground/40',
                )}
              />
            </button>
          ))}
        </div>
      </figure>
    </>
  )
}

function StepBody({ item, index, className, ...rest }) {
  return (
    <div className={cn('flex h-full flex-col justify-end', className)} {...rest}>
      <blockquote className="text-pretty font-medium text-[0.9375rem]/6 tracking-tight md:text-lg/7">{item.text}</blockquote>
      <figcaption className="mt-4 flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/20 font-medium font-mono text-brand-ink text-xs">
          0{index + 1}
        </span>
        <span className="min-w-0 text-sm">
          <span className="block font-medium">{item.title}</span>
          <span className="block text-muted-foreground text-xs">Step {index + 1} of 3</span>
        </span>
      </figcaption>
    </div>
  )
}
