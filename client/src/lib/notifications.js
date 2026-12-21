import { recurringStatus, sortByAttention, daysUntil } from './recurringStatus'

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
