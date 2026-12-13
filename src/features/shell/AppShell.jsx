// The frame every signed-in page lives in, after devl.dev "Inset Shell":
// a 248px sidebar that folds to a 56px icon rail, beside the page in a rounded inset panel.
// Phones: the sidebar opens as a floating drawer, and a bottom tab bar holds the main destinations.
import { MotionConfig, motion } from 'motion/react'
import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useNavigation } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Sheet, SheetPopup } from '@/components/ui/sheet'
import { TooltipProvider } from '@/components/ui/tooltip'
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
          'flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
          isActive ? 'font-medium text-foreground' : 'text-muted-foreground',
        )
      }
    >
      {/* Same height as the Report circle, so every label sits on one line */}
      <span className="flex size-9 items-center justify-center">
        <Icon className="size-6" aria-hidden="true" strokeWidth={1.75} />
      </span>
      {label}
    </NavLink>
  )
}

const KEY = 'campuscare:sidebar-collapsed'
const readCollapsed = () => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function AppShell() {
  const { profile } = useAuth()
  const isAdmin = profile.role === 'admin'
  const [drawer, setDrawer] = useState(false)
  const navigation = useNavigation()
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(KEY, c ? '0' : '1')
      } catch {}
      return !c
    })

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delay={400}>
        <div className="flex h-dvh overflow-hidden bg-sidebar text-foreground text-sm">
      <motion.aside
        aria-label="Sidebar"
        animate={{ width: collapsed ? 56 : 248 }}
        initial={false}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        className="hidden shrink-0 overflow-hidden md:block"
      >
        <Sidebar collapsed={collapsed} />
      </motion.aside>

      {/* Phones: the same sidebar as a floating drawer */}
      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetPopup
          side="left"
          showCloseButton={false}
          aria-label="Menu"
          className="m-2 h-[calc(100%-1rem)] w-[272px] max-w-[calc(100%-3rem)] overflow-hidden rounded-2xl border bg-sidebar text-foreground text-sm"
        >
          <Sidebar onClose={() => setDrawer(false)} />
        </SheetPopup>
      </Sheet>

      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-background pb-16 md:my-2 md:me-2 md:rounded-2xl md:border md:pb-0 md:shadow-xs/5">
        {/* While the next page's code downloads, the current page stays and this bar shows. */}
        {navigation.state === 'loading' && (
          <div role="progressbar" aria-label="Loading page" className="absolute inset-x-0 top-0 z-20 h-0.5 overflow-hidden">
            <div className="h-full w-1/3 animate-[route-progress_1s_ease-in-out_infinite] rounded-full bg-brand motion-reduce:w-full motion-reduce:animate-none" />
          </div>
        )}
        {profile.banned && (
          <div className="px-4 pt-3">
            <Alert variant="warning">
              <AlertDescription>
                Your account is suspended. You can still read everything, but you can't post, comment, vote, or flag. Contact an admin if you think this is a mistake.
              </AlertDescription>
            </Alert>
          </div>
        )}
        <Outlet context={{ openNav: () => setDrawer(true), collapsed, toggleCollapsed }} />
      </main>

      {/* Phones: bottom tab bar */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <TabLink {...NAV[0]} label={NAV[0].short} />
        {/* Admins work from the queue, so it takes My issues' spot (still in the menu). */}
        {isAdmin ? <TabLink {...ADMIN_NAV[0]} label={ADMIN_NAV[0].short} /> : <TabLink {...NAV[1]} />}
        {/* Report sits in the middle and stands out by its button; its label greys out like the rest
            unless you're on the Report page, so only one tab ever looks selected. */}
        <NavLink
          to="/report"
          className={({ isActive }) =>
            cn(
              'flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
              isActive ? 'font-medium text-foreground' : 'text-muted-foreground',
            )
          }
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-sm">
            <PlusIcon className="size-5" aria-hidden="true" strokeWidth={2.25} />
          </span>
          Report
        </NavLink>
        <TabLink {...NAV[2]} label={NAV[2].short} />
        {isAdmin && <TabLink {...ADMIN_NAV[1]} label={ADMIN_NAV[1].short} />}
      </nav>
        </div>
      </TooltipProvider>
    </MotionConfig>
  )
}
