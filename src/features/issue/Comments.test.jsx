import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import { Comments } from './Comments'

const at = (h) => new Date(Date.now() - h * 3600_000).toISOString()
const c = (id, over) => ({ id, parent_id: null, body: `Comment ${id}`, created_at: at(1), author: 'Priya N', is_admin: false, is_reporter: false, mine: false, ...over })

const THREAD = [
  c(1, { body: 'When will this be fixed?', author: 'Rahul S' }),
  c(2, { parent_id: 1, body: 'Electrician booked for tomorrow.', author: 'Estate Office', is_admin: true }),
  c(3, { parent_id: 1, body: 'Thanks!', author: null, is_reporter: true }),
  c(4, { body: 'Same in the girls washroom.' }),
]

describe('Comments', () => {
  test('replies sit under the comment they answer; names, roles and the anonymous reporter are shown', () => {
    render(<Comments comments={THREAD} onReply={vi.fn()} />)
    expect(screen.getByRole('heading', { name: '4 comments' })).toBeInTheDocument()
    const replies = screen.getByRole('list', { name: 'Replies to Rahul S' })
    expect(within(replies).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringMatching(/Estate OfficeAdmin•.*Electrician booked for tomorrow\./),
      expect.stringMatching(/Anonymous reporterReporter•.*Thanks!/),
    ])
    expect(screen.queryByRole('list', { name: 'Replies to Priya N' })).not.toBeInTheDocument() // no replies, no thread
  })

  test('a thread folds away and opens again', async () => {
    const user = userEvent.setup()
    render(<Comments comments={THREAD} onReply={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Collapse thread from Rahul S' }))
    expect(screen.queryByText('When will this be fixed?')).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Replies to Rahul S' })).not.toBeInTheDocument()
    expect(screen.getByText(/2 replies hidden/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show thread from Rahul S' }))
    expect(screen.getByText('Electrician booked for tomorrow.')).toBeInTheDocument()
  })

  test('long threads show three replies, then "N more replies"', async () => {
    const user = userEvent.setup()
    const many = [c(1, { author: 'Rahul S' }), ...[2, 3, 4, 5, 6].map((id) => c(id, { parent_id: 1 }))]
    render(<Comments comments={many} onReply={vi.fn()} />)
    const replies = () => within(screen.getByRole('list', { name: 'Replies to Rahul S' }))
    expect(replies().getAllByText(/^Comment [2-6]$/)).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: '2 more replies' }))
    expect(replies().getAllByText(/^Comment [2-6]$/)).toHaveLength(5)
  })

  test('replying to a reply starts with @name, sends with that comment as the parent, then closes', async () => {
    const user = userEvent.setup()
    const onReply = vi.fn().mockResolvedValue()
    render(<Comments comments={THREAD} onReply={onReply} />)
    await user.click(screen.getByRole('button', { name: 'Reply to Estate Office' }))
    const box = screen.getByRole('textbox', { name: 'Reply to Estate Office' })
    expect(box).toHaveValue('@Estate Office ')
    expect(box).toHaveFocus()
    await user.type(box, 'What time?')
    await user.click(screen.getByRole('button', { name: 'Reply' }))
    expect(onReply).toHaveBeenCalledWith('@Estate Office What time?', 2)
    expect(screen.queryByRole('textbox', { name: 'Reply to Estate Office' })).not.toBeInTheDocument()
  })

  test('a failed reply keeps the text and says why; Escape cancels', async () => {
    const user = userEvent.setup()
    render(<Comments comments={THREAD} onReply={vi.fn().mockRejectedValue(new Error('Your account can no longer comment.'))} />)
    await user.click(screen.getByRole('button', { name: 'Reply to Rahul S' }))
    const box = screen.getByRole('textbox', { name: 'Reply to Rahul S' })
    expect(box).toHaveValue('') // a top-level comment needs no @name
    await user.type(box, 'Hello{Enter}')
    expect(await screen.findByText('Your account can no longer comment.')).toBeInTheDocument()
    expect(box).toHaveValue('Hello')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('textbox', { name: 'Reply to Rahul S' })).not.toBeInTheDocument()
  })

  test('no comments yet invites the first update', () => {
    render(<Comments comments={[]} onReply={vi.fn()} />)
    expect(screen.getByText(/No comments yet/)).toBeInTheDocument()
  })
})
