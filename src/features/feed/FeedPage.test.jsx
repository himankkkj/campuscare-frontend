import { render, screen, waitFor, within } from '@testing-library/react'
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

  test('the newest comment shows under the post, marked Admin; an anonymous reporter stays anonymous', async () => {
    issues[0] = issue({ comments: 3, latest_comment: { body: 'Electrician is on the way', created_at: hoursAgo(1), is_admin: true, is_reporter: false, author: 'Admin' } })
    issues[1] = { ...issues[1], comments: 1, latest_comment: { body: 'Still dripping', created_at: hoursAgo(1), is_admin: false, is_reporter: true, author: null } }
    renderFeed()
    const wire = await screen.findByRole('link', { name: /Latest comment on "Loose wire"/ })
    expect(wire).toHaveTextContent('AdminAdmin')
    expect(wire).toHaveTextContent('Electrician is on the way')
    expect(wire).toHaveTextContent('View all 3 comments')
    const tap = screen.getByRole('link', { name: /Latest comment on "Tap leak"/ })
    expect(tap).toHaveTextContent('Anonymous reporter')
    expect(tap).not.toHaveTextContent('View all')
    expect(screen.queryByRole('link', { name: /Latest comment on "Door stuck"/ })).not.toBeInTheDocument()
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
})
