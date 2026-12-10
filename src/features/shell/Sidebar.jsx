// Sidebar, after devl.dev "Team Chat" ChannelNav: workspace row, primary action, views,
// then collapsible sections. Channels become Buildings, DMs become Categories.
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { ChevronDownIcon, Eye, HashIcon, PlusIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthProvider'
import { categoryTone } from '@/features/feed/status'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { AccountMenu } from './AccountMenu'
import { ADMIN_NAV, NAV } from './nav'

const ease = [0.23, 1, 0.32, 1]
const row =
  'group/row relative flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring'

function NavPill() {
  return <motion.span className="absolute inset-0 rounded-lg bg-accent" layoutId="sidebar-pill" transition={{ duration: 0.2, ease }} />
}

function Row({ to, on, children, count, onNavigate }) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      aria-current={on ? 'page' : undefined}
      className={cn(row, on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}
    >
      {on ? <NavPill /> : <span className="absolute inset-0 rounded-lg transition-colors group-hover/row:bg-accent" />}
      {children}
      {count > 0 && <span className="relative text-muted-foreground text-xs tabular-nums">{count}</span>}
    </Link>
  )
}

function Section({ title, children }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="mt-4">
      <div className="flex h-7 items-center ps-1.5 pe-1">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex h-7 cursor-pointer items-center gap-1 rounded-md px-1 font-medium text-muted-foreground text-xs outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {title}
          <ChevronDownIcon className={cn('size-3 transition-transform duration-200 ease-out', !open && '-rotate-90')} aria-hidden="true" />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease }}
            className="-mx-1 flex flex-col gap-0.5 px-1"
          >
            {children}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

export function Sidebar({ onClose }) {
  const { profile } = useAuth()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const buildings = useApi('/lookups/locations').data ?? []
  const categories = useApi('/lookups/categories').data ?? []
  const counts = useApi('/issues/counts').data
  const filtered = params.has('building') || params.has('category')

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground">
          <Eye className="size-4" strokeWidth={2.25} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate font-medium">CampusCare</div>
          <div className="flex items-center gap-1 text-muted-foreground text-xs">
            <span className={cn('size-1.5 rounded-full', counts?.overdue ? 'bg-warning' : 'bg-success')} aria-hidden="true" />
            {counts ? `${counts.open} open${counts.overdue ? ` · ${counts.overdue} overdue` : ''}` : 'KLE Tech'}
          </div>
        </div>
        {onClose && (
          <Button aria-label="Close menu" onClick={onClose} size="icon-sm" variant="ghost">
            <XIcon />
          </Button>
        )}
      </div>

      <div className="px-2 pt-1 pb-1">
        <Button render={<Link to="/report" onClick={onClose} />} size="sm" className="w-full">
          <PlusIcon aria-hidden="true" />
          Report an issue
        </Button>
      </div>

      <nav aria-label="Campus" className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 [scrollbar-width:thin]">
        <LayoutGroup id="sidebar">
          <div className="mt-2 flex flex-col gap-0.5">
            {NAV.map(({ to, label, icon: Icon }) => (
              <Row key={to} to={to} on={pathname === to && !filtered} count={to === '/' ? counts?.open : 0} onNavigate={onClose}>
                <Icon className="relative size-4 shrink-0" aria-hidden="true" />
                <span className="relative flex-1 font-medium">{label}</span>
              </Row>
            ))}
            {profile.role === 'admin' &&
              ADMIN_NAV.map(({ to, label, icon: Icon }) => (
                <Row key={to} to={to} on={pathname === to} onNavigate={onClose}>
                  <Icon className="relative size-4 shrink-0" aria-hidden="true" />
                  <span className="relative flex-1 font-medium">{label}</span>
                </Row>
              ))}
          </div>

          <Section title="Buildings">
            {buildings.map((b) => (
              <li key={b.id}>
                <Row
                  to={`/?building=${b.id}`}
                  on={pathname === '/' && params.get('building') === String(b.id)}
                  count={counts?.buildings[b.id]}
                  onNavigate={onClose}
                >
                  <HashIcon className="relative size-3.5 shrink-0 opacity-70" aria-hidden="true" />
                  <span className="relative min-w-0 flex-1 truncate font-medium">{b.name}</span>
                </Row>
              </li>
            ))}
          </Section>

          <Section title="Categories">
            {categories.map((c) => (
              <li key={c.id}>
                <Row
                  to={`/?category=${c.id}`}
                  on={pathname === '/' && params.get('category') === String(c.id)}
                  count={counts?.categories[c.id]}
                  onNavigate={onClose}
                >
                  <span className="relative flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
                    <span className={cn('size-2 rounded-full', categoryTone(c.id))} />
                  </span>
                  <span className="relative min-w-0 flex-1 truncate font-medium">{c.name}</span>
                </Row>
              </li>
            ))}
          </Section>
        </LayoutGroup>
      </nav>

      <div className="border-t p-2">
        <AccountMenu />
      </div>
    </div>
  )
}
