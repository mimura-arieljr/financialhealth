import { useRef } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useScrollReveal } from '../../hooks/useScrollReveal'
import { useAuth } from '../../hooks/useAuth'
import { QuickAddProvider } from './quickAdd'
import { NotificationsProvider } from './notifications'
import { ConfirmProvider } from '../ui/confirmDialog'
import { ShellSlotProvider } from './shellSlot'
import { TopBar } from './topBar'
import { QuickRail } from './quickRail'
import { BottomBar } from './bottomBar'

export default function Layout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const mainRef = useRef(null)
  useScrollReveal(mainRef)

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  return (
    <ShellSlotProvider>
      <ConfirmProvider>
      <QuickAddProvider>
      <NotificationsProvider>
        <div className="min-h-dvh bg-canvas">
          <TopBar email={user?.email} />
          <div className="max-w-shell mx-auto px-4 lg:px-6 flex gap-5 pb-28 lg:pb-12">
            <QuickRail onSignOut={handleSignOut} />
            <main ref={mainRef} className="flex-1 min-w-0 [view-transition-name:page]">
              <Outlet />
            </main>
          </div>
          <BottomBar onSignOut={handleSignOut} />
        </div>
      </NotificationsProvider>
      </QuickAddProvider>
      </ConfirmProvider>
    </ShellSlotProvider>
  )
}
