import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api'
import { AppShell } from './AppShell'
import { PageHeader } from './PageHeader'

// A page that renders the real header, which carries the phone menu button.
const OpenMenu = () => <PageHeader title="Feed" />

vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: vi.fn() }))
vi.mock('@/lib/api', () => ({ api: vi.fn() }))

const student = {
  name: '01fe25bcs385',
  email: '01fe25bcs385@kletech.ac.in',
  role: 'student',
  student: { batch: '2025-2029', branch: 'Computer Science' },
}

const RESPONSES = {
  '/lookups/locations': [{ id: 2, name: 'CSE Block', spots: [] }, { id: 7, name: 'Boys Hostel', spots: [] }],
  '/lookups/categories': [{ id: 1, name: 'Electrical' }, { id: 2, name: 'Water & Plumbing' }],
  '/issues/counts': { open: 5, overdue: 1, buildings: { 2: 3 }, categories: { 1: 4 } },
}

function renderShell(profile, path = '/') {
  const signOut = vi.fn()
  useAuth.mockReturnValue({ profile, signOut })
  const router = createMemoryRouter(
    [{ element: <AppShell />, children: [{ path: '/', element: <p>Feed page</p> }, { path: '/report', element: <p>Report page</p> }] }],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return { signOut }
}

const sidebar = () => screen.getByRole('navigation', { name: 'Campus' })

describe('AppShell + Sidebar', () => {
  beforeEach(() => {
    api.mockImplementation((path) => Promise.resolve(RESPONSES[path]))
  })
  afterEach(() => vi.clearAllMocks())

  test('shows the page and the main destinations', () => {
    renderShell(student)
    expect(screen.getByText('Feed page')).toBeInTheDocument()
    for (const name of ['All issues', 'My issues', 'Campus dashboard']) {
      expect(within(sidebar()).getByRole('link', { name: new RegExp(name) })).toBeInTheDocument()
    }
  })

  test('lists buildings and categories from the database, with open counts', async () => {
    renderShell(student)
    expect(await within(sidebar()).findByRole('link', { name: /CSE Block\s*3/ })).toHaveAttribute('href', '/?building=2')
    expect(within(sidebar()).getByRole('link', { name: /Electrical\s*4/ })).toHaveAttribute('href', '/?category=1')
    expect(await screen.findByText('5 open · 1 overdue')).toBeInTheDocument()
  })

  test('counts refresh when you move to another page (a report you just posted shows up)', async () => {
    renderShell(student)
    expect(await screen.findByText('5 open · 1 overdue')).toBeInTheDocument()
    api.mockImplementation((path) => Promise.resolve(path === '/issues/counts' ? { ...RESPONSES[path], open: 6 } : RESPONSES[path]))
    await userEvent.click(within(sidebar().parentElement).getByRole('link', { name: 'Report an issue' }))
    expect(await screen.findByText('6 open · 1 overdue')).toBeInTheDocument()
  })

  test('phone tab bar: students get My issues, admins get Queue and People instead', () => {
    const tabs = () => within(screen.getByRole('navigation', { name: 'Primary' })).getAllByRole('link').map((l) => l.textContent)
    renderShell(student)
    expect(tabs()).toEqual(['Feed', 'My issues', 'Report', 'Dashboard'])
    document.body.innerHTML = ''
    renderShell({ ...student, role: 'admin', student: null })
    expect(tabs()).toEqual(['Feed', 'Queue', 'Report', 'Dashboard', 'People'])
  })

  test('students do not see admin links; admins do', () => {
    renderShell(student)
    expect(screen.queryByRole('link', { name: /Priority queue/ })).not.toBeInTheDocument()
    document.body.innerHTML = ''
    renderShell({ ...student, role: 'admin', student: null })
    expect(within(sidebar()).getByRole('link', { name: /Priority queue/ })).toBeInTheDocument()
    expect(within(sidebar()).queryByRole('link', { name: /My issues/ })).not.toBeInTheDocument()
  })

  test('Report an issue opens the report page', async () => {
    renderShell(student)
    await userEvent.click(within(sidebar().parentElement).getByRole('link', { name: 'Report an issue' }))
    expect(screen.getByText('Report page')).toBeInTheDocument()
  })

  test('the sidebar folds to an icon rail, rows keep their names, and the choice is remembered', async () => {
    const user = userEvent.setup()
    localStorage.removeItem('campuscare:sidebar-collapsed')
    const router = createMemoryRouter([{ element: <AppShell />, children: [{ path: '/', element: <OpenMenu /> }] }], { initialEntries: ['/'] })
    useAuth.mockReturnValue({ profile: student, signOut: vi.fn() })
    render(<RouterProvider router={router} />)
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('CampusCare')
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveAttribute('aria-expanded', 'false')
    expect(within(sidebar()).getByRole('link', { name: 'My issues' })).toHaveAttribute('aria-label', 'My issues')
    expect(localStorage.getItem('campuscare:sidebar-collapsed')).toBe('1')
    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    expect(localStorage.getItem('campuscare:sidebar-collapsed')).toBe('0')
  })

  test('on phones, the menu button opens the sidebar as a drawer, and it closes again', async () => {
    const user = userEvent.setup()
    const router = createMemoryRouter(
      [{ element: <AppShell />, children: [{ path: '/', element: <OpenMenu /> }] }],
      { initialEntries: ['/'] },
    )
    useAuth.mockReturnValue({ profile: student, signOut: vi.fn() })
    render(<RouterProvider router={router} />)
    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByRole('link', { name: /All issues/ })).toBeInTheDocument()
    await user.click(within(drawer).getByRole('button', { name: 'Close menu' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  test('account menu shows who is signed in and signs out', async () => {
    const { signOut } = renderShell(student)
    await userEvent.click(screen.getByRole('button', { name: /Account: 01fe25bcs385/ }))
    // The account button shows the same branch/batch line, so look inside the open menu only.
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByText('Computer Science · 2025-2029')).toBeInTheDocument()
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Sign out' }))
    expect(signOut).toHaveBeenCalled()
  })
})
