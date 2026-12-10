// White-box tests for sign-in: the error-parsing branches of readOAuthError, copying the details,
// and the "How it works" story pausing and resuming on pointer and keyboard focus.
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAuth } from './AuthProvider'
import { HowItWorks } from './HowItWorks'
import { LoginPage } from './LoginPage'

vi.mock('./AuthProvider', () => ({ useAuth: vi.fn() }))

describe('LoginPage: white-box', () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ session: null, signIn: vi.fn().mockResolvedValue({ error: null }) })
  })
  afterEach(() => {
    vi.clearAllMocks()
    window.history.replaceState(null, '', '/')
  })
  const renderLogin = () => render(<MemoryRouter><LoginPage /></MemoryRouter>)

  // readOAuthError: the trigger's rejection arrives as "Database error saving new user"
  test('a non-college Google account gets a plain explanation, not the database text', () => {
    window.history.replaceState(null, '', '/login?error=server_error&error_description=Database+error+saving+new+user')
    renderLogin()
    expect(screen.getByRole('alert')).toHaveTextContent("That Google account can't use CampusCare")
    expect(screen.getByRole('alert')).not.toHaveTextContent('Database')
  })

  // readOAuthError: only an error code, no description -> details fall back to the code;
  // Copy error details copies it and says "Copied"
  test('an error with only a code can still be copied for support', async () => {
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    window.history.replaceState(null, '', '/login?error=temporarily_unavailable')
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: 'Copy error details' }))
    expect(writeText).toHaveBeenCalledWith('temporarily_unavailable')
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()
  })
})

describe('HowItWorks: white-box', () => {
  afterEach(() => vi.useRealTimers())

  // onPointerEnter/Leave and onFocus/Blur on the story: paused while you read, then it plays on
  test('the story pauses while pointed at or focused, and plays again after', () => {
    vi.useFakeTimers()
    render(<HowItWorks />)
    const story = screen.getByRole('figure')
    const step = () => screen.getByRole('button', { current: 'step' }).getAttribute('aria-label')

    // The story loops, so move on in small ticks until the step changes (or give up).
    const playsOn = (from) => {
      for (let i = 0; i < 40 && step() === from; i++) act(() => vi.advanceTimersByTime(500))
      return step()
    }

    fireEvent.pointerEnter(story)
    act(() => vi.advanceTimersByTime(20_000))
    expect(step()).toMatch(/Report/) // paused while pointed at

    fireEvent.pointerLeave(story)
    const after = playsOn(step())
    expect(after).not.toMatch(/Report/) // plays again

    fireEvent.focus(story)
    act(() => vi.advanceTimersByTime(20_000))
    expect(step()).toBe(after) // paused while focused

    fireEvent.blur(story)
    expect(playsOn(after)).not.toBe(after) // plays again
  })
})
