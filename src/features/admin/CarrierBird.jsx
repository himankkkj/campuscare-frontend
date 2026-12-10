// "Sent" illustration for the invite dialog, after devl.dev "Carrier Bird": the bird hops to the
// envelope, picks it up and flies off along a dotted trail, then a tick appears. It plays once when
// shown, which is only after the server has accepted the invites. Reduced motion: a fade to the tick.
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useId, useState } from 'react'

const GROUND = 206
const REACH = 40
const ENV = { x: 220, y: 168, w: 56, h: 38 }
const TRAIL = 'M188 158 C 236 146 300 96 392 4'
const EASE_OUT = [0.23, 1, 0.32, 1]

function Envelope({ dx = 0 }) {
  const x = ENV.x - dx
  return (
    <g>
      <rect className="fill-card stroke-foreground/30" height={ENV.h} rx={4} strokeWidth={1.5} width={ENV.w} x={x} y={ENV.y} />
      <path
        className="fill-none stroke-foreground/30"
        d={`M${x + 2} ${ENV.y + 2} L${x + ENV.w / 2} ${ENV.y + 22} L${x + ENV.w - 2} ${ENV.y + 2}`}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
      />
      <circle className="fill-brand" cx={x + ENV.w / 2} cy={ENV.y + 22} r={5} />
    </g>
  )
}

const view = (originX, originY) => ({ originX: `${originX}px`, originY: `${originY}px`, transformBox: 'view-box' })

