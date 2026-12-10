// Odometer digits (devl's metric card): each digit is a wheel that spins the short way to its new
// value. Screen readers get the plain text; reduced motion (or `instant`, while scrubbing) jumps.
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

function Face({ n, turn }) {
  const y = useTransform(turn, (t) => {
    let offset = (((n - t) % 10) + 10) % 10
    if (offset > 5) offset -= 10
    return `${offset * 100}%`
  })
  return (
    <motion.span className="absolute inset-x-0 top-0 block h-[1.15em] text-center leading-[1.15em]" style={{ y }}>
      {n}
    </motion.span>
  )
}

function Wheel({ digit, instant }) {
  const reduce = useReducedMotion()
  const turn = useMotionValue(digit)
  const target = useRef(digit)
  useEffect(() => {
    let step = digit - (((target.current % 10) + 10) % 10)
    if (step > 5) step -= 10
    else if (step < -5) step += 10
    target.current += step
    if (reduce || instant) turn.jump(target.current)
    else if (step !== 0) animate(turn, target.current, { type: 'spring', stiffness: 280, damping: 34 })
  }, [digit, instant, reduce, turn])
  useEffect(() => () => turn.stop(), [turn])
  return (
    <span className="relative inline-block h-[1.15em] overflow-hidden [mask-image:linear-gradient(transparent,black_20%,black_80%,transparent)]">
      <span className="invisible block leading-[1.15em]">0</span>
      {DIGITS.map((n) => (
        <Face key={n} n={n} turn={turn} />
      ))}
    </span>
  )
}

export function Roll({ text, className, instant = false }) {
  let place = 0
  let other = 0
  // Keyed from the right, so existing digits keep their wheel when the number grows.
  const glyphs = [...text]
    .reverse()
    .map((char) => {
      const isDigit = char >= '0' && char <= '9'
      return { char, isDigit, key: isDigit ? `d${place++}` : `s${other++}${char}` }
    })
    .reverse()
  return (
    <span className={cn('inline-flex whitespace-nowrap tabular-nums leading-none', className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex">
        {glyphs.map((g) =>
          g.isDigit ? (
            <Wheel key={g.key} digit={Number(g.char)} instant={instant} />
          ) : (
            <span key={g.key} className="inline-block h-[1.15em] leading-[1.15em]">
              {g.char === ' ' ? ' ' : g.char}
            </span>
          ),
        )}
      </span>
    </span>
  )
}

// A clean axis step: 1, 2, 2.5, 5, 10 × a power of ten.
export function niceStep(raw) {
  if (raw <= 1) return 1
  const pow = 10 ** Math.floor(Math.log10(raw))
  const unit = raw / pow
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10) * pow
}

// An element's width, kept current (charts draw in real pixels).
export function useWidth(initial) {
  const ref = useRef(null)
  const [width, setWidth] = useState(initial)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => entry.contentRect.width && setWidth(entry.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}
