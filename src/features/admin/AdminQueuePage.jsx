// Admin priority queue. Page pattern: List / Index: search, filter tabs with counts, a framed
// list with hairlines; each row opens a slide-over to act on it (tasks under 10 seconds).
import { ListOrderedIcon, MessageSquareWarningIcon, SearchIcon } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Skeleton } from '@/components/ui/skeleton'
import { STATUS } from '@/features/feed/status'
import { PAGE, PageHeader, PageTitle } from '@/features/shell/PageHeader'
import { floorLabel, timeAgo } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { ManagePanel } from './ManagePanel'

const TABS = [
  { id: 'open', label: 'Open' },
  { id: 'unassigned', label: 'Unassigned' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'flagged', label: 'Flagged' },
  { id: 'fixed', label: 'Awaiting confirmation' },
]

// Priority bands: the higher the score, the stronger the colour.
const band = (p) => (p >= 40 ? 'bg-destructive/12 text-destructive-foreground' : p >= 20 ? 'bg-warning/14 text-amber-800 dark:text-warning-foreground' : 'bg-muted text-muted-foreground')

function Row({ issue, onOpen }) {
  const status = STATUS[issue.status] ?? STATUS.open
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="grid w-full cursor-pointer grid-cols-[3rem_minmax(0,1fr)] items-start gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:grid-cols-[3rem_minmax(0,1fr)_11rem_11rem]"
      >
        <span className={cn('rounded-md py-1 text-center font-medium font-mono text-sm tabular-nums', band(issue.priority))} title="Priority">
          {issue.priority}
        </span>
        <span className="min-w-0">
          <span className="flex items-baseline gap-2">
            <span className="truncate font-medium">{issue.title}</span>
            <span className="shrink-0 font-mono text-muted-foreground text-xs">{issue.code}</span>
          </span>
          <span className="block truncate text-muted-foreground text-xs">
            {[issue.building, floorLabel(issue.floor), issue.spot].join(' · ')} · {issue.category} · ▲ {issue.upvotes} · {timeAgo(issue.created_at)}
          </span>
          <span className="mt-1.5 flex flex-wrap gap-1 md:hidden">
            <Chips issue={issue} status={status} />
          </span>
        </span>
        <span className={cn('hidden truncate pt-1 text-sm md:block', !issue.department && 'text-muted-foreground')}>
          {issue.department ?? 'Unassigned'}
        </span>
        <span className="hidden flex-wrap justify-end gap-1 pt-0.5 md:flex">
          <Chips issue={issue} status={status} />
        </span>
      </button>
    </li>
  )
}

function Chips({ issue, status }) {
  const chip = 'inline-flex h-6 items-center gap-1.5 rounded-full border bg-background px-2 text-xs dark:bg-input/32'
  return (
    <>
      {issue.is_overdue && <span className={cn(chip, 'border-warning/40 bg-warning/10 font-medium text-amber-800 dark:text-warning-foreground')}>Overdue</span>}
      {issue.report_count > 0 && (
        <span className={cn(chip, 'border-destructive/40 text-destructive-foreground')}>
          <MessageSquareWarningIcon className="size-3" aria-hidden="true" />
          {issue.report_count}
        </span>
      )}
      <span className={chip}>
        <span className={cn('size-1.5 rounded-full', status.dot)} aria-hidden="true" />
        {status.label}
      </span>
    </>
  )
}

export function AdminQueuePage() {
  const [params, setParams] = useSearchParams()
  const filter = TABS.some((t) => t.id === params.get('filter')) ? params.get('filter') : 'open'
  const queue = useApi(`/admin/queue?filter=${filter}`)
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState(null)

  const items = queue.data?.items ?? []
  const q = query.trim().toLowerCase()
  const shown = q ? items.filter((i) => `${i.title} ${i.code} ${i.building} ${i.spot}`.toLowerCase().includes(q)) : items
  const open = items.find((i) => i.id === openId) ?? null

  return (
    <section aria-label="Priority queue" className="flex min-h-0 flex-1 flex-col">
      <PageHeader title="Priority queue" crumbs={[{ label: 'Admin' }]} />

      <div className="min-h-0 flex-1 overflow-y-auto">
      <div className={cn(PAGE, 'max-w-5xl')}>
      <PageTitle
        icon={<ListOrderedIcon className="size-4" aria-hidden="true" />}
        title="Priority queue"
        intro="Ranked by votes, days open and how serious the category is."
        className="mb-5"
      />

      <div className="mb-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="tablist" aria-label="Filter issues" className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={filter === t.id}
              onClick={() => setParams({ filter: t.id })}
              className={cn(
                'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                filter === t.id ? 'bg-accent font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}
              <span className="text-muted-foreground text-xs tabular-nums">{queue.data?.counts[t.id] ?? ''}</span>
            </button>
          ))}
        </div>
        <label className="flex h-8 items-center gap-2 rounded-lg border bg-background px-2.5 shadow-xs/5 focus-within:border-ring/60 focus-within:ring-3 focus-within:ring-ring/16 md:w-64 dark:bg-input/32">
          <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only md:not-sr-only md:shrink-0 md:text-muted-foreground md:text-xs">Search</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="title, CC-0123, building"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
          />
        </label>
      </div>

        <div className="overflow-hidden rounded-xl border bg-card shadow-xs/5">
          <div aria-hidden="true" className="hidden grid-cols-[3rem_minmax(0,1fr)_11rem_11rem] gap-3 border-b px-4 py-2 font-medium text-muted-foreground text-xs md:grid">
            <span>Priority</span>
            <span>Issue</span>
            <span>Department</span>
            <span className="text-right">Status</span>
          </div>

          {queue.loading && (
            <div aria-busy="true" aria-label="Loading queue" className="divide-y">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex gap-3 px-4 py-3">
                  <Skeleton className="h-7 w-12" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {queue.error && <p className="px-4 py-6 text-destructive-foreground text-sm">Couldn't load the queue. Check your connection and refresh.</p>}

          {!queue.loading && !queue.error && shown.length === 0 && (
            <p className="px-4 py-10 text-center text-muted-foreground text-sm">
              {q ? `Nothing matches “${query.trim()}”.` : 'Nothing here. The queue is clear.'}
            </p>
          )}

          <ul aria-label="Issues" className="divide-y">
            {shown.map((issue) => (
              <Row key={issue.id} issue={issue} onOpen={() => setOpenId(issue.id)} />
            ))}
          </ul>
        </div>
      </div>
      </div>

      <ManagePanel issue={open} onClose={() => setOpenId(null)} onChanged={queue.reload} />
    </section>
  )
}
