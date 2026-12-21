import { describe, it, expect } from 'vitest'
import { dueNotifications, unreadOf, bellTone, weekStrip, nextUpcoming } from './notifications'

const NOW = new Date(2026, 11, 21) // Monday
const m = (id, day, last) => ({ id, description: id, frequency: 'monthly', day_of_month: day, last_logged: last, amount: '100.00' })
const items = [
  m('late', 18, '2026-11-18'),
  m('today', 21, '2026-11-21'),
  m('soon', 23, '2026-11-23'),
  m('week', 28, '2026-11-28'),
  m('far', 30, '2026-11-30'),
  m('paid', 5, '2026-12-05'),
]

describe('dueNotifications', () => {
  const notes = dueNotifications(items, NOW)
  it('overdue, due today and due within 7 days, most urgent first', () => {
    expect(notes.map(n => n.item.id)).toEqual(['late', 'today', 'soon', 'week'])
  })
  it('keys change with each due date', () => {
    expect(notes.map(n => n.key)).toEqual(['late:2026-12-18', 'today:2026-12-21', 'soon:2026-12-23', 'week:2026-12-28'])
  })
  it('flags what needs paying now', () => {
    expect(notes.map(n => n.urgent)).toEqual([true, true, false, false])
  })
})

describe('unreadOf', () => {
  const notes = dueNotifications(items, NOW)
  it('notes whose key was not seen', () => {
    expect(unreadOf(notes, ['late:2026-12-18', 'soon:2026-12-23']).map(n => n.item.id)).toEqual(['today', 'week'])
  })
  it('a new due date is unread again', () => {
    expect(unreadOf(notes, ['late:2026-11-18']).map(n => n.item.id)).toContain('late')
  })
})

describe('bellTone', () => {
  const notes = dueNotifications(items, NOW)
  it('alert when an unread note needs paying', () => expect(bellTone(notes)).toBe('alert'))
  it('cyan when only upcoming notes are unread', () => expect(bellTone(notes.filter(n => !n.urgent))).toBe('cyan'))
  it('null when nothing is unread', () => expect(bellTone([])).toBeNull())
})

describe('weekStrip', () => {
  const strip = weekStrip(dueNotifications(items, NOW), NOW)
  it('today plus the next 7 days', () => {
    expect(strip.map(d => d.date)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'])
    expect(strip[0]).toMatchObject({ weekday: 'Mon', day: 21, isToday: true })
  })
  it('overdue bills sit on today, others on their due day', () => {
    expect(strip[0].dots.map(d => d.urgent)).toEqual([true, true])
    expect(strip[2].dots).toHaveLength(1)
    expect(strip[7].dots).toHaveLength(1)
    expect(strip[1].dots).toEqual([])
  })
})

describe('nextUpcoming', () => {
  it('soonest bill after the 7-day window', () => {
    expect(nextUpcoming(items, NOW)).toEqual({ item: items[4], nextDue: '2026-12-30' })
  })
  it('null when nothing is beyond the window', () => {
    expect(nextUpcoming(items.slice(0, 2), NOW)).toBeNull()
  })
})
