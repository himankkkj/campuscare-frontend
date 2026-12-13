import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { api } from '@/lib/api'
import { FeedPage } from './FeedPage'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))

const hoursAgo = (h) => new Date(Date.now() - h * 3600_000).toISOString()
const issue = (over) => ({
  id: 1, code: 'CC-0001', title: 'Loose wire', description: null, created_at: hoursAgo(2), status: 'open',
  upvotes: 3, is_overdue: false, is_anonymous: false, category_id: 1, category: 'Electrical', building_id: 2,
  building: 'CSE Block', floor: 1, spot: 'Corridor', department: null, author: 'Asha', mine: false, voted: false,
  comments: 0, photo_url: null, ...over,
})

let issues
function renderFeed(path = '/', props = {}) {
  const router = createMemoryRouter([{ path: '/', element: <FeedPage {...props} /> }, { path: '/report', element: <p>Report page</p> }], {
    initialEntries: [path],
  })
  render(<RouterProvider router={router} />)
}

describe('FeedPage', () => {
  beforeEach(() => {
    issues = [
      issue({}),
      issue({ id: 2, code: 'CC-0002', title: 'Tap leak', author: null, is_anonymous: true, category_id: 2, category: 'Water & Plumbing' }),
      issue({ id: 3, code: 'CC-0003', title: 'Door stuck', is_overdue: true, status: 'assigned', department: 'Civil & Furniture', created_at: hoursAgo(24 * 20) }),
    ]
    api.mockImplementation((path, opts) => {
      if (path.startsWith('/issues?')) return Promise.resolve(issues)
      if (path === '/lookups/locations') return Promise.resolve([{ id: 2, name: 'CSE Block', spots: [] }])
      if (path === '/lookups/categories') return Promise.resolve([{ id: 1, name: 'Electrical' }])
      if (opts?.method === 'POST') return Promise.resolve({ voted: true, upvotes: 4 })
      return Promise.reject(new Error(`unexpected ${path}`))
    })
  })
  afterEach(() => vi.clearAllMocks())

  test('loads the hot feed and shows each issue with location, status and category', async () => {
    renderFeed()
    const post = await screen.findByRole('article', { name: 'Loose wire' })
    expect(api).toHaveBeenCalledWith('/issues?sort=hot')
    expect(post).toHaveTextContent('CSE Block · Floor 1 · Corridor')
    expect(post).toHaveTextContent('Open')
    expect(post).toHaveTextContent('Electrical')
  })

  test('anonymous reports never show a name; overdue issues say so', async () => {
    renderFeed()
    expect(await screen.findByRole('article', { name: 'Tap leak' })).toHaveTextContent('Anonymous student')
    expect(screen.getByRole('article', { name: 'Door stuck' })).toHaveTextContent('Overdue')
  })

  test('newer reports show as a pill instead of jumping into the list; tapping it loads them', async () => {
    const user = userEvent.setup()
    renderFeed()
    await screen.findByRole('article', { name: 'Loose wire' })
    expect(screen.queryByRole('button', { name: /new issue/ })).not.toBeInTheDocument()

    issues = [issue({ id: 5, code: 'CC-0005', title: 'Fan broken' }), issue({ id: 4, code: 'CC-0004', title: 'Bench cracked' }), ...issues]
    window.dispatchEvent(new Event('focus')) // coming back to the tab checks right away
    const pill = await screen.findByRole('button', { name: '2 new issues' })
    expect(api).toHaveBeenCalledWith('/issues?sort=new&limit=20')
    expect(screen.queryByRole('article', { name: 'Fan broken' })).not.toBeInTheDocument() // nothing moved yet

    await user.click(pill)
    expect(await screen.findByRole('article', { name: 'Fan broken' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: /new issue/ })).not.toBeInTheDocument())
  })

  test('pulling down at the top of the feed refreshes it (phones)', async () => {
    renderFeed()
    await screen.findByRole('article', { name: 'Loose wire' })
    issues = [issue({ id: 9, code: 'CC-0009', title: 'Lift stuck' }), ...issues]
    const scroller = screen.getByRole('article', { name: 'Loose wire' }).closest('.overflow-y-auto')
    fireEvent.touchStart(scroller, { touches: [{ clientY: 100 }] })
    fireEvent.touchMove(scroller, { touches: [{ clientY: 300 }] })
    fireEvent.touchEnd(scroller)
    expect(await screen.findByRole('status')).toHaveTextContent('Refreshing')
    expect(await screen.findByRole('article', { name: 'Lift stuck' })).toBeInTheDocument()
  })

  test('a short pull does not refresh', async () => {
    renderFeed()
    await screen.findByRole('article', { name: 'Loose wire' })
    const calls = api.mock.calls.length
    const scroller = screen.getByRole('article', { name: 'Loose wire' }).closest('.overflow-y-auto')
    fireEvent.touchStart(scroller, { touches: [{ clientY: 100 }] })
    fireEvent.touchMove(scroller, { touches: [{ clientY: 140 }] })
    fireEvent.touchEnd(scroller)
    expect(api.mock.calls.length).toBe(calls)
  })

  test('sort tabs refetch with the chosen order', async () => {
    renderFeed()
    await screen.findByRole('article', { name: 'Loose wire' })
    await userEvent.click(screen.getByRole('tab', { name: 'Top' }))
    await waitFor(() => expect(api).toHaveBeenCalledWith('/issues?sort=top'))
    expect(screen.getByRole('tab', { name: 'Top' })).toHaveAttribute('aria-selected', 'true')
  })

  test('a building link filters the feed and titles the page', async () => {
    renderFeed('/?building=2')
    await waitFor(() => expect(api).toHaveBeenCalledWith('/issues?sort=hot&building=2'))
    expect(await screen.findByRole('heading', { level: 1, name: 'CSE Block' })).toBeInTheDocument()
  })

  test('"me too" updates instantly and keeps the server count', async () => {
    renderFeed()
    const post = await screen.findByRole('article', { name: 'Loose wire' })
    await userEvent.click(within(post).getByRole('button', { name: /Me too/ }))
    expect(api).toHaveBeenCalledWith('/issues/1/upvote', { method: 'POST' })
    const voteButton = within(post).getByRole('button', { name: /Remove your vote/ })
    expect(voteButton).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(voteButton).toHaveTextContent('4'))
  })

  test('a failed vote is undone', async () => {
    renderFeed()
    const post = await screen.findByRole('article', { name: 'Loose wire' })
    api.mockImplementationOnce(() => Promise.reject(new Error('offline')))
    await userEvent.click(within(post).getByRole('button', { name: /Me too/ }))
    await waitFor(() => expect(within(post).getByRole('button', { name: /Me too/ })).toHaveTextContent('3'))
  })

  test('an empty feed invites the first report', async () => {
    issues = []
    renderFeed()
    expect(await screen.findByText('No issues here yet')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('link', { name: 'Report an issue' })[0]) // the empty state's; the side card has one too
    expect(screen.getByText('Report page')).toBeInTheDocument()
  })

  test('each post links to its issue page', async () => {
    renderFeed()
    const post = await screen.findByRole('article', { name: 'Loose wire' })
    expect(within(post).getByRole('link', { name: 'Loose wire' })).toHaveAttribute('href', '/issues/1')
  })

  test('My issues asks only for my reports, newest first', async () => {
    renderFeed('/', { mine: true })
    await waitFor(() => expect(api).toHaveBeenCalledWith('/issues?sort=new&mine=true'))
    expect(screen.getByRole('heading', { level: 1, name: 'My issues' })).toBeInTheDocument()
  })

  test('the comment button opens the issue ready to type', async () => {
    function IssueProbe() {
      return <p>{useLocation().state?.comment ? 'Issue page, composer focused' : 'Issue page'}</p>
    }
    const router = createMemoryRouter([{ path: '/', element: <FeedPage /> }, { path: '/issues/:id', element: <IssueProbe /> }])
    render(<RouterProvider router={router} />)
    const post = await screen.findByRole('article', { name: 'Loose wire' })
    await userEvent.click(within(post).getByRole('link', { name: /^Comment on "Loose wire"/ }))
    expect(await screen.findByText('Issue page, composer focused')).toBeInTheDocument()
  })

  test('"Load more" fetches the next page by offset, appends it, dedupes, then disappears when exhausted', async () => {
    const page1 = Array.from({ length: 50 }, (_, i) => issue({ id: i + 1, code: `CC-${i + 1}`, title: `Issue ${i + 1}` }))
    const page2 = [issue({ id: 50, title: 'Issue 50' }), issue({ id: 51, code: 'CC-51', title: 'Issue 51' })] // id 50 overlaps -> deduped
    api.mockImplementation((path, opts) => {
      if (path.includes('offset=50')) return Promise.resolve(page2)
      if (path.startsWith('/issues?')) return Promise.resolve(page1)
      if (path === '/lookups/locations' || path === '/lookups/categories') return Promise.resolve([])
      if (opts?.method === 'POST') return Promise.resolve({ voted: true, upvotes: 4 })
      return Promise.reject(new Error(`unexpected ${path}`))
    })
    renderFeed()
    const loadMore = await screen.findByRole('button', { name: 'Load more' })
    await userEvent.click(loadMore)
    expect(api).toHaveBeenCalledWith('/issues?sort=hot&limit=50&offset=50')
    expect(await screen.findByRole('link', { name: 'Issue 51' })).toBeInTheDocument() // appended
    expect(screen.getAllByRole('link', { name: 'Issue 50' })).toHaveLength(1) // not duplicated
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()) // short page -> gone
  })
})
