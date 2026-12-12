// White-box tests for one post (IssuePost): share/copy, the photo lightbox, singular wording,
// unknown statuses, the full (detail) variant. Each test names the branch it runs.
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { IssuePost } from './IssuePost'

const issue = (over) => ({
  id: 7, code: 'CC-0007', title: 'Tap leak', description: 'Water everywhere', created_at: new Date().toISOString(), status: 'open',
  upvotes: 1, voted: false, is_overdue: false, category_id: 2, category: 'Water & Plumbing', building: 'Main Building', floor: 0,
  spot: 'Washroom', landmark: 'near the sinks', department: null, author: 'Asha', mine: false, comments: 1, photo_url: 'https://x.test/p.webp', ...over,
})
const renderPost = (over, props) => render(<MemoryRouter><IssuePost issue={issue(over)} onVote={vi.fn()} {...props} /></MemoryRouter>)

describe('IssuePost: white-box', () => {
  afterEach(() => vi.useRealTimers())

  // singular branches: "1 vote", "1 comment"; Ground floor; unknown status falls back to Open
  test('singular wording, ground floor, and an unknown status shown as Open', () => {
    renderPost({ status: 'something-new' })
    expect(screen.getByRole('button', { name: 'Me too: upvote "Tap leak", 1 vote' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Comment on "Tap leak", 1 comment' })).toBeInTheDocument()
    expect(screen.getByText(/Main Building · Ground floor · Washroom/)).toBeInTheDocument()
    expect(screen.getByText('Open')).toBeInTheDocument()
  })

  // mine: you can't upvote your own report; an old self-vote can still be removed
  test('your own report: the vote button is off, unless you voted before the rule', async () => {
    const onVote = vi.fn()
    renderPost({ mine: true }, { onVote })
    const own = screen.getByRole('button', { name: 'Your report "Tap leak", 1 vote' })
    expect(own).toBeDisabled()
    await userEvent.click(own)
    expect(onVote).not.toHaveBeenCalled()
    document.body.innerHTML = ''
    renderPost({ mine: true, voted: true })
    expect(screen.getByRole('button', { name: 'Remove your vote from "Tap leak", 1 vote' })).toBeEnabled()
  })

  // full: heading instead of link, landmark shown, no comment link, no line clamp
  test('the detail variant: a heading, the landmark, and no comment shortcut', () => {
    renderPost({}, { full: true })
    expect(screen.getByRole('heading', { level: 1, name: 'Tap leak' })).toBeInTheDocument()
    expect(screen.getByText(/near the sinks/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Comment on/ })).not.toBeInTheDocument()
  })

  // ShareButton: copies the link, shows "Copied", then returns to "Share" after 1.6s
  test('Share copies the issue link, says Copied, then resets', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderPost()
    fireEvent.click(screen.getByRole('button', { name: 'Copy link to "Tap leak"' }))
    expect(writeText).toHaveBeenCalledWith(`${location.origin}/issues/7`)
    expect(screen.getByRole('button', { name: 'Link copied' })).toHaveTextContent('Copied')
    await act(() => vi.advanceTimersByTimeAsync(1700))
    expect(screen.getByRole('button', { name: 'Copy link to "Tap leak"' })).toHaveTextContent('Share')
  })

  // Lightbox: opens on the photo, focuses Close; clicking the image keeps it open; Escape, the
  // backdrop and the Close button each close it
  test('the photo opens full screen and closes by Escape, backdrop or Close', async () => {
    const user = userEvent.setup()
    renderPost()
    const open = () => user.click(screen.getByRole('button', { name: 'Open photo: Tap leak' }))
    await open()
    const box = screen.getByRole('dialog', { name: 'Photo of: Tap leak' })
    expect(screen.getByRole('button', { name: 'Close photo' })).toHaveFocus()
    await user.click(box.querySelector('img'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await open()
    await user.click(screen.getByRole('dialog'))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await open()
    await user.click(screen.getByRole('button', { name: 'Close photo' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  // VoteButton: a vote that is already yours reads "Remove your vote"; no photo, no lightbox button
  test('your own vote reads as "remove", and a post without a photo has no photo button', () => {
    renderPost({ voted: true, upvotes: 2, photo_url: null, comments: undefined })
    expect(screen.getByRole('button', { name: 'Remove your vote from "Tap leak", 2 votes' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: /Open photo/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Comment on "Tap leak", 0 comments' })).toBeInTheDocument()
  })
})
