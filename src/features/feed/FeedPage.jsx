// The campus feed (also "My issues" with `mine`). Header, intro block, day separators and
// rows follow devl.dev "Team Chat"; content is Reddit-style: votes, sort tabs, filters.
import { ClipboardListIcon, HashIcon, HouseIcon, PlusIcon, RefreshCwIcon } from 'lucide-react'
import { Fragment } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/features/shell/PageHeader'
import { api } from '@/lib/api'
import { dayLabel } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { IssuePost } from './IssuePost'
import { categoryTone } from './status'

const SORTS = [
  { id: 'hot', label: 'Hot' },
  { id: 'new', label: 'New' },
  { id: 'top', label: 'Top' },
  { id: 'overdue', label: 'Overdue' },
]

const tile = 'flex size-10 items-center justify-center rounded-xl border bg-card text-muted-foreground shadow-xs/5'

function SortTabs({ sort, onSort }) {
  return (
    <div role="radiogroup" aria-label="Sort issues" className="flex items-center gap-0.5 rounded-lg border p-0.5">
      {SORTS.map((s) => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={sort === s.id}
          onClick={() => onSort(s.id)}
          className={cn(
            'relative h-6 cursor-pointer rounded-md px-2 text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:after:absolute pointer-coarse:after:-inset-y-2.5 pointer-coarse:after:inset-x-0',
            sort === s.id ? 'bg-accent font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  )
}

function PostSkeleton() {
  return (
    <div className="flex gap-3 px-3 pt-2 pb-2">
      <Skeleton className="h-12 w-9 rounded-lg" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-6 w-48 rounded-full" />
      </div>
    </div>
  )
}

export function FeedPage({ mine = false }) {
  const [params, setParams] = useSearchParams()
  const sort = SORTS.some((s) => s.id === params.get('sort')) ? params.get('sort') : mine ? 'new' : 'hot'
  const building = params.get('building')
  const category = params.get('category')

  const query = new URLSearchParams({ sort })
  if (building) query.set('building', building)
  if (category) query.set('category', category)
  if (mine) query.set('mine', 'true')
  const feed = useApi(`/issues?${query}`)

  const buildings = useApi('/lookups/locations').data
  const categories = useApi('/lookups/categories').data
  const buildingName = buildings?.find((b) => String(b.id) === building)?.name
  const categoryName = categories?.find((c) => String(c.id) === category)?.name

  const title = mine ? 'My issues' : buildingName ?? categoryName ?? 'All issues'
  const icon = mine ? (
    <ClipboardListIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  ) : building ? (
    <HashIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  ) : category ? (
    <span className="flex size-4 items-center justify-center" aria-hidden="true">
      <span className={cn('size-2 rounded-full', categoryTone(Number(category)))} />
    </span>
  ) : (
    <HouseIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  )
  const intro = mine
    ? 'Everything you have reported, with where it stands.'
    : buildingName
      ? `Issues reported in ${buildingName}.`
      : categoryName
        ? `${categoryName} issues across campus.`
        : 'Every issue reported on campus. Upvote the ones that affect you too.'

  const setSort = (id) =>
    setParams((p) => {
      p.set('sort', id)
      return p
    })

  // Optimistic "me too": flip instantly, then settle on the server's count.
  async function vote(issue) {
    const flip = (i) => (i.id === issue.id ? { ...i, voted: !issue.voted, upvotes: issue.upvotes + (issue.voted ? -1 : 1) } : i)
    feed.setData((list) => list.map(flip))
    try {
      const result = await api(`/issues/${issue.id}/upvote`, { method: 'POST' })
      feed.setData((list) => list.map((i) => (i.id === issue.id ? { ...i, ...result } : i)))
    } catch {
      feed.setData((list) => list.map((i) => (i.id === issue.id ? issue : i))) // undo
    }
  }

  const issues = feed.data ?? []
  const byDay = sort === 'new'

  return (
    <section aria-label={title} className="flex min-h-0 flex-1 flex-col">
      <PageHeader icon={icon} title={title} topic={intro}>
        <SortTabs sort={sort} onSort={setSort} />
      </PageHeader>

      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
        <div className="flex min-h-full flex-col px-1 pt-6 pb-4 md:px-2">
          <div className="mb-4 px-3">
            <span className={tile}>{icon}</span>
            <h2 className="mt-3 font-heading font-semibold text-base">{mine ? 'Your reports' : title}</h2>
            <p className="mt-0.5 text-pretty text-muted-foreground text-xs">{intro}</p>
          </div>

          {feed.error && (
            <div className="px-3">
              <Alert variant="error">
                <AlertDescription>Couldn't load issues. Check your connection and try again.</AlertDescription>
                <AlertAction>
                  <Button size="sm" variant="outline" onClick={feed.reload}>
                    <RefreshCwIcon aria-hidden="true" />
                    Try again
                  </Button>
                </AlertAction>
              </Alert>
            </div>
          )}

          {feed.loading && (
            <div aria-busy="true" aria-label="Loading issues">
              <PostSkeleton />
              <PostSkeleton />
              <PostSkeleton />
            </div>
          )}

          {!feed.loading && !feed.error && issues.length === 0 && (
            <div className="flex flex-col items-center px-8 py-16 text-center">
              <span className={tile}>
                <ClipboardListIcon className="size-5" aria-hidden="true" />
              </span>
              <p className="mt-3 font-medium">{sort === 'overdue' ? 'Nothing overdue' : 'No issues here yet'}</p>
              <p className="mt-1 max-w-64 text-pretty text-muted-foreground text-xs">
                {sort === 'overdue'
                  ? 'Every open issue here is younger than 14 days.'
                  : mine
                    ? "You haven't reported anything yet."
                    : 'Spotted a broken light or a leaking tap? Be the first to report it.'}
              </p>
              {sort !== 'overdue' && (
                <Button render={<Link to="/report" />} size="sm" className="mt-4">
                  <PlusIcon aria-hidden="true" />
                  Report an issue
                </Button>
              )}
            </div>
          )}

          {issues.map((issue, i) => {
            const day = dayLabel(issue.created_at)
            const newDay = byDay && (i === 0 || dayLabel(issues[i - 1].created_at) !== day)
            return (
              <Fragment key={issue.id}>
                {newDay && (
                  <>
                    <div aria-hidden="true" className="mx-3 mt-4 h-px bg-border" />
                    <div role="separator" className="pointer-events-none sticky top-2 z-10 -mt-[11px] mb-3 flex justify-center">
                      <span className="h-[22px] rounded-full border bg-background px-2.5 font-medium text-muted-foreground text-xs leading-5">{day}</span>
                    </div>
                  </>
                )}
                <IssuePost issue={issue} onVote={() => vote(issue)} />
              </Fragment>
            )
          })}
        </div>
      </div>
    </section>
  )
}
