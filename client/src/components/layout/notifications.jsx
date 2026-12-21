import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { fetchCached } from '../../lib/cache'
import { logRecurringExpense } from '../../lib/recurring'
import { dueNotifications, unreadOf, bellTone, nextUpcoming } from '../../lib/notifications'
import { useAuth } from '../../hooks/useAuth'
import { useQuickAdd } from '../../hooks/useQuickAdd'
import { useNotifications } from '../../hooks/useNotifications'
import { Modal } from '../ui/modal'
import { BellIcon } from '../ui/icons'
import { NotificationsContext } from './notificationsContext'
import { NotificationPanel } from './notificationPanel'

const SEEN_KEY = (userId) => `fundora:seen-notifications:${userId}`
const DOT = { alert: 'bg-alert', cyan: 'bg-cyan-stroke' }

// Read state lives on this device only
function readSeen(userId) {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY(userId))) || [] } catch { return [] }
}
function writeSeen(userId, keys) {
  try { localStorage.setItem(SEEN_KEY(userId), JSON.stringify(keys)) } catch { /* storage full or blocked */ }
}

// Loads active recurring bills and owns the notification panel
export function NotificationsProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id
  const { dataVersion, notifySaved } = useQuickAdd()
  const [recurring, setRecurring] = useState([])
  const [accounts, setAccounts] = useState(new Map())
  // Keys that were unread when the panel opened, marked "new" inside it
  const [fresh, setFresh] = useState(new Set())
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
    Promise.all([fetchCached('banks', userId, 'id, name'), fetchCached('credit_cards', userId, 'id, name')])
      .then(([banks, cards]) => {
        if (!cancelled) setAccounts(new Map([...(banks.data || []), ...(cards.data || [])].map(a => [a.id, a.name])))
      })
    return () => { cancelled = true }
  }, [userId, dataVersion])

  const notes = useMemo(() => dueNotifications(recurring, new Date()), [recurring])
  const unread = useMemo(() => unreadOf(notes, seen), [notes, seen])

  // Opening marks everything shown as read
  const noteKeys = notes.map(n => n.key).join('|')
  const unreadKeys = unread.map(n => n.key).join('|')
  const openPanel = useCallback(() => {
    const keys = noteKeys ? noteKeys.split('|') : []
    setFresh(new Set(unreadKeys ? unreadKeys.split('|') : []))
    setSeen(keys)
    writeSeen(userId, keys)
    setPayError('')
    setIsOpen(true)
  }, [noteKeys, unreadKeys, userId])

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
          <NotificationPanel notes={notes} now={new Date()} fresh={fresh} accounts={accounts}
            nextUp={nextUpcoming(recurring, new Date())} onPay={handlePay} paying={paying} error={payError} />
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
