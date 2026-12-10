// White-box tests for the reduced-motion branches. Students who set "reduce motion" on their
// phone get the same screens without movement: the board settles without flipping, the step
// indicator and story switch without springs, the upvote has no burst. This file turns the
// setting on before anything loads (motion reads it once).
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { CampusBoard } from '@/components/campus-board'
import { StepIndicator } from '@/components/step-indicator'
import { HowItWorks } from '@/features/auth/HowItWorks'
import { IssuePost } from '@/features/feed/IssuePost'

vi.hoisted(() => {
  window.matchMedia = (query) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })
})

describe('reduced motion: white-box', () => {
  afterEach(() => vi.useRealTimers())

  // campus-board Flap: reduce -> no flip sequence, the new character is set directly
  test('the campus board shows changes at once', () => {
    vi.useFakeTimers()
    const row = { id: 'w', age: '06D', code: '0142', issue: 'Loose wire', spot: 'CSE', status: 'assigned' }
    const { rerender } = render(<CampusBoard rows={[row]} />)
    rerender(<CampusBoard rows={[{ ...row, status: 'fixed' }]} />)
    act(() => vi.advanceTimersByTime(50))
    expect(screen.getByRole('region', { name: 'Campus board' })).toHaveTextContent('Loose wire, CSE, 06D old, Fixed.')
  })

  // step-indicator: reduce -> duration 0 transitions
  test('the step indicator still marks the current and finished steps', () => {
    render(<StepIndicator steps={['Where', 'What', 'Post']} current={1} />)
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('What')
  })

  // HowItWorks: reduce -> starts on the last scene (the whole story at a glance)
  test('the story starts on its final step instead of animating there', () => {
    render(<HowItWorks />)
    expect(screen.getByRole('button', { current: 'step' }).getAttribute('aria-label')).toMatch(/Track/)
  })

  // VoteButton: reduce -> no burst; the vote still counts
  test('voting works without the burst animation', async () => {
    const onVote = vi.fn()
    const issue = {
      id: 1, code: 'CC-0001', title: 'Tap leak', created_at: new Date().toISOString(), status: 'open', upvotes: 1, voted: false, category_id: 2,
      category: 'Water', building: 'Main', floor: 1, spot: 'Washroom', author: 'Asha', comments: 0, photo_url: null,
    }
    render(<MemoryRouter><IssuePost issue={issue} onVote={onVote} /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: /Me too/ }))
    expect(onVote).toHaveBeenCalled()
    expect(document.querySelector('.border-brand-ink.rounded-full.border-\\[1\\.5px\\]')).toBeNull() // no burst ring
  })
})
