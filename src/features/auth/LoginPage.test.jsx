import { render, screen, waitFor } from '@testing-library/react'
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
        <Route path="/report" element={<p>Report page</p>} />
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

  test('shows one titled task with the Google button and no error by default', () => {
    renderLogin()
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to CampusCare' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('student sign-in restricts Google to college accounts', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }))
    await waitFor(() => expect(signIn).toHaveBeenCalledWith(undefined))
  })

  test('admin sign-in allows any Google account', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: 'Sign in with another account' }))
    await waitFor(() => expect(signIn).toHaveBeenCalledWith({ anyAccount: true }))
  })

  test('explains the rejection when a non-college account was refused, with a next step', () => {
    window.history.replaceState(null, '', '/login?error=server_error&error_description=Database+error+saving+new+user')
    renderLogin()
    expect(screen.getByRole('alert')).toHaveTextContent(/Students: sign in with your @kletech\.ac\.in account\. Invited staff: use the exact email your invite was sent to/)
    expect(screen.queryByRole('button', { name: 'Copy error details' })).not.toBeInTheDocument()
  })

  test('treats a cancelled Google sign-in as cancelled, not as an error dump', () => {
    window.history.replaceState(null, '', '/login#error=access_denied&error_description=User+cancelled')
    renderLogin()
    expect(screen.getByRole('alert')).toHaveTextContent('Sign-in was cancelled')
    expect(screen.getByRole('alert')).not.toHaveTextContent('User cancelled')
  })

  test('hides technical errors behind Copy error details', async () => {
    window.history.replaceState(null, '', '/login?error=server_error&error_description=Unexpected+failure+42')
    renderLogin()
    expect(screen.getByRole('alert')).not.toHaveTextContent('Unexpected failure 42')
    expect(screen.getByRole('button', { name: 'Copy error details' })).toBeInTheDocument()
  })

  test('shows a recovery step if starting sign-in fails', async () => {
    signIn.mockResolvedValue({ error: { message: 'Provider is not enabled' } })
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't reach Google sign-in")
  })

  test('sends an already signed-in user to the home page', () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, signIn })
    renderLogin()
    expect(screen.getByText('Home page')).toBeInTheDocument()
  })

  test('back from Google, goes to the page they were trying to open (a sticker link), once', () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, signIn })
    sessionStorage.setItem('cc:return', '/report?spot=11')
    renderLogin()
    expect(screen.getByText('Report page')).toBeInTheDocument()
    expect(sessionStorage.getItem('cc:return')).toBeNull()
  })

  test('an admin invite link says so, and its main button lets them pick any Google account', async () => {
    useAuth.mockReturnValue({ session: null, signIn: signIn.mockResolvedValue({}) })
    render(
      <MemoryRouter initialEntries={['/login?invite']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: "You're invited to manage CampusCare" })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sign in with another account' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }))
    expect(signIn).toHaveBeenCalledWith({ anyAccount: true })
  })

  test('never follows a return address off this site', () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, signIn })
    sessionStorage.setItem('cc:return', '//evil.example/report')
    renderLogin()
    expect(screen.getByText('Home page')).toBeInTheDocument()
  })
})
