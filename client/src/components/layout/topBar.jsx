import { useLayoutEffect, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { SparkleIcon, GearIcon } from '../ui/icons'
import { ShellSlotTarget } from './shellSlot'
import { NotificationBell } from './notifications'

const TABS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/expenses', label: 'Expenses' },
  { to: '/revenues', label: 'Revenues' },
  { to: '/recurring', label: 'Recurring' },
  { to: '/transfers', label: 'Transfers' },
  { to: '/analytics', label: 'Analytics' },
]

const ROUND = 'w-10 h-10 rounded-full grid place-items-center shrink-0 transition-colors'

// Moves the dark highlight under the active tab; it slides on navigation and jumps on resize
function useTabHighlight(navRef, pillRef) {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    const nav = navRef.current
    const pill = pillRef.current
    if (!nav || !pill) return
    const place = (slide) => {
      const active = nav.querySelector('[aria-current="page"]')
      const wasShown = pill.dataset.shown === 'true'
      pill.style.transitionDuration = slide && wasShown ? '' : '0ms'
      if (active) {
        pill.style.transform = `translateX(${active.offsetLeft}px)`
        pill.style.width = `${active.offsetWidth}px`
      }
      pill.style.opacity = active ? '1' : '0'
      pill.dataset.shown = String(Boolean(active))
    }
    place(true)
    const jump = () => place(false)
    window.addEventListener('resize', jump)
    document.fonts?.ready.then(jump)
    return () => window.removeEventListener('resize', jump)
  }, [navRef, pillRef, pathname])
}

export function LogoPill() {
  return (
    <Link to="/" className="inline-flex items-center gap-2 bg-card rounded-full pl-1.5 pr-4 max-[379px]:pr-1.5 h-11 font-bold text-[15px] tracking-tight shrink-0">
      <span className="w-8 h-8 rounded-full bg-hero grid place-items-center">
        <img src="/fundora_logo.svg" alt="" className="w-5 h-5" />
      </span>
      <span className="max-[379px]:sr-only">Fundora</span>
    </Link>
  )
}

export function TopBar({ email }) {
  const navRef = useRef(null)
  const pillRef = useRef(null)
  useTabHighlight(navRef, pillRef)

  return (
    <header className="max-w-shell mx-auto px-4 lg:px-6 pt-[calc(0.75rem+env(safe-area-inset-top))] lg:pt-5 pb-4 lg:pb-6 flex items-center justify-between gap-3">
      <LogoPill />

      <nav ref={navRef} aria-label="Main" className="hidden lg:flex relative bg-card rounded-full p-1.5 gap-0.5">
        <span ref={pillRef} aria-hidden="true" className="absolute left-0 top-1.5 bottom-1.5 rounded-full bg-ink opacity-0 transition-[transform,width,opacity] duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none" />
        {TABS.map(t => (
          <NavLink key={t.to} to={t.to} end={t.end} viewTransition
            className={({ isActive }) => `relative px-4 h-9 inline-flex items-center rounded-full text-sm font-medium transition-colors duration-500 ${isActive ? 'text-white' : 'text-[#4B5563] hover:text-ink hover:bg-sub'}`}>
            {t.label}
          </NavLink>
        ))}
      </nav>

      <div className="hidden lg:flex items-center gap-2 min-w-0">
        <NavLink to="/ai" viewTransition aria-label="AI Chat" title="AI Chat"
          className={({ isActive }) => `${ROUND} bg-ink text-cyan ${isActive ? 'ring-2 ring-cyan-ink ring-offset-2 ring-offset-canvas' : 'hover:bg-ink/85'}`}>
          <SparkleIcon className="w-5 h-5" />
        </NavLink>
        <NotificationBell className={`${ROUND} bg-card hover:bg-sub`} />
        <NavLink to="/settings" viewTransition aria-label="Settings" title="Settings"
          className={({ isActive }) => `${ROUND} ${isActive ? 'bg-ink text-white' : 'bg-card hover:bg-sub'}`}>
          <GearIcon className="w-5 h-5" />
        </NavLink>
        <div className="flex items-center gap-2 bg-card rounded-full pl-1 pr-4 h-10 min-w-0 max-w-[240px]">
          <span className="w-8 h-8 rounded-full bg-mark-bg text-cyan-ink grid place-items-center text-xs font-bold shrink-0">
            {(email || '?').charAt(0).toUpperCase()}
          </span>
          <span className="text-xs text-muted truncate">{email}</span>
        </div>
      </div>

      {/* Mobile: the page's month switcher, or the AI button when the page has none */}
      <div className="lg:hidden flex items-center gap-2 min-w-0">
        <ShellSlotTarget className="peer empty:hidden" />
        <Link to="/ai" aria-label="AI Chat" className={`${ROUND} hidden peer-empty:grid bg-ink text-cyan`}>
          <SparkleIcon className="w-5 h-5" />
        </Link>
        <NotificationBell className={`${ROUND} bg-card`} />
      </div>
    </header>
  )
}
