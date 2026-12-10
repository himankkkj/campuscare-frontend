// One issue in the feed, laid out like a devl.dev "Team Chat" message row:
// fixed left column (votes instead of an avatar), author + time, text, a card (photo), chips.
import { ArrowBigUpIcon, ClockAlertIcon, MessageSquareIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'
import { floorLabel, timeAgo } from '@/lib/format'
import { STATUS, categoryTone } from './status'

const chip = 'flex h-6 items-center gap-1.5 rounded-full border bg-background px-2 text-xs dark:bg-input/32'

export function VoteButton({ voted, upvotes, onVote, title }) {
  return (
    <button
      type="button"
      aria-pressed={voted}
      aria-label={`${voted ? 'Remove your vote from' : 'Me too: upvote'} "${title}", ${upvotes} ${upvotes === 1 ? 'vote' : 'votes'}`}
      onClick={onVote}
      className={cn(
        'relative flex w-9 cursor-pointer flex-col items-center gap-0.5 rounded-lg py-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring active:scale-95 pointer-coarse:after:absolute pointer-coarse:after:-inset-1',
        voted ? 'bg-brand/20 text-brand-ink' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
      )}
    >
      <ArrowBigUpIcon className={cn('size-5', voted && 'fill-current')} aria-hidden="true" />
      <span className="font-medium text-xs tabular-nums">{upvotes}</span>
    </button>
  )
}

// full = detail page: no truncation, landmark shown, title is a heading instead of a link.
export function IssuePost({ issue, onVote, full = false }) {
  const status = STATUS[issue.status] ?? STATUS.open
  const where = [issue.building, floorLabel(issue.floor), issue.spot, full && issue.landmark].filter(Boolean).join(' · ')

  return (
    <article
      aria-label={issue.title}
      className={cn(
        'group/msg relative flex gap-3 rounded-xl px-3 pt-2 pb-2 transition-colors duration-300 [&:not(:first-child)]:mt-1.5',
        issue.is_overdue ? 'bg-warning/6' : '',
        !full && (issue.is_overdue ? 'hover:bg-warning/8' : 'hover:bg-accent/50'),
      )}
    >
      <div className="relative z-10 w-9 shrink-0">
        <VoteButton voted={issue.voted} upvotes={issue.upvotes} onVote={onVote} title={issue.title} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate font-semibold">{issue.author ?? 'Anonymous student'}</span>
          {issue.mine && <span className="shrink-0 text-muted-foreground text-xs">(you)</span>}
          <time className="shrink-0 text-muted-foreground text-xs tabular-nums" dateTime={issue.created_at}>
            {timeAgo(issue.created_at)}
          </time>
          <span className="ms-auto hidden shrink-0 font-mono text-muted-foreground text-xs sm:inline">{issue.code}</span>
        </div>

        {full ? (
          <h2 className="text-pretty font-semibold text-lg leading-7 [overflow-wrap:anywhere]">{issue.title}</h2>
        ) : (
          <Link
            to={`/issues/${issue.id}`}
            className="text-pretty font-medium leading-6 outline-none [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {issue.title}
          </Link>
        )}
        <p className="text-muted-foreground text-xs">{where}</p>
        {issue.description && (
          <p className={cn("mt-1 max-w-[75ch] text-pretty leading-6 [overflow-wrap:anywhere]", !full && "line-clamp-3")}>{issue.description}</p>
        )}

        {issue.photo_url && (
          <div className="mt-2 w-full max-w-sm overflow-hidden rounded-xl border bg-card p-1 shadow-xs/5">
            <img src={issue.photo_url} alt={`Photo of: ${issue.title}`} loading="lazy" className="aspect-video w-full rounded-lg object-cover" />
          </div>
        )}

        <div className="mt-2 flex flex-wrap gap-1">
          {issue.is_overdue && (
            <span className={cn(chip, 'border-warning/40 bg-warning/10 font-medium text-amber-800 dark:bg-warning/10 dark:text-warning-foreground')}>
              <ClockAlertIcon className="size-3" aria-hidden="true" />
              Overdue
            </span>
          )}
          <span className={chip}>
            <span className={cn('size-1.5 rounded-full', status.dot)} aria-hidden="true" />
            {status.label}
            {issue.department && issue.status !== 'open' && <span className="text-muted-foreground">· {issue.department}</span>}
          </span>
          <span className={chip}>
            <span className={cn('size-1.5 rounded-full', categoryTone(issue.category_id))} aria-hidden="true" />
            {issue.category}
          </span>
          {issue.comments > 0 && (
            <span className={cn(chip, 'text-muted-foreground')}>
              <MessageSquareIcon className="size-3" aria-hidden="true" />
              {issue.comments}
            </span>
          )}
        </div>
      </div>
    </article>
  )
}
