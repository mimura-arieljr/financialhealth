import { createContext } from 'react'

// Exit animations run this long before the overlay unmounts
export const EXIT_MS = 260
// Rail add options: per-item duration and the delay between items
export const RAIL_IN_MS = 560
export const RAIL_OUT_MS = 420
export const RAIL_STAGGER_MS = 100
// How long the Saved tick shows before the modal closes
export const SAVED_MS = 1000

// Lets anything inside a modal close it with the exit animation
export const ModalContext = createContext(null)
