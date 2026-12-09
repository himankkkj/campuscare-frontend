import { useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Megaphone } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useAuth } from './AuthProvider'

// Supabase sends OAuth errors back in the URL (query or hash). The database
// trigger rejects non-college accounts with "Database error saving new user".
function readOAuthError() {
  const params = new URLSearchParams(window.location.search + '&' + window.location.hash.slice(1))
  const description = params.get('error_description')
  if (!description) return null
  if (/database error saving new user/i.test(description)) {
    return 'This account isn\'t allowed. Students must sign in with their @kletech.ac.in account; admins need an invite.'
  }
  return description
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3a7.2 7.2 0 0 1-10.7-3.8h-4v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z" />
    </svg>
  )
}

export function LoginPage() {
  const { session, signIn } = useAuth()
  const location = useLocation()
  const [error, setError] = useState(readOAuthError)
  const [redirecting, setRedirecting] = useState(false)

  if (session) return <Navigate to={location.state?.from ?? '/'} replace />

  async function handleSignIn(options) {
    setError(null)
    setRedirecting(true)
    const { error } = await signIn(options)
    if (error) {
      setError(error.message)
      setRedirecting(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-4 py-12">
      <div className="flex flex-col gap-3">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Megaphone className="size-5" aria-hidden="true" />
        </div>
        <h1 className="font-semibold text-2xl tracking-tight">Sign in to CampusCare</h1>
        <p className="text-muted-foreground">
          Report broken lights, leaks and dirty washrooms on campus, and follow them until they're fixed.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {error && (
          <Alert variant="error">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button size="xl" variant="outline" onClick={() => handleSignIn()} loading={redirecting}>
          <GoogleIcon />
          Continue with Google
        </Button>
        <p className="text-center text-muted-foreground text-sm">
          Use your college account ending in <span className="font-medium text-foreground">@kletech.ac.in</span>
        </p>
      </div>

      <Button
        variant="link"
        size="sm"
        className="self-center text-muted-foreground"
        onClick={() => handleSignIn({ anyAccount: true })}
        disabled={redirecting}
      >
        Admin? Sign in with another account
      </Button>
    </main>
  )
}
