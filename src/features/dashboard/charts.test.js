import { describe, expect, test } from 'vitest'
import { buildSeries } from './BreakdownChart'
import { buildYear } from './FixHeatmap'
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

describe('buildYear (streaks count Monday to Saturday)', () => {
  // 12 Dec 2026 is a Saturday; 6 Dec a Sunday.
  const days = ['2026-12-04', '2026-12-05', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'].map((date) => ({ date, count: 1 }))

  test('a Sunday with no fixes does not break a streak', () => {
    const y = buildYear([...days, { date: '2026-11-20', count: 6 }], '2026-12-12')
    expect(y.current.length).toBe(8)
    expect(y.longest).toBe(y.current)
    expect(y.cells[y.best].count).toBe(6)
    expect(y.total).toBe(14)
    expect(y.cells[y.endIdx].row).toBe(5) // Saturday row (Monday = 0)
  })

  test('the streak still counts if today has no fixes yet, but not after a missed working day', () => {
    expect(buildYear(days.slice(0, -1), '2026-12-12').current.length).toBe(7)
    expect(buildYear(days.slice(0, -2), '2026-12-12').current).toBe(null)
    expect(buildYear([], '2026-12-12').longest).toBe(null)
  })

  test('a streak of three or more shows each day within it', () => {
    const y = buildYear(days, '2026-12-12')
    const i = y.cells.findIndex((c) => c.t === Date.UTC(2026, 11, 7))
    expect(y.runOf.get(i).day).toBe(3)
  })
})
