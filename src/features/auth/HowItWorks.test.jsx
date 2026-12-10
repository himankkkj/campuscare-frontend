import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { HowItWorks } from './HowItWorks'

const currentStep = () => screen.getByRole('button', { current: 'step' })
const board = () => screen.getByRole('region', { name: 'Campus board' })

describe('HowItWorks', () => {
  afterEach(() => vi.useRealTimers())

  test('starts on Report and labels the board as sample data', () => {
    render(<HowItWorks />)
    expect(currentStep()).toHaveAccessibleName('Step 1: Report')
    expect(screen.getByText(/Sample/)).toBeInTheDocument()
    expect(board()).toHaveTextContent(/Door stuck, HSTL, 15D old, Overdue/)
  })

  test('plays the story on its own: Report, then Upvote, then Track', () => {
    vi.useFakeTimers()
    render(<HowItWorks />)
    // One scene at a time: each scene schedules the next after it renders.
    act(() => vi.advanceTimersByTime(1500))
    expect(currentStep()).toHaveAccessibleName('Step 1: Report') // the new issue flips in
    expect(board()).toHaveTextContent(/Tap leak, MAIN, 00D old, Reported/)
    act(() => vi.advanceTimersByTime(3300))
    expect(currentStep()).toHaveAccessibleName('Step 2: Upvote')
    expect(board()).toHaveTextContent(/▲ 12 · no duplicate posts/)
    act(() => vi.advanceTimersByTime(3600))
    expect(currentStep()).toHaveAccessibleName('Step 3: Track')
    expect(board()).toHaveTextContent(/Loose wire, CSE, 06D old, Fixed/)
  })

  test('clicking a step jumps the board and the story to it', async () => {
    render(<HowItWorks />)
    await userEvent.click(screen.getByRole('button', { name: 'Step 3: Track' }))
    expect(currentStep()).toHaveAccessibleName('Step 3: Track')
    expect(board()).toHaveTextContent(/Tap leak, MAIN, 00D old, Assigned/)
  })
})
