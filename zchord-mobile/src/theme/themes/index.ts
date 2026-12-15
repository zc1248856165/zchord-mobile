/* eslint-disable @typescript-eslint/no-var-requires */
import { getUserTheme, saveUserTheme } from '@/utils/data'
import themes from '@/theme/themes/themes'
import { defaultTheme, resolveColors, type LocalTheme } from './active'
import { themePreference } from './defaults'
import settingState from '@/store/setting/state'
import themeState from '@/store/theme/state'
import { isUrl } from '@/utils'
import { privateStorageDirectoryPath } from '@/utils/fs'
import { type ImageSourcePropType } from 'react-native'

export const BG_IMAGES = {
  'china_ink.jpg': require('./images/china_ink.jpg') as ImageSourcePropType,
  'jqbg.jpg': require('./images/jqbg.jpg') as ImageSourcePropType,
  'landingMoon.png': require('./images/landingMoon2.png') as ImageSourcePropType,
  'myzcbg.jpg': require('./images/myzcbg.jpg') as ImageSourcePropType,
  'xnkl.png': require('./images/xnkl.png') as ImageSourcePropType,
} as const


let userThemes: LX.Theme[]
export const getAllThemes = async() => {
  // eslint-disable-next-line require-atomic-updates
  userThemes ??= await getUserTheme()
  return {
    themes,
    userThemes,
    dataPath: privateStorageDirectoryPath + '/theme_images',
  }
}

export const saveTheme = async(theme: LX.Theme) => {
  const targetTheme = userThemes.find(t => t.id === theme.id)
  if (targetTheme) Object.assign(targetTheme, theme)
  else userThemes.push(theme)
  await saveUserTheme(userThemes)
}

export const removeTheme = async(id: string) => {
  const index = userThemes.findIndex(t => t.id === id)
  if (index < 0) return
  userThemes.splice(index, 1)
  await saveUserTheme(userThemes)
}

export type { LocalTheme }

export const buildActiveThemeColors = (theme: LX.Theme): LX.ActiveTheme => {
  const image = theme.config.extInfo['bg-image']
  if (!image || (theme.isDark && settingState.setting['theme.hideBgDark'])) return resolveColors(theme)
  const source = theme.isCustom
    ? { uri: isUrl(image) || image.startsWith('file://') ? image : `file://${privateStorageDirectoryPath}/theme_images/${image}` }
    : BG_IMAGES[image as keyof typeof BG_IMAGES]
  return resolveColors(theme, source)
}

export const getTheme = async(): Promise<LX.Theme> => {
  const { id, fallback } = themePreference(settingState.setting, themeState.shouldUseDarkColors)
  const builtin = themes.find(theme => theme.id === id)
  if (builtin) return builtin
  const { userThemes } = await getAllThemes()
  return userThemes.find(theme => theme.id === id) ?? themes.find(theme => theme.id === fallback) ?? defaultTheme
}
