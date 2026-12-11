// Page pattern: Form (auth), laid out like devl.dev "Split Sign-up": one card, sign-in on the
// left, and on the right the story of what CampusCare does, so people know it before signing in.
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Eye } from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useAuth } from './AuthProvider'
import { HowItWorks } from './HowItWorks'

// Supabase sends OAuth errors back in the URL (query or hash). Turn them into plain
// recovery steps; keep the raw text only for "Copy error details".
function readOAuthError() {
  const params = new URLSearchParams(window.location.search + '&' + window.location.hash.slice(1))
  const code = params.get('error')
  const details = params.get('error_description')
  if (!code && !details) return null
  if (/database error saving new user/i.test(details ?? '')) {
    // Our trigger rejects accounts that are neither @kletech.ac.in nor invited admins.
    return {
      message:
        "That Google account can't use CampusCare. Students: sign in with your @kletech.ac.in account. Invited staff: use the exact email your invite was sent to, or ask whoever invited you to check the address.",
    }
  }
  if (code === 'access_denied') {
    return { message: 'Sign-in was cancelled before it finished. Sign in again when you are ready.' }
  }
  return { message: "Sign-in didn't finish, so you're not signed in yet. Try again, or copy the details for support.", details: details ?? code }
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

// Where to go after signing in: the page that sent them here. Only paths inside this app.
function returnTo(from) {
  const saved = from ?? sessionStorage.getItem('cc:return')
  sessionStorage.removeItem('cc:return')
  return saved?.startsWith('/') && !saved.startsWith('//') ? saved : '/'
}

export function LoginPage() {
  const { session, signIn } = useAuth()
  const location = useLocation()
  const [error, setError] = useState(readOAuthError)
  const [redirecting, setRedirecting] = useState(false)
  const [copied, setCopied] = useState(false)

  if (session) return <Navigate to={returnTo(location.state?.from)} replace />

  // An admin invite link (/login?invite): staff sign in with the Google account the invite was sent
  // to, which usually isn't a college account, so that's the main button here.
  const invited = new URLSearchParams(location.search).has('invite')

  async function handleSignIn(options) {
    setError(null)
    setRedirecting(true)
    const { error } = await signIn(options)
    if (error) {
      setError({ message: "Couldn't reach Google sign-in. Check your connection and sign in again.", details: error.message })
      setRedirecting(false)
    }
  }

  async function copyDetails() {
    await navigator.clipboard?.writeText(error.details)
    setCopied(true)
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-4 sm:p-8">
      <section className="grid w-full max-w-[1000px] overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-xs/5 md:grid-cols-[1fr_1.05fr]">
        {/* Sign in */}
        <div className="flex flex-col px-5 py-8 sm:px-10 sm:py-10">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-brand text-brand-foreground">
                <Eye className="size-4" strokeWidth={2.25} aria-hidden="true" />
              </span>
              <span className="font-semibold text-sm tracking-tight">CampusCare</span>
            </div>
            <ThemeToggle />
          </div>

          {/* Our form is one button, so it sits centred in the space the story side sets */}
          <div className="flex flex-1 flex-col justify-center pt-8 md:pb-8">
            <h1 className="text-balance font-heading font-semibold text-2xl tracking-tight">
              {invited ? "You're invited to manage CampusCare" : 'Sign in to CampusCare'}
            </h1>
            <p className="mt-1.5 text-pretty text-muted-foreground text-sm">
              {invited ? (
                <>
                  Sign in with the Google account <span className="font-medium text-foreground">your invite was sent to</span>. You'll be an admin
                  straight away: assign issues, mark them fixed and look after the campus board.
                </>
              ) : (
                <>
                  Use your <span className="font-medium text-foreground">@kletech.ac.in</span> Google account to report campus problems and track them
                  until they're fixed.
                </>
              )}
            </p>

            {error && (
              <Alert variant="error" className="mt-7">
                <AlertDescription className="flex flex-col items-start gap-2">
                  {error.message}
                  {error.details && (
                    <Button variant="outline" size="sm" onClick={copyDetails}>
                      {copied ? 'Copied' : 'Copy error details'}
                    </Button>
                  )}
                </AlertDescription>
              </Alert>
            )}
            <Button
              className={error ? 'mt-5 w-full' : 'mt-7 w-full'}
              size="lg"
              onClick={() => handleSignIn(invited ? { anyAccount: true } : undefined)}
              loading={redirecting}
            >
              <GoogleIcon />
              Sign in with Google
            </Button>
            {!invited && (
              <p className="mt-4 text-center text-muted-foreground text-sm">
                Staff or admin?{' '}
                <button
                  type="button"
                  onClick={() => handleSignIn({ anyAccount: true })}
                  disabled={redirecting}
                  className="relative cursor-pointer rounded font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-64 pointer-coarse:after:absolute pointer-coarse:after:-inset-y-3 pointer-coarse:after:inset-x-0"
                >
                  Sign in with another account
                </button>
              </p>
            )}
          </div>
        </div>

        {/* The story: what CampusCare does */}
        <aside className="relative isolate flex flex-col overflow-hidden border-t bg-muted/50 px-5 py-6 sm:px-10 md:border-t-0 md:border-l md:py-10">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(to_bottom,black,transparent_75%)]"
          />
          <div aria-hidden className="absolute -top-24 -right-24 -z-10 size-80 rounded-full bg-brand/15 blur-3xl dark:bg-brand/10" />
          <HowItWorks />
        </aside>
      </section>
    </main>
  )
}
