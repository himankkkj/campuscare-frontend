import { cn } from '@/lib/utils'

// The CampusCare mark: a C that wraps around a spot (the teal dot), the place that gets looked after.
// The ring follows the text colour, so it works on light and dark backgrounds.
export function LogoMark({ className, ...props }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn('size-6 shrink-0', className)} {...props}>
      <path d="M17.02 6.43A7.5 7.5 0 1 0 17.02 17.57" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="19.6" cy="12" r="2.1" className="fill-teal-500" />
    </svg>
  )
}

// Mark + lowercase wordmark, as in the brand board.
export function Logo({ className, markClassName }) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <LogoMark className={markClassName} />
      <span className="font-semibold lowercase tracking-tight">CampusCare</span>
    </span>
  )
}
