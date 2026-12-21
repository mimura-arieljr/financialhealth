import { describe, it, expect } from 'vitest'
import { sumInMonth, compareMonth, computeBankBalances, bankMonthFlow, cardDebt, categoryTotals, isUnpaid, median, typicalMonth, netCashAsOf, projectCash, leftOutMonths, runOutMonth, monthsOfCover } from './finance'

const NOW = new Date(2026, 10, 21)
const rows = [
  { amount: 100, date: '2026-11-03' },
  { amount: '50', date: '2026-11-21' },
  { amount: 999, date: '2026-11-25' },
  { amount: 200, date: '2026-10-10' },
  { amount: 300, date: '2026-10-22' },
  { amount: 250, date: '2026-09-30' },
]

describe('compareMonth', () => {
  it('current month compares with the same point last month', () => {
    expect(compareMonth(rows, '2026-11', NOW)).toEqual({ current: 150, previous: 200, pct: -25, against: 'this point in October' })
  })
  it('past month compares full months', () => {
    expect(compareMonth(rows, '2026-10', NOW)).toEqual({ current: 500, previous: 250, pct: 100, against: 'September' })
  })
  it('all months drops the comparison', () => {
    expect(compareMonth(rows, '', NOW)).toEqual({ current: 1899, previous: null, pct: null, against: null })
  })
  it('previous zero drops the comparison', () => {
    expect(compareMonth(rows, '2026-09', NOW)).toEqual({ current: 250, previous: 0, pct: null, against: null })
  })
  it('clamps to February', () => {
    const r = [{ amount: 10, date: '2026-02-28' }, { amount: 20, date: '2026-03-31' }]
    expect(compareMonth(r, '2026-03', new Date(2026, 2, 31))).toEqual({ current: 20, previous: 10, pct: 100, against: 'this point in February' })
  })
  it('sumInMonth', () => expect(sumInMonth(rows, '2026-11')).toBe(1149))
})

const data = {
  banks: [{ id: 'b1', name: 'BPI', initial_balance: 1000 }, { id: 'b2', name: 'GCash', initial_balance: '200' }],
  expenses: [
    { amount: 100, date: '2026-11-02', bank_id: 'b1', credit_card_id: null, is_card_settled: null },
    { amount: '300', date: '2026-11-03', bank_id: 'b1', credit_card_id: 'c1', is_card_settled: false },
    { amount: 50, date: '2026-10-20', bank_id: 'b1', credit_card_id: 'c1', is_card_settled: true },
  ],
  revenues: [{ amount: '500.00', date: '2026-11-15', bank_id: 'b1' }],
  transfers: [{ amount: 150, date: '2026-10-25', from_bank_id: 'b1', to_bank_id: 'b2' }],
}

describe('balances', () => {
  it('current balances', () => {
    expect(computeBankBalances(data).map(b => b.balance)).toEqual([1200, 350])
  })
  it('as of last month end', () => {
    expect(computeBankBalances(data, '2026-10-31').map(b => b.balance)).toEqual([800, 350])
  })
  it('bankMonthFlow', () => {
    expect(bankMonthFlow('b1', data, '2026-11')).toBe(400)
    expect(bankMonthFlow('b2', data, '2026-11')).toBe(0)
    expect(bankMonthFlow('b2', data, '2026-10')).toBe(150)
  })
  it('cardDebt', () => expect(cardDebt(data.expenses)).toEqual({ total: 300, cardCount: 1 }))
  it('empty data', () => {
    const empty = { banks: [], expenses: [], revenues: [], transfers: [] }
    expect(computeBankBalances(empty)).toEqual([])
    expect(cardDebt([])).toEqual({ total: 0, cardCount: 0 })
    expect(compareMonth([], '2026-11', NOW)).toEqual({ current: 0, previous: 0, pct: null, against: null })
  })
})

