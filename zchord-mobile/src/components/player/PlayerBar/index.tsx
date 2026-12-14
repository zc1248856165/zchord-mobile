import { memo, useMemo } from 'react'
import { View } from 'react-native'
import { useKeyboard } from '@/utils/hooks'

import Pic from './components/Pic'
import Title from './components/Title'
import PlayInfo, { MiniProgress } from './components/PlayInfo'
import ControlBtn from './components/ControlBtn'
import PlaybackBadges from '@/components/player/PlaybackBadges'
import { createStyle } from '@/utils/tools'
// import { useSettingValue } from '@/store/setting/hook'
import { useMobileColors } from '@/components/MobileDesign'
import { useSettingValue } from '@/store/setting/hook'


export default memo(({ isHome = false }: { isHome?: boolean }) => {
  // const { onLayout, ...layout } = useLayout()
  const { keyboardShown } = useKeyboard()
  const colors = useMobileColors()
  const autoHidePlayBar = useSettingValue('common.autoHidePlayBar')

  const playerComponent = useMemo(() => (
    <View style={{ ...styles.container, backgroundColor: colors.panel, borderColor: colors.line }}>
      <Pic isHome={isHome} />
      <View style={styles.center}>
        <Title isHome={isHome} />
        {/* <View style={{ ...styles.row, justifyContent: 'space-between' }}>
          <PlayTime />
        </View> */}
        <PlayInfo />
        <PlaybackBadges compact />
      </View>
      <View style={styles.right}>
        <ControlBtn />
      </View>
      <MiniProgress isHome={isHome} />
    </View>
  ), [colors, isHome])

  // console.log('render pb')

  return autoHidePlayBar && keyboardShown ? null : playerComponent
})


const styles = createStyle({
  container: {
    marginHorizontal: 10,
    marginTop: 4,
    marginBottom: 5,
    borderRadius: 15,
    borderWidth: 1,
    overflow: 'hidden',
    paddingHorizontal: 7,
    minHeight: 64,
    paddingTop: 6,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  center: { flex: 1, minWidth: 0, paddingLeft: 8 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 3 },
})
