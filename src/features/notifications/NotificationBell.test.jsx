import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { api } from '@/lib/api'
import { NotificationBell } from './NotificationBell'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))

const at = (h) => new Date(Date.now() - h * 3600_000).toISOString()
const FEED = {
  unread: 2,
  items: [
    { id: 3, status: 'fixed', changed_at: at(1), unread: true, issue_id: 1, code: 'CC-0001', title: 'Tap leaking', mine: true, by: 'Admin' },
    { id: 2, status: 'closed', changed_at: at(5), unread: true, issue_id: 2, code: 'CC-0002', title: 'Bench broken', mine: false, by: 'CampusCare' },
    { id: 1, status: 'assigned', changed_at: at(30), unread: false, issue_id: 2, code: 'CC-0002', title: 'Bench broken', mine: false, by: 'Admin' },
  ],
}

function renderBell() {
  const router = createMemoryRouter(
    [{ path: '/', element: <NotificationBell /> }, { path: '/issues/:id', element: <p>Issue page</p> }],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />)
}

describe('NotificationBell', () => {
  beforeEach(() => {
    api.mockImplementation((path) => Promise.resolve(path === '/notifications' ? structuredClone(FEED) : { read: true }))
  })
  afterEach(() => vi.clearAllMocks())

  test('shows how many are unread, and says what changed in plain words', async () => {
    const user = userEvent.setup()
    renderBell()
    await user.click(await screen.findByRole('button', { name: 'Notifications, 2 unread' }))
    const list = await screen.findByRole('list', { name: 'Notifications' })
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringContaining('Tap leaking was marked fixed. Is it?CC-0001 · you reported'),
      expect.stringContaining('Bench broken closed automatically after a weekCC-0002 · you upvoted'),
      expect.stringContaining('Bench broken was assigned to a department'),
    ])
  })

  test('the list can be pulled down to refresh (and says so to screen readers)', async () => {
    const user = userEvent.setup()
    renderBell()
    await user.click(await screen.findByRole('button', { name: /Notifications/ }))
    expect(await screen.findByRole('region', { name: 'Notifications, pull down to refresh' })).toBeInTheDocument()
  })

  test('opening one goes to the issue and marks it read', async () => {
    const user = userEvent.setup()
    renderBell()
    await user.click(await screen.findByRole('button', { name: /Notifications/ }))
    await user.click(await screen.findByRole('button', { name: /Tap leaking/ }))
    expect(api).toHaveBeenCalledWith('/notifications/read', { method: 'POST', body: JSON.stringify({ ids: [3] }) })
    expect(await screen.findByText('Issue page')).toBeInTheDocument()
  })

  test('mark all read clears the badge', async () => {
    const user = userEvent.setup()
    renderBell()
    await user.click(await screen.findByRole('button', { name: 'Notifications, 2 unread' }))
    await user.click(await screen.findByRole('button', { name: 'Mark all read' }))
    expect(api).toHaveBeenCalledWith('/notifications/read', { method: 'POST', body: '{}' })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument())
    expect(screen.getByText('No unread notifications')).toBeInTheDocument() // the drip badge tells screen readers
  })

  test('the drip badge shows the count and announces it', async () => {
    renderBell()
    expect(await screen.findByText('2 unread')).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByText('2', { selector: 'span' })).toBeInTheDocument()
  })

  test('nothing yet explains what will show up here', async () => {
    api.mockResolvedValue({ unread: 0, items: [] })
    const user = userEvent.setup()
    renderBell()
    await user.click(await screen.findByRole('button', { name: 'Notifications' }))
    expect(await screen.findByText(/you reported or upvoted changes/)).toBeInTheDocument()
  })
})
