// White-box tests for the priority queue and its manage panel: written from the code to run the
// branches the feature tests skip (errors, partial bulk results, sorting directions, the fix
// photo upload, a banned reporter, the phone list).
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { toastManager } from '@/components/ui/toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { uploadIssuePhoto } from '@/features/report/photo'
import { api } from '@/lib/api'
import { AdminQueuePage } from './AdminQueuePage'
import { pick } from '@/test/pick'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ toastManager: { add: vi.fn() } }))
vi.mock('@/features/report/photo', () => ({ uploadIssuePhoto: vi.fn() }))

const at = (h) => new Date(Date.now() - h * 3600_000).toISOString()
const base = {
  status: 'open', upvotes: 1, is_overdue: false, report_count: 0, is_anonymous: false, category: 'Electrical', severity: 8,
  building: 'CSE Block', floor: 1, spot: 'Corridor', department_id: null, department: null,
  reporter_id: '11111111-1111-1111-1111-111111111111', reporter: 'Asha', reporter_strikes: 0, reporter_banned: false,
}
const ITEMS = [
  { ...base, id: 1, code: 'CC-0001', title: 'Wire sparking', priority: 50, created_at: at(30), department_id: 2, department: 'Plumbing', status: 'assigned' },
  { ...base, id: 2, code: 'CC-0002', title: 'Bench broken', priority: 20, created_at: at(2), reporter: 'Rahul', reporter_banned: true, reporter_strikes: 3 },
  { ...base, id: 3, code: 'CC-0003', title: 'Fan noisy', priority: 10, created_at: at(10), department_id: 1, department: 'Electrical Maintenance', status: 'in_progress' },
]
const QUEUE = { items: ITEMS, counts: { open: 3, unassigned: 1, overdue: 0, flagged: 0, fixed: 0 }, stats: { oldest_open_days: 1, avg_fix_hours: null } }

let respond
const table = () => screen.getByRole('table', { name: 'Issues' })
const titles = () => within(table()).getAllByRole('row').slice(1).map((r) => r.textContent.match(/Wire sparking|Bench broken|Fan noisy/)[0])
const phoneList = () => screen.getByRole('list', { name: 'Issues' })

function renderQueue() {
  const router = createMemoryRouter([{ path: '/admin', element: <AdminQueuePage /> }], { initialEntries: ['/admin'] })
  render(<RouterProvider router={router} />)
  return screen.findByRole('table', { name: 'Issues' })
}
const openPanel = async (user, title) => {
  await user.click(within(table()).getByRole('button', { name: new RegExp(title) }))
  return screen.findByRole('dialog', { name: 'Manage issue' })
}

