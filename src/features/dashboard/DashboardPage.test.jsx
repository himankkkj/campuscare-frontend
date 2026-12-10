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

const monday = (n) => new Date(Date.UTC(2026, 11, 7 - 7 * (25 - n))).toISOString() // 26 Mondays up to 7 Dec
const thisMonth = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString()
const row = (measure, category, count, building = 'Main Building', department = 'Plumbing') => ({ month: thisMonth, measure, category, building, department, count })
const DASH = {
  totals: { open: 9, overdue: 2, unassigned: 3, fixed_30d: 14, median_fix_hours: 30 },
  departments: [
    { id: 1, name: 'Electrical Maintenance', open: 2, overdue: 0, fixed_30d: 6, median_fix_hours: 20, oldest_open_days: 3 },
    { id: 2, name: 'Plumbing', open: 4, overdue: 2, fixed_30d: 5, median_fix_hours: 96, oldest_open_days: 21 },
    { id: 3, name: 'IT Cell', open: 0, overdue: 0, fixed_30d: 0, median_fix_hours: null, oldest_open_days: null },
  ],
  weeks: Array.from({ length: 26 }, (_, i) => ({ week: monday(i), reported: i + 2, fixed: i })),
  months: [row('reported', 'Electrical', 6), row('reported', 'Water & Plumbing', 3), row('fixed', 'Electrical', 2)],
  days: [{ date: '2026-12-07', count: 2 }],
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

  test('departments: most urgent first, each with a verdict in words, and a summary sentence', async () => {
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <DashboardPage /> }])} />)
    const list = await screen.findByRole('list', { name: 'Departments' })
    const rows = within(list).getAllByRole('listitem')
    expect(rows.map((li) => li.firstChild.textContent)).toEqual(['Plumbing2 overdue', 'Electrical MaintenanceOn track', 'IT CellNo fixes yet'])
    expect(rows[0]).toHaveTextContent('4d')
    expect(rows[0]).toHaveTextContent('4 open · 2 overdue · 5 fixed in 30 days')
    expect(screen.getByText('2 issues are overdue in Plumbing. Plumbing is slowest at 4d, 3.2× the campus typical of 30h.')).toBeInTheDocument()
    expect(screen.getByText('Campus typical, 30h')).toBeInTheDocument()
  })

  test('the trend card: fixes in the range, the backlog change, a week by keyboard, ranges and a table', async () => {
    const user = userEvent.setup()
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <DashboardPage /> }])} />)
    const card = (await screen.findByRole('heading', { name: 'Reported vs fixed' })).closest('section')
    // Last 12 weeks: fixed 14..25 = 234, reported 16..27 = 258.
    expect(within(card).getByText('234', { selector: '.sr-only' })).toBeInTheDocument()
    expect(card).toHaveTextContent('Backlog up')
    expect(within(card).getByText('24', { selector: '.sr-only' })).toBeInTheDocument()

    within(card).getByRole('group', { name: /reported and fixed per week/ }).focus()
    await user.keyboard('{ArrowLeft}') // starts at the latest week
    expect(within(card).getByRole('status')).toHaveTextContent('Week of 7 DecReported 27 Fixed 25')
    expect(card).toHaveTextContent('Week of 7 Dec')
    await user.keyboard('{Home}')
    expect(within(card).getByRole('status')).toHaveTextContent('Week of 21 SeptReported 16 Fixed 14')

    await user.click(within(card).getByRole('tab', { name: 'Last 4 weeks' }))
    expect(within(card).getByText('94', { selector: '.sr-only' })).toBeInTheDocument() // 22 + 23 + 24 + 25
    await user.click(within(card).getByText('Show as table'))
    expect(within(within(card).getByRole('table')).getAllByRole('row')).toHaveLength(5)
  })

  test('a legend chip hides a line, but never both', async () => {
    const user = userEvent.setup()
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <DashboardPage /> }])} />)
    const reported = await screen.findByRole('button', { name: 'Reported', pressed: true })
    const fixed = screen.getByRole('button', { name: 'Fixed', pressed: true })
    await user.click(reported)
    expect(reported).toHaveAttribute('aria-pressed', 'false')
    await user.click(fixed)
    expect(fixed).toHaveAttribute('aria-pressed', 'true')
  })

  test('the breakdown lists this month by category with shares', async () => {
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <DashboardPage /> }])} />)
    const card = (await screen.findByRole('heading', { name: "What's being reported" })).closest('section')
    const rows = within(within(card).getByRole('table')).getAllByRole('row').slice(1)
    const read = (r) => [r.cells[0].textContent, r.cells[1].querySelector('.sr-only').textContent, r.cells[2].textContent]
    expect(rows.map(read)).toEqual([
      ['Water & Plumbing', '3', '33%'],
      ['Electrical', '6', '67%'],
    ])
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