describe('categoryTotals', () => {
  const cats = [{ id: 'f', name: 'Food' }, { id: 'b', name: 'Bills' }]
  const exps = [
    { amount: 100, date: '2026-11-02', category_id: 'f' },
    { amount: '50', date: '2026-11-03', category_id: 'f' },
    { amount: 300, date: '2026-11-04', category_id: 'b' },
    { amount: 20, date: '2026-11-05', category_id: null },
    { amount: 5, date: '2026-11-06', category_id: 'gone' },
    { amount: 999, date: '2026-10-01', category_id: 'f' },
  ]
  it('sums one month, uncategorised and deleted categories together', () => {
    expect(categoryTotals(exps, cats, '2026-11')).toEqual([
      { id: 'b', name: 'Bills', value: 300 },
      { id: 'f', name: 'Food', value: 150 },
      { id: null, name: 'Uncategorised', value: 25 },
    ])
  })
  it('all months', () => expect(categoryTotals(exps, cats, '')[0]).toEqual({ id: 'f', name: 'Food', value: 1149 }))
  it('empty', () => expect(categoryTotals([], cats, '2026-11')).toEqual([]))
})

describe('isUnpaid', () => {
  it('unsettled card charge', () => expect(isUnpaid({ credit_card_id: 'c', is_card_settled: false })).toBe(true))
  it('settled card charge', () => expect(isUnpaid({ credit_card_id: 'c', is_card_settled: true })).toBe(false))
  it('cash counts as paid', () => expect(isUnpaid({ credit_card_id: null, is_card_settled: false })).toBe(false))
})

// Typical month fixture: Jun to Nov full months, December is the current month
const DEC = new Date(2026, 11, 21)
const tmExpenses = [
  { description: 'Food', amount: 100, date: '2026-06-10' },
  { description: 'Food', amount: '200', date: '2026-07-10' },
  { description: 'Food', amount: 300, date: '2026-08-10' },
  { description: 'Food', amount: 400, date: '2026-09-10' },
  { description: 'MacBook', amount: 700, date: '2026-10-26' },
  { description: 'Condo Rent', amount: 300, date: '2026-10-11' },
  { description: 'Food', amount: 500, date: '2026-11-10' },
  { description: 'Gift', amount: 9999, date: '2026-12-05' },
  { description: 'No date', amount: 5, date: null },
]
const tmRevenues = [
  { description: 'Salary', amount: 1000, date: '2026-06-15' },
  { description: 'Salary', amount: '1000', date: '2026-07-15' },
  { description: 'Salary', amount: 1000, date: '2026-08-15' },
  { description: 'Salary', amount: 1000, date: '2026-09-15' },
  { description: 'Salary', amount: 1000, date: '2026-10-15' },
  { description: 'Backpay', amount: 3000, date: '2026-11-19' },
]

describe('median', () => {
  it('odd, even and empty', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 3, 2])).toBe(2.5)
    expect(median([])).toBe(0)
  })
})

describe('typicalMonth', () => {
  it('medians of the last 6 full months', () => {
    expect(typicalMonth({ revenues: tmRevenues, expenses: tmExpenses }, DEC)).toEqual({
      keys: ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'],
      income: 1000, spending: 350, savings: 650, rate: 65,
    })
  })
  it('skips months before the first logged row', () => {
    const from = (rows) => rows.filter(r => r.date >= '2026-09-01')
    expect(typicalMonth({ revenues: from(tmRevenues), expenses: from(tmExpenses) }, DEC).keys).toEqual(['2026-09', '2026-10', '2026-11'])
  })
  it('null under 3 full months', () => {
    const from = (rows) => rows.filter(r => r.date >= '2026-10-01')
    expect(typicalMonth({ revenues: from(tmRevenues), expenses: from(tmExpenses) }, DEC)).toBeNull()
  })
  it('rate null with no income', () => {
    expect(typicalMonth({ revenues: [], expenses: tmExpenses }, DEC).rate).toBeNull()
  })
})

