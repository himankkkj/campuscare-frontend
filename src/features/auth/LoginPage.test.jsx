import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAuth } from './AuthProvider'
import { LoginPage } from './LoginPage'

vi.mock('./AuthProvider', () => ({ useAuth: vi.fn() }))

const signIn = vi.fn()

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('LoginPage', () => {
  beforeEach(() => {
    signIn.mockResolvedValue({ error: null })
    useAuth.mockReturnValue({ session: null, signIn })
  })
  afterEach(() => {
    vi.clearAllMocks()
    window.history.replaceState(null, '', '/')
  })

  test('shows the Google button and no error by default', () => {
    renderLogin()
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('student sign-in restricts Google to college accounts', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: /continue with google/i }))
    expect(signIn).toHaveBeenCalledWith(undefined)
  })

  test('admin sign-in allows any Google account', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: /admin\? sign in/i }))
    expect(signIn).toHaveBeenCalledWith({ anyAccount: true })
  })

  test('explains the rejection when a non-college account was refused', () => {
    window.history.replaceState(null, '', '/login?error=server_error&error_description=Database+error+saving+new+user')
    renderLogin()
    expect(screen.getByRole('alert')).toHaveTextContent(/@kletech\.ac\.in/)
  })

  test('shows other sign-in errors as Supabase reported them', () => {
    window.history.replaceState(null, '', '/login#error=access_denied&error_description=User+cancelled')
    renderLogin()
    expect(screen.getByRole('alert')).toHaveTextContent('User cancelled')
  })

  test('shows the error if starting sign-in fails', async () => {
    signIn.mockResolvedValue({ error: { message: 'Provider is not enabled' } })
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: /continue with google/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Provider is not enabled')
  })

  test('sends an already signed-in user to the home page', () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, signIn })
    renderLogin()
    expect(screen.getByText('Home page')).toBeInTheDocument()
  })
})
