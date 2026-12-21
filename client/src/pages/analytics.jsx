import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { fetchCached } from '../lib/cache'
import { useAuth } from '../hooks/useAuth'
import { useQuickAdd } from '../hooks/useQuickAdd'
import { analyticsHeadline } from '../lib/headlines'
import { typicalMonth, netCashAsOf, projectCash, leftOutMonths, runOutMonth, monthsOfCover } from '../lib/finance'
import { fmtMoney, fmtShort, getLast12Months, monthKey, monthName, monthShort, monthLabel, daysInMonth } from '../lib/utils'
import { Card, Panel } from '../components/ui/card'
import { Chip } from '../components/ui/pill'
import { PageHeader } from '../components/ui/pageHeader'
import { EmptyState } from '../components/ui/emptyState'
import { Loading } from '../components/ui/spinner'
import { Ring } from '../components/charts/ring'
import { AreaTrend } from '../components/charts/areaTrend'
import { BarSeries } from '../components/charts/barSeries'
import { ChartLegend } from '../components/charts/chartTooltip'

const INK = '#0E1116'
const CYAN = '#00E5F2'
const BELOW_AVG = '#E5E7EB'

const sumKey = (rows, key) => rows.filter(r => r.date?.slice(0, 7) === key).reduce((s, r) => s + Number(r.amount), 0)
// "Jan '27" when the year turns, otherwise the short month
const barLabel = (key) => key.endsWith('-01') ? `${monthShort(key)} '${key.slice(2, 4)}` : monthShort(key)

