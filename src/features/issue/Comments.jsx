// The comment thread on an issue page, in the style of Reddit: avatar, name • time, the comment,
// an action row; replies indented under their comment with a thread line; a thread folds away.
// Replies are one level deep (the server files a reply-to-a-reply under the same comment), so
// threads stay readable on a phone.
import { MinusIcon, PlusIcon, ReplyIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { AuthorAvatar } from '@/features/feed/IssuePost'
import { timeAgo } from '@/lib/format'
import { cn } from '@/lib/utils'

const SHOWN_REPLIES = 3 // more than this: "Show N more replies"
const action =
  'flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2 text-muted-foreground text-xs outline-none transition-[color,background-color,scale] duration-150 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]'

const nameOf = (c) => c.author ?? 'Anonymous reporter'

function Header({ comment, extra }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
      <span className="truncate font-semibold text-foreground text-sm">{nameOf(comment)}</span>
      {comment.is_admin && <span className="rounded-full bg-brand/16 px-1.5 font-medium text-brand-ink">Admin</span>}
      {comment.is_reporter && <span className="rounded-full border px-1.5 text-muted-foreground">Reporter</span>}
      {comment.mine && <span className="text-muted-foreground">(you)</span>}
      <span aria-hidden="true" className="text-muted-foreground">
        •
      </span>
      <time className="text-muted-foreground tabular-nums" dateTime={comment.created_at}>
        {timeAgo(comment.created_at)}
      </time>
      {extra}
    </div>
  )
}

function ReplyBox({ to, onSend, onCancel }) {
  // Answering a reply: start with @name so it's clear who is being answered.
  const [text, setText] = useState(to.parent_id && to.author ? `@${to.author} ` : '')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const canSend = text.trim().length > 0 && !sending

  async function send() {
    if (!canSend) return
    setSending(true)
    setError(null)
    try {
      await onSend(text.trim())
    } catch (err) {
      setError(err.message)
      setSending(false)
    }
  }

  return (
    <div className="mt-1.5 rounded-xl border bg-card shadow-xs/5 focus-within:border-ring/60 focus-within:ring-3 focus-within:ring-ring/16">
      <textarea
        autoFocus
        rows={2}
        maxLength={1000}
        value={text}
        aria-label={`Reply to ${nameOf(to)}`}
        placeholder={`Reply to ${nameOf(to)}`}
        onChange={(e) => setText(e.target.value)}
        onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            send()
          }
          if (e.key === 'Escape') onCancel()
        }}
        className="block max-h-40 w-full resize-none bg-transparent px-3 pt-2.5 pb-1 text-sm leading-6 outline-none [field-sizing:content] placeholder:text-muted-foreground/70"
      />
      <div className="flex items-center justify-end gap-2 px-2 pb-2">
        {error && <span className="me-auto ps-1 text-destructive-foreground text-xs">{error}</span>}
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" disabled={!canSend} loading={sending} onClick={send}>
          Reply
        </Button>
      </div>
    </div>
  )
}

// One comment: gutter (avatar, and the thread line when it has replies) + content.
function Row({ comment, small, line, collapsed, onToggle, replyCount, replying, onReply, onSend, onCancel }) {
  return (
    <div className="flex gap-2.5">
      <div className={cn('flex shrink-0 flex-col items-center', small ? 'w-6' : 'w-8')}>
        <AuthorAvatar name={comment.author} className={small ? 'size-6 text-[10px]' : 'size-8'} />
        {line && <span aria-hidden="true" className="mt-1 w-px flex-1 bg-border" />}
      </div>
      <div className={cn('min-w-0 flex-1', !collapsed && 'pb-1')}>
        <Header
          comment={comment}
          extra={
            collapsed && (
              <span className="text-muted-foreground">
                • {replyCount} {replyCount === 1 ? 'reply' : 'replies'} hidden
              </span>
            )
          }
        />
        {!collapsed && (
          <>
            <p className="mt-0.5 max-w-[75ch] text-pretty leading-6 [overflow-wrap:anywhere] whitespace-pre-line">{comment.body}</p>
            <div className="-ms-2 mt-0.5 flex items-center gap-1">
              {onToggle && (
                <button type="button" onClick={onToggle} aria-expanded aria-label={`Collapse thread from ${nameOf(comment)}`} className={action}>
                  <MinusIcon className="size-3.5" aria-hidden="true" />
                </button>
              )}
              <button type="button" onClick={onReply} aria-label={`Reply to ${nameOf(comment)}`} className={action}>
                <ReplyIcon className="size-4" aria-hidden="true" />
                Reply
              </button>
            </div>
            {replying && <ReplyBox to={comment} onSend={onSend} onCancel={onCancel} />}
          </>
        )}
        {collapsed && (
          <button type="button" onClick={onToggle} aria-expanded={false} aria-label={`Show thread from ${nameOf(comment)}`} className={cn(action, '-ms-2 mt-0.5')}>
            <PlusIcon className="size-3.5" aria-hidden="true" />
            Show {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
          </button>
        )}
      </div>
    </div>
  )
}

function Thread({ comment, replies, replyingTo, setReplyingTo, onReply }) {
  const [collapsed, setCollapsed] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const visible = showAll ? replies : replies.slice(0, SHOWN_REPLIES)
  const hidden = replies.length - visible.length
  const open = !collapsed && replies.length > 0
  const rowProps = (c) => ({
    replying: replyingTo === c.id,
    onReply: () => setReplyingTo(c.id),
    onCancel: () => setReplyingTo(null),
    onSend: (body) => onReply(body, c.id),
  })

  return (
    <li className="px-3">
      <Row
        comment={comment}
        line={open}
        collapsed={collapsed}
        replyCount={replies.length}
        onToggle={replies.length > 0 ? () => setCollapsed((v) => !v) : undefined}
        {...rowProps(comment)}
      />
      {open && (
        // Replies sit right of the thread line, each joined to it by a curved elbow.
        <ul aria-label={`Replies to ${nameOf(comment)}`} className="ps-[42px]">
          {visible.map((r, i) => {
            const last = i === visible.length - 1 && hidden === 0
            return (
              <li key={r.id} className="relative pt-2">
                {!last && <span aria-hidden="true" className="absolute top-0 bottom-0 -left-[26.5px] w-px bg-border" />}
                <span aria-hidden="true" className="absolute top-0 -left-[26.5px] h-5 w-[22px] rounded-bl-xl border-b border-l" />
                <Row comment={r} small {...rowProps(r)} />
              </li>
            )
          })}
          {hidden > 0 && (
            <li className="relative pt-1">
              <span aria-hidden="true" className="absolute top-0 -left-[26.5px] h-5 w-[22px] rounded-bl-xl border-b border-l" />
              <button type="button" onClick={() => setShowAll(true)} className={cn(action, '-ms-2 text-info-foreground')}>
                <PlusIcon className="size-3.5" aria-hidden="true" />
                {hidden} more {hidden === 1 ? 'reply' : 'replies'}
              </button>
            </li>
          )}
        </ul>
      )}
    </li>
  )
}

export function Comments({ comments, onReply }) {
  const [replyingTo, setReplyingTo] = useState(null)
  const tops = comments.filter((c) => !c.parent_id)
  const repliesOf = (id) => comments.filter((c) => c.parent_id === id)

  async function reply(body, parentId) {
    await onReply(body, parentId)
    setReplyingTo(null)
  }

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
          {tops.map((c) => (
            <Thread key={c.id} comment={c} replies={repliesOf(c.id)} replyingTo={replyingTo} setReplyingTo={setReplyingTo} onReply={reply} />
          ))}
        </ul>
      )}
    </section>
  )
}
