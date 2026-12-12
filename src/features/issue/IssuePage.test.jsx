import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { toastManager } from '@/components/ui/toast'
import { api } from '@/lib/api'
import { IssuePage } from './IssuePage'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ toastManager: { add: vi.fn() } }))

const ago = (h) => new Date(Date.now() - h * 3600_000).toISOString()
let issue

function renderIssue() {
  const router = createMemoryRouter([{ path: '/issues/:id', element: <IssuePage /> }, { path: '/', element: <p>Feed page</p> }], {
    initialEntries: ['/issues/1'],
  })
  render(<RouterProvider router={router} />)
}

describe('IssuePage', () => {
  beforeEach(() => {
    issue = {
      id: 1, code: 'CC-0001', title: 'Tap leak', description: 'Water everywhere', landmark: 'near the sinks',
      created_at: ago(30), status: 'in_progress', upvotes: 4, is_overdue: false, is_anonymous: true,
      category_id: 2, category: 'Water & Plumbing', building_id: 1, building: 'Main Building', floor: 2, spot: 'Boys washroom',
      department: 'Plumbing', author: null, mine: false, voted: false, reported_by_me: false, fixed_at: null,
      photos: [{ kind: 'report', url: 'https://example.test/tap.webp' }],
      timeline: [
        { status: 'assigned', changed_at: ago(20), by: 'Admin' },
        { status: 'in_progress', changed_at: ago(2), by: 'Admin' },
      ],
      comments: [{ id: 9, body: 'Still leaking', created_at: ago(1), author: null, is_reporter: true, is_admin: false, mine: false }],
    }
    api.mockImplementation((path, opts) => {
      if (path === '/issues/1' && !opts) return Promise.resolve(issue)
      if (path === '/issues/1/comments')
        return Promise.resolve({ id: 10, body: JSON.parse(opts.body).body, created_at: new Date().toISOString(), author: 'Rahul', mine: true, is_admin: false })
      if (path === '/issues/1/report') return Promise.resolve({ reported: true, hidden: false })
      if (path === '/issues/1/upvote') return Promise.resolve({ voted: true, upvotes: 5 })
      return Promise.reject(new Error(`unexpected ${path}`))
    })
  })
  afterEach(() => vi.clearAllMocks())

  test('shows the full issue, landmark, photo and status history', async () => {
    renderIssue()
    expect(await screen.findByRole('heading', { level: 1, name: 'Tap leak' })).toBeInTheDocument()
    expect(screen.getByText(/near the sinks/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Photo of: Tap leak' })).toHaveAttribute('src', 'https://example.test/tap.webp')
    const history = screen.getByRole('region', { name: 'Status history' })
    expect(within(history).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringMatching(/^Reported.*by Reporter$/),
      expect.stringMatching(/^Assigned.*by Admin$/),
      expect.stringMatching(/^In progress.*by Admin$/),
    ])
  })

  test('an anonymous reporter’s comment shows no name', async () => {
    renderIssue()
    expect(await screen.findByText('Anonymous reporter')).toBeInTheDocument()
    expect(screen.getByText('1 comment')).toBeInTheDocument()
  })

  test('Enter posts a comment and adds it to the thread', async () => {
    const user = userEvent.setup()
    renderIssue()
    const box = await screen.findByRole('textbox', { name: 'Write a comment' })
    expect(screen.getByRole('button', { name: 'Send comment' })).toBeDisabled()
    await user.type(box, 'Same on floor 3{Enter}')
    expect(api).toHaveBeenCalledWith('/issues/1/comments', { method: 'POST', body: JSON.stringify({ body: 'Same on floor 3' }) })
    expect(await screen.findByText('Same on floor 3')).toBeInTheDocument()
    expect(box).toHaveValue('')
    expect(screen.getByText('2 comments')).toBeInTheDocument()
  })

  test('flagging a post sends the reason and confirms', async () => {
    const user = userEvent.setup()
    renderIssue()
    await user.click(await screen.findByRole('button', { name: 'Flag post' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Not a campus issue' }))
    expect(api).toHaveBeenCalledWith('/issues/1/report', { method: 'POST', body: JSON.stringify({ reason: 'off_topic' }) })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Flagged' })).toBeDisabled())
    expect(toastManager.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Thanks for flagging it' }))
  })

  test('opened from a post’s comment button, the comment box is focused; otherwise it is not', async () => {
    const router = createMemoryRouter([{ path: '/issues/:id', element: <IssuePage /> }], {
      initialEntries: [{ pathname: '/issues/1', state: { comment: true } }],
    })
    render(<RouterProvider router={router} />)
    expect(await screen.findByRole('textbox', { name: 'Write a comment' })).toHaveFocus()
    document.body.innerHTML = ''
    renderIssue()
    expect(await screen.findByRole('textbox', { name: 'Write a comment' })).not.toHaveFocus()
  })

  test('you cannot flag your own post', async () => {
    issue.mine = true
    renderIssue()
    await screen.findByRole('heading', { level: 1, name: 'Tap leak' })
    expect(screen.queryByRole('button', { name: /Flag/ })).not.toBeInTheDocument()
  })

  test('a removed or hidden issue explains itself', async () => {
    api.mockImplementation(() => Promise.reject(Object.assign(new Error('nope'), { status: 404 })))
    renderIssue()
    expect(await screen.findByRole('heading', { name: 'This issue doesn’t exist' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Report an issue' })).toHaveAttribute('href', '/report')
  })

  describe('when an admin marks it fixed', () => {
    beforeEach(() => {
      Object.assign(issue, { status: 'fixed', fixed_at: '2026-12-10T10:00:00Z' })
    })

    test('the reporter is asked, with the auto-close date; others are not', async () => {
      renderIssue()
      await screen.findByRole('heading', { level: 1, name: 'Tap leak' })
      expect(screen.queryByRole('region', { name: 'Is it fixed?' })).not.toBeInTheDocument()
      issue.mine = true
      document.body.innerHTML = ''
      renderIssue()
      const ask = await screen.findByRole('region', { name: 'Is it fixed?' })
      expect(ask).toHaveTextContent('it closes on 17 Dec')
    })

    test('"Yes, it\'s fixed" confirms and reloads', async () => {
      issue.mine = true
      api.mockImplementation((path) => (path === '/issues/1/confirm' ? Promise.resolve({ status: 'closed' }) : Promise.resolve(issue)))
      const user = userEvent.setup()
      renderIssue()
      await user.click(await screen.findByRole('button', { name: "Yes, it's fixed" }))
      expect(api).toHaveBeenCalledWith('/issues/1/confirm', { method: 'POST', body: '{}' })
      await waitFor(() => expect(api.mock.calls.filter(([p, o]) => p === '/issues/1' && !o)).toHaveLength(2))
    })

    test('"Still broken" asks what is wrong, then reopens with that note', async () => {
      issue.mine = true
      api.mockImplementation((path) => (path === '/issues/1/reopen' ? Promise.resolve({ status: 'reopened' }) : Promise.resolve(issue)))
      const user = userEvent.setup()
      renderIssue()
      await user.click(await screen.findByRole('button', { name: 'Still broken' }))
      await user.type(screen.getByLabelText(/What's still wrong/), 'Drips at night')
      await user.click(screen.getByRole('button', { name: 'Reopen issue' }))
      expect(api).toHaveBeenCalledWith('/issues/1/reopen', { method: 'POST', body: JSON.stringify({ note: 'Drips at night' }) })
      expect(toastManager.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Issue reopened' }))
    })
  })
})
