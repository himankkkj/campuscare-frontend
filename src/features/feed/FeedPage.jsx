// The campus feed (also "My issues" with `mine`), after devl.dev "Profile": a 600px column
// with hairline sides, sticky sort tabs with a sliding underline, posts split by hairlines,
// and on wide screens a side column with what's overdue and the campus at a glance.
// Content stays Reddit-like: sort by hot / new / top, "Me too" votes.
import { ArrowUpIcon, ClipboardListIcon, ClockAlertIcon, HashIcon, HouseIcon, PlusIcon, RefreshCwIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader, PageTitle } from '@/features/shell/PageHeader'
import { api } from '@/lib/api'
import { dayLabel, timeAgo } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { usePullToRefresh } from '@/lib/use-pull-to-refresh'
import { cn } from '@/lib/utils'
import { FixStreak } from './FixStreak'
import { IssuePost } from './IssuePost'
import { categoryTone } from './status'
import { SkeletonSweep } from '@/components/skeleton-sweep'

const SORTS = [
  { id: 'hot', label: 'Hot' },
  { id: 'new', label: 'New' },
  { id: 'top', label: 'Top' },
  { id: 'overdue', label: 'Overdue' },
]

const tile = 'flex size-10 items-center justify-center rounded-xl border bg-card text-muted-foreground shadow-xs/5'
const spring = { type: 'spring', stiffness: 520, damping: 44 }

