import { getAppearance, getIsSupportedAutoTheme, onAppearanceChange } from '@/utils/tools'
import { setShouldUseDarkColors, refreshTheme } from '@/core/theme'
import settingState from '@/store/setting/state'
import StatusBar from '@/components/common/StatusBar'
import { log } from '@/utils/log'

const themeKeys = new Set<keyof LX.AppSetting>(['theme.id', 'theme.lightId', 'theme.darkId', 'theme.hideBgDark', 'common.isAutoTheme'])

export default async() => {
  const apply = () => {
    void refreshTheme().catch(error => { log.warn('Theme update failed', error) })
  }
  if (getIsSupportedAutoTheme()) {
    setShouldUseDarkColors(getAppearance() === 'dark')
    onAppearanceChange(color => {
      setShouldUseDarkColors(color === 'dark')
      if (settingState.setting['common.isAutoTheme']) apply()
    })
  }

  global.state_event.on('themeUpdated', theme => {
    StatusBar.setBarStyle(theme.isDark ? 'light-content' : 'dark-content')
  })
  global.state_event.on('configUpdated', keys => {
    if (keys.some(key => themeKeys.has(key))) apply()
  })
  await refreshTheme()
}
