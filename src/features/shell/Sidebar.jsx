// Sidebar, after devl.dev "Inset Shell": workspace row, primary action, views, then collapsible
// sections (Buildings, Categories) and the account menu. `collapsed` folds it to a 56px icon rail:
// labels fade out, every row gets a tooltip and an aria-label instead.
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { ChevronDownIcon, HashIcon, PlusIcon, XIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipPopup, TooltipTrigger } from '@/components/ui/tooltip'
import { useAuth } from '@/features/auth/AuthProvider'
import { categoryTone } from '@/features/feed/status'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { AccountMenu } from './AccountMenu'
import { ADMIN_NAV, NAV } from './nav'
import { LogoMark } from '@/components/logo'

const spring = { type: 'spring', stiffness: 420, damping: 36 }
const row =
  'group/row relative flex h-8 w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-lg px-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring'

// Text that fades out (and leaves the accessibility tree) when the rail is collapsed.
function Label({ collapsed, className, children }) {
  return (
    <span
      aria-hidden={collapsed || undefined}
      className={cn('relative min-w-0 flex-1 truncate transition-[opacity,translate] duration-200', collapsed && 'pointer-events-none -translate-x-1 opacity-0', className)}
    >
      {children}
    </span>
  )
}

// On the rail every row is icon-only, so it carries its name as a tooltip.
function Tip({ collapsed, label, children }) {
  return (
    <Tooltip disabled={!collapsed}>
      <TooltipTrigger render={children} />
      <TooltipPopup side="right" sideOffset={10}>
        {label}
      </TooltipPopup>
    </Tooltip>
  )
}

