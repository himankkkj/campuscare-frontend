// Photo picker after devl.dev "Upload Tray" (MIT): drop zone + a card per photo with a type
// badge, status and Retry. Progress shows the real stages (no simulated percentage), because
// Supabase uploads don't report progress.
import { CheckIcon, CloudUploadIcon, RotateCwIcon, XIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useId, useMemo, useRef, useState } from 'react'
import { MAX_PHOTO_INPUT } from '@/lib/image'
import { cn } from '@/lib/utils'
import { SkeletonSweepText } from '@/components/skeleton-sweep'

const formatBytes = (b) => (b < 1024 ** 2 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 ** 2).toFixed(1)} MB`)

const STAGE_TEXT = {
  compressing: 'Shrinking photo…',
  uploading: 'Uploading…',
  done: 'Uploaded',
  error: "Upload failed. Check your connection.",
}

// photo = { file, status: 'compressing' | 'uploading' | 'done' | 'error' } | null
export function PhotoTray({ photo, onPick, onRetry, onRemove, error }) {
  const [dragging, setDragging] = useState(false)
  const depth = useRef(0)
  const reduce = useReducedMotion()
  const inputId = useId()

  function take(files) {
    const file = files?.[0]
    if (file) onPick(file)
  }

  function onDrag(e, kind) {
    e.preventDefault()
    if (kind === 'enter') {
      depth.current += 1
      setDragging(true)
    } else if (kind === 'leave') {
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setDragging(false)
    } else if (kind === 'drop') {
      depth.current = 0
      setDragging(false)
      take(e.dataTransfer.files)
    }
  }

  return (
    <div className="grid gap-3">
      {!photo && (
        <label
          htmlFor={inputId}
          onDragEnter={(e) => onDrag(e, 'enter')}
          onDragLeave={(e) => onDrag(e, 'leave')}
          onDragOver={(e) => onDrag(e, 'over')}
          onDrop={(e) => onDrag(e, 'drop')}
          className={cn(
            'relative flex cursor-pointer flex-col items-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed bg-card px-6 py-7 text-center max-md:flex-row max-md:gap-3 max-md:px-4 max-md:py-3 max-md:text-left outline-none transition-[border-color,background-color] duration-200 has-focus-visible:ring-2 has-focus-visible:ring-ring',
            dragging ? 'border-primary bg-accent' : 'border-border hover:border-ring/60',
          )}
        >
          <motion.span
            animate={dragging && !reduce ? { y: [-2, -8, -2], scale: 1.08 } : { y: 0, scale: 1 }}
            transition={dragging ? { y: { repeat: Infinity, duration: 1.1, ease: 'easeInOut' } } : { type: 'spring', stiffness: 300, damping: 18 }}
            className={cn(
              'flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-200 [&_svg]:size-5',
              dragging ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
            )}
          >
            <CloudUploadIcon aria-hidden="true" />
          </motion.span>
          <span className="flex flex-col items-center gap-2 max-md:items-start max-md:gap-0.5">
          <span className="font-medium text-sm">
            {dragging ? 'Let go to add it' : (
              <>
                {/* Phones can't drag and drop: offer the camera instead */}
                <span className="pointer-coarse:hidden">
                  Drop a photo here or <span className="underline underline-offset-4">browse</span>
                </span>
                <span className="hidden pointer-coarse:inline">Take a photo or choose one</span>
              </>
            )}
          </span>
          <span className="text-muted-foreground text-xs">From your camera or gallery · up to {MAX_PHOTO_INPUT / 1024 ** 2} MB</span>
          </span>
          <input
            id={inputId}
            type="file"
            accept="image/*"
            aria-label="Photo"
            className="sr-only"
            onChange={(e) => {
              take(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
      )}

      {error && <p className="text-destructive-foreground text-xs">{error}</p>}

      <ul className="grid gap-2">
        <AnimatePresence initial={false}>
          {photo && <PhotoCard key={photo.file.name + photo.file.size} photo={photo} onRetry={onRetry} onRemove={onRemove} />}
        </AnimatePresence>
      </ul>
    </div>
  )
}

function PhotoCard({ photo, onRetry, onRemove }) {
  const reduce = useReducedMotion()
  const { file, status } = photo
  const preview = useMemo(() => URL.createObjectURL(file), [file])
  const busy = status === 'compressing' || status === 'uploading'

  return (
    <motion.li
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -24, rotate: -4, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, x: 24, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className={cn(
        'relative flex items-center gap-3 rounded-xl border bg-card p-3 shadow-xs/5 transition-colors',
        status === 'error' && 'border-destructive/40 bg-destructive/4',
      )}
    >
      <span className="relative flex size-12 shrink-0 overflow-hidden rounded-lg border bg-muted">
        <img src={preview} alt="" className="size-full object-cover" onLoad={() => URL.revokeObjectURL(preview)} />
        <span className="absolute bottom-0.5 left-0.5 rounded bg-blue-600 px-1 font-bold font-mono text-[10px] text-white leading-4">IMG</span>
      </span>
      <div className="grid min-w-0 flex-1 gap-1">
        <span className="truncate font-medium text-sm">{file.name}</span>
        <span className={cn('flex items-center gap-1.5 text-xs', status === 'error' ? 'text-destructive-foreground' : 'text-muted-foreground')} aria-live="polite">
          {busy ? <SkeletonSweepText>{STAGE_TEXT[status]}</SkeletonSweepText> : STAGE_TEXT[status]}
          {status === 'done' && <span className="tabular-nums">· {formatBytes(file.size)} original</span>}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {status === 'done' && (
          <span className="flex size-6 items-center justify-center rounded-full bg-success text-white [&_svg]:size-3.5" aria-hidden="true">
            <CheckIcon strokeWidth={3} />
          </span>
        )}
        {status === 'error' && (
          <button
            type="button"
            onClick={onRetry}
            aria-label={`Retry uploading ${file.name}`}
            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border bg-popover px-2.5 font-medium text-xs outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5"
          >
            <RotateCwIcon aria-hidden="true" />
            Retry
          </button>
        )}
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${file.name}`}
          className="relative flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:after:absolute pointer-coarse:after:size-11 [&_svg]:size-3.5"
        >
          <XIcon aria-hidden="true" />
        </button>
      </div>
    </motion.li>
  )
}