export function CarrierBird() {
  const uid = useId().replace(/:/g, '')
  const reduce = useReducedMotion()
  const [carrying, setCarrying] = useState(false)
  const [flapping, setFlapping] = useState(false)
  const [done, setDone] = useState(false)

  const birdX = useMotionValue(0)
  const birdY = useMotionValue(0)
  const birdRotate = useMotionValue(0)
  const squash = useMotionValue(1)
  const stretch = useTransform(squash, (s) => 1 + (1 - s) * 0.6)
  const birdOpacity = useMotionValue(1)
  const carryRotate = useMotionValue(0)
  const envOpacity = useMotionValue(1)
  const trail = useMotionValue(0)
  const trailOpacity = useMotionValue(0)
  const tuck = useMotionValue(0)
  const legScale = useTransform(tuck, (t) => 1 - t)
  const shadowScale = useTransform(birdY, (y) => Math.max(0, 1 + y / 90))

  useEffect(() => {
    let alive = true
    const running = []
    const run = (c) => (running.push(c), c)
    const pause = (ms) => new Promise((r) => setTimeout(r, ms))

    async function fly() {
      if (reduce) {
        run(animate(envOpacity, 0, { duration: 0.3 }))
        await run(animate(birdOpacity, 0, { duration: 0.3 }))
        if (alive) setDone(true)
        return
      }
      await pause(250)
      // Hop over to the envelope.
      run(animate(squash, [1, 0.86, 1], { duration: 0.14, ease: 'easeOut' }))
      await pause(90)
      run(animate(birdX, REACH, { duration: 0.34, ease: 'easeInOut' }))
      await run(animate(birdY, [0, -14, 0], { duration: 0.34, ease: ['easeOut', 'easeIn'], times: [0, 0.45, 1] }))
      await run(animate(squash, [1, 0.84, 1], { duration: 0.22, ease: EASE_OUT }))
      await run(animate(birdRotate, 16, { duration: 0.16, ease: 'easeOut' }))
      if (!alive) return
      // Pick it up and take off.
      envOpacity.set(0)
      setCarrying(true)
      setFlapping(true)
      run(animate(tuck, 1, { duration: 0.25, ease: 'easeOut' }))
      run(animate(carryRotate, 12, { duration: 0.5, ease: EASE_OUT }))
      run(animate(birdRotate, -8, { duration: 0.35, ease: 'easeOut' }))
      await run(animate(birdY, -26, { duration: 0.34, ease: EASE_OUT }))
      if (!alive) return
      trailOpacity.set(1)
      run(animate(trail, 1, { duration: 0.85, ease: 'easeIn' }))
      run(animate(birdRotate, -18, { duration: 0.75, ease: 'easeIn' }))
      run(animate(birdY, [-26, -64, -130, -240], { duration: 0.85, ease: 'easeIn' }))
      await run(animate(birdX, [REACH, 110, 200, 330], { duration: 0.85, ease: 'easeIn' }))
      if (!alive) return
      setFlapping(false)
      setDone(true)
      run(animate(trailOpacity, 0, { duration: 0.8, ease: 'easeOut' }))
    }
    fly()
    return () => {
      alive = false
      for (const c of running) c.stop()
    }
  }, [reduce, birdOpacity, birdRotate, birdX, birdY, carryRotate, envOpacity, squash, trail, trailOpacity, tuck])

  return (
    <div className="relative mx-auto aspect-[60/29] w-full max-w-[380px] [--hue-deep:var(--color-sky-600)] [--hue:var(--color-sky-400)] [--ink:var(--color-sky-950)] [--soft:var(--color-sky-100)]">
      <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible" viewBox="80 100 240 116">
        <defs>
          <mask id={`${uid}-trail`} maskUnits="userSpaceOnUse">
            <motion.path d={TRAIL} fill="none" stroke="white" strokeWidth={8} style={{ pathLength: trail }} />
          </mask>
        </defs>
        <line className="stroke-foreground/10" strokeLinecap="round" strokeWidth={1.5} x1={92} x2={308} y1={GROUND} y2={GROUND} />
        <motion.g style={{ opacity: trailOpacity }}>
          <path className="fill-none stroke-(--hue)" d={TRAIL} mask={`url(#${uid}-trail)`} strokeDasharray="0.5 8" strokeLinecap="round" strokeWidth={3} />
        </motion.g>

        <motion.ellipse
          className="fill-foreground/8"
          cx={152}
          cy={GROUND + 0.5}
          rx={20}
          ry={3.5}
          style={{ opacity: birdOpacity, scale: shadowScale, x: birdX, ...view(152, GROUND) }}
        />
        <motion.g style={{ opacity: envOpacity }}>
          <ellipse className="fill-foreground/8" cx={ENV.x + ENV.w / 2} cy={GROUND + 0.5} rx={30} ry={3} />
          <Envelope />
        </motion.g>

        <motion.g
          initial={false}
          animate={done ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
          style={view(200, 150)}
          transition={{ duration: reduce ? 0.2 : 0.35, ease: EASE_OUT, delay: done && !reduce ? 0.1 : 0 }}
        >
          <circle className="fill-success/15" cx={200} cy={150} r={38} />
          <circle className="fill-success" cx={200} cy={150} r={26} />
          <motion.path
            initial={false}
            animate={{ pathLength: done ? 1 : 0 }}
            className="fill-none stroke-white"
            d="M189 151 l7.5 7.5 l14 -15"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={4.5}
            transition={{ duration: reduce ? 0 : 0.35, ease: 'easeOut', delay: done && !reduce ? 0.3 : 0 }}
          />
        </motion.g>

        <motion.g style={{ opacity: birdOpacity, rotate: birdRotate, x: birdX, y: birdY, ...view(152, 200) }}>
          <motion.g style={{ scaleX: stretch, scaleY: squash, ...view(152, GROUND) }}>
            <motion.g className="stroke-amber-500" strokeLinecap="round" strokeWidth={2.5} style={{ scaleY: legScale, ...view(152, 196) }}>
              <path className="fill-none" d="M146 196 L144 206 M140.5 206 H148" />
              <path className="fill-none" d="M158 196 L160 206 M156 206 H163.5" />
            </motion.g>
            <path
              className="fill-(--hue-deep) stroke-(--hue-deep)"
              d="M134 167 L113 157 Q108 159 111 164 L120 170 L110 173 Q108 178 113 179 L134 181 Z"
              strokeLinejoin="round"
              strokeWidth={2.5}
            />
            <path className="fill-none stroke-(--hue-deep)" d="M151 157 q-2 -8 6 -10" strokeLinecap="round" strokeWidth={4} />
            <circle className="fill-(--hue)" cx={152} cy={178} r={23} />
            <ellipse className="fill-(--soft)" cx={159} cy={186} rx={13} ry={11.5} />
            <path className="fill-none stroke-white/40" d="M137 168 q5 -9 15 -10" strokeLinecap="round" strokeWidth={3.5} />
            <ellipse className="fill-rose-400/50" cx={166} cy={180} rx={4.2} ry={2.6} />
            <ellipse className="fill-(--ink)" cx={162} cy={171} rx={3.9} ry={4.9} />
            <circle className="fill-white" cx={160.7} cy={169.1} r={1.5} />
            <path className="fill-amber-400 stroke-amber-400" d="M173 173.5 L183 177 L173 180.5 Z" strokeLinejoin="round" strokeWidth={2} />
            {carrying && (
              <motion.g style={{ rotate: carryRotate, ...view(ENV.x - REACH + 2, ENV.y + 2) }}>
                <Envelope dx={REACH} />
              </motion.g>
            )}
            <motion.g
              animate={flapping ? { rotate: [0, 70, -10, 0] } : { rotate: 0 }}
              style={view(148, 176)}
              transition={flapping ? { duration: 0.22, ease: 'easeInOut', repeat: Number.POSITIVE_INFINITY } : { duration: 0.2 }}
            >
              <path className="fill-(--hue-deep)" d="M148 173 C 137 172 128 182 131 193 C 137 198 151 191 153 181 C 154 176 152 173 148 173 Z" />
            </motion.g>
          </motion.g>
        </motion.g>
      </svg>
    </div>
  )
}