function Row({ to, on, label, icon, count, collapsed, onNavigate, bold }) {
  return (
    <Tip collapsed={collapsed} label={label}>
      <Link
        to={to}
        onClick={onNavigate}
        aria-current={on ? 'page' : undefined}
        aria-label={collapsed ? label : undefined}
        className={cn(row, on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}
      >
        {on ? (
          <motion.span
            className="absolute inset-0 rounded-lg bg-background shadow-xs/5 ring-1 ring-border dark:bg-accent dark:ring-0"
            layoutId="sidebar-pill"
            transition={spring}
          />
        ) : (
          <span className="absolute inset-0 rounded-lg transition-colors group-hover/row:bg-accent" />
        )}
        {icon}
        <Label collapsed={collapsed} className={bold && 'font-medium'}>
          {label}
        </Label>
        {count > 0 && (
          <span className={cn('relative text-muted-foreground text-xs tabular-nums transition-opacity', collapsed && 'opacity-0')}>{count}</span>
        )}
      </Link>
    </Tip>
  )
}

function Section({ title, collapsed, children }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="mt-5">
      <div className="relative flex h-7 items-center px-3">
        <button
          type="button"
          aria-expanded={open}
          tabIndex={collapsed ? -1 : 0}
          onClick={() => setOpen((o) => !o)}
          className={cn(
            'flex cursor-pointer items-center gap-1 rounded font-medium text-muted-foreground text-xs outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
            collapsed && 'pointer-events-none opacity-0',
          )}
        >
          {title}
          <ChevronDownIcon className={cn('size-3 transition-transform duration-200', !open && '-rotate-90')} aria-hidden="true" />
        </button>
        {collapsed && <span aria-hidden="true" className="absolute left-4 h-px w-6 bg-border" />}
      </div>
      <AnimatePresence initial={false}>
        {(open || collapsed) && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={spring}
            className="flex flex-col gap-0.5 overflow-hidden"
          >
            {children}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

export function Sidebar({ collapsed = false, onClose }) {
  const { profile } = useAuth()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  // Fresh on every page change: a new report changes the counts, an admin may add a building.
  const locations = useApi('/lookups/locations', { keep: true })
  const kinds = useApi('/lookups/categories', { keep: true })
  const tally = useApi('/issues/counts', { keep: true })
  const { reload: reloadLocations } = locations
  const { reload: reloadKinds } = kinds
  const { reload: reloadTally } = tally
  const [seen, setSeen] = useState(pathname)
  useEffect(() => {
    if (pathname === seen) return
    setSeen(pathname)
    reloadLocations()
    reloadKinds()
    reloadTally()
  }, [pathname, seen, reloadLocations, reloadKinds, reloadTally])
  // An admin changed a building or category on the Places page: show it now, not on the next page.
  useEffect(() => {
    const refresh = () => (reloadLocations(), reloadKinds())
    window.addEventListener('cc:places-changed', refresh)
    return () => window.removeEventListener('cc:places-changed', refresh)
  }, [reloadLocations, reloadKinds])
  const buildings = locations.data ?? []
  const categories = kinds.data ?? []
  const counts = tally.data
  const filtered = params.has('building') || params.has('category')
  // Admins see every issue in the feed and queue, so My issues is a student-only view.
  const views = profile.role === 'admin' ? [...NAV.filter((v) => v.to !== '/my-issues'), ...ADMIN_NAV] : NAV

  return (
    <LayoutGroup id="sidebar">
      <div className="flex h-full min-h-0 flex-col whitespace-nowrap">
        <div className="flex items-center gap-1 p-2">
          <div className="flex h-11 min-w-0 flex-1 items-center gap-2.5 overflow-hidden px-1.5">
            <LogoMark className="size-7" />
            <span className={cn('flex min-w-0 flex-1 flex-col transition-opacity duration-200', collapsed && 'opacity-0')}>
              <span className="truncate font-semibold lowercase leading-tight tracking-tight">CampusCare</span>
              <span className="flex items-center gap-1 truncate text-muted-foreground text-xs leading-tight">
                <span className={cn('size-1.5 shrink-0 rounded-full', counts?.overdue ? 'bg-warning' : 'bg-success')} aria-hidden="true" />
                {counts ? `${counts.open} open${counts.overdue ? ` · ${counts.overdue} overdue` : ''}` : 'KLE Tech'}
              </span>
            </span>
          </div>
          {onClose && (
            <Button aria-label="Close menu" onClick={onClose} size="icon-sm" variant="ghost">
              <XIcon />
            </Button>
          )}
        </div>

        <div className="px-2 pb-2">
          <Tip collapsed={collapsed} label="Report an issue">
            <Link
              to="/report"
              onClick={onClose}
              aria-label={collapsed ? 'Report an issue' : undefined}
              className={cn(
                'flex h-9 shrink-0 cursor-pointer items-center gap-2.5 rounded-full border bg-background font-medium text-foreground shadow-xs/5 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring dark:bg-input/32 dark:hover:bg-accent',
                collapsed ? 'ms-0.5 size-9 justify-center' : 'w-full px-3',
              )}
            >
              <PlusIcon className="size-4 shrink-0" aria-hidden="true" />
              {!collapsed && 'Report an issue'}
            </Link>
          </Tip>
        </div>

        <nav aria-label="Campus" className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-3">
          <div className="flex flex-col gap-0.5">
            {views.map(({ to, label, icon: Icon }) => (
              <Row
                key={to}
                to={to}
                label={label}
                bold
                collapsed={collapsed}
                on={pathname === to && !filtered}
                count={to === '/' ? counts?.open : 0}
                onNavigate={onClose}
                icon={<Icon className="relative size-4 shrink-0" aria-hidden="true" />}
              />
            ))}
          </div>

          <Section title="Buildings" collapsed={collapsed}>
            {buildings.map((b) => (
              <li key={b.id}>
                <Row
                  to={`/?building=${b.id}`}
                  label={b.name}
                  collapsed={collapsed}
                  on={pathname === '/' && params.get('building') === String(b.id)}
                  count={counts?.buildings[b.id]}
                  onNavigate={onClose}
                  icon={<HashIcon className="relative size-4 shrink-0 opacity-70" aria-hidden="true" />}
                />
              </li>
            ))}
          </Section>

          <Section title="Categories" collapsed={collapsed}>
            {categories.map((c) => (
              <li key={c.id}>
                <Row
                  to={`/?category=${c.id}`}
                  label={c.name}
                  collapsed={collapsed}
                  on={pathname === '/' && params.get('category') === String(c.id)}
                  count={counts?.categories[c.id]}
                  onNavigate={onClose}
                  icon={
                    <span className="relative flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
                      <span className={cn('size-2 rounded-full', categoryTone(c.id, c.color))} />
                    </span>
                  }
                />
              </li>
            ))}
          </Section>
        </nav>

        <div className="p-2">
          <AccountMenu collapsed={collapsed} />
        </div>
      </div>
    </LayoutGroup>
  )
}
