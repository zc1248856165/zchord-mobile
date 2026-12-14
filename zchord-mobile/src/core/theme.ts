import themeActions from '@/store/theme/action'
import { getTheme } from '@/theme/themes'
import { updateSetting } from './common'

let themeRequest = 0

export const setShouldUseDarkColors = (shouldUseDarkColors: boolean) => {
  themeActions.setShouldUseDarkColors(shouldUseDarkColors)
}

export async function refreshTheme() {
  const request = ++themeRequest
  const theme = await getTheme()
  if (request === themeRequest) themeActions.setTheme(theme)
}

export const setTheme = (id: string) => {
  updateSetting({ 'theme.id': id, 'common.isAutoTheme': false })
}
