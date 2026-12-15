import { type ImageSourcePropType } from 'react-native'
import palettes from './palettes.json'
import themes from './themes'
import { DEFAULT_THEME_ID } from './defaults'

export const defaultTheme = themes.find(theme => theme.id === DEFAULT_THEME_ID)!
export type LocalTheme = typeof themes[number]

export const getPalette = (id: string) => Object.prototype.hasOwnProperty.call(palettes, id)
  ? palettes[id as keyof typeof palettes]
  : undefined

type ColorsKey = keyof LX.Theme['config']['themeColors']
type ExtInfoKey = keyof LX.Theme['config']['extInfo']
const varColorRxp = /^var\((.+)\)$/

// This pure mapping is also used before saved settings have loaded.
export const resolveColors = (theme: LX.Theme, bgImg?: ImageSourcePropType): LX.ActiveTheme => {
  const extInfo = { ...theme.config.extInfo }
  const palette = theme.isCustom ? undefined : getPalette(theme.id)
  for (const [k, v] of Object.entries(extInfo) as Array<[ExtInfoKey, LX.Theme['config']['extInfo'][ExtInfoKey]]>) {
    if (!v.startsWith('var(')) continue
    extInfo[k] = theme.config.themeColors[v.replace(varColorRxp, '$1') as ColorsKey]
  }

  return {
    id: theme.id,
    name: theme.name,
    isDark: theme.isDark,
    ...theme.config.themeColors,
    ...extInfo,
    'c-font': theme.config.themeColors['c-850'],
    'c-font-label': theme.config.themeColors['c-450'],
    'c-primary-font': theme.config.themeColors['c-primary'],
    'c-primary-font-hover': theme.config.themeColors['c-primary-alpha-300'],
    'c-primary-font-active': theme.config.themeColors['c-primary-dark-100-alpha-200'],
    'c-primary-background': theme.config.themeColors['c-primary-light-400-alpha-700'],
    'c-primary-background-hover': theme.config.themeColors['c-primary-light-300-alpha-800'],
    'c-primary-background-active': theme.config.themeColors['c-primary-light-100-alpha-800'],
    'c-primary-input-background': theme.config.themeColors['c-primary-light-400-alpha-700'],
    'c-button-font': theme.config.themeColors['c-primary-alpha-100'],
    'c-button-font-selected': theme.config.themeColors['c-primary-dark-100-alpha-100'],
    'c-button-background': theme.config.themeColors['c-primary-light-400-alpha-700'],
    'c-button-background-selected': theme.config.themeColors['c-primary-alpha-600'],
    'c-button-background-hover': theme.config.themeColors['c-primary-light-300-alpha-600'],
    'c-button-background-active': theme.config.themeColors['c-primary-light-100-alpha-600'],
    'c-list-header-border-bottom': theme.config.themeColors['c-primary-alpha-900'],
    'c-content-background': theme.config.themeColors['c-primary-light-1000'],
    'c-border-background': theme.config.themeColors['c-primary-light-100-alpha-700'],
    ...(palette && {
      'c-font': palette.text,
      'c-font-label': palette.muted,
      'c-primary-font': palette.blue,
      'c-primary-background': palette.selected,
      'c-primary-input-background': palette.elevated,
      'c-button-font': palette.blue,
      'c-button-font-selected': palette.blue,
      'c-button-background': palette.elevated,
      'c-button-background-selected': palette.selected,
      'c-list-header-border-bottom': palette.line,
      'c-content-background': palette.panel,
      'c-border-background': palette.line,
    }),
    'bg-image': bgImg,
  }
}
