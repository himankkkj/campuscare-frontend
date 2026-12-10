// White-box tests for the feed page and the notification bell: category filters, load errors,
// each empty state, a failed vote being undone, and every wording branch of a notification.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { NotificationBell } from '@/features/notifications/NotificationBell'
import { api } from '@/lib/api'
import { FeedPage } from './FeedPage'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))

const at = (h) => new Date(Date.now() - h * 3600_000).toISOString()
const post = (over) => ({
  id: 1, code: 'CC-0001', title: 'Loose wire', description: null, created_at: at(2), status: 'open', upvotes: 3, is_overdue: false,
  is_anonymous: false, category_id: 1, category: 'Electrical', building_id: 2, building: 'CSE Block', floor: 1, spot: 'Corridor',
  department: null, author: 'Asha', mine: false, voted: true, comments: 0, photo_url: null, ...over,
})
const lookups = (path) =>
  path === '/lookups/locations' ? [{ id: 2, name: 'CSE Block', spots: [] }] : path === '/lookups/categories' ? [{ id: 1, name: 'Electrical' }] : null

function renderFeed(path = '/', props = {}) {
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <FeedPage {...props} /> }], { initialEntries: [path] })} />)
}

describe('FeedPage: white-box', () => {
  afterEach(() => vi.clearAllMocks())

  // category branch: query, icon, title, intro and the "Categories" breadcrumb
  test('a category filter titles the page and asks the server for that category', async () => {
    api.mockImplementation((path) => Promise.resolve(lookups(path) ?? (path.startsWith('/issues?') ? [post()] : {})))
    renderFeed('/?category=1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Electrical' })).toBeInTheDocument()
    expect(screen.getByText('Electrical issues across campus.')).toBeInTheDocument()
    expect(api).toHaveBeenCalledWith('/issues?sort=hot&category=1')
  })

  // feed.error: an alert with Try again, which asks again
  test('a failed load says so and Try again asks again', async () => {
    const user = userEvent.setup()
    api.mockImplementation((path) => (path.startsWith('/issues?') ? Promise.reject(new Error('offline')) : Promise.resolve(lookups(path) ?? {})))
    renderFeed()
    expect(await screen.findByText(/Couldn't load issues/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(api.mock.calls.filter(([p]) => p === '/issues?sort=hot')).toHaveLength(2)) // the side column asks too
  })

  // empty states: overdue (no Report button), and My issues
  test('empty overdue and empty "My issues" each explain themselves', async () => {
    api.mockImplementation((path) => Promise.resolve(lookups(path) ?? (path.startsWith('/issues?') ? [] : {})))
    renderFeed('/?sort=overdue')
    expect(await screen.findByText('Nothing overdue')).toBeInTheDocument()
    expect(screen.getByText('Every open issue here is younger than 14 days.')).toBeInTheDocument()
    document.body.innerHTML = ''
    renderFeed('/', { mine: true })
    expect(await screen.findByText("You haven't reported anything yet.")).toBeInTheDocument()
  })

  // vote(): removing your vote, and the undo when the server refuses
  test('removing a vote that the server refuses puts it back', async () => {
    const user = userEvent.setup()
    api.mockImplementation((path, opts) =>
      opts?.method === 'POST' ? Promise.reject(new Error('down')) : Promise.resolve(lookups(path) ?? (path.startsWith('/issues?') ? [post()] : {})),
    )
    renderFeed()
    const article = await screen.findByRole('article', { name: 'Loose wire' })
    await user.click(within(article).getByRole('button', { name: /Remove your vote/ }))
    await waitFor(() => expect(within(article).getByRole('button', { name: /Remove your vote.*3 votes/ })).toBeInTheDocument())
  })
})

describe('NotificationBell: white-box', () => {
  const n = (id, over) => ({ id, status: 'assigned', changed_at: at(id), unread: false, issue_id: id, code: `CC-000${id}`, title: `Issue ${id}`, mine: false, by: 'Admin', ...over })
  let feed
  beforeEach(() => {
    feed = {
      unread: 0,
      items: [
        n(1, { status: 'closed', by: 'The reporter' }),
        n(2, { status: 'closed', by: 'Admin' }),
        n(3, { status: 'removed', mine: true }),
        n(4, { status: 'merged' }),
        n(5, { status: 'fixed' }),
        n(6, { status: 'in_progress' }),
        n(7, { status: 'reopened' }),
      ],
    }
    api.mockImplementation((path) => Promise.resolve(path === '/notifications' ? structuredClone(feed) : { read: true }))
  })
  afterEach(() => vi.clearAllMocks())

  const renderBell = () =>
    render(
      <RouterProvider
        router={createMemoryRouter([{ path: '/', element: <NotificationBell /> }, { path: '/issues/:id', element: <p>Issue page</p> }])}
      />,
    )

  // describe(): every closed variant, removed, an unknown status, fixed for an upvoter
  test('each kind of change is described in plain words', async () => {
    const user = userEvent.setup()
    renderBell()
    await user.click(await screen.findByRole('button', { name: 'Notifications' }))
    const text = (await screen.findAllByRole('listitem')).map((li) => li.textContent)
    expect(text).toEqual([
      expect.stringContaining('Issue 1 was confirmed fixed by the reporter'),
      expect.stringContaining('Issue 2 was closed'),
      expect.stringContaining('Issue 3 was removed by an admin'),
      expect.stringContaining('Issue 4 is now merged'),
      expect.stringContaining('Issue 5 was marked fixed'),
      expect.stringContaining('Issue 6 is being worked on'),
      expect.stringContaining('Issue 7 was reopened: still broken'),
    ])
    expect(text[4]).not.toContain('Is it?') // only the reporter is asked
  })

  // openIssue(): an already-read notification does not mark anything read
  test('opening a read notification just navigates', async () => {
    const user = userEvent.setup()
    renderBell()
    await user.click(await screen.findByRole('button', { name: 'Notifications' }))
    await user.click(await screen.findByRole('button', { name: /Issue 6/ }))
    expect(await screen.findByText('Issue page')).toBeInTheDocument()
    expect(api).not.toHaveBeenCalledWith('/notifications/read', expect.anything())
  })

  // markRead() catch: if saving "read" fails, the bell reloads the truth from the server
  test('if marking read fails, the list is reloaded from the server', async () => {
    const user = userEvent.setup()
    feed.unread = 1
    feed.items[0].unread = true
    api.mockImplementation((path) =>
      path === '/notifications/read' ? Promise.reject(new Error('down')) : Promise.resolve(structuredClone(feed)),
    )
    renderBell()
    await user.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }))
    await user.click(await screen.findByRole('button', { name: 'Mark all read' }))
    await waitFor(() => expect(api.mock.calls.filter(([p]) => p === '/notifications')).toHaveLength(2))
  })
})