describe('priority queue: white-box', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
    useAuth.mockReturnValue({ profile: { id: 'admin-1', role: 'admin' } })
    respond = (path) => {
      if (path.startsWith('/admin/queue')) return QUEUE
      if (path === '/lookups/departments') return [{ id: 1, name: 'Electrical Maintenance' }, { id: 2, name: 'Plumbing' }]
      return {}
    }
    api.mockImplementation((path, opts) => Promise.resolve(respond(path, opts)))
  })
  afterEach(() => vi.clearAllMocks())

  // parts.jsx SortHeader: a new column starts ascending for Department, descending otherwise;
  // clicking the active column flips it. AdminQueuePage SORTERS: unassigned sorts last.
  test('sorting: department A→Z with unassigned last, flip it, then age', async () => {
    const user = userEvent.setup()
    await renderQueue()
    await user.click(within(table()).getByRole('button', { name: 'Sort by Department' }))
    expect(titles()).toEqual(['Fan noisy', 'Wire sparking', 'Bench broken']) // Electrical, Plumbing, unassigned
    await user.click(within(table()).getByRole('button', { name: 'Sort by Department' }))
    expect(titles()).toEqual(['Bench broken', 'Wire sparking', 'Fan noisy'])
    await user.click(within(table()).getByRole('button', { name: 'Sort by Age' }))
    expect(titles()).toEqual(['Wire sparking', 'Fan noisy', 'Bench broken']) // oldest first
  })

  // toggle(): adding and removing one row; the bar's clear button
  test('selecting single rows, unselecting, and clearing from the bar', async () => {
    const user = userEvent.setup()
    await renderQueue()
    await user.click(within(table()).getByRole('checkbox', { name: /CC-0001/ }))
    await user.click(within(table()).getByRole('checkbox', { name: /CC-0002/ }))
    expect(screen.getByRole('toolbar', { name: 'Bulk actions' })).toHaveTextContent('2selected')
    await user.click(within(table()).getByRole('checkbox', { name: /CC-0002/ }))
    expect(screen.getByRole('toolbar', { name: 'Bulk actions' })).toHaveTextContent('1selected')
    await user.click(screen.getByRole('button', { name: 'Clear selection' }))
    await waitFor(() => expect(screen.queryByRole('toolbar', { name: 'Bulk actions' })).not.toBeInTheDocument())
  })

  // bulk(): `skipped.length ? 'warning' : 'success'`, singular "issue", and the catch branch
  test('bulk status: a partial result warns with the reason; a failure says it did not save', async () => {
    const user = userEvent.setup()
    respond = (path) =>
      path === '/admin/issues/bulk'
        ? { updated: [{ id: 2 }], skipped: [{ id: 3, error: 'Pick a department before assigning the issue.' }] }
        : path.startsWith('/admin/queue')
          ? QUEUE
          : []
    await renderQueue()
    await user.click(within(table()).getByRole('checkbox', { name: 'Select all shown issues' }))
    await user.click(within(screen.getByRole('toolbar', { name: 'Bulk actions' })).getByRole('button', { name: /Status/ }))
    await user.click(await screen.findByRole('menuitem', { name: 'In progress' }))
    expect(api).toHaveBeenCalledWith('/admin/issues/bulk', { method: 'POST', body: JSON.stringify({ ids: [1, 2, 3], status: 'in_progress' }) })
    await waitFor(() =>
      expect(toastManager.add).toHaveBeenCalledWith({
        type: 'warning',
        title: 'Marked in progress: 1 issue',
        description: '1 skipped. Pick a department before assigning the issue.',
      }),
    )

    api.mockImplementation((path) => (path === '/admin/issues/bulk' ? Promise.reject(new Error('Network error')) : Promise.resolve(respond(path))))
    await user.click(within(table()).getByRole('checkbox', { name: 'Select all shown issues' }))
    await user.click(within(screen.getByRole('toolbar', { name: 'Bulk actions' })).getByRole('button', { name: /Status/ }))
    await user.click(await screen.findByRole('menuitem', { name: 'Fixed' }))
    await waitFor(() => expect(toastManager.add).toHaveBeenLastCalledWith({ type: 'error', title: "That didn't save", description: 'Network error' }))
    expect(screen.getByRole('toolbar', { name: 'Bulk actions' })).toBeInTheDocument() // selection kept to retry
  })

  // queue.error and the empty queue (no search) messages; the Open stat jumps to Unassigned
  test('error, empty and stat-jump branches', async () => {
    const user = userEvent.setup()
    api.mockImplementation((path) => (path.startsWith('/admin/queue') ? Promise.reject(new Error('down')) : Promise.resolve([])))
    const router = createMemoryRouter([{ path: '/admin', element: <AdminQueuePage /> }], { initialEntries: ['/admin'] })
    const { unmount } = render(<RouterProvider router={router} />)
    expect(await screen.findByText(/Couldn't load the queue/)).toBeInTheDocument()
    unmount()

    respond = (path) => (path.startsWith('/admin/queue') ? { ...QUEUE, items: [] } : [])
    api.mockImplementation((path) => Promise.resolve(respond(path)))
    render(<RouterProvider router={createMemoryRouter([{ path: '/admin', element: <AdminQueuePage /> }], { initialEntries: ['/admin'] })} />)
    expect(await screen.findByText('Nothing here. The queue is clear.')).toBeInTheDocument()
    await user.click(within(screen.getByRole('region', { name: 'Overview' })).getByRole('button', { name: /Open/ }))
    expect(screen.getByRole('radio', { name: /Unassigned/ })).toHaveAttribute('aria-checked', 'true')
  })

  // The phone list's row button, and a click on a plain table cell (not a button) both open the panel
  test('the phone list row and a plain table cell both open the manage panel', async () => {
    const user = userEvent.setup()
    await renderQueue()
    await user.click(within(phoneList()).getByRole('button', { name: /Fan noisy/ }))
    const panel = await screen.findByRole('dialog', { name: 'Manage issue' })
    expect(panel).toHaveTextContent('Fan noisy')
    await user.keyboard('{Escape}') // Sheet onOpenChange(false) -> onClose
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Manage issue' })).not.toBeInTheDocument())
    await user.click(within(table()).getByText('Electrical Maintenance'))
    expect(await screen.findByRole('dialog', { name: 'Manage issue' })).toHaveTextContent('Fan noisy')
  })

  // ManagePanel: department back to "Not assigned" sends null; a failed save shows an error
  test('panel: unassigning sends null; a failed save is reported', async () => {
    const user = userEvent.setup()
    await renderQueue()
    const panel = await openPanel(user, 'Wire sparking')
    await pick(user, within(panel).getByRole('combobox', { name: 'Department' }), 'Not assigned')
    expect(api).toHaveBeenCalledWith('/admin/issues/1', { method: 'PATCH', body: JSON.stringify({ departmentId: null }) })

    api.mockImplementation((path) => (path === '/admin/issues/1' ? Promise.reject(new Error('This issue is already closed.')) : Promise.resolve(respond(path))))
    await user.click(within(panel).getByRole('button', { name: 'In progress' }))
    await waitFor(() =>
      expect(toastManager.add).toHaveBeenCalledWith({ type: 'error', title: "That didn't save", description: 'This issue is already closed.' }),
    )
  })

  // ManagePanel addFixPhoto: success (stages, then POST the path), failure (error), Retry, Remove
  test('panel: the fix photo uploads, a failure can be retried, and it can be removed', async () => {
    const user = userEvent.setup()
    uploadIssuePhoto.mockImplementationOnce(async (file, onStage) => {
      onStage('uploading')
      return 'aaaaaaaa-1111-4a2b-9c3d-111111111111/eeeeeeee-5555-4a2b-9c3d-555555555555.webp'
    })
    await renderQueue()
    const panel = await openPanel(user, 'Wire sparking')
    const file = new File(['x'], 'fixed.jpg', { type: 'image/jpeg' })
    await user.upload(within(panel).getByLabelText('Photo'), file)
    await waitFor(() => expect(api).toHaveBeenCalledWith('/admin/issues/1/photos', { method: 'POST', body: JSON.stringify({ path: 'aaaaaaaa-1111-4a2b-9c3d-111111111111/eeeeeeee-5555-4a2b-9c3d-555555555555.webp' }) }))
    expect(await within(panel).findByText('Uploaded')).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: 'Remove fixed.jpg' }))

    uploadIssuePhoto.mockRejectedValueOnce(new Error("The photo didn't upload"))
    await user.upload(within(panel).getByLabelText('Photo'), file)
    expect(await within(panel).findByText('Upload failed. Check your connection.')).toBeInTheDocument()
    uploadIssuePhoto.mockResolvedValueOnce('ffffffff-6666-4a2b-9c3d-666666666666/99999999-7777-4a2b-9c3d-777777777777.webp')
    await user.click(within(panel).getByRole('button', { name: 'Retry uploading fixed.jpg' }))
    await waitFor(() => expect(uploadIssuePhoto).toHaveBeenCalledTimes(3))
  })

  // ManagePanel, reporter already banned: Unban (not destructive) sends banned:false;
  // no flags: "Remove post" sits in the reporter section
  test('panel: a banned reporter can be unbanned; an unflagged post can still be removed', async () => {
    const user = userEvent.setup()
    await renderQueue()
    const panel = await openPanel(user, 'Bench broken')
    expect(panel).toHaveTextContent('Rahul · 3 strikes · banned')
    await user.click(within(panel).getByRole('button', { name: 'Unban reporter' }))
    const confirm = await screen.findByRole('alertdialog')
    expect(confirm).toHaveTextContent('Unban Rahul?')
    await user.click(within(confirm).getByRole('button', { name: 'Unban' }))
    expect(api).toHaveBeenCalledWith(`/admin/users/${base.reporter_id}/ban`, { method: 'POST', body: JSON.stringify({ banned: false }) })
    await waitFor(() => expect(toastManager.add).toHaveBeenCalledWith({ type: 'success', title: 'Rahul unbanned' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    await user.click(within(panel).getByRole('button', { name: 'Remove post' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove post' }))
    expect(api).toHaveBeenCalledWith('/admin/issues/2/remove', { method: 'POST' })
  })
})
