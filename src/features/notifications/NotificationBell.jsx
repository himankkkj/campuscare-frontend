// Bell in the page header: what changed on issues you reported or upvoted.
// Refreshes every minute and whenever the tab comes back into focus.
import { BellIcon, CheckCheckIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { DripBadge } from '@/components/ui/drip-badge'
import { Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { STATUS } from '@/features/feed/status'
import { api } from '@/lib/api'
import { ago } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { SkeletonSweepText } from '@/components/skeleton-sweep'
import { ElasticList } from '@/components/elastic-list'

// "Tap leaking" + one of these.
function describe(n) {
  if (n.status === 'closed') return n.by === 'CampusCare' ? 'closed automatically after a week' : n.by === 'The reporter' ? 'was confirmed fixed by the reporter' : 'was closed'
  return {
    assigned: 'was assigned to a department',
    in_progress: 'is being worked on',
    fixed: n.mine ? 'was marked fixed. Is it?' : 'was marked fixed',
    reopened: 'was reopened: still broken',
    removed: 'was removed by an admin',
  }[n.status] ?? `is now ${n.status}`
}

export function NotificationBell() {
  const feed = useApi('/notifications')
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const { reload } = feed

  useEffect(() => {
    const timer = setInterval(reload, 60_000)
    window.addEventListener('focus', reload)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', reload)
    }
  }, [reload])

  // Pull to refresh: resolves when the new list is in, so the spinner knows when to stop.
  const pull = () => api('/notifications').then((data) => feed.setData(data))

  const items = feed.data?.items ?? []
  const unread = feed.data?.unread ?? 0

  async function markRead(ids) {
    feed.setData((d) => ({ ...d, unread: ids ? d.unread - ids.length : 0, items: d.items.map((n) => (!ids || ids.includes(n.id) ? { ...n, unread: false } : n)) }))
    await api('/notifications/read', { method: 'POST', body: JSON.stringify(ids ? { ids } : {}) }).catch(() => feed.reload())
  }

  function openIssue(n) {
    setOpen(false)
    if (n.unread) markRead([n.id])
    navigate(`/issues/${n.issue_id}`)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* devl's Drip Badge on the button's corner: drips when a new notification arrives, splits off a
          bead as they're read, and tells screen readers when the count changes. */}
      <DripBadge count={unread} tone="brand">
        <PopoverTrigger
          render={<Button size="icon-sm" variant="ghost" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} />}
        >
          <BellIcon />
        </PopoverTrigger>
      </DripBadge>
      <PopoverPopup align="end" className="w-[min(22rem,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
          <PopoverTitle className="font-semibold text-sm">Notifications</PopoverTitle>
          {unread > 0 && (
            <Button size="xs" variant="ghost" onClick={() => markRead()}>
              <CheckCheckIcon aria-hidden="true" />
              Mark all read
            </Button>
          )}
        </div>
        <ElasticList label="Notifications, pull down to refresh" className="max-h-96 min-h-32" threshold={48} onRefresh={pull}>
        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-muted-foreground text-xs">
            {feed.loading ? <SkeletonSweepText>Loading…</SkeletonSweepText> : "Nothing yet. You'll hear here when an issue you reported or upvoted changes."}
          </p>
        ) : (
          <ul aria-label="Notifications" className="p-1">
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => openIssue(n)}
                  className="flex w-full cursor-pointer gap-3 rounded-lg px-3 py-2.5 text-left outline-none transition-colors hover:bg-accent focus-visible:bg-accent"
                >
                  <span aria-hidden="true" className={cn('mt-1.5 size-2 shrink-0 rounded-full', STATUS[n.status]?.dot ?? 'bg-destructive')} />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-pretty text-sm leading-5', n.unread ? 'text-foreground' : 'text-muted-foreground')}>
                      <span className="font-medium">{n.title}</span> {describe(n)}
                    </span>
                    <span className="mt-0.5 block text-muted-foreground text-xs">
                      {n.code} · {n.mine ? 'you reported' : 'you upvoted'} · {ago(n.changed_at)}
                    </span>
                  </span>
                  {n.unread && <span className="sr-only">Unread</span>}
                  {n.unread && <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />}
                </button>
              </li>
            ))}
          </ul>
        )}
        </ElasticList>
      </PopoverPopup>
    </Popover>
  )
}
