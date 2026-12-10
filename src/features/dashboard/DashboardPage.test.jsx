import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAuth } from '@/features/auth/AuthProvider'
import { OpenFrame } from '@/features/shell/PublicShell'
import { api } from '@/lib/api'
import { DashboardPage } from './DashboardPage'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: vi.fn() }))

const monday = (n) => new Date(Date.UTC(2026, 9, 19 + 7 * n)).toISOString() // 8 Mondays from 19 Oct
const DASH = {
  totals: { open: 9, overdue: 2, unassigned: 3, fixed_30d: 14, median_fix_hours: 30 },
  departments: [
    { id: 1, name: 'Electrical Maintenance', open: 2, overdue: 0, fixed_30d: 6, median_fix_hours: 20, oldest_open_days: 3 },
    { id: 2, name: 'Plumbing', open: 4, overdue: 2, fixed_30d: 5, median_fix_hours: 96, oldest_open_days: 21 },
    { id: 3, name: 'IT Cell', open: 0, overdue: 0, fixed_30d: 0, median_fix_hours: null, oldest_open_days: null },
  ],
  weeks: Array.from({ length: 8 }, (_, i) => ({ week: monday(i), reported: i + 2, fixed: i })),
  buildings: [
    { id: 1, name: 'Main Building', open: 5 },
    { id: 2, name: 'CSE Block', open: 1 },
  ],
}

const renderDashboard = (element = <DashboardPage />) =>
  render(<RouterProvider router={createMemoryRouter([{ element, children: [{ path: '/dashboard', element: <DashboardPage /> }] }, { path: '/login', element: <p>Login page</p> }], { initialEntries: ['/dashboard'] })} />)

describe('DashboardPage', () => {
  beforeEach(() => {
    api.mockImplementation((path) => Promise.resolve(path === '/dashboard' ? structuredClone(DASH) : []))
  })
  afterEach(() => vi.clearAllMocks())

  test('headline tiles: open, overdue, typical fix time, fixed this month', async () => {
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <DashboardPage /> }])} />)
    expect(await screen.findByText('Open issues')).toBeInTheDocument()
    const tiles = screen.getByText('Open issues').closest('div').parentElement
    expect(tiles).toHaveTextContent('Open issues9 3 not assigned yet'.replace(' 3', '3'))
    expect(tiles).toHaveTextContent('Overdue2Open more than 14 days')
    expect(tiles).toHaveTextContent('Typical fix time30hMedian, last 90 days')
    expect(tiles).toHaveTextContent('Fixed14In the last 30 days')
  })

  test('departments are ranked slowest first, overdue marked, no fixes yet last', async () => {
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <DashboardPage /> }])} />)
    const list = await screen.findByRole('list', { name: 'Departments' })
    const rows = within(list).getAllByRole('listitem').map((li) => li.textContent)
    expect(rows).toEqual([
      expect.stringMatching(/^Plumbing4 open2 overdue4d to fix5 fixed in the last 30 days · oldest open issue 21 days$/),
      expect.stringMatching(/^Electrical Maintenance2 open20h to fix6 fixed in the last 30 days · oldest open issue 3 days$/),
      expect.stringMatching(/^IT Cell0 openNo fixes yet0 fixed in the last 30 days$/),
    ])
  })

  test('buildings with the most open issues, with the count beside each bar', async () => {
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <DashboardPage /> }])} />)
    const list = await screen.findByRole('list', { name: 'Buildings' })
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Main Building5', 'CSE Block1'])
  })

  test('the weekly chart reads out each week by keyboard, and has a table view', async () => {
    const user = userEvent.setup()
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <DashboardPage /> }])} />)
    const chart = await screen.findByRole('group', { name: /reported and fixed per week/ })
    chart.focus()
    expect(await screen.findByRole('status')).toHaveTextContent('Week of 7 Dec9 reported 7 fixed') // last week on focus
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('status')).toHaveTextContent('Week of 30 Nov8 reported 6 fixed')
    await user.click(screen.getByText('Show as table'))
    const table = screen.getByRole('table', { name: 'Issues reported and fixed per week' })
    expect(within(table).getAllByRole('row')).toHaveLength(9)
  })

  test('a failed load says so and Try again asks again', async () => {
    const user = userEvent.setup()
    api.mockImplementation(() => Promise.reject(new Error('offline'))) // a fresh failure per call
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <DashboardPage /> }])} />)
    expect(await screen.findByText(/Couldn't load the dashboard/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(api).toHaveBeenCalledTimes(2))
  })
})

describe('OpenFrame (who sees the dashboard how)', () => {
  beforeEach(() => {
    api.mockImplementation((path) => Promise.resolve(path === '/dashboard' ? structuredClone(DASH) : path === '/issues/counts' ? { open: 0, overdue: 0, buildings: {}, categories: {} } : []))
  })
  afterEach(() => vi.clearAllMocks())

  test('signed out: the public frame with a way to sign in', async () => {
    useAuth.mockReturnValue({ loading: false, session: null, profile: null })
    renderDashboard(<OpenFrame />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Campus dashboard' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in to report' })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('complementary', { name: 'Sidebar' })).not.toBeInTheDocument()
  })

  test('signed in: the normal app with the sidebar', async () => {
    useAuth.mockReturnValue({ loading: false, session: { user: { id: 'u1' } }, profile: { name: 'Asha', email: 'a@kletech.ac.in', role: 'student', student: null } })
    renderDashboard(<OpenFrame />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Campus dashboard' })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Sidebar' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Sign in to report' })).not.toBeInTheDocument()
  })

  test('while the session is being checked, a spinner', () => {
    useAuth.mockReturnValue({ loading: true })
    renderDashboard(<OpenFrame />)
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument()
  })
})
