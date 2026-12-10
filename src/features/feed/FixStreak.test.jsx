import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { FixStreak, lastDays } from './FixStreak'

// 12 Dec 2026 is a Saturday; 6 Dec a Sunday.
const days = ['2026-12-04', '2026-12-05', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'].map((date) => ({ date, count: 1 }))

describe('lastDays (streaks count Monday to Saturday)', () => {
  test('60 days ending today; a Sunday off does not break the streak', () => {
    const d = lastDays(days, '2026-12-12')
    expect(d.cells).toHaveLength(60)
    expect(d.cells.at(-1).date).toBe('2026-12-12')
    expect(d.fixedDays).toBe(8)
    expect(d.streak).toBe(8)
  })

  test('today without a fix yet keeps the streak; a missed working day ends it', () => {
    expect(lastDays(days.slice(0, -1), '2026-12-12').streak).toBe(7)
    expect(lastDays(days.slice(0, -2), '2026-12-12').streak).toBe(0)
  })
})

test('the card says it in words for screen readers', () => {
  render(<FixStreak days={days} today="2026-12-12" />)
  expect(screen.getByRole('img', { name: 'Something was fixed on 8 of the last 60 days.' })).toBeInTheDocument()
  expect(screen.getByText('8 / 60')).toBeInTheDocument()
  expect(screen.getByText(/Something fixed 8 working days in a row/)).toBeInTheDocument()
})
