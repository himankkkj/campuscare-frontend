// The frame every signed-in page lives in, after devl.dev "Team Chat":
// sidebar on bg-sidebar, the page in a rounded inset panel (my-2 me-2 rounded-2xl border).
// Phones: the sidebar opens as a floating drawer, and a bottom tab bar holds the main destinations.
import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { Sheet, SheetPopup } from '@/components/ui/sheet'
import { useAuth } from '@/features/auth/AuthProvider'
import { cn } from '@/lib/utils'
import { ADMIN_NAV, NAV } from './nav'
import { Sidebar } from './Sidebar'

function TabLink({ to, label, icon: Icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
          isActive ? 'font-medium text-foreground' : 'text-muted-foreground',
        )
      }
    >
      <Icon className="size-5" aria-hidden="true" />
      {label}
    </NavLink>
  )
}

export function AppShell() {
  const { profile } = useAuth()
  const [drawer, setDrawer] = useState(false)

  return (
    <div className="flex h-dvh overflow-hidden bg-sidebar text-foreground text-sm">
      <aside aria-label="Sidebar" className="hidden w-60 shrink-0 md:block">
        <Sidebar />
      </aside>

      {/* Phones: the same sidebar as a floating drawer */}
      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetPopup
          side="left"
          showCloseButton={false}
          aria-label="Menu"
          className="m-2 h-[calc(100%-1rem)] w-[264px] max-w-[calc(100%-3rem)] overflow-hidden rounded-2xl border bg-sidebar text-foreground text-sm"
        >
          <Sidebar onClose={() => setDrawer(false)} />
        </SheetPopup>
      </Sheet>

      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-background pb-16 md:my-2 md:me-2 md:rounded-2xl md:border md:pb-0 md:shadow-xs/5">
        <Outlet context={{ openNav: () => setDrawer(true) }} />
      </main>

      {/* Phones: bottom tab bar */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <TabLink {...NAV[0]} label={NAV[0].short} />
        <NavLink
          to="/report"
          className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 font-medium text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-brand text-brand-foreground">
            <PlusIcon className="size-4" aria-hidden="true" />
          </span>
          Report
        </NavLink>
        <TabLink {...NAV[1]} />
        <TabLink {...NAV[2]} label={NAV[2].short} />
        {profile.role === 'admin' && <TabLink {...ADMIN_NAV[0]} label={ADMIN_NAV[0].short} />}
      </nav>
    </div>
  )
}
