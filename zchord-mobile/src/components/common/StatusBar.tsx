import { useTheme } from '@/store/theme/hook'
import { Platform, StatusBar as RNStatusBar, type StatusBarStyle } from 'react-native'
import { Navigation } from 'react-native-navigation'
import commonState from '@/store/common/state'

const StatusBar = function() {
  const theme = useTheme()
  // RNN owns UIViewController-based status bars on iOS.
  if (Platform.OS === 'ios') return null
  const statusBarStyle = theme.isDark ? 'light-content' : 'dark-content'
  return <RNStatusBar backgroundColor="rgba(0,0,0,0)" barStyle={statusBarStyle} translucent={true} />
}

StatusBar.currentHeight = RNStatusBar.currentHeight ?? 0
StatusBar.setBarStyle = (style: StatusBarStyle) => {
  if (Platform.OS !== 'ios') {
    RNStatusBar.setBarStyle(style)
    return
  }
  for (const id of Object.values(commonState.componentIds)) {
    if (id) Navigation.mergeOptions(id, { statusBar: { style: style === 'light-content' ? 'light' : 'dark' } })
  }
}

export default StatusBar
