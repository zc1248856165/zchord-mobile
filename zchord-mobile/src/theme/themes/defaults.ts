export const DEFAULT_THEME_ID = 'zchord_green'
export const LIGHT_THEME_ID = 'zchord'

export function themePreference(setting: LX.AppSetting, dark: boolean) {
  const auto = setting['common.isAutoTheme'] || setting['theme.id'] === 'auto'
  const fallback = auto && !dark ? LIGHT_THEME_ID : DEFAULT_THEME_ID
  const id = auto ? setting[dark ? 'theme.darkId' : 'theme.lightId'] : setting['theme.id']
  return { id, fallback }
}
