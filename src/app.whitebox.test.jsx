// White-box tests for the wiring: the real App (auth + router + guards) starting signed out,
// every lazy route resolving to a page, and the small library branches (api base URL, theme
// and sidebar storage blocked, setData with a value).
import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react'

import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAuth } from '@/features/auth/AuthProvider'
import { AccountMenu } from '@/features/shell/AccountMenu'
import { AppShell } from '@/features/shell/AppShell'
import { ComingSoon } from '@/features/shell/ComingSoon'
import { api } from '@/lib/api'
import { readTheme } from '@/lib/theme'
import { useApi } from '@/lib/use-api'

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe() {} } } })),
      signOut: vi.fn(),
      signInWithOAuth: vi.fn(),
    },
  },
}))

describe('App and routes: white-box', () => {
  // App -> AuthProvider (no session) -> RequireAuth -> Navigate /login -> lazy LoginPage
  test('the real app, signed out, lands on the login page', async () => {
    const { default: App } = await import('./App')
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Sign in to CampusCare' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })

  // routes.jsx page(): every lazy route resolves to a component; "My issues" and the dashboard
  // get their props through a wrapper
  test('every route loads its page on demand', async () => {
    const { router } = await import('./routes')
    const pages = []
    const walk = (routes) => routes.forEach((r) => (r.path && r.path !== '*' && pages.push(r), r.children && walk(r.children)))
    walk(router.routes)
    expect(pages.map((r) => r.path)).toEqual(['/login', '/', '/my-issues', '/report', '/issues/:id', '/dashboard', '/admin', '/admin/people'])
    for (const r of pages) {
      // Pages the previous test already opened are loaded: the router keeps them as an element.
      if (r.lazy) expect(typeof (await r.lazy()).Component, r.path).toBe('function')
      else expect(r.element ?? r.Component, r.path).toBeTruthy()
    }
  })
})

describe('shell and library: white-box', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  // api.js: VITE_API_URL set (a deployed backend) is prefixed to /api
  test('the API base uses VITE_API_URL when it is set', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.campuscare.test')
    vi.resetModules()
    const { api: freshApi } = await vi.importActual('./lib/api') // this file mocks api; load the real one
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => [] })
    await freshApi('/lookups/categories')
    expect(fetch.mock.calls[0][0]).toBe('https://api.campuscare.test/api/lookups/categories')
  })

  // theme.js readTheme catch, AppShell readCollapsed catch: blocked storage (private mode)
  test('blocked storage falls back to the device theme and an open sidebar', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(readTheme()).toBe('system')
    render(
      <RouterProvider router={createMemoryRouter([{ element: <AppShell />, children: [{ path: '/', element: <p>page</p> }] }])} />,
    )
    expect(screen.getByRole('complementary', { name: 'Sidebar' })).toHaveStyle({ width: '248px' }) // open, not the rail
  })

  // use-api setData with a plain value (not a function)
  test('setData accepts a value as well as an updater', async () => {
    api.mockResolvedValue([1])
    const { result } = renderHook(() => useApi('/x'))
    await waitFor(() => expect(result.current.data).toEqual([1]))
    act(() => result.current.setData([9]))
    expect(result.current.data).toEqual([9])
  })

  // AccountMenu detail: a student without parsed roll-number info is just "Student"
  test('the account menu falls back to "Student" when the roll number cannot be read', async () => {
    useAuth.mockReturnValue({ profile: { name: 'Guest', email: 'g@kletech.ac.in', role: 'student', student: null }, signOut: vi.fn() })
    render(<AccountMenu />)
    expect(screen.getByRole('button', { name: 'Account: Guest' })).toHaveTextContent('Student')
  })

  test('the placeholder page names what is coming', () => {
    render(
      <RouterProvider router={createMemoryRouter([{ path: '/', element: <ComingSoon title="Campus dashboard" description="Fix times per department." /> }])} />,
    )
    expect(screen.getByText('Coming soon')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Campus dashboard' })).getByText('Fix times per department.')).toBeInTheDocument()
  })
})

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/features/auth/AuthProvider', async (orig) => ({ ...(await orig()), useAuth: vi.fn(() => ({ profile: { name: 'Asha', email: 'a@kletech.ac.in', role: 'student', student: null }, signOut: vi.fn() })) }))

beforeEach(() => {
  api.mockImplementation((path) => Promise.resolve(path === '/issues/counts' ? { open: 2, overdue: 0, buildings: {}, categories: {} } : []))
})
