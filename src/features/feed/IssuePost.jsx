// One issue, laid out like a post in devl.dev "Profile" (Twitter-like): avatar, name · time,
// the issue, a rounded photo that opens full screen, chips, then an action bar with
// comments, "Me too" (the upvote, Reddit's role) and share.
import { ArrowBigUpIcon, CheckIcon, ClockAlertIcon, MapPinIcon, MessageCircleIcon, ShareIcon, UserRoundIcon, XIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { floorLabel, initials, timeAgo } from '@/lib/format'
import { cn } from '@/lib/utils'
import { STATUS, categoryTone } from './status'

const ease = [0.23, 1, 0.32, 1]
const press = 'transition-[color,background-color,box-shadow,scale,opacity] duration-150 ease-out active:scale-[0.97]'
const chip = 'inline-flex h-6 items-center gap-1.5 rounded-full border bg-background px-2 text-xs dark:bg-input/32'

// Same person, same colour, everywhere.
const AVATARS = [
  'from-amber-300 to-orange-500',
  'from-rose-300 to-pink-500',
  'from-violet-400 to-indigo-500',
  'from-teal-300 to-emerald-500',
  'from-sky-300 to-blue-500',
  'from-fuchsia-300 to-purple-500',
  'from-emerald-300 to-teal-600',
]
const hue = (s) => AVATARS[[...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % AVATARS.length]

function AuthorAvatar({ name }) {
  return (
    <Avatar className="size-10 shrink-0">
      <AvatarFallback className={cn('font-semibold text-xs', name ? cn('bg-gradient-to-br text-white', hue(name)) : 'bg-muted text-muted-foreground')}>
        {name ? initials(name) : <UserRoundIcon className="size-4" aria-hidden="true" />}
      </AvatarFallback>
    </Avatar>
  )
}

// A number that rolls up or down when it changes, like the Profile's like count.
function Count({ value }) {
  const reduce = useReducedMotion()
  // Remember the last value to know which way to roll (React's "previous value" pattern).
  const [last, setLast] = useState(value)
  const [dir, setDir] = useState(1)
  if (value !== last) {
    setDir(value > last ? 1 : -1)
    setLast(value)
  }
  return (
    <span className="relative inline-flex h-4 min-w-[1ch] overflow-hidden tabular-nums">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={value}
          initial={reduce ? { opacity: 0 } : { y: dir * 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { y: dir * -12, opacity: 0 }}
          transition={{ duration: 0.18, ease }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

// "Me too": the upvote. Pops and rings when you add yours.
export function VoteButton({ voted, upvotes, onVote, title }) {
  const reduce = useReducedMotion()
  const [pop, setPop] = useState(0)
  return (
    <button
      type="button"
      aria-pressed={voted}
      aria-label={`${voted ? 'Remove your vote from' : 'Me too: upvote'} "${title}", ${upvotes} ${upvotes === 1 ? 'vote' : 'votes'}`}
      onClick={() => {
        if (!voted && !reduce) setPop((p) => p + 1)
        onVote()
      }}
      className={cn(
        'relative z-10 flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2 text-xs outline-none hover:bg-brand/12 hover:text-brand-ink focus-visible:ring-2 focus-visible:ring-ring',
        press,
        voted && 'font-medium text-brand-ink',
      )}
    >
      <span className="relative flex size-4 items-center justify-center">
        <motion.span key={pop} animate={pop ? { scale: [1, 1.3, 1] } : undefined} transition={{ duration: 0.32, times: [0, 0.4, 1], ease }}>
          <ArrowBigUpIcon className={cn('size-4 transition-[fill] duration-150', voted && 'fill-current')} aria-hidden="true" />
        </motion.span>
        {pop > 0 && (
          <motion.span
            key={`ring-${pop}`}
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-brand-ink"
            initial={{ scale: 0.6, opacity: 0.8 }}
            animate={{ scale: 1.9, opacity: 0 }}
            transition={{ duration: 0.4, ease }}
          />
        )}
      </span>
      <Count value={upvotes} />
      <span className="hidden sm:inline">Me too</span>
    </button>
  )
}

function ShareButton({ issue }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <button
      type="button"
      aria-label={copied ? 'Link copied' : `Copy link to "${issue.title}"`}
      onClick={() => {
        navigator.clipboard?.writeText(`${location.origin}/issues/${issue.id}`).catch(() => {})
        setCopied(true)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setCopied(false), 1600)
      }}
      className={cn(
        'relative z-10 flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2 text-xs outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4',
        press,
        copied && 'text-success-foreground',
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={copied ? 'done' : 'share'}
          className="flex"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.15, ease }}
        >
          {copied ? <CheckIcon aria-hidden="true" /> : <ShareIcon aria-hidden="true" />}
        </motion.span>
      </AnimatePresence>
      <span className="hidden sm:inline">{copied ? 'Copied' : 'Share'}</span>
    </button>
  )
}

// The photo, full screen. Escape or a click outside closes it.
function Lightbox({ src, alt, onClose }) {
  const close = useRef(null)
  useEffect(() => {
    if (!src) return
    close.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [src, onClose])
  return (
    <AnimatePresence>
      {src && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease }}
          onClick={onClose}
        >
          <button
            ref={close}
            type="button"
            aria-label="Close photo"
            onClick={onClose}
            className="absolute top-3 right-3 flex size-9 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
          >
            <XIcon className="size-4" />
          </button>
          <motion.img
            src={src}
            alt={alt}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.22, ease }}
            className="max-h-full max-w-full rounded-2xl object-contain"
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// full = detail page: no truncation, landmark shown, the title is a heading instead of a link.
export function IssuePost({ issue, onVote, full = false }) {
  const [photoOpen, setPhotoOpen] = useState(false)
  const closePhoto = useCallback(() => setPhotoOpen(false), [])
  const status = STATUS[issue.status] ?? STATUS.open
  const where = [issue.building, floorLabel(issue.floor), issue.spot, full && issue.landmark].filter(Boolean).join(' · ')
  const name = issue.author ?? 'Anonymous student'
  const alt = `Photo of: ${issue.title}`

  return (
    <article
      aria-label={issue.title}
      className={cn('relative flex gap-3 px-4 py-3.5', !full && 'transition-colors hover:bg-accent/30', issue.is_overdue && 'bg-warning/5')}
    >
      <AuthorAvatar name={issue.author} />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-medium">{name}</span>
          {issue.mine && <span className="shrink-0 text-muted-foreground">(you)</span>}
          <span aria-hidden="true" className="text-muted-foreground">
            ·
          </span>
          <time className="shrink-0 text-muted-foreground tabular-nums" dateTime={issue.created_at}>
            {timeAgo(issue.created_at)}
          </time>
          <span className="ms-auto shrink-0 font-mono text-muted-foreground text-xs">{issue.code}</span>
        </div>

        {full ? (
          <h2 className="text-pretty font-semibold text-lg leading-7 [overflow-wrap:anywhere]">{issue.title}</h2>
        ) : (
          <Link
            to={`/issues/${issue.id}`}
            className="text-pretty font-semibold leading-snug outline-none [overflow-wrap:anywhere] after:absolute after:inset-0 hover:underline focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          >
            {issue.title}
          </Link>
        )}
        {issue.description && (
          <p className={cn('text-pretty leading-relaxed [overflow-wrap:anywhere]', !full && 'line-clamp-3')}>{issue.description}</p>
        )}
        <p className="flex items-center gap-1.5 text-muted-foreground text-xs">
          <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{where}</span>
        </p>

        {issue.photo_url && (
          <button
            type="button"
            aria-label={`Open photo: ${issue.title}`}
            onClick={() => setPhotoOpen(true)}
            className="relative z-10 mt-1.5 block w-full cursor-zoom-in overflow-hidden rounded-2xl border outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img
              src={issue.photo_url}
              alt={alt}
              loading="lazy"
              className="aspect-[16/10] w-full object-cover transition-transform duration-300 ease-out [@media(hover:hover)]:hover:scale-[1.02]"
            />
          </button>
        )}

        <div className="mt-1 flex flex-wrap gap-1">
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
        </div>

        <div className="-ms-2 mt-0.5 flex items-center gap-6 text-muted-foreground">
          {!full && (
            <Link
              to={`/issues/${issue.id}`}
              aria-label={`${issue.comments ?? 0} comments on "${issue.title}"`}
              className={cn(
                'relative z-10 flex h-8 items-center gap-1.5 rounded-full px-2 text-xs outline-none hover:bg-info/10 hover:text-info-foreground focus-visible:ring-2 focus-visible:ring-ring',
                press,
              )}
            >
              <MessageCircleIcon className="size-4" aria-hidden="true" />
              <span className="tabular-nums">{issue.comments ?? 0}</span>
            </Link>
          )}
          <VoteButton voted={issue.voted} upvotes={issue.upvotes} onVote={onVote} title={issue.title} />
          <ShareButton issue={issue} />
        </div>
      </div>

      <Lightbox src={photoOpen ? issue.photo_url : null} alt={alt} onClose={closePhoto} />
    </article>
  )
}
