// Liquid step indicator, ported from devl.dev "Step Flow" (MIT): the bar pours into each
// step as you reach it; finished steps show a check.
import { CheckIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useId } from 'react'
import { cn } from '@/lib/utils'

export function StepIndicator({ steps, current }) {
  const reduce = useReducedMotion()
  const filterId = `goo-steps-${useId().replace(/:/g, '')}`
  const last = steps.length - 1
  const fill = Math.min(current, last) / last
  const spring = reduce ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 20 }
  const at = (i) => `calc(14px + (100% - 28px) * ${i / last})`

  return (
    <div>
      <div className="relative h-7">
        <div className="absolute inset-x-3.5 top-1/2 h-1 -translate-y-1/2 rounded-full bg-muted" />
        {steps.map((s, i) => (
          <span key={s} className="absolute top-0 size-7 -translate-x-1/2 rounded-full border-2 border-border bg-card" style={{ left: at(i) }} />
        ))}
        <svg aria-hidden="true" className="absolute size-0">
          <filter colorInterpolationFilters="sRGB" height="300%" id={filterId} width="120%" x="-10%" y="-100%">
            <feGaussianBlur in="SourceGraphic" result="blur" stdDeviation="3" />
            <feColorMatrix in="blur" result="goo" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </svg>
        <div aria-hidden="true" className="absolute inset-0" style={{ filter: `url(#${filterId})` }}>
          <div className="absolute inset-x-3.5 top-1/2 h-1.5 -translate-y-1/2">
            <motion.div animate={{ width: `${fill * 100}%` }} className="h-full rounded-full bg-primary" initial={false} transition={spring} />
          </div>
          {steps.map((s, i) => (
            <motion.span
              key={s}
              animate={{ scale: i <= current ? 1 : 0.2, opacity: i <= current ? 1 : 0 }}
              className="absolute top-0 size-7 rounded-full bg-primary"
              initial={false}
              style={{ left: at(i), x: '-50%' }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 18, delay: i <= current && i > 0 ? 0.28 : 0 }}
            />
          ))}
        </div>
        {steps.map((s, i) => (
          <span
            key={s}
            aria-hidden="true"
            className={cn(
              'absolute top-0 flex size-7 -translate-x-1/2 items-center justify-center font-medium text-xs tabular-nums transition-colors duration-300',
              i <= current ? 'text-primary-foreground' : 'text-muted-foreground',
            )}
            style={{ left: at(i) }}
          >
            <AnimatePresence initial={false} mode="popLayout">
              {i < current ? (
                <motion.span
                  key="check"
                  animate={{ scale: 1, opacity: 1 }}
                  initial={reduce ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 28, delay: 0.1 }}
                >
                  <CheckIcon className="size-3.5" strokeWidth={3} />
                </motion.span>
              ) : (
                <motion.span key="n" animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.1 } }} initial={false}>
                  {i + 1}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        ))}
      </div>
      <ol className="mt-2 grid text-xs" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((s, i) => (
          <li
            key={s}
            aria-current={i === current ? 'step' : undefined}
            className={cn(
              'transition-colors duration-300',
              i === 0 ? 'text-start' : i === last ? 'text-end' : 'text-center',
              i <= current ? 'font-medium text-foreground' : 'text-muted-foreground',
            )}
          >
            {s}
          </li>
        ))}
      </ol>
    </div>
  )
}
