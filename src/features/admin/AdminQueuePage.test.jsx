import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api'
import { AdminQueuePage } from './AdminQueuePage'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ toastManager: { add: vi.fn() } }))

const base = {
  created_at: new Date(Date.now() - 3600_000).toISOString(), status: 'open', upvotes: 2, is_overdue: false, report_count: 0,
  is_anonymous: false, category: 'Electrical', severity: 8, building: 'CSE Block', floor: 1, spot: 'Corridor',
  department_id: null, department: null, reporter_id: '11111111-1111-1111-1111-111111111111', reporter: 'Asha',
  reporter_strikes: 0, reporter_banned: false,
}
const ITEMS = [
  { ...base, id: 2, code: 'CC-0002', title: 'Wire sparking', priority: 52, is_overdue: true },
  { ...base, id: 4, code: 'CC-0004', title: 'buy cheap phones', priority: 9, report_count: 3, reporter: 'Rahul', reporter_strikes: 1 },
]

function renderQueue(path = '/admin') {
  const router = createMemoryRouter(
    [{ path: '/admin', element: <AdminQueuePage /> }, { path: '/issues/:id', element: <p>Issue page</p> }],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
}

const rows = () => within(screen.getByRole('list', { name: 'Issues' })).getAllByRole('listitem')

const openRow = async (user, title) => {
  await user.click(await screen.findByRole('button', { name: new RegExp(title) }))
  return screen.findByRole('dialog', { name: 'Manage issue' })
}

describe('AdminQueuePage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ profile: { id: 'admin-1', role: 'admin' } })
    api.mockImplementation((path) => {
      if (path.startsWith('/admin/queue')) return Promise.resolve({ items: ITEMS, counts: { open: 2, unassigned: 2, overdue: 1, flagged: 1, fixed: 0 } })
      if (path === '/lookups/departments') return Promise.resolve([{ id: 1, name: 'Electrical Maintenance' }, { id: 2, name: 'Plumbing' }])
      return Promise.resolve({})
    })
  })
  afterEach(() => vi.clearAllMocks())

  test('lists issues by priority with tab counts', async () => {
    renderQueue()
    await screen.findByText('Wire sparking')
    expect(rows().map((r) => r.textContent)).toEqual([expect.stringMatching(/^52Wire sparking/), expect.stringMatching(/^9buy cheap phones/)])
    expect(screen.getByRole('tab', { name: /Overdue\s*1/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Open\s*2/ })).toHaveAttribute('aria-selected', 'true')
  })

  test('tabs refetch with their filter', async () => {
    const user = userEvent.setup()
    renderQueue()
    await screen.findByText('Wire sparking')
    await user.click(screen.getByRole('tab', { name: /Flagged/ }))
    await waitFor(() => expect(api).toHaveBeenCalledWith('/admin/queue?filter=flagged'))
  })

  test('search narrows the list', async () => {
    const user = userEvent.setup()
    renderQueue()
    await screen.findByText('Wire sparking')
    await user.type(screen.getByRole('textbox'), 'cc-0002')
    expect(rows()).toHaveLength(1)
    await user.clear(screen.getByRole('textbox'))
    await user.type(screen.getByRole('textbox'), 'zzz')
    expect(screen.getByText('Nothing matches “zzz”.')).toBeInTheDocument()
  })

  test('choosing a department saves it straight away', async () => {
    const user = userEvent.setup()
    renderQueue()
    const panel = await openRow(user, 'Wire sparking')
    await within(panel).findByRole('option', { name: 'Plumbing' })
    expect(within(panel).getByRole('button', { name: 'Assigned' })).toBeDisabled() // needs a department first
    await user.selectOptions(within(panel).getByRole('combobox', { name: 'Department' }), 'Plumbing')
    expect(api).toHaveBeenCalledWith('/admin/issues/2', { method: 'PATCH', body: JSON.stringify({ departmentId: 2 }) })
  })

  test('Fixed can be set and is saved', async () => {
    const user = userEvent.setup()
    renderQueue()
    const panel = await openRow(user, 'Wire sparking')
    await user.click(within(panel).getByRole('button', { name: 'Fixed' }))
    expect(api).toHaveBeenCalledWith('/admin/issues/2', { method: 'PATCH', body: JSON.stringify({ status: 'fixed' }) })
  })

  test('removing a post asks first, naming the post and the strike; Cancel is the default', async () => {
    const user = userEvent.setup()
    renderQueue()
    const panel = await openRow(user, 'buy cheap phones')
    expect(within(panel).getByText('Flagged by 3 students')).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: 'Remove post' }))
    const confirm = await screen.findByRole('alertdialog')
    expect(confirm).toHaveTextContent('Remove CC-0004 “buy cheap phones”?')
    expect(confirm).toHaveTextContent('strike for Rahul (2 of 3')
    await waitFor(() => expect(within(confirm).getByRole('button', { name: 'Cancel' })).toHaveFocus())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(api).not.toHaveBeenCalledWith('/admin/issues/4/remove', expect.anything())

    await user.click(within(panel).getByRole('button', { name: 'Remove post' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove post' }))
    expect(api).toHaveBeenCalledWith('/admin/issues/4/remove', { method: 'POST' })
  })

  test('Keep post dismisses the flags without asking (not destructive)', async () => {
    const user = userEvent.setup()
    renderQueue()
    const panel = await openRow(user, 'buy cheap phones')
    await user.click(within(panel).getByRole('button', { name: 'Keep post' }))
    expect(api).toHaveBeenCalledWith('/admin/issues/4/dismiss-flags', { method: 'POST' })
  })

  test('banning the reporter asks first and names them', async () => {
    const user = userEvent.setup()
    renderQueue()
    const panel = await openRow(user, 'buy cheap phones')
    await user.click(within(panel).getByRole('button', { name: 'Ban reporter' }))
    const confirm = await screen.findByRole('alertdialog')
    expect(confirm).toHaveTextContent('Ban Rahul?')
    await user.click(within(confirm).getByRole('button', { name: 'Ban reporter' }))
    expect(api).toHaveBeenCalledWith(`/admin/users/${base.reporter_id}/ban`, { method: 'POST', body: JSON.stringify({ banned: true }) })
  })

  test('merging asks first, then moves the issue into the one typed', async () => {
    const user = userEvent.setup()
    renderQueue()
    const panel = await openRow(user, 'buy cheap phones')
    await user.type(within(panel).getByRole('textbox', { name: 'Main issue number' }), 'CC-0002')
    await user.click(within(panel).getByRole('button', { name: 'Merge' }))
    const confirm = await screen.findByRole('alertdialog')
    expect(confirm).toHaveTextContent('Merge CC-0004 into CC-0002?')
    await user.click(within(confirm).getByRole('button', { name: 'Merge issues' }))
    expect(api).toHaveBeenCalledWith('/admin/issues/4/merge', { method: 'POST', body: JSON.stringify({ intoId: 2 }) })
  })
})
