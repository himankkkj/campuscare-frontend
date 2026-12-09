import { supabase } from './supabase'

// In development Vite proxies /api to the backend; in production set VITE_API_URL.
const BASE = (import.meta.env.VITE_API_URL ?? '') + '/api'

// fetch wrapper: adds the login token and turns error responses into thrown Errors.
export async function api(path, options = {}) {
  const { data: { session } } = await supabase.auth.getSession()
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(session && { Authorization: `Bearer ${session.access_token}` }),
      ...options.headers,
    },
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw Object.assign(new Error(body.error ?? `Request failed (${res.status})`), { status: res.status })
  }
  return body
}
