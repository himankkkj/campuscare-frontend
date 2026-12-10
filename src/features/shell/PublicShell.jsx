// Frame for pages anyone may open (the campus dashboard). Signed in: the normal app shell with
// the sidebar. Signed out: a light frame with the logo, theme, and a way to sign in.
import { Eye, LogInIcon } from 'lucide-react'
import { Link, Outlet } from 'react-router'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/features/auth/AuthProvider'
import { AppShell } from './AppShell'

export function PublicShell() {
  return (
    <div className="flex h-dvh flex-col bg-sidebar text-foreground text-sm">
      <header className="flex h-14 shrink-0 items-center gap-3 px-4">
        <Link to="/dashboard" className="flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex size-7 items-center justify-center rounded-lg bg-brand text-brand-foreground">
            <Eye className="size-4" strokeWidth={2.25} aria-hidden="true" />
          </span>
          <span className="font-medium">CampusCare</span>
        </Link>
        <span className="hidden text-muted-foreground text-xs sm:inline">KLE Tech, Hubballi</span>
        <div className="ms-auto flex items-center gap-2">
          <ThemeToggle />
          <Button render={<Link to="/login" />} size="sm">
            <LogInIcon aria-hidden="true" />
            Sign in to report
          </Button>
        </div>
      </header>
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background md:mx-2 md:mb-2 md:rounded-2xl md:border md:shadow-xs/5">
        <Outlet />
      </main>
    </div>
  )
}

// Route element: wait for the session, then pick the frame.
export function OpenFrame() {
  const { loading, session, profile } = useAuth()
  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center" aria-busy="true">
        <Spinner className="size-6" />
      </div>
    )
  }
  return session && profile ? <AppShell /> : <PublicShell />
}
