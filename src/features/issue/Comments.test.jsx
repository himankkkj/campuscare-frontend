import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { Comments } from './Comments'

const at = (h) => new Date(Date.now() - h * 3600_000).toISOString()
const c = (id, over) => ({ id, body: `Comment ${id}`, created_at: at(1), author: 'Priya N', is_admin: false, is_reporter: false, mine: false, ...over })

describe('Comments', () => {
  test('one flat list, in order, showing who said it: Admin and Reporter tags, the anonymous reporter, you', () => {
    render(
      <Comments
        comments={[
          c(1, { body: 'When will this be fixed?', author: 'Rahul S', mine: true }),
          c(2, { body: 'Electrician booked for tomorrow.', author: 'Estate Office', is_admin: true }),
          c(3, { body: 'Thanks!', author: null, is_reporter: true }),
        ]}
      />,
    )
    expect(screen.getByRole('heading', { name: '3 comments' })).toBeInTheDocument()
    const rows = within(screen.getByRole('list', { name: 'Comments' })).getAllByRole('listitem')
    expect(rows.map((li) => li.textContent)).toEqual([
      expect.stringMatching(/Rahul S\(you\)•.*When will this be fixed\?/),
      expect.stringMatching(/Estate OfficeAdmin•.*Electrician booked for tomorrow\./),
      expect.stringMatching(/Anonymous reporterReporter•.*Thanks!/),
    ])
    expect(screen.queryByRole('button', { name: /Reply/ })).not.toBeInTheDocument() // no replies
  })

  test('no comments yet invites the first update', () => {
    render(<Comments comments={[]} />)
    expect(screen.getByRole('heading', { name: '0 comments' })).toBeInTheDocument()
    expect(screen.getByText(/No comments yet/)).toBeInTheDocument()
  })
})
