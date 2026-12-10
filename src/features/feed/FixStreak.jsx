// The feed's side card (after devl's "Letter a day"): the last 60 days as small squares, green when
// something on campus got fixed that day, today ringed in amber. The streak counts working days,
// Monday to Saturday: Sundays neither break it nor add to it.
import { cn } from '@/lib/utils'

const DAYS = 60
const DAY = 86400000

// Today on the campus calendar.
const campusToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())

export function lastDays(days, today = campusToday()) {
  const counts = new Map(days.map((d) => [d.date, d.count]))
  const end = Date.parse(`${today}T00:00:00Z`)
  const cells = Array.from({ length: DAYS }, (_, i) => {
    const t = end - (DAYS - 1 - i) * DAY
    const date = new Date(t).toISOString().slice(0, 10)
    return { date, t, count: counts.get(date) ?? 0, sunday: new Date(t).getUTCDay() === 0 }
  })
  // Walk back from today; today without a fix yet doesn't end the streak.
  let streak = 0
  for (let i = DAYS - 1; i >= 0; i--) {
    const c = cells[i]
    if (c.sunday) continue
    if (c.count > 0) streak++
    else if (i !== DAYS - 1) break
  }
  return { cells, fixedDays: cells.filter((c) => c.count > 0).length, streak }
}

const label = (c) =>
  `${c.count || 'No'} ${c.count === 1 ? 'fix' : 'fixes'}, ${new Date(c.t).toLocaleDateString('en-IN', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })}`

export function FixStreak({ days, today }) {
  const { cells, fixedDays, streak } = lastDays(days, today)
  return (
    <section aria-labelledby="side-streak" className="rounded-2xl border bg-card p-4 shadow-xs/5">
      <div className="flex items-baseline justify-between">
        <h2 id="side-streak" className="font-heading font-semibold">
          Fixed on campus
        </h2>
        <span className="text-muted-foreground text-sm tabular-nums">
          {fixedDays} / {DAYS}
        </span>
      </div>
      <div
        role="img"
        aria-label={`Something was fixed on ${fixedDays} of the last ${DAYS} days.`}
        className="mt-3 grid grid-cols-15 gap-1"
      >
        {cells.map((c, i) => (
          <span
            key={c.date}
            title={label(c)}
            className={cn(
              'aspect-square rounded-[4px]',
              c.count > 0 ? 'bg-chart-2' : 'bg-foreground/7',
              i === DAYS - 1 && 'ring-2 ring-amber-500 ring-offset-1 ring-offset-card',
            )}
          />
        ))}
      </div>
      <p className="mt-3 text-pretty text-muted-foreground text-xs">
        The last {DAYS} days, today ringed.{' '}
        {streak > 1 ? `Something fixed ${streak} working days in a row.` : streak === 1 ? 'Something fixed today.' : 'No fixes in the last working day.'}
      </p>
    </section>
  )
}
