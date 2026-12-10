import { ChevronRightIcon, MenuIcon, PanelLeftIcon } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipPopup, TooltipTrigger } from '@/components/ui/tooltip'
import { NotificationBell } from '@/features/notifications/NotificationBell'
import { cn } from '@/lib/utils'

// Content column every page sits in, after devl.dev "Inset Shell": centred, roomy on desktop.
export const PAGE = 'mx-auto flex w-full max-w-4xl flex-col px-4 py-6 md:px-8 md:py-8'

// Page header, after devl.dev "Inset Shell": menu (phones) or sidebar toggle, a divider, then
// breadcrumbs ending in the current page. Page actions sit on the right.
// `crumbs` are the parents, e.g. [{ label: 'All issues', to: '/' }]; CampusCare always leads.
export function PageHeader({ title, crumbs = [], children }) {
  const { openNav, collapsed, toggleCollapsed } = useOutletContext() ?? {}
  const trail = [{ label: 'CampusCare', to: '/' }, ...crumbs]
  return (
    <header className="flex h-13 shrink-0 items-center gap-2 border-b px-3 md:px-4">
      {openNav && (
        <Button aria-label="Open menu" className="md:hidden" onClick={openNav} size="icon-sm" variant="ghost">
          <MenuIcon />
        </Button>
      )}
      {toggleCollapsed && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                aria-expanded={!collapsed}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden md:inline-flex"
                onClick={toggleCollapsed}
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <PanelLeftIcon />
          </TooltipTrigger>
          <TooltipPopup>{collapsed ? 'Expand sidebar' : 'Collapse sidebar'}</TooltipPopup>
        </Tooltip>
      )}
      <span aria-hidden="true" className="h-4 w-px shrink-0 bg-border" />
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1.5">
          {trail.map((c) => (
            <li key={c.label} className="hidden min-w-0 items-center gap-1.5 text-muted-foreground sm:flex">
              {c.to ? (
                <Link to={c.to} className="truncate rounded outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                  {c.label}
                </Link>
              ) : (
                <span className="truncate">{c.label}</span>
              )}
              <ChevronRightIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground/60" />
            </li>
          ))}
          <li aria-current="page" className="min-w-0 truncate font-medium">
            {title}
          </li>
        </ol>
      </nav>
      {children}
      {openNav && <NotificationBell />}
    </header>
  )
}

// The page's own title block: optional icon tile, h1, one muted line, optional actions on the right.
export function PageTitle({ icon, title, intro, className, children }) {
  return (
    <div className={cn('flex flex-col', className)}>
      {icon && (
        <span className="mb-3 flex size-8 items-center justify-center rounded-lg border bg-card text-muted-foreground shadow-xs/5">{icon}</span>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-balance font-heading font-semibold text-xl tracking-tight">{title}</h1>
          {intro && <p className="mt-1 max-w-xl text-pretty text-muted-foreground">{intro}</p>}
        </div>
        {children}
      </div>
    </div>
  )
}
