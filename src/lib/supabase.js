import { AuthClient } from '@supabase/auth-js'

// The frontend uses Supabase only for Google sign-in and photo uploads; all data goes through our
// Express API. So instead of the full supabase-js (database, realtime, functions: ~110 KB we never
// use) this loads only the sign-in client, and the storage client on first upload.
const URL_ = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

const auth = new AuthClient({
  url: `${URL_}/auth/v1`,
  headers: { Authorization: `Bearer ${KEY}`, apikey: KEY },
  storageKey: `sb-${new URL(URL_).hostname.split('.')[0]}-auth-token`, // same key supabase-js used: nobody is signed out
  autoRefreshToken: true,
  persistSession: true,
  detectSessionInUrl: true,
  flowType: 'pkce',
})

const storage = {
  from: (bucket) => ({
    async upload(...args) {
      const [{ StorageClient }, { data }] = await Promise.all([import('@supabase/storage-js'), auth.getSession()])
      const headers = { apikey: KEY, Authorization: `Bearer ${data.session?.access_token ?? KEY}` }
      return new StorageClient(`${URL_}/storage/v1`, headers).from(bucket).upload(...args)
    },
  }),
}

export const supabase = { auth, storage }
