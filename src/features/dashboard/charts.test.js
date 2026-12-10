import { describe, expect, test } from 'vitest'
import { buildSeries } from './BreakdownChart'
import { sampleMonotone } from './TrendChart'

describe('sampleMonotone', () => {
  test('passes through every point and never overshoots between them', () => {
    const values = [0, 10, 10, 0, 5]
    const ys = sampleMonotone(values, 41) // every 10th sample lands on a point
    values.forEach((v, i) => expect(ys[i * 10]).toBeCloseTo(v))
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...ys)).toBeLessThanOrEqual(10)
    expect(sampleMonotone([4], 3)).toEqual([4, 4, 4])
  })
})

describe('buildSeries', () => {
  const month = '2026-12-01T00:00:00.000Z'
  const periods = [{ key: '2026-11' }, { key: '2026-12' }]
  const r = (measure, category, count, m = month) => ({ month: m, measure, category, count })
  const rows = [r('reported', 'A', 9), r('reported', 'B', 7), r('reported', 'C', 5), r('reported', 'D', 3), r('reported', 'E', 2), r('reported', 'F', 1), r('fixed', 'E', 4), r('reported', 'A', 1, '2026-11-15T00:00:00.000Z'), r('reported', 'A', 50, '2026-01-01T00:00:00.000Z')]

  test('the biggest four (reported + fixed, in the window) get colours, the rest fold into Other; months outside the window are ignored', () => {
    const s = buildSeries(rows, 'category', 'reported', periods)
    expect(s.map((x) => [x.name, x.values])).toEqual([['A', [1, 9]], ['B', [0, 7]], ['E', [0, 2]], ['C', [0, 5]], ['Other', [0, 4]]])
    expect(s.at(-1).color).toBe('var(--color-chart-other)')
  })

  test('colours follow the entity, so switching measure does not repaint', () => {
    const reported = buildSeries(rows, 'category', 'reported', periods)
    const fixed = buildSeries(rows, 'category', 'fixed', periods)
    expect(fixed.map((x) => [x.name, x.color])).toEqual(reported.map((x) => [x.name, x.color]))
    expect(fixed.find((x) => x.name === 'E').values).toEqual([0, 4])
  })

  test('no Other when there are four or fewer', () => {
    expect(buildSeries([r('reported', 'A', 1)], 'category', 'reported', periods).map((x) => x.name)).toEqual(['A'])
  })
})

describe('department verdicts and the summary sentence', async () => {
  const { summary, verdict } = await import('./DashboardPage')
  const d = (name, median_fix_hours, overdue = 0) => ({ name, median_fix_hours, overdue })

  test('overdue beats slow beats on track; no fixes yet is its own thing', () => {
    expect(verdict(d('A', 10, 2), 20).label).toBe('2 overdue')
    expect(verdict(d('A', 31), 20).label).toBe('Slower than usual')
    expect(verdict(d('A', 30), 20).label).toBe('On track')
    expect(verdict(d('A', 30), null).label).toBe('On track')
    expect(verdict(d('A', null), 20).label).toBe('No fixes yet')
  })

  test('the sentence names where things are overdue and who is slowest', () => {
    expect(summary([d('A', 100, 1), d('B', 50, 2), d('C', 10, 1)], { overdue: 4, median_fix_hours: 20 })).toBe(
      '4 issues are overdue in A, B and C. A is slowest at 4d, 5× the campus typical of 20h.',
    )
    expect(summary([d('A', 25), d('B', null)], { overdue: 0, median_fix_hours: 20 })).toBe('Nothing is overdue. A is slowest at 25h.')
    expect(summary([d('A', 10, 1)], { overdue: 1, median_fix_hours: null })).toBe('1 issue is overdue in A.')
  })
})
