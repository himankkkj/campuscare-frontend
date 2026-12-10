// White-box tests for the issue page: the error paths (vote, confirm, flag, comment, load),
// after-fix photos, the overdue note, unknown timeline statuses, and cancelling a reopen.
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
const renderIssue = () =>
  render(<RouterProvider router={createMemoryRouter([{ path: '/issues/:id', element: <IssuePage /> }], { initialEntries: ['/issues/1'] })} />)

describe('IssuePage: white-box', () => {
  beforeEach(() => {
    issue = {
      id: 1, code: 'CC-0001', title: 'Tap leak', description: null, landmark: null, created_at: ago(400), status: 'in_progress', upvotes: 2,
      voted: false, is_overdue: true, is_anonymous: false, category_id: 2, category: 'Water & Plumbing', building: 'Main', floor: 1, spot: 'Washroom',
      department: 'Plumbing', author: 'Asha', mine: false, reported_by_me: false, fixed_at: null,
      photos: [{ kind: 'report', url: 'https://x.test/before.webp' }, { kind: 'after', url: 'https://x.test/after.webp' }],
      timeline: [{ status: 'escalated-by-hand', changed_at: ago(10), by: 'Admin' }],
      comments: [],
    }
    api.mockImplementation((path, opts) => (path === '/issues/1' && !opts ? Promise.resolve(issue) : Promise.resolve({})))
  })
  afterEach(() => vi.clearAllMocks())

  // after photos section; overdue note; STATUS fallback for an unknown timeline status
  test('fix photos, the escalation note, and an unknown status in the history', async () => {
    renderIssue()
    expect(await screen.findByRole('region', { name: 'Fix photos' })).toContainElement(screen.getByRole('img', { name: 'Photo after the fix' }))
    const history = screen.getByRole('region', { name: 'Status history' })
    expect(history).toHaveTextContent('escalated-by-hand')
    expect(history).toHaveTextContent('Open for more than 14 days, so it has been escalated.')
  })

  // vote(): the page's own upvote updates the count from the server's answer
  test('voting on the issue page uses the server count', async () => {
    const user = userEvent.setup()
    api.mockImplementation((path) =>
      path === '/issues/1/upvote' ? Promise.resolve({ voted: true, upvotes: 3 }) : Promise.resolve(issue),
    )
    renderIssue()
    await user.click(await screen.findByRole('button', { name: /Me too: upvote/ }))
    expect(await screen.findByRole('button', { name: /Remove your vote.*3 votes/ })).toBeInTheDocument()
  })

  // report() catch, settle() catch
  test('a failed flag and a failed confirmation are both reported', async () => {
    const user = userEvent.setup()
    api.mockImplementation((path, opts) => (opts ? Promise.reject(new Error('Server busy')) : Promise.resolve(issue)))
    renderIssue()
    await user.click(await screen.findByRole('button', { name: 'Flag post' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Spam' }))
    await waitFor(() => expect(toastManager.add).toHaveBeenCalledWith({ type: 'error', title: "Couldn't flag this post", description: 'Server busy' }))

    Object.assign(issue, { mine: true, status: 'fixed', fixed_at: ago(1) })
    document.body.innerHTML = ''
    renderIssue()
    await user.click(await screen.findByRole('button', { name: "Yes, it's fixed" }))
    await waitFor(() => expect(toastManager.add).toHaveBeenCalledWith({ type: 'error', title: "That didn't save", description: 'Server busy' }))
  })

  // FixCheck: "Still broken" then Cancel returns to the two buttons without reopening
  test('cancelling a reopen sends nothing', async () => {
    const user = userEvent.setup()
    Object.assign(issue, { mine: true, status: 'fixed', fixed_at: ago(1) })
    renderIssue()
    await user.click(await screen.findByRole('button', { name: 'Still broken' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: "Yes, it's fixed" })).toBeInTheDocument()
    expect(api).not.toHaveBeenCalledWith('/issues/1/reopen', expect.anything())
  })

  // Composer: an empty comment is not sent; a failed send shows the reason and keeps the text
  test('the comment box ignores empty sends and keeps your text when sending fails', async () => {
    const user = userEvent.setup()
    api.mockImplementation((path) =>
      path === '/issues/1/comments' ? Promise.reject(new Error('Your account can no longer comment.')) : Promise.resolve(issue),
    )
    renderIssue()
    const box = await screen.findByRole('textbox', { name: 'Write a comment' })
    await user.type(box, '   {Enter}')
    expect(api).not.toHaveBeenCalledWith('/issues/1/comments', expect.anything())
    await user.clear(box)
    await user.type(box, 'Still dripping{Enter}')
    expect(await screen.findByText('Your account can no longer comment.')).toBeInTheDocument()
    expect(box).toHaveValue('Still dripping')
  })

  // issue.error that is not a 404: a connection message
  test('a load failure that is not a 404 suggests checking the connection', async () => {
    api.mockRejectedValue(Object.assign(new Error('offline'), { status: 0 }))
    renderIssue()
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load this issue. Check your connection")
  })

  // Flag button when already flagged: disabled and says so
  test('a post you already flagged says Flagged and cannot be flagged again', async () => {
    issue.reported_by_me = true
    renderIssue()
    expect(await screen.findByRole('button', { name: 'Flagged' })).toBeDisabled()
    expect(within(screen.getByRole('banner')).queryByRole('button', { name: 'Flag post' })).not.toBeInTheDocument()
  })
})