export default function Analytics() {
  const { user } = useAuth()
  const userId = user?.id
  const { dataVersion } = useQuickAdd()
  const [loading, setLoading] = useState(true)
  const [expenses, setExpenses] = useState([])
  const [revenues, setRevenues] = useState([])
  const [banks, setBanks] = useState([])
  const [recurring, setRecurring] = useState([])

  useEffect(() => {
    if (!userId) return
    Promise.all([
      supabase.from('expenses').select('id, description, amount, date, category_id, bank_id, credit_card_id, is_card_settled').eq('user_id', userId),
      supabase.from('revenues').select('id, description, amount, date, bank_id').eq('user_id', userId),
      fetchCached('banks', userId, 'id, name, initial_balance'),
      supabase.from('recurring_expenses').select('description').eq('user_id', userId).eq('is_active', true),
    ]).then(([expRes, revRes, bankRes, recRes]) => {
      if (!expRes.error) setExpenses(expRes.data)
      if (!revRes.error) setRevenues(revRes.data)
      if (!bankRes.error) setBanks(bankRes.data)
      if (!recRes.error) setRecurring(recRes.data.map(r => r.description))
      setLoading(false)
    })
  }, [userId, dataVersion])

  // 1. Typical month: medians of the last 6 full months
  const now = new Date()
  const currentMonth = monthKey(now)
  const typical = typicalMonth({ revenues, expenses }, now)
  const savingsRate = typical?.rate ?? null
  const savingsLabel = savingsRate === null ? ''
    : savingsRate >= 20 ? 'Healthy'
      : savingsRate >= 0 ? 'Below target'
        : 'Spending exceeds income'
  const leftOut = typical ? leftOutMonths({ revenues, expenses }, typical, recurring) : []

  // 2. Net worth, last 12 months (same maths as before)
  const last12 = getLast12Months()
  const initialTotal = banks.reduce((s, b) => s + Number(b.initial_balance), 0)
  const netWorthData = last12.map(({ key, label }) => {
    const totalRev = revenues.filter(r => r.date?.slice(0, 7) <= key).reduce((s, r) => s + Number(r.amount), 0)
    const totalExp = expenses
      .filter(e => e.date?.slice(0, 7) <= key && (e.credit_card_id === null || e.is_card_settled === true))
      .reduce((s, e) => s + Number(e.amount), 0)
    return { month: label, 'Net Worth': initialTotal + totalRev - totalExp }
  })
  const netWorthFlat = netWorthData.every(d => d['Net Worth'] === netWorthData[0]['Net Worth'])
  const netWorthChange = netWorthData[netWorthData.length - 1]['Net Worth'] - netWorthData[0]['Net Worth']

  // 3. Cash projection: net cash now plus typical savings each month
  const cashNow = netCashAsOf({ banks, revenues, expenses })
  const projection = typical ? projectCash(cashNow, typical.savings, currentMonth) : []
  const cashEnd = projection.at(-1)
  const runsOut = typical ? runOutMonth(cashNow, typical.savings, currentMonth) : null
  const cover = typical ? monthsOfCover(cashNow, typical.spending) : null
  const cashBars = typical ? [
    ...typical.keys.map(key => ({ month: barLabel(key), Cash: netCashAsOf({ banks, revenues, expenses }, `${key}-${daysInMonth(key)}`), kind: 'actual' })),
    { month: barLabel(currentMonth), Cash: cashNow, kind: 'now' },
    ...projection.map(p => ({ month: barLabel(p.key), Cash: p.cash, kind: 'projected' })),
  ] : []

  // 4. Income consistency, last 12 months
  const incomeData = last12.map(({ key, label }) => ({ month: label, Revenue: sumKey(revenues, key) }))
  const avgMonthlyRevenue = incomeData.reduce((s, d) => s + d.Revenue, 0) / 12

  if (loading) return <Loading />

  return (
    <div className="motion-stagger">
      <PageHeader
        title="Analytics"
        headline={analyticsHeadline({ savingsRate, hasHistory: Boolean(typical) })}
        chips={<>
          {typical && <Chip dot={typical.savings < 0 ? 'alert' : 'cyan'}>Saving {fmtShort(typical.savings)} in a typical month</Chip>}
          {cashEnd && <Chip dot={cashEnd.cash < 0 ? 'alert' : 'cyan'}>Net cash in 12 months {fmtShort(cashEnd.cash)}</Chip>}
          {!netWorthFlat && <Chip dot={netWorthChange < 0 ? 'alert' : 'good'}>Net worth {netWorthChange < 0 ? '↓' : '↑'} {fmtShort(Math.abs(netWorthChange))} in 12 months</Chip>}
        </>}
      />

      <div className="grid lg:grid-cols-[1fr_1.6fr] gap-4 motion-stagger">
        <Card title="Typical month" subtitle={typical && `Median of ${monthName(typical.keys[0])} to ${monthLabel(typical.keys.at(-1))}`}>
          {!typical ? (
            <EmptyState title="Not enough history yet" body="Fundora needs 3 full months of income and spending." />
          ) : savingsRate === null ? (
            <EmptyState title="No income in these months" body="Log your income to see how much you save in a typical month." />
          ) : (
            <div className="flex flex-col items-center gap-3 py-2">
              <Ring value={savingsRate} target={20}>
                <div>
                  <p className="text-[28px] font-bold tracking-tight tnum leading-none">{savingsRate}%</p>
                  <p className={`text-xs font-semibold mt-1 ${savingsRate < 0 ? 'text-alert' : savingsRate >= 20 ? 'text-good' : 'text-muted'}`}>{savingsLabel}</p>
                </div>
              </Ring>
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
                <span><span className="text-muted">In</span> <span className="font-bold tnum">{fmtMoney(typical.income)}</span></span>
                <span><span className="text-muted">Out</span> <span className="font-bold tnum">{fmtMoney(typical.spending)}</span></span>
                <span><span className="text-muted">Saves</span> <span className={`font-bold tnum ${typical.savings < 0 ? 'text-alert' : ''}`}>{fmtMoney(typical.savings)}</span></span>
              </div>
              <p className="text-[11px] text-faint">Black tick marks the 20% target</p>
            </div>
          )}
        </Card>

        <Card title="Cash projection" subtitle="Net cash (banks minus unpaid cards) if every month is typical"
          action={typical && <ChartLegend items={[{ name: 'Actual', color: INK }, { name: 'Now', color: CYAN }, { name: 'Projected', className: 'hatch' }]} />}>
          {!typical ? (
            <EmptyState title="Not enough history yet" body="The projection starts once Fundora has 3 full months of history." />
          ) : (
            <>
              <p className={`text-[30px] font-bold tracking-[-0.03em] tnum leading-tight ${cashEnd.cash < 0 ? 'text-alert' : ''}`}>{fmtMoney(cashEnd.cash)}</p>
              <p className="text-xs text-muted mt-1">
                net cash by {monthLabel(cashEnd.key)} · now <span className="font-semibold text-ink tnum">{fmtMoney(cashNow)}</span>
                {' · '}<span className="font-semibold text-ink tnum">{fmtMoney(typical.savings, { sign: true })}</span> a month
                {cover !== null && <> · <span className="font-semibold text-ink tnum">{cover}</span> months of cover</>}
              </p>
              {runsOut && <p className="text-xs font-semibold text-alert mt-1">Cash runs out in {monthLabel(runsOut)} at this rate</p>}
              <div className="mt-3">
                <BarSeries data={cashBars} xKey="month" height={190}
                  bars={[{ key: 'Cash', name: 'Net cash' }]}
                  colorFor={(d) => d.kind === 'projected' ? 'hatch' : d.kind === 'now' ? CYAN : INK} />
              </div>
            </>
          )}
        </Card>
      </div>

      {leftOut.length > 0 && (
        <Card title="Left out of your typical month" subtitle="Big months the median ignores" className="mt-4">
          <div className="space-y-2">
            {leftOut.map(o => (
              <Panel key={`${o.key}-${o.kind}`}>
                <p className="text-sm">
                  <span className="font-semibold">{monthLabel(o.key)}</span>
                  <span className="text-muted"> · {o.kind} </span>
                  <span className="font-semibold tnum">{fmtMoney(o.total)}</span>
                  <span className="text-muted">, {fmtShort(o.above)} above typical</span>
                </p>
                {o.items.length > 0 && (
                  <p className="text-xs text-muted mt-0.5">{o.items.map(i => `${i.description} ${fmtMoney(i.amount)}`).join(', ')}</p>
                )}
              </Panel>
            ))}
          </div>
        </Card>
      )}

      <Card title="Net worth" subtitle="Total bank balance, last 12 months" className="mt-4">
        {netWorthFlat
          ? <EmptyState title="Not enough transaction history yet" />
          : <AreaTrend data={netWorthData} xKey="month" height={240} endLabel
              series={[{ key: 'Net Worth', name: 'Net worth', stroke: '#06B6D4', fill: CYAN }]} />}
      </Card>

      <Card title="Income consistency" subtitle="Monthly revenue against your 12-month average" className="mt-4"
        action={avgMonthlyRevenue > 0 && <ChartLegend items={[{ name: 'At or above average', color: CYAN }, { name: 'Below average', color: BELOW_AVG }]} />}>
        {avgMonthlyRevenue === 0
          ? <EmptyState title="No income in the last 12 months" />
          : <BarSeries data={incomeData} xKey="month" height={220}
              bars={[{ key: 'Revenue', name: 'Revenue' }]}
              colorFor={(d) => d.Revenue >= avgMonthlyRevenue ? CYAN : BELOW_AVG}
              average={avgMonthlyRevenue} averageLabel={`avg ${fmtShort(avgMonthlyRevenue)}`} />}
      </Card>
    </div>
  )
}
