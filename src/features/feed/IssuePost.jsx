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

// ---- "Me too", after devl.dev "Like Burst": the arrow squeezes and pops full with a thin
// ring and a flick of sparks, the count rolls digit by digit like an odometer, and taking
// the vote back fades quietly. In the brand lime instead of a red heart.
const out = [0.22, 1, 0.36, 1]
const SPARKS = Array.from({ length: 8 }, (_, i) => i * 45)

function Burst() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <motion.span
        className="absolute inset-0 rounded-full border-[1.5px] border-brand-ink"
        initial={{ scale: 1, opacity: 0 }}
        animate={{ scale: 2.1, opacity: [0, 0.7, 0] }}
        transition={{ duration: 0.5, delay: 0.08, ease: out, opacity: { duration: 0.5, delay: 0.08, times: [0, 0.1, 1] } }}
      />
      {SPARKS.map((angle, i) => (
        <span key={angle} className="absolute top-1/2 left-1/2" style={{ transform: `rotate(${angle}deg)` }}>
          <motion.span
            className={cn('absolute -mt-0.5 -ml-px block w-0.5 rounded-full', i % 2 ? 'h-1 bg-amber-400 dark:bg-amber-300' : 'h-1.5 bg-brand-ink')}
            initial={{ y: -10, opacity: 0, scaleY: 1 }}
            animate={{ y: i % 2 ? -16 : -19, opacity: [0, 1, 0], scaleY: 0.3 }}
            transition={{ duration: 0.4, delay: 0.1, ease: out, opacity: { duration: 0.4, delay: 0.1, times: [0, 0.12, 1] } }}
          />
        </span>
      ))}
    </span>
  )
}

// One digit of the odometer. Higher places start a beat later, so 9 → 10 rolls in order.
function Digit({ char, up, place, reduce }) {
  return (
    <span className="relative inline-flex overflow-hidden">
      <AnimatePresence custom={up} initial={false} mode="popLayout">
        <motion.span
          key={char}
          custom={up}
          initial={reduce ? { opacity: 0 } : { y: up ? '100%' : '-100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit="exit"
          variants={{ exit: (rising) => (reduce ? { opacity: 0 } : { y: rising ? '-100%' : '100%', opacity: 0 }) }}
          transition={{ duration: 0.22, delay: reduce ? 0 : place * 0.035, ease: out }}
        >
          {char}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function RollingCount({ value, up, reduce }) {
  const chars = [...value.toLocaleString('en-IN')]
  return (
    <span className="inline-flex tabular-nums">
      {chars.map((char, i) => {
        const place = chars.length - 1 - i
        return <Digit key={place} char={char} place={place} up={up} reduce={reduce} />
      })}
    </span>
  )
}

export function VoteButton({ voted, upvotes, onVote, title }) {
  const reduce = useReducedMotion()
  const [bursts, setBursts] = useState(0)
  return (
    <button
      type="button"
      aria-pressed={voted}
      aria-label={`${voted ? 'Remove your vote from' : 'Me too: upvote'} "${title}", ${upvotes} ${upvotes === 1 ? 'vote' : 'votes'}`}
      onClick={() => {
        if (!voted && !reduce) setBursts((n) => n + 1)
        onVote()
      }}
      className={cn(
        'relative z-10 inline-flex h-8 cursor-pointer select-none items-center gap-1.5 rounded-full px-2 text-xs outline-none transition-[color,background-color,scale] duration-150 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96] [@media(hover:hover)]:hover:bg-brand/12 [@media(hover:hover)]:hover:text-brand-ink',
        voted && 'font-medium text-brand-ink',
      )}
    >
      <span className="relative grid size-[18px] place-items-center">
        <motion.span
          key={voted ? `on-${bursts}` : 'off'}
          className="grid place-items-center"
          animate={voted && !reduce && bursts ? { scale: [1, 0.74, 1.14, 1] } : { scale: 1 }}
          transition={voted ? { duration: 0.42, times: [0, 0.22, 0.62, 1], ease: ['easeOut', out, 'easeInOut'] } : { duration: 0.15 }}
        >
          <ArrowBigUpIcon className="size-[18px]" strokeWidth={2} aria-hidden="true" />
          <motion.span
            className="absolute inset-0 grid place-items-center text-brand-ink"
            initial={false}
            animate={voted ? { opacity: 1, scale: 1 } : { opacity: 0, scale: reduce ? 1 : 0.9 }}
            transition={voted ? { duration: 0.2, delay: reduce ? 0 : 0.08, ease: out } : { duration: 0.18, ease: 'easeOut' }}
          >
            <ArrowBigUpIcon className="size-[18px] fill-current" strokeWidth={2} aria-hidden="true" />
          </motion.span>
        </motion.span>
        {voted && bursts > 0 && !reduce && <Burst key={bursts} />}
      </span>
      <RollingCount value={upvotes} up={voted} reduce={reduce} />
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

// The newest comment under a post, so progress shows without opening it. "Admin" and
// "Reporter" are marked; the full thread is one tap away.
function LatestComment({ issue }) {
  const c = issue.latest_comment
  const more = (issue.comments ?? 1) - 1
  return (
    <Link
      to={`/issues/${issue.id}`}
      aria-label={`Latest comment on "${issue.title}": ${c.author ?? 'Anonymous reporter'}: ${c.body}`}
      className="relative z-10 mt-0.5 flex flex-col gap-0.5 rounded-xl bg-muted/50 px-3 py-2 text-xs outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate font-medium text-foreground">{c.author ?? 'Anonymous reporter'}</span>
        {c.is_admin && <span className="shrink-0 rounded-full bg-brand/16 px-1.5 font-medium text-brand-ink">Admin</span>}
        {c.is_reporter && <span className="shrink-0 rounded-full border px-1.5 text-muted-foreground">Reporter</span>}
        <span aria-hidden="true" className="text-muted-foreground">
          ·
        </span>
        <span className="shrink-0 text-muted-foreground tabular-nums">{timeAgo(c.created_at)}</span>
      </span>
      <span className="line-clamp-2 text-pretty text-muted-foreground leading-relaxed [overflow-wrap:anywhere]">{c.body}</span>
      {more > 0 && <span className="font-medium text-muted-foreground">View all {issue.comments} comments</span>}
    </Link>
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
            // Opens the issue with the comment box focused, ready to type.
            <Link
              to={`/issues/${issue.id}`}
              state={{ comment: true }}
              aria-label={`Comment on "${issue.title}", ${issue.comments ?? 0} ${issue.comments === 1 ? 'comment' : 'comments'}`}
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

        {!full && issue.latest_comment && <LatestComment issue={issue} />}
      </div>

      <Lightbox src={photoOpen ? issue.photo_url : null} alt={alt} onClose={closePhoto} />
    </article>
  )
}
