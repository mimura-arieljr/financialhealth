import { createContext } from 'react'

// Due-bill notifications shared by the top bar bells
export const NotificationsContext = createContext({ unread: [], openPanel: () => {} })
