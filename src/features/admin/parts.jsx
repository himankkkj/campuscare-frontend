// Pieces shared by the admin pages, after devl.dev "Admin Users":
// a stat strip, segmented filter tabs with counts, and sortable column headers.
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { DitherAvatar } from '@/components/ui/dither-avatar'
import { LiquidSegments } from '@/components/ui/liquid-segments'
import { cn } from '@/lib/utils'

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-ring'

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

// Filter tabs as devl's Liquid Segments: the selected pill is a blob that stretches to the next one,
// and can be dragged. Same props as before (`id` is unused now; kept so callers don't change).
export function Segmented({ label, tabs, value, onChange }) {
  return (
    // On phones the row scrolls sideways; a fade on the right edge says there is more.
    <div className="-mx-4 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] md:mx-0 md:px-0 md:[mask-image:none]">
      <LiquidSegments
        aria-label={label}
        value={value}
        onValueChange={onChange}
        className="shrink-0"
        touchDrag={false}
        options={tabs.map((t) => ({ value: t.id, label: <Short short={t.short} label={t.label} />, count: t.count }))}
      />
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

// Same face as on their posts and comments: drawn from the display name.
export function PersonAvatar({ person, size = 'size-8' }) {
  return <DitherAvatar decorative name={person.name || person.email.split('@')[0]} className={cn(size, person.banned && 'opacity-80 grayscale')} />
}

// Tactile feedback on press, as in devl.
export const press = 'transition-[color,background-color,box-shadow,scale] duration-150 ease-out active:scale-[0.97]'

// Floating bar for actions on the selected rows.
export const barSurface =
  'pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-primary p-1 text-primary-foreground shadow-lg/15 dark:border dark:bg-popover dark:text-popover-foreground dark:shadow-lg/40'
export const barButton =
  'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 outline-none transition-colors hover:bg-primary-foreground/12 focus-visible:ring-2 focus-visible:ring-primary-foreground/40 data-popup-open:bg-primary-foreground/12 dark:hover:bg-accent dark:focus-visible:ring-ring dark:data-popup-open:bg-accent'
