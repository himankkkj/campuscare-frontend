// What a page shows when it breaks or doesn't exist. Used as the router's errorElement
// (inside the app shell, so the sidebar stays usable, and once more at the top as a last resort).
import { HouseIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, isRouteErrorResponse, useLocation, useRouteError } from 'react-router'
import { NotFound, SomethingWentWrong } from '@/components/something-went-wrong'
import { Button } from '@/components/ui/button'

const BASE = (import.meta.env.VITE_API_URL ?? '') + '/api'

// Try again: is CampusCare reachable? Throws if not, so the button shakes.
async function reachable() {
  const res = await fetch(`${BASE}/health`, { cache: 'no-store' })
  if (!res.ok) throw new Error('still down')
}

export function RouteError() {
  const error = useRouteError()
  const { pathname, search } = useLocation()
  const [{ id, time }] = useState(() => ({ id: `err_${crypto.randomUUID().slice(0, 8)}`, time: new Date().toLocaleString() }))

  if (isRouteErrorResponse(error) && error.status === 404) return <PageNotFound />

  const details = {
    id,
    status: isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : (error?.name ?? 'Error'),
    request: pathname + search,
    time,
    stack: (error?.stack ?? String(error?.message ?? error)).split('\n').slice(0, 6).map((l) => l.trim()),
  }
  return (
    <div className="grid min-h-full place-items-center p-4">
      <SomethingWentWrong
        details={details}
        onRetry={reachable}
        onContinue={() => window.location.reload()} // a fresh load also picks up a newly deployed version
        onGoHome={() => window.location.assign('/')}
        onReport={() =>
          fetch(`${BASE}/client-errors`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, path: details.request, message: String(error?.message ?? error).slice(0, 500), stack: details.stack }),
          }).catch(() => {})
        }
      />
    </div>
  )
}

export function PageNotFound(props) {
  const { pathname } = useLocation()
  return (
    <div className="grid min-h-full place-items-center p-4">
      <NotFound
        path={pathname}
        actions={
          <>
            <Button render={<Link to="/" />}>
              <HouseIcon />
              All issues
            </Button>
            <Button variant="outline" render={<Link to="/report" />}>
              <PlusIcon />
              Report an issue
            </Button>
          </>
        }
        {...props}
      />
    </div>
  )
}
