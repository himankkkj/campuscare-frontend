// The public campus dashboard: how fast each department fixes issues, and what is overdue.
// Totals and medians only (no titles, no names), so anyone can open it without signing in.
// Forms follow the dataviz skill: a KPI row of tiles, a ranked meter list for departments
// (one hue, the value as text beside each bar), a metric card with two lines for the weekly trend,
// and stacked monthly bars with a share table.
// Text never wears the chart colour.
import { ChartColumnIcon, CircleCheckIcon, ClockAlertIcon, MinusIcon, RefreshCwIcon, TimerIcon } from 'lucide-react'
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PAGE, PageHeader, PageTitle } from '@/features/shell/PageHeader'
import { hoursLabel } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { BreakdownChart } from './BreakdownChart'
import { TrendChart } from './TrendChart'
import { SkeletonSweep } from '@/components/skeleton-sweep'

const card = 'min-w-0 rounded-2xl border bg-card p-4 shadow-xs/5 md:p-5'

function Tile({ label, value, note, tone }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border bg-card p-3 md:p-4">
      <span className="truncate text-muted-foreground text-xs">{label}</span>
      <span className={cn('font-heading font-semibold text-2xl', tone)}>{value}</span>
      {note && <span className="truncate text-muted-foreground text-xs">{note}</span>}
    </div>
  )
}

// A department's verdict, worst first: overdue issues, then slower than the campus, then fine.
// Status colours always come with an icon and words, never colour alone.
export function verdict(d, campus) {
  if (d.overdue > 0) return { rank: 0, label: `${d.overdue} overdue`, Icon: ClockAlertIcon, tone: 'bg-destructive/10 text-destructive-foreground' }
  if (d.median_fix_hours == null) return { rank: 3, label: 'No fixes yet', Icon: MinusIcon, tone: 'bg-muted text-muted-foreground' }
  if (campus && d.median_fix_hours > campus * 1.5) return { rank: 1, label: 'Slower than usual', Icon: TimerIcon, tone: 'bg-warning/14 text-amber-800 dark:text-warning-foreground' }
  return { rank: 2, label: 'On track', Icon: CircleCheckIcon, tone: 'bg-success/10 text-success-foreground' }
}

const COLS = 'md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,2fr)_4rem_4.5rem_5.5rem] md:items-center md:gap-4'

// One row: name and verdict, the typical fix time as a bar (longer = slower) against the campus
// typical line, then open / overdue / fixed this month (as columns on wide screens, a line on phones).
function Department({ d, slowest, campus }) {
  const v = verdict(d, campus)
  const width = d.median_fix_hours == null ? 0 : Math.max(3, (d.median_fix_hours / slowest) * 100)
  return (
    <li className={cn('grid gap-2 py-3 first:pt-0 last:pb-0', COLS)}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="truncate font-medium">{d.name}</span>
        <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 font-medium text-xs', v.tone)}>
          <v.Icon className="size-3" aria-hidden="true" />
          {v.label}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative h-2.5 flex-1">
          {width > 0 && <div aria-hidden="true" className="h-full rounded-e-[4px] bg-chart-1" style={{ width: `${width}%` }} />}
          {campus != null && (
            <span aria-hidden="true" className="absolute -inset-y-1 w-px bg-foreground/60" style={{ left: `${(campus / slowest) * 100}%` }} />
          )}
        </div>
        <span className="w-14 shrink-0 text-right font-medium text-sm tabular-nums">{hoursLabel(d.median_fix_hours)}</span>
      </div>
      <span className="text-muted-foreground text-xs tabular-nums md:hidden">
        {d.open} open · {d.overdue} overdue · {d.fixed_30d} fixed in 30 days
      </span>
      <span className="hidden text-right text-sm tabular-nums md:block">{d.open}</span>
      <span className={cn('hidden text-right text-sm tabular-nums md:block', d.overdue ? 'font-medium text-destructive-foreground' : 'text-muted-foreground')}>{d.overdue}</span>
      <span className="hidden text-right text-sm tabular-nums md:block">{d.fixed_30d}</span>
    </li>
  )
}

// One sentence an admin can act on: what is overdue where, and who is slowest compared with the campus.
export function summary(departments, totals) {
  const overdue = departments.filter((d) => d.overdue > 0).map((d) => d.name)
  const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)
  const first =
    totals.overdue > 0
      ? `${totals.overdue} ${totals.overdue === 1 ? 'issue is' : 'issues are'} overdue in ${list(overdue)}.`
      : 'Nothing is overdue.'
  const slow = departments.find((d) => d.median_fix_hours != null)
  const campus = totals.median_fix_hours
  if (!slow || !campus) return first
  const times = slow.median_fix_hours / campus
  return `${first} ${slow.name} is slowest at ${hoursLabel(slow.median_fix_hours)}${times >= 1.5 ? `, ${times.toFixed(1).replace(/\.0$/, '')}× the campus typical of ${hoursLabel(campus)}` : ''}.`
}

