import { createContext } from 'react'

// Horizontal controls inside the home pager can reserve their own touch sequence.
export const CancelHomeSwipe = createContext<(() => void) | undefined>(undefined)
