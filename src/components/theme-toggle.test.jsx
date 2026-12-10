import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import { ThemeToggle } from './theme-toggle'

describe('ThemeToggle', () => {
  afterEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('dark')
  })

  test('starts on "Match device theme" when nothing is saved', () => {
    render(<ThemeToggle />)
    expect(screen.getByRole('button', { name: 'Match device theme' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('dark and light switch the page and remember the choice', async () => {
    render(<ThemeToggle />)
    await userEvent.click(screen.getByRole('button', { name: 'Use dark theme' }))
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
    expect(screen.getByRole('button', { name: 'Use dark theme' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Use light theme' }))
    expect(document.documentElement).not.toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBe('light')
  })

  test('"Match device theme" forgets the saved choice', async () => {
    localStorage.setItem('theme', 'dark')
    render(<ThemeToggle />)
    await userEvent.click(screen.getByRole('button', { name: 'Match device theme' }))
    expect(localStorage.getItem('theme')).toBeNull()
    expect(document.documentElement).not.toHaveClass('dark') // test device reports light
  })
})
