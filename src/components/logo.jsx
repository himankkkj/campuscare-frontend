import { cn } from '@/lib/utils'

// The CampusCare mark: a hand-cut campus building, looking up and smiling. Coral (the brand colour).
export function LogoMark({ className, ...props }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={cn('size-6 shrink-0', className)} {...props}>
      <path d="M13 41 L49 8 L88 36 L85 91 L15 93 Z" className="fill-brand stroke-brand" strokeWidth="5" strokeLinejoin="round" />
      <circle cx="37" cy="54" r="8.5" fill="#fff" />
      <circle cx="63" cy="52" r="8.5" fill="#fff" />
      <circle cx="40" cy="51" r="4" fill="#111" />
      <circle cx="66" cy="49" r="4" fill="#111" />
      <path d="M33 70 Q49 83 67 68" fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" />
    </svg>
  )
}

// Mark + heavy lowercase wordmark.
export function Logo({ className, markClassName }) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <LogoMark className={markClassName} />
      <span className="font-black lowercase tracking-tighter">CampusCare</span>
    </span>
  )
}
