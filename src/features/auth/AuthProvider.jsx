import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { clearApiCache } from '@/lib/use-api'
import { supabase } from '@/lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = still checking
  const [me, setMe] = useState({ userId: null, profile: null, error: null })

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  // Load our own profile (role, batch, branch) once per signed-in user.
  const userId = session?.user.id
  useEffect(() => {
    clearApiCache() // new user (or signed out): drop the last person's remembered pages
    if (!userId) return
    let cancelled = false
    api('/auth/me')
      .then((profile) => !cancelled && setMe({ userId, profile, error: null }))
      .catch((e) => !cancelled && setMe({ userId, profile: null, error: e.message }))
    return () => { cancelled = true }
  }, [userId])

  // Ignore a profile that belongs to a previous user (e.g. right after switching accounts).
  const { profile, error } = me.userId === userId ? me : { profile: null, error: null }

  const value = {
    session,
    profile,
    error,
    loading: session === undefined || (session && !profile && !error),
    // Students: hd limits Google's account picker to college accounts.
    // Invited admins may use other accounts ({ anyAccount: true }). The database enforces both.
    signIn: ({ anyAccount = false } = {}) =>
      supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/login`,
          queryParams: anyAccount
            ? { prompt: 'select_account' }
            : { hd: 'kletech.ac.in', prompt: 'select_account' },
        },
      }),
    // 'local' clears this device first, so signing out works even offline; the server is still
    // asked to revoke the session. The default ('global') keeps you signed in if that call fails.
    signOut: () => supabase.auth.signOut({ scope: 'local' }),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
