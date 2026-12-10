// The public campus dashboard: how fast each department fixes issues, and what is overdue.
// Totals and medians only (no titles, no names), so anyone can open it without signing in.
// Forms follow the dataviz skill: a KPI row of tiles, a ranked meter list for departments
// (one hue, the value as text beside each bar), two lines for the weekly trend, ranked bars
// for buildings. Text never wears the chart colour.
import { BuildingIcon, ChartColumnIcon, ClockAlertIcon, RefreshCwIcon } from 'lucide-react'
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PAGE, PageHeader, PageTitle } from '@/features/shell/PageHeader'
import { hoursLabel } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { TrendChart } from './TrendChart'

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

// One department: name, its typical fix time as a bar (longer = slower) with the value beside it,
// then its open / overdue / fixed counts as text.
function Department({ d, slowest }) {
  const width = d.median_fix_hours == null ? 0 : Math.max(3, (d.median_fix_hours / slowest) * 100)
  return (
    <li className="grid gap-1.5 py-3 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="truncate font-medium">{d.name}</span>
        <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
          {d.open} open
          {d.overdue > 0 && (
            <span className="ms-2 inline-flex items-center gap-1 font-medium text-amber-800 dark:text-warning-foreground">
              <ClockAlertIcon className="size-3" aria-hidden="true" />
              {d.overdue} overdue
            </span>
          )}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <div className="h-2.5 flex-1">
          {width > 0 && <div aria-hidden="true" className="h-full rounded-e-[4px] bg-chart-1" style={{ width: `${width}%` }} />}
        </div>
        <span className="w-24 shrink-0 text-right text-sm tabular-nums">
          {d.median_fix_hours == null ? <span className="text-muted-foreground text-xs">No fixes yet</span> : `${hoursLabel(d.median_fix_hours)} to fix`}
        </span>
      </div>
      <span className="text-muted-foreground text-xs tabular-nums">
        {d.fixed_30d} fixed in the last 30 days{d.oldest_open_days != null && ` · oldest open issue ${d.oldest_open_days} ${d.oldest_open_days === 1 ? 'day' : 'days'}`}
      </span>
    </li>
  )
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
  // Slowest first; departments with no fixes yet go last.
  const departments = [...(data?.departments ?? [])].sort(
    (a, b) => (b.median_fix_hours ?? -1) - (a.median_fix_hours ?? -1) || b.open - a.open || a.name.localeCompare(b.name),
  )
  const slowest = Math.max(1, ...departments.map((d) => d.median_fix_hours ?? 0))
  const busiest = Math.max(1, ...(data?.buildings ?? []).map((b) => b.open))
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
            <div aria-busy="true" aria-label="Loading dashboard" className="grid gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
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

              <Section id="dash-departments" title="Departments, slowest first" note="Typical time from report to fix (median, last 90 days).">
                <ul aria-label="Departments" className="divide-y">
                  {departments.map((d) => (
                    <Department key={d.id} d={d} slowest={slowest} />
                  ))}
                </ul>
              </Section>

              <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <Section id="dash-trend" title="Reported vs fixed" note="Each week, Monday to Sunday. More fixed than reported means the backlog is shrinking.">
                  <TrendChart weeks={data.weeks} />
                </Section>

                <Section id="dash-buildings" title="Where the open issues are" note="Buildings with the most open issues.">
                  {data.buildings.length === 0 ? (
                    <p className="text-muted-foreground text-xs">No open issues anywhere. Nice.</p>
                  ) : (
                    <ul aria-label="Buildings" className="flex flex-col gap-3">
                      {data.buildings.map((b) => (
                        <li key={b.id} className="grid gap-1">
                          <span className="flex items-center gap-1.5 text-sm">
                            <BuildingIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                            <span className="truncate">{b.name}</span>
                          </span>
                          <span className="flex items-center gap-2">
                            {/* The bar's own track, so its length is a true share of the busiest building. */}
                            <span aria-hidden="true" className="h-2.5 flex-1">
                              <span className="block h-full rounded-e-[4px] bg-chart-1" style={{ width: `${Math.max(3, (b.open / busiest) * 100)}%` }} />
                            </span>
                            <span className="w-6 shrink-0 text-right text-sm tabular-nums">{b.open}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
