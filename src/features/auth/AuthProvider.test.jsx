import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { api } from '@/lib/api'
import { supabase } from '@/lib/supabase'
import { AuthProvider, useAuth } from './AuthProvider'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: vi.fn(), onAuthStateChange: vi.fn(), signInWithOAuth: vi.fn(), signOut: vi.fn() },
  },
}))

let emit // pushes an auth event, like Supabase does after sign-in or sign-out
function Probe() {
  const { loading, session, profile, error, signIn, signOut } = useAuth()
  return (
    <div>
      <p>{loading ? 'loading' : session ? `signed in: ${profile?.name ?? error}` : 'signed out'}</p>
      <button onClick={() => signIn()}>student</button>
      <button onClick={() => signIn({ anyAccount: true })}>admin</button>
      <button onClick={signOut}>out</button>
    </div>
  )
}
const renderAuth = () => render(<AuthProvider><Probe /></AuthProvider>)

describe('AuthProvider', () => {
  beforeEach(() => {
    supabase.auth.getSession.mockResolvedValue({ data: { session: null } })
    supabase.auth.onAuthStateChange.mockImplementation((cb) => {
      emit = cb
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    })
    supabase.auth.signInWithOAuth.mockResolvedValue({ error: null })
    api.mockResolvedValue({ id: 'u1', name: 'Asha', role: 'student' })
  })
  afterEach(() => vi.clearAllMocks())

  test('is loading until the session is known, then signed out', async () => {
    renderAuth()
    expect(screen.getByText('loading')).toBeInTheDocument()
    expect(await screen.findByText('signed out')).toBeInTheDocument()
  })

  test('with a session, loads our profile from /auth/me', async () => {
    supabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } })
    renderAuth()
    expect(await screen.findByText('signed in: Asha')).toBeInTheDocument()
    expect(api).toHaveBeenCalledWith('/auth/me')
  })

  test('a profile error is exposed instead of loading forever', async () => {
    supabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } })
    api.mockRejectedValue(new Error('Account not found'))
    renderAuth()
    expect(await screen.findByText('signed in: Account not found')).toBeInTheDocument()
  })

  test('signing in later (auth event) loads the profile; signing out clears it', async () => {
    renderAuth()
    await screen.findByText('signed out')
    act(() => emit('SIGNED_IN', { user: { id: 'u1' } }))
    expect(await screen.findByText('signed in: Asha')).toBeInTheDocument()
    act(() => emit('SIGNED_OUT', null))
    expect(await screen.findByText('signed out')).toBeInTheDocument()
  })

  test('student sign-in limits Google to the college domain; admin sign-in does not', async () => {
    const user = userEvent.setup()
    renderAuth()
    await screen.findByText('signed out')
    await user.click(screen.getByRole('button', { name: 'student' }))
    expect(supabase.auth.signInWithOAuth).toHaveBeenLastCalledWith(
      expect.objectContaining({ provider: 'google', options: expect.objectContaining({ queryParams: { hd: 'kletech.ac.in', prompt: 'select_account' } }) }),
    )
    await user.click(screen.getByRole('button', { name: 'admin' }))
    expect(supabase.auth.signInWithOAuth.mock.lastCall[0].options.queryParams).toEqual({ prompt: 'select_account' })
    await user.click(screen.getByRole('button', { name: 'out' }))
    // 'local': this device is signed out even if the network call to revoke the session fails.
    await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' }))
  })
})
