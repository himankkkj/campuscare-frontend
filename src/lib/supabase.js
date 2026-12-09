import { createClient } from '@supabase/supabase-js'

// The frontend uses Supabase only for Google sign-in. All data goes through our Express API.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  { auth: { flowType: 'pkce' } },
)
