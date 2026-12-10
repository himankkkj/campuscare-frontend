// Pieces shared by the admin pages, after devl.dev "Admin Users":
// a stat strip, segmented filter tabs with counts, and sortable column headers.
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-ring'
const spring = { type: 'spring', stiffness: 520, damping: 46 }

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
            <span className="truncate text-muted-foreground text-xs">{s.label}</span>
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
    <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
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
              <span className={cn('relative transition-colors', on ? 'text-foreground' : 'text-muted-foreground')}>{t.label}</span>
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
export function SortHeader({ id, label, sort, onSort, className }) {
  const on = sort.key === id
  return (
    <button
      type="button"
      aria-label={`Sort by ${label}`}
      onClick={() => onSort(on ? { key: id, dir: -sort.dir } : { key: id, dir: id === 'department' ? 1 : -1 })}
      className={cn('-mx-1 inline-flex cursor-pointer items-center gap-1 rounded px-1 hover:text-foreground', ring, on && 'text-foreground', className)}
    >
      {label}
      <span className={cn('flex size-3.5 items-center justify-center transition-opacity', on ? 'opacity-100' : 'opacity-0')} aria-hidden="true">
        {sort.dir === 1 ? <ArrowUpIcon className="size-3" /> : <ArrowDownIcon className="size-3" />}
      </span>
    </button>
  )
}

// Floating bar for actions on the selected rows.
export const barSurface =
  'pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-primary p-1 text-primary-foreground shadow-lg/15 dark:border dark:bg-popover dark:text-popover-foreground dark:shadow-lg/40'
export const barButton =
  'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 outline-none transition-colors hover:bg-primary-foreground/12 focus-visible:ring-2 focus-visible:ring-primary-foreground/40 data-popup-open:bg-primary-foreground/12 dark:hover:bg-accent dark:focus-visible:ring-ring dark:data-popup-open:bg-accent'
