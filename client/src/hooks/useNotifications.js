import { useContext } from 'react'
import { NotificationsContext } from '../components/layout/notificationsContext'

export function useNotifications() {
  return useContext(NotificationsContext)
}