function Section({ id, title, note, children }) {
  return (
    <section aria-labelledby={id} className={card}>
      <div className="mb-4">
        <h2 id={id} className="font-heading font-semibold">
          {title}
        </h2>
        {note && <p className="mt-0.5 text-pretty text-muted-foreground text-xs">{note}</p>}
      </div>
      {children}
    </section>
  )
}

export function DashboardPage() {
  const dash = useApi('/dashboard')
  const data = dash.data
  const campus = data?.totals.median_fix_hours
  // Most urgent first: overdue (most first), then slower than usual, on track, no fixes yet; slowest first within each.
  const departments = [...(data?.departments ?? [])].sort(
    (a, b) =>
      verdict(a, campus).rank - verdict(b, campus).rank ||
      b.overdue - a.overdue ||
      (b.median_fix_hours ?? -1) - (a.median_fix_hours ?? -1) ||
      a.name.localeCompare(b.name),
  )
  const slowest = Math.max(1, campus ?? 0, ...departments.map((d) => d.median_fix_hours ?? 0))
  const t = data?.totals

  return (
    <section aria-label="Campus dashboard" className="flex min-h-0 flex-1 flex-col">
      <PageHeader title="Campus dashboard" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cn(PAGE, 'max-w-5xl gap-5')}>
          <PageTitle
            icon={<ChartColumnIcon className="size-4" aria-hidden="true" />}
            title="Campus dashboard"
            intro="How fast each department fixes what students report. Open to everyone; no names, no titles, updated every minute."
          />

          {dash.error && (
            <Alert variant="error">
              <AlertDescription>Couldn't load the dashboard. Check your connection and try again.</AlertDescription>
              <AlertAction>
                <Button size="sm" variant="outline" onClick={dash.reload}>
                  <RefreshCwIcon aria-hidden="true" />
                  Try again
                </Button>
              </AlertAction>
            </Alert>
          )}

          {dash.loading && (
            <SkeletonSweep aria-label="Loading dashboard" className="grid gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </SkeletonSweep>
          )}

          {data && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Tile label="Open issues" value={t.open} note={t.unassigned ? `${t.unassigned} not assigned yet` : 'All assigned'} />
                <Tile
                  label="Overdue"
                  value={t.overdue}
                  note="Open more than 14 days"
                  tone={t.overdue ? 'text-amber-800 dark:text-warning-foreground' : undefined}
                />
                <Tile label="Typical fix time" value={hoursLabel(t.median_fix_hours)} note="Median, last 90 days" />
                <Tile label="Fixed" value={t.fixed_30d} note="In the last 30 days" />
              </div>

              <Section id="dash-departments" title="Departments, most urgent first" note={summary([...departments].sort((a, b) => (b.median_fix_hours ?? -1) - (a.median_fix_hours ?? -1)), t)}>
                <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground text-xs">
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-2 w-4 rounded-e-[3px] bg-chart-1" />
                    Typical time to fix (median, last 90 days)
                  </span>
                  {campus != null && (
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden="true" className="h-3 w-px bg-foreground/60" />
                      Campus typical, {hoursLabel(campus)}
                    </span>
                  )}
                </div>
                <div aria-hidden="true" className={cn('hidden border-b pb-2 text-muted-foreground text-xs', COLS)}>
                  <span>Department</span>
                  <span>Typical time to fix</span>
                  <span className="text-right">Open</span>
                  <span className="text-right">Overdue</span>
                  <span className="text-right">Fixed, 30d</span>
                </div>
                <ul aria-label="Departments" className="divide-y md:[&>li]:py-3 md:[&>li:first-child]:pt-3">
                  {departments.map((d) => (
                    <Department key={d.id} d={d} slowest={slowest} campus={campus} />
                  ))}
                </ul>
              </Section>

              <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
                <Section id="dash-trend" title="Reported vs fixed" note="Each week, Monday to Sunday. When fixes outpace reports, the backlog goes down.">
                  <TrendChart weeks={data.weeks} />
                </Section>
                <Section id="dash-breakdown" title="What's being reported" note="Each month, split by category, building or department.">
                  <BreakdownChart months={data.months} />
                </Section>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
