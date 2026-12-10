// The comments on an issue page: one flat list, oldest first, so it reads as a timeline of
// updates. Each row shows who is talking (avatar, name, Admin/Reporter tags) and when.
import { AuthorAvatar } from '@/features/feed/IssuePost'
import { timeAgo } from '@/lib/format'

function Comment({ comment }) {
  return (
    <li className="flex gap-2.5 px-3">
      <AuthorAvatar name={comment.author} className="size-8" />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
          <span className="truncate font-semibold text-foreground text-sm">{comment.author ?? 'Anonymous reporter'}</span>
          {comment.is_admin && <span className="rounded-full bg-brand/16 px-1.5 font-medium text-brand-ink">Admin</span>}
          {comment.is_reporter && <span className="rounded-full border px-1.5 text-muted-foreground">Reporter</span>}
          {comment.mine && <span className="text-muted-foreground">(you)</span>}
          <span aria-hidden="true" className="text-muted-foreground">
            •
          </span>
          <time className="text-muted-foreground tabular-nums" dateTime={comment.created_at}>
            {timeAgo(comment.created_at)}
          </time>
        </div>
        <p className="mt-0.5 max-w-[75ch] text-pretty leading-6 [overflow-wrap:anywhere] whitespace-pre-line">{comment.body}</p>
      </div>
    </li>
  )
}

export function Comments({ comments }) {
  return (
    <section aria-labelledby="comments-heading" id="comments">
      <div className="relative mt-6 mb-3 flex items-center px-3">
        <h3 id="comments-heading" className="pe-2 text-muted-foreground text-xs tabular-nums">
          {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
        </h3>
        <span aria-hidden="true" className="h-px flex-1 bg-border" />
      </div>
      {comments.length === 0 ? (
        <p className="px-3 pb-2 text-muted-foreground text-xs">No comments yet. Add an update if you've seen this issue too.</p>
      ) : (
        <ul aria-label="Comments" className="flex flex-col gap-4">
          {comments.map((c) => (
            <Comment key={c.id} comment={c} />
          ))}
        </ul>
      )}
    </section>
  )
}
