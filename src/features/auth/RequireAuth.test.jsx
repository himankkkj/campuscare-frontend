import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { useAuth } from './AuthProvider'
import { RequireAuth } from './RequireAuth'

vi.mock('./AuthProvider', () => ({ useAuth: vi.fn() }))

const session = { user: { id: 'u1' } }

function renderAt(path) {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <p>Login page</p> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/', element: <p>Home page</p> },
          { element: <RequireAuth role="admin" />, children: [{ path: '/admin', element: <p>Admin page</p> }] },
        ],
      },
    ],
    { initialEntries: [path] },
  )
  return render(<RouterProvider router={router} />)
}

describe('RequireAuth', () => {
  afterEach(() => vi.clearAllMocks())

  test('shows a spinner while the session is loading', () => {
    useAuth.mockReturnValue({ loading: true })
    const { container } = renderAt('/')
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()
    expect(screen.queryByText('Home page')).not.toBeInTheDocument()
  })

  test('remembers the full address (a sticker link) for after Google sign-in', () => {
    useAuth.mockReturnValue({ loading: false, session: null })
    renderAt('/?spot=11')
    expect(screen.getByText('Login page')).toBeInTheDocument()
    expect(sessionStorage.getItem('cc:return')).toBe('/?spot=11')
    sessionStorage.clear()
  })

  test('sends signed-out visitors to the login page', () => {
    useAuth.mockReturnValue({ loading: false, session: null })
    renderAt('/')
    expect(screen.getByText('Login page')).toBeInTheDocument()
  })

  test('lets a signed-in student see the home page', () => {
    useAuth.mockReturnValue({ loading: false, session, profile: { role: 'student' } })
    renderAt('/')
    expect(screen.getByText('Home page')).toBeInTheDocument()
  })

  test('sends a student who opens /admin back to the home page', () => {
    useAuth.mockReturnValue({ loading: false, session, profile: { role: 'student' } })
    renderAt('/admin')
    expect(screen.getByText('Home page')).toBeInTheDocument()
    expect(screen.queryByText('Admin page')).not.toBeInTheDocument()
  })

  test('lets an admin open /admin', () => {
    useAuth.mockReturnValue({ loading: false, session, profile: { role: 'admin' } })
    renderAt('/admin')
    expect(screen.getByText('Admin page')).toBeInTheDocument()
  })

  test('shows the error and a sign-out button if the profile cannot load', async () => {
    const signOut = vi.fn()
    useAuth.mockReturnValue({ loading: false, session, error: 'Account not found', signOut })
    renderAt('/')
    expect(screen.getByRole('alert')).toHaveTextContent('Account not found')
    await userEvent.click(screen.getByRole('button', { name: /sign out/i }))
    expect(signOut).toHaveBeenCalled()
  })
})
