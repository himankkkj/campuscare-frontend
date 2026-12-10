// One issue: the full post, its status timeline, the "fix" photos and the comment thread.
// Post and comments use the devl.dev "Team Chat" message/thread layout; the timeline follows
// devl's incident status timeline; the comment box is Team Chat's composer.
import { CheckIcon, FlagIcon, RotateCcwIcon, SendHorizontalIcon } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useParams } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Menu, MenuItem, MenuPopup, MenuTrigger } from '@/components/ui/menu'
import { Skeleton } from '@/components/ui/skeleton'
import { toastManager } from '@/components/ui/toast'
import { IssuePost } from '@/features/feed/IssuePost'
import { STATUS } from '@/features/feed/status'
import { PAGE, PageHeader } from '@/features/shell/PageHeader'
import { api } from '@/lib/api'
import { initials, timeAgo } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'

const REASONS = [
  { id: 'spam', label: 'Spam' },
  { id: 'offensive', label: 'Offensive or abusive' },
  { id: 'off_topic', label: 'Not a campus issue' },
  { id: 'duplicate', label: 'Duplicate of another issue' },
]

const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const AUTO_CLOSE_DAYS = 7 // matches close_stale_fixes() in the database

// Shown to the reporter once an admin marks the issue fixed: they have the final say.
function FixCheck({ issue, onSettle }) {
  const [reopening, setReopening] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(null) // 'confirm' | 'reopen'
  const closesOn = new Date(new Date(issue.fixed_at).getTime() + AUTO_CLOSE_DAYS * 86400_000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

  async function settle(kind) {
    setBusy(kind)
    try {
      await onSettle(kind, kind === 'reopen' ? note.trim() : undefined)
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-label="Is it fixed?" className="mx-3 mt-4 rounded-xl border border-brand/40 bg-brand/8 p-4">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">An admin marked this fixed. Is it?</h3>
          <p className="mt-0.5 text-pretty text-muted-foreground text-xs">
            You reported it, so you have the final say. If you don't answer, it closes on {closesOn}.
          </p>
        </div>
        {!reopening && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setReopening(true)}>
              <RotateCcwIcon aria-hidden="true" />
              Still broken
            </Button>
            <Button size="sm" loading={busy === 'confirm'} onClick={() => settle('confirm')}>
              <CheckIcon aria-hidden="true" />
              Yes, it's fixed
            </Button>
          </div>
        )}
      </div>
      {reopening && (
        <div className="mt-3 flex flex-col gap-2">
          <label htmlFor="reopen-note" className="font-medium text-xs">
            What's still wrong? <span className="font-normal text-muted-foreground">(optional, posted as a comment)</span>
          </label>
          <textarea
            id="reopen-note"
            autoFocus
            rows={2}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. The tap still drips at night"
            className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm leading-6 shadow-xs/5 outline-none [field-sizing:content] placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 dark:bg-input/32"
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setReopening(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="destructive-outline" loading={busy === 'reopen'} onClick={() => settle('reopen')}>
              <RotateCcwIcon aria-hidden="true" />
              Reopen issue
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}

function Timeline({ issue }) {
  const events = [{ status: 'reported', changed_at: issue.created_at, by: 'Reporter' }, ...issue.timeline]
  return (
    <section aria-label="Status history" className="rounded-xl border bg-card p-4 shadow-xs/5">
      <h3 className="font-medium text-sm">Status history</h3>
      <ol className="mt-3 flex flex-col">
        {events.map((e, i) => {
          const last = i === events.length - 1
          const meta = e.status === 'reported' ? { label: 'Reported', dot: 'bg-info' } : (STATUS[e.status] ?? { label: e.status, dot: 'bg-muted-foreground' })
          return (
            <li key={`${e.status}-${e.changed_at}`} className="relative flex gap-3 pb-4 last:pb-0">
              {!last && <span aria-hidden="true" className="absolute top-3 bottom-0 left-[3px] w-px bg-border" />}
              <span aria-hidden="true" className={cn('relative mt-1.5 size-[7px] shrink-0 rounded-full', meta.dot)} />
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className={cn('font-medium text-sm', last && 'text-foreground')}>{meta.label}</span>
                <time className="text-muted-foreground text-xs tabular-nums" dateTime={e.changed_at}>
                  {when(e.changed_at)}
                </time>
                <span className="text-muted-foreground text-xs">by {e.by}</span>
              </span>
            </li>
          )
        })}
      </ol>
      {issue.is_overdue && (
        <p className="mt-3 text-amber-800 text-xs dark:text-warning-foreground">
          Open for more than 14 days, so it has been escalated.
        </p>
      )}
    </section>
  )
}

function Comment({ comment }) {
  const name = comment.author ?? 'Anonymous reporter'
  return (
    <div className="flex gap-3 rounded-xl px-3 pt-2 pb-1 transition-colors hover:bg-accent/50 [&:not(:first-child)]:mt-1.5">
      <Avatar className="size-9 rounded-lg">
        <AvatarFallback
          className={cn('rounded-lg font-medium text-xs', comment.is_admin ? 'bg-brand/20 text-brand-ink' : 'bg-foreground/8 text-muted-foreground')}
        >
          {comment.author ? initials(comment.author) : '?'}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold">{name}</span>
          {comment.is_admin && <span className="rounded-full border px-1.5 text-muted-foreground text-xs">Admin</span>}
          {comment.is_reporter && <span className="rounded-full border px-1.5 text-muted-foreground text-xs">Reporter</span>}
          {comment.mine && <span className="text-muted-foreground text-xs">(you)</span>}
          <time className="text-muted-foreground text-xs tabular-nums" dateTime={comment.created_at}>
            {timeAgo(comment.created_at)}
          </time>
        </div>
        <p className="max-w-[75ch] text-pretty leading-6 [overflow-wrap:anywhere] whitespace-pre-line">{comment.body}</p>
      </div>
    </div>
  )
}

// autoFocus: opened from a post's comment button, so the student can type straight away.
function Composer({ onSend, autoFocus = false }) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const canSend = text.trim().length > 0 && !sending

  async function send() {
    if (!canSend) return
    setSending(true)
    setError(null)
    try {
      await onSend(text.trim())
      setText('')
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[664px] shrink-0 px-4 pt-1 pb-3 md:px-8">
      {error && <p className="px-1 pb-1.5 text-destructive-foreground text-xs">{error}</p>}
      <div className="rounded-2xl border bg-card shadow-xs/5 transition-shadow focus-within:border-ring/60 focus-within:ring-3 focus-within:ring-ring/16">
        <textarea
          aria-label="Write a comment"
          autoFocus={autoFocus}
          rows={1}
          maxLength={1000}
          value={text}
          placeholder="Add an update, e.g. “Still broken this evening”"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
          className="block max-h-40 min-h-11 w-full resize-none bg-transparent px-3.5 pt-3 pb-1 text-sm leading-6 outline-none [field-sizing:content] placeholder:text-muted-foreground/70"
        />
        <div className="flex items-center gap-2 px-2 pb-2">
          <span className="ps-1.5 text-muted-foreground text-xs tabular-nums">{text.length}/1000</span>
          <span className="ms-auto hidden text-muted-foreground text-xs sm:inline">Shift + Enter for a new line</span>
          <Button
            aria-label="Send comment"
            size="icon-sm"
            variant={canSend ? 'default' : 'ghost'}
            disabled={!canSend}
            loading={sending}
            onClick={send}
          >
            <SendHorizontalIcon />
          </Button>
        </div>
      </div>
    </div>
  )
}

export function IssuePage() {
  const { id } = useParams()
  const location = useLocation()
  const issue = useApi(`/issues/${id}`)
  const data = issue.data

  async function vote() {
    const result = await api(`/issues/${id}/upvote`, { method: 'POST' })
    issue.setData((d) => ({ ...d, ...result }))
  }

  async function comment(body) {
    const created = await api(`/issues/${id}/comments`, { method: 'POST', body: JSON.stringify({ body }) })
    issue.setData((d) => ({ ...d, comments: [...d.comments, created] }))
  }

  async function settle(kind, note) {
    try {
      await api(`/issues/${id}/${kind}`, { method: 'POST', body: JSON.stringify(note ? { note } : {}) })
      toastManager.add(
        kind === 'confirm'
          ? { type: 'success', title: 'Thanks for confirming', description: 'The issue is closed.' }
          : { type: 'success', title: 'Issue reopened', description: 'It is back in the admin queue.' },
      )
      issue.reload()
    } catch (err) {
      toastManager.add({ type: 'error', title: "That didn't save", description: err.message })
    }
  }

  async function report(reason) {
    try {
      await api(`/issues/${id}/report`, { method: 'POST', body: JSON.stringify({ reason }) })
      issue.setData((d) => ({ ...d, reported_by_me: true }))
      toastManager.add({ type: 'success', title: 'Thanks for flagging it', description: 'An admin will review this post.' })
    } catch (err) {
      toastManager.add({ type: 'error', title: "Couldn't flag this post", description: err.message })
    }
  }

  return (
    <section aria-label={data?.title ?? 'Issue'} className="flex min-h-0 flex-1 flex-col">
      <PageHeader title={data ? data.code : 'Issue'} crumbs={[{ label: 'All issues', to: '/' }]}>
        {data && !data.mine && (
          <Menu>
            <MenuTrigger
              render={
                <Button size="sm" variant="ghost" disabled={data.reported_by_me}>
                  <FlagIcon aria-hidden="true" />
                  {data.reported_by_me ? 'Flagged' : 'Flag post'}
                </Button>
              }
            />
            <MenuPopup align="end">
              {REASONS.map((r) => (
                <MenuItem key={r.id} onClick={() => report(r.id)}>
                  {r.label}
                </MenuItem>
              ))}
            </MenuPopup>
          </Menu>
        )}
      </PageHeader>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cn(PAGE, 'max-w-[664px]')}>
          <div className="-mx-3 flex flex-col">
          {issue.loading && (
            <div aria-busy="true" aria-label="Loading issue" className="flex gap-3 px-3">
              <Skeleton className="h-12 w-9 rounded-lg" />
              <div className="flex flex-1 flex-col gap-2 pt-1">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="aspect-video w-full max-w-sm rounded-xl" />
              </div>
            </div>
          )}

          {issue.error && (
            <div className="px-3">
              <Alert variant="error">
                <AlertDescription>
                  {issue.error.status === 404 ? "This issue doesn't exist or has been removed." : "Couldn't load this issue. Check your connection and try again."}
                </AlertDescription>
              </Alert>
            </div>
          )}

          {data && (
            <>
              <IssuePost full issue={{ ...data, photo_url: data.photos.find((p) => p.kind === 'report')?.url }} onVote={vote} />

              {data.mine && data.status === 'fixed' && <FixCheck issue={data} onSettle={settle} />}

              <div className="grid gap-3 px-3 pt-4">
                <Timeline issue={data} />
                {data.photos.some((p) => p.kind === 'after') && (
                  <section aria-label="Fix photos" className="rounded-xl border bg-card p-4 shadow-xs/5">
                    <h3 className="font-medium text-sm">After the fix</h3>
                    {data.photos
                      .filter((p) => p.kind === 'after')
                      .map((p) => (
                        <img key={p.url} src={p.url} alt="Photo after the fix" loading="lazy" className="mt-3 aspect-video w-full rounded-lg object-cover" />
                      ))}
                  </section>
                )}
              </div>

              <div role="separator" className="relative mt-6 mb-2 flex items-center px-3">
                <span className="pe-2 text-muted-foreground text-xs tabular-nums">
                  {data.comments.length} {data.comments.length === 1 ? 'comment' : 'comments'}
                </span>
                <span className="h-px flex-1 bg-border" />
              </div>
              {data.comments.length === 0 ? (
                <p className="px-3 pb-2 text-muted-foreground text-xs">No comments yet. Add an update if you've seen this issue too.</p>
              ) : (
                data.comments.map((c) => <Comment key={c.id} comment={c} />)
              )}
            </>
          )}
          </div>
        </div>
      </div>

      {data && <Composer onSend={comment} autoFocus={Boolean(location.state?.comment)} />}
    </section>
  )
}
