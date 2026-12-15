import { createContext } from 'react'
import { defaultTheme, resolveColors } from '@/theme/themes/active'

const state = {
  shouldUseDarkColors: false,
  theme: resolveColors(defaultTheme),
}

export const ThemeContext = createContext(state.theme)

export default state
