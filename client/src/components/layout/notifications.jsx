import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { logRecurringExpense } from '../../lib/recurring'
import { dueNotifications, unreadOf, bellTone } from '../../lib/notifications'
import { daysUntil } from '../../lib/recurringStatus'
import { fmtDayMonth, fmtMoney } from '../../lib/utils'
import { useAuth } from '../../hooks/useAuth'
import { useQuickAdd } from '../../hooks/useQuickAdd'
import { useModalClose } from '../../hooks/useModalClose'
import { useNotifications } from '../../hooks/useNotifications'
import { Modal } from '../ui/modal'
import { Button } from '../ui/button'
import { Badge } from '../ui/pill'
import { EmptyState } from '../ui/emptyState'
import { ErrorBanner } from '../ui/errorBanner'
import { BellIcon } from '../ui/icons'
import { NotificationsContext } from './notificationsContext'

const SEEN_KEY = (userId) => `fundora:seen-notifications:${userId}`
const DOT = { alert: 'bg-alert', cyan: 'bg-cyan-stroke' }

// Read state lives on this device only
function readSeen(userId) {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY(userId))) || [] } catch { return [] }
}
function writeSeen(userId, keys) {
  try { localStorage.setItem(SEEN_KEY(userId), JSON.stringify(keys)) } catch { /* storage full or blocked */ }
}

function statusLine({ status }, now) {
  if (status.state === 'overdue') return { text: `Overdue · ${fmtDayMonth(status.dueDate)}`, cls: 'text-alert' }
  if (status.state === 'due-today') return { text: 'Due today', cls: 'text-alert' }
  const days = daysUntil(status.nextDue, now)
  return { text: days === 1 ? 'Tomorrow' : `In ${days} days`, cls: 'text-muted' }
}

function NotificationList({ notes, now, onPay, paying, error }) {
  const close = useModalClose()
  return (
    <>
      {notes.length === 0 ? (
        <EmptyState title="You're all caught up" body="No bills due in the next 7 days." className="py-6" />
      ) : (
        <div className="space-y-2">
          {notes.map(note => {
            const line = statusLine(note, now)
            return (
              <div key={note.key} className="bg-sub rounded-row p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className={`text-[11px] font-bold ${line.cls}`}>{line.text}</p>
                  <p className="text-sm font-bold mt-1 truncate">{note.item.description} <span className="font-semibold text-muted tnum">· {fmtMoney(note.item.amount)}</span></p>
                </div>
                {note.urgent
                  ? <Button size="sm" variant="cyan" disabled={paying === note.item.id} onClick={() => onPay(note.item)}>{paying === note.item.id ? 'Paying...' : 'Pay now'}</Button>
                  : <Badge>Upcoming</Badge>}
              </div>
            )
          })}
        </div>
      )}
      <ErrorBanner message={error} />
      <Link to="/recurring" viewTransition onClick={close} className="inline-block mt-4 text-xs font-semibold text-cyan-ink hover:underline">View recurring →</Link>
    </>
  )
}

// Loads active recurring bills and owns the notification panel
export function NotificationsProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id
  const { dataVersion, notifySaved } = useQuickAdd()
  const [recurring, setRecurring] = useState([])
  const [seen, setSeen] = useState(() => readSeen(userId))
  const [isOpen, setIsOpen] = useState(false)
  const [paying, setPaying] = useState(null)
  const [payError, setPayError] = useState('')

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    supabase.from('recurring_expenses')
      .select('id, description, amount, frequency, day_of_month, day_of_week, last_logged, category_id, bank_id, credit_card_id')
      .eq('user_id', userId).eq('is_active', true)
      .then(({ data, error }) => { if (!cancelled && !error) setRecurring(data) })
    return () => { cancelled = true }
  }, [userId, dataVersion])

  const notes = useMemo(() => dueNotifications(recurring, new Date()), [recurring])
  const unread = useMemo(() => unreadOf(notes, seen), [notes, seen])

  // Opening marks everything shown as read
  const noteKeys = notes.map(n => n.key).join('|')
  const openPanel = useCallback(() => {
    const keys = noteKeys ? noteKeys.split('|') : []
    setSeen(keys)
    writeSeen(userId, keys)
    setPayError('')
    setIsOpen(true)
  }, [noteKeys, userId])

  const handlePay = async (item) => {
    setPaying(item.id)
    setPayError('')
    const error = await logRecurringExpense(userId, item)
    setPaying(null)
    if (error) setPayError(error)
    else notifySaved()
  }

  const value = useMemo(() => ({ unread, openPanel }), [unread, openPanel])

  return (
    <NotificationsContext.Provider value={value}>
      {children}
      {isOpen && (
        <Modal title="Notifications" onClose={() => setIsOpen(false)}>
          <NotificationList notes={notes} now={new Date()} onPay={handlePay} paying={paying} error={payError} />
        </Modal>
      )}
    </NotificationsContext.Provider>
  )
}

// Bell with a pulsing dot: red when an unread bill needs paying, cyan for unread upcoming ones
export function NotificationBell({ className = '' }) {
  const { unread, openPanel } = useNotifications()
  const tone = bellTone(unread)
  return (
    <button type="button" onClick={openPanel} title="Notifications"
      aria-label={unread.length ? `Notifications, ${unread.length} unread` : 'Notifications'}
      className={`relative ${className}`}>
      <BellIcon className="w-5 h-5" />
      {tone && (
        <span aria-hidden="true" className="absolute top-2 right-2 w-2.5 h-2.5">
          <span className={`absolute inset-0 rounded-full ${DOT[tone]} opacity-75 animate-ping [animation-duration:1.6s] motion-reduce:animate-none`} />
          <span className={`relative block w-2.5 h-2.5 rounded-full ${DOT[tone]} ring-2 ring-card`} />
        </span>
      )}
    </button>
  )
}
