// Generative avatar: a mirrored 5x5 dither face drawn from a string, so the same name always gets the
// same face and colour. Ported from dithercn (dithercn.dev/docs/interface/avatar), keeping only the
// circle + gradient fill we use, so it needs none of dithercn's shader engine. Pure SVG, no state.
import { cn } from '@/lib/utils'

const GRID = 5
const HALF = Math.ceil(GRID / 2)
const SUB = 4
const PAD = 1.5
const VIEW = GRID * SUB + PAD * 2 * SUB
const MODULUS = 2_147_483_647

// dithercn's hues, with teal in place of red so a face never reads as an error.
const HUES = ['oklch(0.64 0.16 245)', 'oklch(0.62 0.2 302)', 'oklch(0.68 0.16 152)', 'oklch(0.66 0.19 352)', 'oklch(0.72 0.16 58)', 'oklch(0.68 0.12 195)']

const seedOf = (value) => {
  let hash = 7
  for (const char of value) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % MODULUS
  return hash === 0 ? 1 : hash
}
const generator = (seed) => {
  let state = seed
  return () => (state = (state * 48_271) % MODULUS) / MODULUS
}

// 4x4 Bayer thresholds: a cell is inked when its tone is above the threshold.
const BAYER = Array.from({ length: 16 }, (_, i) => {
  const x = i % 4
  const y = Math.floor(i / 4)
  let rank = 0
  for (let bit = 1; bit < 4; bit *= 2) {
    const xb = Math.floor(x / bit) % 2
    const yb = Math.floor(y / bit) % 2
    rank = rank * 4 + 2 * ((xb + yb) % 2) + yb
  }
  return (rank + 0.5) / 16
})
const inked = (x, y, tone) => tone > BAYER[(((y % 4) + 4) % 4) * 4 + (((x % 4) + 4) % 4)]

// Tone of each block (0 off, 0.5 half, 1 full); compact and centred, with a spine down the middle.
export function avatarFace(value) {
  const random = generator(seedOf(value))
  const centre = (GRID - 1) / 2
  const reach = Math.hypot(centre, centre)
  const rows = Array.from({ length: GRID }, (_, y) => {
    const half = Array.from({ length: HALF }, (_u, x) => {
      const near = 1 - Math.hypot(x - centre, y - centre) / reach
      if (random() > 0.3 + 0.75 * near || near < 0.05) return 0
      return random() < 0.25 + 0.6 * near ? 1 : 0.5
    })
    return [...half, ...half.slice(0, GRID - HALF).reverse()]
  })
  if (rows.filter((row) => row[centre] > 0).length < 2) for (const y of [1, 2, 3]) rows[y][centre] = 1
  return rows
}

const faceNear = (face, x, y) => {
  for (let oy = -1; oy <= 1; oy++)
    for (let ox = -1; ox <= 1; ox++) {
      if ((face[Math.floor((y + oy - PAD * SUB) / SUB)]?.[Math.floor((x + ox - PAD * SUB) / SUB)] ?? 0) > 0) return true
    }
  return false
}
// The faint disc behind the face, lit from the top left.
const discTone = (x, y) => {
  const nx = (x + 0.5 - VIEW / 2) / (VIEW / 2)
  const ny = (y + 0.5 - VIEW / 2) / (VIEW / 2)
  return 0.26 * Math.max(0, 1 - Math.hypot(nx + 0.45, ny + 0.45) / 1.6) ** 1.3
}

const cache = new Map()
function paths(value) {
  if (cache.has(value)) return cache.get(value)
  const face = avatarFace(value)
  let blocks = ''
  face.forEach((row, by) =>
    row.forEach((tone, bx) => {
      if (!tone) return
      for (let y = 0; y < SUB; y++)
        for (let x = 0; x < SUB; x++) if (inked(x, y, tone)) blocks += `M${PAD * SUB + bx * SUB + x} ${PAD * SUB + by * SUB + y}h1v1h-1z`
    }),
  )
  let disc = ''
  for (let y = 0; y < VIEW; y++) for (let x = 0; x < VIEW; x++) if (!faceNear(face, x, y) && inked(x, y, discTone(x, y))) disc += `M${x} ${y}h1v1h-1z`
  const result = { blocks, disc }
  cache.set(value, result)
  return result
}

export const avatarColor = (value) => HUES[seedOf(`${value}:hue`) % HUES.length]

// `name` draws the face and is what screen readers hear (pass `label` to say something else).
// Size it with a class (size-8). Decorative next to a visible name: pass decorative.
export function DitherAvatar({ name, label, decorative = false, className }) {
  const ink = avatarColor(name)
  const { blocks, disc } = paths(name)
  return (
    <span
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label ?? name })}
      data-slot="avatar"
      className={cn('relative inline-flex size-10 shrink-0 select-none overflow-hidden rounded-full', className)}
      style={{ backgroundColor: `color-mix(in oklab, ${ink} 11%, var(--card))` }}
    >
      <svg aria-hidden="true" viewBox={`0 0 ${VIEW} ${VIEW}`} shapeRendering="crispEdges" className="size-full">
        <path d={disc} fill={ink} opacity={0.6} />
        <path d={blocks} fill={ink} />
      </svg>
    </span>
  )
}
