// Pieces shared by the admin pages, after devl.dev "Admin Users":
// a stat strip, segmented filter tabs with counts, and sortable column headers.
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-ring'
const spring = { type: 'spring', stiffness: 520, damping: 46 }

// A shorter wording on phones, the full one from `sm` up.
function Short({ short, label }) {
  if (!short) return label
  return (
    <>
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{label}</span>
    </>
  )
}

// One framed row of headline numbers. A stat with `onClick` jumps to the matching filter.
export function StatStrip({ stats }) {
  return (
    <section aria-label="Overview" className="grid grid-cols-3 divide-x overflow-hidden rounded-xl border bg-card">
      {stats.map((s) => {
        const Cell = s.onClick ? 'button' : 'div'
        return (
          <Cell
            key={s.label}
            type={s.onClick ? 'button' : undefined}
            onClick={s.onClick}
            className={cn(
              'flex min-w-0 flex-col gap-1.5 p-3 text-left md:px-4 md:py-3.5',
              s.onClick && cn('cursor-pointer transition-colors duration-150 hover:bg-accent/40 focus-visible:ring-inset', ring),
            )}
          >
            <span className="truncate text-muted-foreground text-xs">
              <Short short={s.short} label={s.label} />
            </span>
            <span className={cn('font-heading font-semibold text-lg tabular-nums', s.tone)}>{s.value}</span>
            {s.note && <span className="hidden truncate text-muted-foreground text-xs md:block">{s.note}</span>}
          </Cell>
        )
      })}
    </section>
  )
}

// Filter tabs as a segmented control; the active pill slides between them.
export function Segmented({ id, label, tabs, value, onChange }) {
  return (
    // On phones the tabs scroll sideways; a fade on the right edge says there is more.
    <div className="-mx-4 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] md:mx-0 md:px-0 md:[mask-image:none]">
      <div role="tablist" aria-label={label} className="relative flex w-fit items-center gap-0.5 rounded-lg bg-muted p-0.5">
        {tabs.map((t) => {
          const on = value === t.id
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={on}
              onClick={() => onChange(t.id)}
              className={cn('relative flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 font-medium', ring)}
            >
              {on && <motion.span layoutId={id} transition={spring} className="absolute inset-0 rounded-md bg-background shadow-xs/5 dark:bg-input" />}
              <span className={cn('relative transition-colors', on ? 'text-foreground' : 'text-muted-foreground')}>
                <Short short={t.short} label={t.label} />
              </span>
              {t.count !== undefined && (
                <span className={cn('relative text-xs tabular-nums', on ? 'text-foreground/70' : 'text-muted-foreground')}>{t.count}</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// Column header that sorts by `id`; clicking the active one flips the direction.
// align="end" for right-aligned columns: the arrow goes before the label, so the label lines
// up with the numbers below it.
// Text columns (asc) start A→Z; numbers and dates start with the biggest or newest.
export function SortHeader({ id, label, sort, onSort, align, asc = false, className }) {
  const on = sort.key === id
  return (
    <button
      type="button"
      aria-label={`Sort by ${label}`}
      onClick={() => onSort(on ? { key: id, dir: -sort.dir } : { key: id, dir: asc ? 1 : -1 })}
      className={cn(
        '-mx-1 inline-flex cursor-pointer items-center gap-1 rounded px-1 hover:text-foreground',
        align === 'end' && 'flex-row-reverse',
        ring,
        on && 'text-foreground',
        className,
      )}
    >
      {label}
      <span className={cn('flex size-3.5 items-center justify-center transition-opacity', on ? 'opacity-100' : 'opacity-0')} aria-hidden="true">
        {sort.dir === 1 ? <ArrowUpIcon className="size-3" /> : <ArrowDownIcon className="size-3" />}
      </span>
    </button>
  )
}

// Avatar with a colour picked from the email, so the same person always looks the same.
const TONES = [
  'bg-orange-500/16 text-orange-800 dark:bg-orange-400/18 dark:text-orange-200',
  'bg-teal-500/16 text-teal-800 dark:bg-teal-400/18 dark:text-teal-200',
  'bg-violet-500/16 text-violet-800 dark:bg-violet-400/18 dark:text-violet-200',
  'bg-sky-500/16 text-sky-800 dark:bg-sky-400/18 dark:text-sky-200',
  'bg-rose-500/16 text-rose-800 dark:bg-rose-400/18 dark:text-rose-200',
  'bg-amber-500/20 text-amber-900 dark:bg-amber-400/18 dark:text-amber-200',
  'bg-emerald-500/16 text-emerald-800 dark:bg-emerald-400/18 dark:text-emerald-200',
]
const tone = (s) => TONES[[...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % TONES.length]

export function PersonAvatar({ person, size = 'size-8' }) {
  return (
    <Avatar className={cn(size, 'shrink-0', person.banned && 'opacity-80 grayscale')}>
      <AvatarFallback className={cn('font-semibold text-xs', tone(person.email))}>{initials(person.name || person.email.split('@')[0])}</AvatarFallback>
    </Avatar>
  )
}

// Tactile feedback on press, as in devl.
export const press = 'transition-[color,background-color,box-shadow,scale] duration-150 ease-out active:scale-[0.97]'

// Floating bar for actions on the selected rows.
export const barSurface =
  'pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-primary p-1 text-primary-foreground shadow-lg/15 dark:border dark:bg-popover dark:text-popover-foreground dark:shadow-lg/40'
export const barButton =
  'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 outline-none transition-colors hover:bg-primary-foreground/12 focus-visible:ring-2 focus-visible:ring-primary-foreground/40 data-popup-open:bg-primary-foreground/12 dark:hover:bg-accent dark:focus-visible:ring-ring dark:data-popup-open:bg-accent'