// Full-width tabs with an underline that slides between them; they stick under the header.
function SortTabs({ sort, onSort }) {
  const reduce = useReducedMotion()
  return (
    <div className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur-md">
      <div role="tablist" aria-label="Sort issues" className="flex">
        {SORTS.map((s) => {
          const on = sort === s.id
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onSort(s.id)}
              className={cn(
                'relative flex h-12 flex-1 cursor-pointer items-center justify-center outline-none transition-colors hover:bg-accent/60 focus-visible:bg-accent',
                on ? 'font-medium text-foreground' : 'text-muted-foreground',
              )}
            >
              {s.label}
              {on && (
                <motion.span
                  layoutId="feed-sort"
                  // Only slide when the tab changes; otherwise it chases every page shift (e.g. pull-to-refresh)
                  layoutDependency={sort}
                  transition={reduce ? { duration: 0 } : spring}
                  className="absolute bottom-0 left-1/2 h-[3px] w-12 -translate-x-1/2 rounded-full bg-foreground"
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function PostSkeleton() {
  return (
    <div className="flex gap-3 px-4 py-3.5">
      <Skeleton className="size-10 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="aspect-[16/10] w-full rounded-2xl" />
      </div>
    </div>
  )
}

// Wide screens only: the issues that have waited longest, the campus in two numbers, and the fix streak.
function SideColumn() {
  const overdue = useApi('/issues?sort=overdue&limit=3').data ?? []
  const counts = useApi('/issues/counts').data
  const days = useApi('/dashboard').data?.days // public and cached for a minute
  return (
    <aside aria-label="Campus overview" className="sticky top-0 hidden w-[300px] shrink-0 flex-col gap-4 self-start py-4 @5xl:flex">
      <section aria-labelledby="side-overdue" className="rounded-2xl border bg-card p-4 shadow-xs/5">
        <div className="flex items-baseline justify-between">
          <h2 id="side-overdue" className="font-heading font-semibold">
            Waiting longest
          </h2>
          <Link to="/?sort=overdue" className="rounded-sm text-muted-foreground text-xs outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            See all
          </Link>
        </div>
        {overdue.length === 0 ? (
          <p className="mt-3 text-muted-foreground text-xs">Nothing is overdue. Every open issue is under 14 days old.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {overdue.map((i) => (
              <li key={i.id}>
                <Link to={`/issues/${i.id}`} className="group/side flex gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-warning/12 text-amber-800 dark:text-warning-foreground">
                    <ClockAlertIcon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-medium text-sm leading-snug group-hover/side:underline">{i.title}</span>
                    <span className="block truncate text-muted-foreground text-xs">
                      {i.building} · open {timeAgo(i.created_at)} · ▲ {i.upvotes}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="side-now" className="rounded-2xl border bg-card p-4 shadow-xs/5">
        <h2 id="side-now" className="font-heading font-semibold">
          Campus right now
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/50 p-3">
            <dt className="text-muted-foreground text-xs">Open issues</dt>
            <dd className="mt-1 font-heading font-semibold text-xl tabular-nums">{counts?.open ?? '–'}</dd>
          </div>
          <div className="rounded-xl bg-muted/50 p-3">
            <dt className="text-muted-foreground text-xs">Overdue</dt>
            <dd className={cn('mt-1 font-heading font-semibold text-xl tabular-nums', counts?.overdue && 'text-amber-800 dark:text-warning-foreground')}>
              {counts?.overdue ?? '–'}
            </dd>
          </div>
        </dl>
        <Button render={<Link to="/report" />} size="sm" className="mt-3 w-full">
          <PlusIcon aria-hidden="true" />
          Report an issue
        </Button>
      </section>

      {days && <FixStreak days={days} />}
    </aside>
  )
}

// Newer reports than the newest one on screen: checked every minute and when the tab comes back,
// and offered as a pill instead of shuffling the list while someone is reading it.
function useNewIssues(query, issues) {
  const newest = issues?.reduce((max, i) => Math.max(max, i.id), 0)
  const key = `${query}|${newest}`
  const [found, setFound] = useState({ key: '', count: 0 })

  useEffect(() => {
    if (newest === undefined) return
    const check = () => {
      if (document.hidden) return
      const q = new URLSearchParams(query)
      q.set('sort', 'new')
      q.set('limit', '20')
      api(`/issues?${q}`)
        .then((list) => setFound({ key, count: list.filter((i) => i.id > newest).length }))
        .catch(() => {}) // a missed check is fine; the next one will tell
    }
    const timer = setInterval(check, 60_000)
    window.addEventListener('focus', check)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', check)
    }
  }, [query, newest, key])

  return found.key === key ? found.count : 0 // stale counts (other filter, already loaded) never show
}

function NewIssuesPill({ count, onShow }) {
  return (
    <div className="pointer-events-none sticky top-3 z-20 flex h-0 justify-center">
      <AnimatePresence>
        {count > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          >
            <Button size="sm" className="pointer-events-auto rounded-full shadow-lg/10" onClick={onShow}>
              <ArrowUpIcon />
              {count >= 20 ? '20+ new issues' : `${count} new ${count === 1 ? 'issue' : 'issues'}`}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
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
  const feed = useApi(`/issues?${query}`, { keep: true })
  const fresh = useNewIssues(query.toString(), feed.data)
  const scroller = useRef(null)
  const showNew = () => {
    feed.reload()
    scroller.current?.scrollTo?.({ top: 0, behavior: 'smooth' })
  }
  const path = `/issues?${query}`
  const ptr = usePullToRefresh(scroller, () => api(path).then((data) => feed.setData(data)))
  const [exhaustedPath, setExhaustedPath] = useState(null) // the path whose last page came up short
  const [loadingMore, setLoadingMore] = useState(false)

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
      <span className={cn('size-2 rounded-full', categoryTone(Number(category), categories?.find((c) => String(c.id) === category)?.color))} />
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
    setParams(
      (p) => {
        p.set('sort', id)
        return p
      },
      { replace: true },
    )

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

  const PAGE = 50 // matches the server's default page size
  const exhausted = exhaustedPath === path // reset for free when the sort/filter (and so the path) changes
  const canLoadMore = issues.length > 0 && issues.length % PAGE === 0 && !exhausted
  async function loadMore() {
    setLoadingMore(true)
    try {
      const next = await api(`${path}&limit=${PAGE}&offset=${issues.length}`)
      feed.setData((list) => {
        const seen = new Set(list.map((i) => i.id))
        return [...list, ...next.filter((i) => !seen.has(i.id))] // dedupe: a new post up top can shift the boundary
      })
      if (next.length < PAGE) setExhaustedPath(path) // a short page means that was the last one
    } catch {
      // transient; the button stays so the reader can try again
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <section aria-label={title} className="flex min-h-0 flex-1 flex-col">
      <PageHeader title={title} crumbs={building ? [{ label: 'Buildings' }] : category ? [{ label: 'Categories' }] : []} />

      <div ref={scroller} className="@container min-h-0 flex-1 overflow-y-auto">
        {/* Pull-to-refresh on phones: the gap opens as you pull, the arrow turns, then it spins */}
        <div
          aria-hidden={!ptr.refreshing}
          className={cn('flex items-end justify-center overflow-hidden', !ptr.pull || ptr.refreshing ? 'transition-[height] duration-200' : '')}
          style={{ height: ptr.pull }}
        >
          <span className="mb-2 flex size-8 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-xs/5">
            <RefreshCwIcon
              className={cn('size-4', ptr.refreshing && 'animate-spin', ptr.ready && 'text-foreground')}
              style={ptr.refreshing ? undefined : { rotate: `${ptr.pull * 4}deg` }}
              aria-hidden="true"
            />
            {ptr.refreshing && <span className="sr-only" role="status">Refreshing</span>}
          </span>
        </div>
        <div className="mx-auto flex max-w-[1000px] justify-center gap-6 @5xl:px-4">
          <div className="min-h-full w-full max-w-[600px] min-w-0 @2xl:border-x">
            <NewIssuesPill count={fresh} onShow={showNew} />
            <PageTitle icon={icon} title={title} intro={intro} className="px-4 pt-6 pb-4" />
            <SortTabs sort={sort} onSort={setSort} />

            <div aria-busy={feed.refreshing || undefined} className={cn('transition-opacity duration-150', feed.refreshing && 'opacity-60')}>
              {feed.error && (
                <div className="p-4">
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
                <SkeletonSweep aria-label="Loading issues" className="divide-y">
                  <PostSkeleton />
                  <PostSkeleton />
                  <PostSkeleton />
                </SkeletonSweep>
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

              <div className="divide-y border-b">
                {issues.map((issue, i) => {
                  const day = dayLabel(issue.created_at)
                  const newDay = byDay && (i === 0 || dayLabel(issues[i - 1].created_at) !== day)
                  return (
                    <Fragment key={issue.id}>
                      {newDay && (
                        <div role="separator" className="bg-muted/40 px-4 py-1.5 font-medium text-muted-foreground text-xs">
                          {day}
                        </div>
                      )}
                      <IssuePost issue={issue} onVote={() => vote(issue)} />
                    </Fragment>
                  )
                })}
              </div>

              {canLoadMore && (
                <div className="p-4">
                  <Button variant="outline" className="w-full" onClick={loadMore} disabled={loadingMore}>
                    {loadingMore ? (
                      <>
                        <RefreshCwIcon className="animate-spin" aria-hidden="true" />
                        Loading…
                      </>
                    ) : (
                      'Load more'
                    )}
                  </Button>
                </div>
              )}
            </div>
          </div>

          <SideColumn />
        </div>
      </div>
    </section>
  )
}
