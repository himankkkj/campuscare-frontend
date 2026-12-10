import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from './AuthProvider'

// Route guard. <RequireAuth /> = any signed-in user; <RequireAuth role="admin" /> = admins only.
export function RequireAuth({ role }) {
  const { session, profile, loading, error, signOut } = useAuth()
  const location = useLocation()
  const outlet = useOutletContext()

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center" aria-busy="true">
        <Spinner className="size-6" />
      </div>
    )
  }
  if (!session) {
    // Kept in sessionStorage too: Google sign-in leaves the app and comes back to /login without router state.
    const from = location.pathname + location.search
    sessionStorage.setItem('cc:return', from)
    return <Navigate to="/login" replace state={{ from }} />
  }
  if (error) {
    return (
      <div className="mx-auto grid min-h-dvh max-w-sm place-content-center gap-4 px-4">
        <Alert variant="error">
          <AlertTitle>Couldn't load your account</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={signOut}>Sign out and try again</Button>
      </div>
    )
  }
  if (role && profile.role !== role) return <Navigate to="/" replace />
  // Pass the shell's context (menu, sidebar toggle) through to the page.
  return <Outlet context={outlet} />
}
