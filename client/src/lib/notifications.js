import { recurringStatus, sortByAttention, daysUntil } from './recurringStatus'
import { localDateStr } from './utils'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const URGENT = ['overdue', 'due-today']

// Bills that are overdue, due today or due within 7 days, most urgent first
// - key changes with each due date, so a new period is unread again
export function dueNotifications(recurring, now) {
  return sortByAttention(recurring, now)
    .map(item => ({ item, status: recurringStatus(item, now) }))
    .filter(({ status }) => URGENT.includes(status.state) || daysUntil(status.nextDue, now) <= 7)
    .map(({ item, status }) => ({ item, status, key: `${item.id}:${status.nextDue}`, urgent: URGENT.includes(status.state) }))
}

export const unreadOf = (notes, seenKeys) => {
  const seen = new Set(seenKeys)
  return notes.filter(n => !seen.has(n.key))
}

// Bell pulse colour for the unread notes: alert when one needs paying
export function bellTone(unread) {
  if (unread.length === 0) return null
  return unread.some(n => n.urgent) ? 'alert' : 'cyan'
}

// Today and the next 7 days, each with a dot per bill; overdue bills sit on today
export function weekStrip(notes, now) {
  const today = localDateStr(now)
  return Array.from({ length: 8 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
    const date = localDateStr(d)
    const dots = notes
      .filter(n => (n.status.nextDue < today ? today : n.status.nextDue) === date)
      .map(n => ({ key: n.key, urgent: n.urgent }))
    return { date, weekday: WEEKDAYS[d.getDay()], day: d.getDate(), isToday: i === 0, dots }
  })
}

// The soonest bill due after the 7-day window, for the empty state
export function nextUpcoming(recurring, now) {
  return recurring
    .map(item => ({ item, nextDue: recurringStatus(item, now).nextDue }))
    .filter(x => daysUntil(x.nextDue, now) > 7)
    .sort((a, b) => a.nextDue.localeCompare(b.nextDue))[0] ?? null
}
