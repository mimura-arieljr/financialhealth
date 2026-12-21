import { Link } from 'react-router-dom'
import { weekStrip } from '../../lib/notifications'
import { daysUntil } from '../../lib/recurringStatus'
import { fmtDayMonth, fmtMoney } from '../../lib/utils'
import { useModalClose } from '../../hooks/useModalClose'
import { Button } from '../ui/button'
import { ErrorBanner } from '../ui/errorBanner'
import { CheckIcon } from '../ui/icons'

const WEEKDAY = (date) => new Date(`${date}T00:00`).toLocaleDateString('en-PH', { weekday: 'short' })
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
const total = (notes) => notes.reduce((s, n) => s + Number(n.item.amount), 0)

function whenText({ status }, now) {
  if (status.state === 'overdue') return { text: `Overdue since ${fmtDayMonth(status.dueDate)}`, cls: 'text-alert' }
  if (status.state === 'due-today') return { text: 'Due today', cls: 'text-alert' }
  const days = daysUntil(status.nextDue, now)
  return { text: days === 1 ? 'Due tomorrow' : `Due in ${days} days`, cls: 'text-muted' }
}

// The week at a glance: one column per day, a dot per bill
function WeekStrip({ notes, now }) {
  return (
    <ol className="grid grid-cols-8 gap-1 mt-4" aria-label="Bills over the next 7 days">
      {weekStrip(notes, now).map(d => (
        <li key={d.date} className="flex flex-col items-center gap-1"
          aria-label={`${d.isToday ? 'Today' : d.weekday} ${d.day}: ${d.dots.length ? plural(d.dots.length, 'bill', 'bills') : 'no bills'}`}>
          <span className={`text-[10px] font-semibold ${d.isToday ? 'text-ink' : 'text-faint'}`}>{d.isToday ? 'Today' : d.weekday}</span>
          <span className={`w-8 h-8 rounded-full grid place-items-center text-sm font-bold tnum ${d.isToday ? 'bg-ink text-white' : d.dots.length ? 'bg-sub text-ink' : 'text-faint'}`}>{d.day}</span>
          <span className="flex gap-0.5 h-1.5">
            {d.dots.slice(0, 3).map(dot => <span key={dot.key} className={`w-1.5 h-1.5 rounded-full ${dot.urgent ? 'bg-alert' : 'bg-cyan-stroke'}`} />)}
          </span>
        </li>
      ))}
    </ol>
  )
}

function BillRow({ note, now, account, fresh, onPay, paying }) {
  const when = whenText(note, now)
  const date = note.urgent && note.status.state === 'overdue' ? note.status.dueDate : note.status.nextDue
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className={`relative w-11 h-12 rounded-[12px] flex flex-col items-center justify-center shrink-0 ${note.urgent ? 'bg-alert-bg text-alert' : 'bg-card text-ink'}`}>
        <span className="text-[10px] font-semibold leading-none opacity-80">{WEEKDAY(date)}</span>
        <span className="text-base font-bold tnum leading-tight">{Number(date.slice(8))}</span>
        {fresh && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-cyan-stroke ring-2 ring-sub" title="New" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold truncate">{note.item.description}</p>
        <p className="text-xs mt-0.5 truncate">
          <span className={`font-semibold ${when.cls}`}>{when.text}</span>
          {account && <span className="text-muted"> from {account}</span>}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1.5 shrink-0">
        <span className="text-sm font-bold tnum">{fmtMoney(note.item.amount)}</span>
        {note.urgent && (
          <Button size="sm" variant="cyan" disabled={paying === note.item.id} onClick={() => onPay(note.item)}>
            {paying === note.item.id ? 'Paying...' : 'Pay now'}
          </Button>
        )}
      </div>
    </li>
  )
}

function Group({ title, notes, ...rowProps }) {
  if (notes.length === 0) return null
  return (
    <section className="mt-5">
      <h3 className="flex items-baseline justify-between text-xs font-semibold text-muted mb-2 px-1">
        {title}<span className="tnum">{fmtMoney(total(notes))}</span>
      </h3>
      <ul className="bg-sub rounded-panel p-3 divide-y divide-line">
        {notes.map(n => <BillRow key={n.key} {...rowProps} note={n} fresh={rowProps.fresh.has(n.key)} account={rowProps.accounts.get(n.item.credit_card_id || n.item.bank_id)} />)}
      </ul>
    </section>
  )
}

// Body of the notifications modal: summary, week strip, then bills grouped by urgency
export function NotificationPanel({ notes, now, fresh = new Set(), accounts = new Map(), nextUp, onPay, paying, error }) {
  const close = useModalClose()
  const due = notes.filter(n => n.urgent)
  const upcoming = notes.filter(n => !n.urgent)

  if (notes.length === 0) {
    return (
      <div className="text-center py-4">
        <span className="w-12 h-12 rounded-full bg-good-bg text-good grid place-items-center mx-auto"><CheckIcon className="w-5 h-5" /></span>
        <p className="text-base font-bold mt-3">You're all caught up</p>
        <p className="text-sm text-muted mt-1">No bills due in the next 7 days.</p>
        {nextUp && (
          <p className="text-xs text-muted mt-3">
            Next up: <span className="font-semibold text-ink">{nextUp.item.description}</span>, {fmtMoney(nextUp.item.amount)} on {fmtDayMonth(nextUp.nextDue)}
          </p>
        )}
        <Link to="/recurring" viewTransition onClick={close} className="inline-block mt-5 text-xs font-semibold text-cyan-ink hover:underline">View recurring bills</Link>
      </div>
    )
  }

  const rowProps = { now, fresh, accounts, onPay, paying }
  return (
    <>
      <p className="text-sm text-muted leading-relaxed">
        {due.length > 0 && <><span className="font-bold text-alert">{plural(due.length, 'bill needs', 'bills need')} paying</span>{upcoming.length > 0 ? ' and ' : '.'}</>}
        {upcoming.length > 0 && (due.length > 0
          ? <><span className="font-bold text-ink">{plural(upcoming.length, 'more is', 'more are')}</span> due this week.</>
          : <><span className="font-bold text-ink">{plural(upcoming.length, 'bill is', 'bills are')}</span> due this week.</>)}
      </p>
      <WeekStrip notes={notes} now={now} />
      <Group title="Needs paying" notes={due} {...rowProps} />
      <Group title="This week" notes={upcoming} {...rowProps} />
      <ErrorBanner message={error} />
      <div className="flex justify-end mt-5 pt-4 border-t border-line text-xs">
        <Link to="/recurring" viewTransition onClick={close} className="font-semibold text-cyan-ink hover:underline">View recurring bills</Link>
      </div>
    </>
  )
}
