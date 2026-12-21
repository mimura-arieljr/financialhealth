import { monthKey, shiftMonth, daysInMonth, monthName, pctChange } from './utils'

const sum = (rows) => rows.reduce((s, r) => s + Number(r.amount), 0)
const pad = (n) => String(n).padStart(2, '0')

export const sumInMonth = (rows, key) => sum(rows.filter(r => r.date?.slice(0, 7) === key))

const sumBetween = (rows, from, to) => sum(rows.filter(r => r.date && r.date >= from && r.date <= to))

// "More/less than" comparison (spec 6.2)
// - current month: day 1 to today vs the same point last month (clamped)
// - past month: full month vs full previous month
// - '' (All months) or previous 0: no comparison
export function compareMonth(rows, key, now) {
  if (!key) return { current: sum(rows), previous: null, pct: null, against: null }
  const prevKey = shiftMonth(key, -1)
  let current, previous, against
  if (key === monthKey(now)) {
    const day = now.getDate()
    current = sumBetween(rows, `${key}-01`, `${key}-${pad(day)}`)
    previous = sumBetween(rows, `${prevKey}-01`, `${prevKey}-${pad(Math.min(day, daysInMonth(prevKey)))}`)
    against = `this point in ${monthName(prevKey)}`
  } else {
    current = sumInMonth(rows, key)
    previous = sumInMonth(rows, prevKey)
    against = monthName(prevKey)
  }
  if (!previous) return { current, previous, pct: null, against: null }
  return { current, previous, pct: pctChange(current, previous), against }
}

// Cash expenses and settled card expenses leave the bank; unsettled card charges do not yet
const leavesBank = (e) => e.credit_card_id === null || e.credit_card_id === undefined || e.is_card_settled === true

export function computeBankBalances({ banks, expenses, revenues, transfers }, asOf) {
  const inRange = (r) => !asOf || (r.date && r.date <= asOf)
  const exp = expenses.filter(inRange)
  const rev = revenues.filter(inRange)
  const tr = transfers.filter(inRange)
  return banks.map(bank => ({
    ...bank,
    balance: Number(bank.initial_balance)
      - sum(exp.filter(e => e.bank_id === bank.id && leavesBank(e)))
      + sum(rev.filter(r => r.bank_id === bank.id))
      - sum(tr.filter(t => t.from_bank_id === bank.id))
      + sum(tr.filter(t => t.to_bank_id === bank.id)),
  }))
}

export function bankMonthFlow(bankId, { expenses, revenues, transfers }, key) {
  const inMonth = (r) => r.date?.slice(0, 7) === key
  return sum(revenues.filter(r => inMonth(r) && r.bank_id === bankId))
    + sum(transfers.filter(t => inMonth(t) && t.to_bank_id === bankId))
    - sum(transfers.filter(t => inMonth(t) && t.from_bank_id === bankId))
    - sum(expenses.filter(e => inMonth(e) && e.bank_id === bankId && leavesBank(e)))
}

// A card charge not yet settled; cash expenses count as paid
export const isUnpaid = (e) => Boolean(e.credit_card_id) && e.is_card_settled === false

export function cardDebt(expenses) {
  const unpaid = expenses.filter(isUnpaid)
  return { total: sum(unpaid), cardCount: new Set(unpaid.map(e => e.credit_card_id)).size }
}

// Spend per category, biggest first; no category or a deleted one counts as "Uncategorised"
export function categoryTotals(expenses, categories, key) {
  const names = new Map(categories.map(c => [c.id, c.name]))
  const totals = new Map()
  for (const e of expenses) {
    if (key && e.date?.slice(0, 7) !== key) continue
    const id = names.has(e.category_id) ? e.category_id : null
    totals.set(id, (totals.get(id) || 0) + Number(e.amount))
  }
  return [...totals.entries()]
    .map(([id, value]) => ({ id, name: id === null ? 'Uncategorised' : names.get(id), value }))
    .filter(c => c.value > 0)
    .sort((a, b) => b.value - a.value)
}

// Middle value; mean of the two middle values for an even count
export function median(values) {
  if (values.length === 0) return 0
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

// Full months before now, skipping any before the first logged row (oldest first)
function historyKeys({ revenues, expenses }, now, size) {
  const dated = [...revenues, ...expenses].map(r => r.date).filter(Boolean)
  if (dated.length === 0) return []
  const first = dated.reduce((a, b) => (a < b ? a : b)).slice(0, 7)
  const current = monthKey(now)
  return Array.from({ length: size }, (_, i) => shiftMonth(current, i - size)).filter(k => k >= first)
}

// A normal month: medians of monthly income and spending; null under 3 full months
export function typicalMonth({ revenues, expenses }, now, size = 6) {
  const keys = historyKeys({ revenues, expenses }, now, size)
  if (keys.length < 3) return null
  const income = median(keys.map(k => sumInMonth(revenues, k)))
  const spending = median(keys.map(k => sumInMonth(expenses, k)))
  const savings = income - spending
  return { keys, income, spending, savings, rate: income > 0 ? Math.round((savings / income) * 100) : null }
}

// Starting balances + revenues - all expenses up to asOf
// - Card charges count settled or not, so this equals banks minus unpaid cards
// - Transfers between own banks cancel out
export function netCashAsOf({ banks, revenues, expenses }, asOf) {
  const upTo = (r) => r.date && (!asOf || r.date <= asOf)
  return sum(banks.map(b => ({ amount: b.initial_balance }))) + sum(revenues.filter(upTo)) - sum(expenses.filter(upTo))
}

// Cash after each of the next `count` months at a steady monthly saving
export function projectCash(start, monthlySavings, fromKey, count = 12) {
  return Array.from({ length: count }, (_, i) => ({ key: shiftMonth(fromKey, i + 1), cash: start + (i + 1) * monthlySavings }))
}

// Months more than `threshold` x typical, with their 3 biggest items (recurring bills skipped)
export function leftOutMonths({ revenues, expenses }, typical, recurringDescriptions, threshold = 1.25) {
  const norm = (d) => (d || '').trim().toLowerCase()
  const recurring = new Set(recurringDescriptions.map(norm))
  const kinds = [
    { kind: 'income', rows: revenues, typical: typical.income, keep: () => true },
    { kind: 'spending', rows: expenses, typical: typical.spending, keep: (r) => !recurring.has(norm(r.description)) },
  ]
  const out = []
  for (const key of typical.keys) {
    for (const k of kinds) {
      const total = sumInMonth(k.rows, key)
      if (total <= k.typical * threshold) continue
      const items = k.rows
        .filter(r => r.date?.slice(0, 7) === key && k.keep(r))
        .map(r => ({ description: r.description || 'No description', amount: Number(r.amount) }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 3)
      out.push({ key, kind: k.kind, total, above: total - k.typical, items })
    }
  }
  return out
}

// Month cash first drops below zero; only when it starts at or above zero and is falling
export function runOutMonth(start, monthlySavings, fromKey, count = 12) {
  if (start < 0 || monthlySavings >= 0) return null
  return projectCash(start, monthlySavings, fromKey, count).find(p => p.cash < 0)?.key ?? null
}

// Months net cash would last at typical spending; '0' when none left, null with no spending
export function monthsOfCover(cash, spending) {
  if (!(spending > 0)) return null
  return cash <= 0 ? '0' : (cash / spending).toFixed(1)
}
