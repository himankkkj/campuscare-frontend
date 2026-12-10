import { describe, expect, test } from 'vitest'
import { ago, dayLabel, floorLabel, hoursLabel, timeAgo } from './format'

const NOW = new Date('2026-12-10T15:00:00').getTime()
const secondsAgo = (s) => new Date(NOW - s * 1000)

describe('timeAgo', () => {
  test.each([
    [0, 'just now'],
    [59, 'just now'],
    [60, '1m'],
    [59 * 60, '59m'],
    [3600, '1h'],
    [23 * 3600, '23h'],
    [86400, '1d'],
    [29 * 86400, '29d'],
  ])('%is ago -> %s', (seconds, expected) => {
    expect(timeAgo(secondsAgo(seconds), NOW)).toBe(expected)
  })

  test('older than 30 days shows a date', () => {
    expect(timeAgo(secondsAgo(40 * 86400), NOW)).toMatch(/^\d{1,2} [A-Z][a-z]{2}$/)
  })

  test('a timestamp slightly in the future (clock skew) is "just now", not negative', () => {
    expect(timeAgo(secondsAgo(-30), NOW)).toBe('just now')
  })
})

describe('dayLabel', () => {
  test('today, yesterday, then a date', () => {
    expect(dayLabel(new Date('2026-12-10T01:00:00'), NOW)).toBe('Today')
    expect(dayLabel(new Date('2026-12-09T23:59:00'), NOW)).toBe('Yesterday')
    expect(dayLabel(new Date('2026-12-01T10:00:00'), NOW)).toBe('1 Dec')
  })
})

test('floorLabel names the ground floor', () => {
  expect(floorLabel(0)).toBe('Ground floor')
  expect(floorLabel(3)).toBe('Floor 3')
})

test('hoursLabel shows hours, then days, and a dash when unknown', () => {
  expect([hoursLabel(null), hoursLabel(5), hoursLabel(47), hoursLabel(72)]).toEqual(['—', '5h', '47h', '3d'])
})

test('ago reads as a phrase', () => {
  expect(ago(new Date(NOW - 10_000), NOW)).toBe('just now')
  expect(ago(new Date(NOW - 7200_000), NOW)).toBe('2h ago')
  expect(ago(new Date(NOW - 40 * 86400_000), NOW)).toMatch(/^\d{1,2} [A-Z][a-z]{2}$/)
})