describe('netCashAsOf', () => {
  const banks = [{ id: 'a', initial_balance: '1000' }, { id: 'b', initial_balance: 500 }]
  const rev = [{ amount: 300, date: '2026-11-05', bank_id: 'a' }, { amount: 50, date: '2026-12-02', bank_id: 'b' }]
  const exp = [
    { amount: 100, date: '2026-11-10', bank_id: 'a', credit_card_id: null, is_card_settled: null },
    { amount: 40, date: '2026-11-12', bank_id: 'a', credit_card_id: 'c', is_card_settled: true },
    { amount: 60, date: '2026-11-20', bank_id: 'b', credit_card_id: 'c', is_card_settled: false },
  ]
  const transfers = [{ amount: 200, date: '2026-11-15', from_bank_id: 'a', to_bank_id: 'b' }]
  const data = { banks, revenues: rev, expenses: exp, transfers }
  it('equals bank balances minus unpaid card charges today', () => {
    const banksTotal = computeBankBalances(data).reduce((s, b) => s + b.balance, 0)
    expect(netCashAsOf(data)).toBe(banksTotal - cardDebt(exp).total)
    expect(netCashAsOf(data)).toBe(1650)
  })
  it('stops at asOf', () => expect(netCashAsOf(data, '2026-11-30')).toBe(1600))
})

describe('projectCash', () => {
  it('adds savings each month after fromKey', () => {
    expect(projectCash(1000, 100, '2026-12', 3)).toEqual([
      { key: '2027-01', cash: 1100 }, { key: '2027-02', cash: 1200 }, { key: '2027-03', cash: 1300 },
    ])
  })
  it('defaults to 12 months', () => expect(projectCash(0, -10, '2026-12')).toHaveLength(12))
})

describe('leftOutMonths', () => {
  const data = { revenues: tmRevenues, expenses: tmExpenses }
  const typical = typicalMonth(data, DEC)
  const out = leftOutMonths(data, typical, ['condo rent '])
  it('lists months over 25% above typical', () => {
    expect(out.map(o => [o.key, o.kind, o.total, o.above])).toEqual([
      ['2026-10', 'spending', 1000, 650],
      ['2026-11', 'income', 3000, 2000],
      ['2026-11', 'spending', 500, 150],
    ])
  })
  it('skips recurring items, case and spaces ignored', () => {
    expect(out[0].items).toEqual([{ description: 'MacBook', amount: 700 }])
  })
  it('keeps the 3 biggest items, biggest first', () => {
    const many = [1, 5, 3, 4].map(n => ({ description: `x${n}`, amount: n * 1000, date: '2026-11-02' }))
    const big = leftOutMonths({ revenues: tmRevenues, expenses: [...tmExpenses, ...many] }, typical, [])
    expect(big.find(o => o.key === '2026-11' && o.kind === 'spending').items.map(i => i.amount)).toEqual([5000, 4000, 3000])
  })
  it('empty when nothing is above the threshold', () => {
    expect(leftOutMonths(data, { ...typical, income: 1e9, spending: 1e9 }, [])).toEqual([])
  })
})

describe('runOutMonth', () => {
  it('first month below zero when savings are negative', () => {
    expect(runOutMonth(250, -100, '2026-12')).toBe('2027-03')
  })
  it('null when already below zero but recovering', () => {
    expect(runOutMonth(-500, 100, '2026-12')).toBeNull()
  })
  it('null when cash lasts the 12 months', () => {
    expect(runOutMonth(5000, -100, '2026-12')).toBeNull()
  })
})

describe('monthsOfCover', () => {
  it('net cash over typical spending, one decimal', () => expect(monthsOfCover(709283.3, 118194.475)).toBe('6.0'))
  it('0 when net cash is at or below zero', () => expect(monthsOfCover(-500, 100)).toBe('0'))
  it('null with no spending', () => expect(monthsOfCover(500, 0)).toBeNull())
})

describe('leftOutMonths labels', () => {
  it('names an item with no description', () => {
    const exp = [...tmExpenses, { description: null, amount: 800, date: '2026-11-03' }]
    const typical = typicalMonth({ revenues: tmRevenues, expenses: tmExpenses }, DEC)
    const nov = leftOutMonths({ revenues: tmRevenues, expenses: exp }, typical, []).find(o => o.key === '2026-11' && o.kind === 'spending')
    expect(nov.items[0]).toEqual({ description: 'No description', amount: 800 })
  })
})
