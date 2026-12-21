import { useEffect, useRef, useState } from 'react'
import { useQuickAdd } from '../../hooks/useQuickAdd'
import { IconButton } from '../ui/button'
import { RAIL_IN_MS, RAIL_OUT_MS, RAIL_STAGGER_MS } from '../ui/motion'
import { PlusIcon, BagIcon, BanknotesIcon, TransferIcon, LogoutIcon } from '../ui/icons'

const ACTIONS = [
  { kind: 'expense', label: 'Add expense', Icon: BagIcon },
  { kind: 'revenue', label: 'Add revenue', Icon: BanknotesIcon },
  { kind: 'transfer', label: 'New transfer', Icon: TransferIcon },
]
const LAST = ACTIONS.length - 1
const IN_TOTAL_MS = RAIL_IN_MS + LAST * RAIL_STAGGER_MS
const OUT_TOTAL_MS = RAIL_OUT_MS + LAST * RAIL_STAGGER_MS

// Name shown beside a rail button on hover or keyboard focus
function RailLabel({ children }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute z-10 left-full top-1/2 -translate-y-1/2 ml-3 bg-ink text-white text-xs font-semibold rounded-full px-2.5 py-1 whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
      {children}
    </span>
  )
}

// Desktop quick actions down the left edge: Add opens the three add options
export function QuickRail({ onSignOut }) {
  const { openQuickAdd } = useQuickAdd()
  // closed, open, or closing (options stay mounted while they animate out)
  const [phase, setPhase] = useState('closed')
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const open = phase === 'open'
  const show = () => { clearTimeout(timer.current); setPhase('open') }
  const hide = () => {
    if (phase !== 'open') return
    setPhase('closing')
    timer.current = setTimeout(() => setPhase('closed'), OUT_TOTAL_MS)
  }
  const add = (kind) => { hide(); openQuickAdd(kind) }

  return (
    <aside aria-label="Quick actions" onKeyDown={e => { if (e.key === 'Escape') hide() }}
      className="hidden lg:flex flex-col items-center gap-2 bg-card rounded-full py-2.5 w-14 self-start sticky top-6 shrink-0 z-30">
      <span className="group relative">
        <IconButton label={open ? 'Close add options' : 'Add'} variant="cyan" size="w-10 h-10" title={undefined}
          aria-expanded={open} aria-controls="rail-add-options" onClick={open ? hide : show}>
          <PlusIcon className={`w-5 h-5 transition-transform duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] ${open ? 'rotate-45' : ''}`} />
        </IconButton>
        {!open && <RailLabel>Add</RailLabel>}
      </span>
      {phase !== 'closed' && (
        // - Grid rows 0fr to 1fr grow and shrink the rail smoothly
        // - -mt-2 and pt-2 cancel the extra gap while collapsed
        <div className={`grid -mt-2 ${open ? 'motion-rail-grow' : 'motion-rail-shrink'}`}
          style={{ animationDuration: `${open ? IN_TOTAL_MS : OUT_TOTAL_MS}ms` }}>
          <div className="min-h-0 overflow-y-clip">
            <div id="rail-add-options" className="flex flex-col items-center gap-2 pt-2" inert={!open}>
              {ACTIONS.map((action, i) => {
                const Icon = action.Icon
                // Open top to bottom, close bottom to top
                const delay = (open ? i : LAST - i) * RAIL_STAGGER_MS
                return (
                  <span key={action.kind} className={`group relative ${open ? 'motion-rail-in' : 'motion-rail-out'}`}
                    style={{ animationDelay: `${delay}ms`, animationDuration: `${open ? RAIL_IN_MS : RAIL_OUT_MS}ms` }}>
                    <IconButton label={action.label} title={undefined} size="w-10 h-10" onClick={() => add(action.kind)}><Icon className="w-[18px] h-[18px]" /></IconButton>
                    <RailLabel>{action.label}</RailLabel>
                  </span>
                )
              })}
            </div>
          </div>
        </div>
      )}
      <span className="w-6 h-px bg-line my-1" />
      <span className="group relative">
        <IconButton label="Sign out" title={undefined} size="w-10 h-10" onClick={onSignOut}><LogoutIcon className="w-[18px] h-[18px]" /></IconButton>
        <RailLabel>Sign out</RailLabel>
      </span>
    </aside>
  )
}
