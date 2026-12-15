import { memo, useCallback, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Progress, { ProgressPlain } from '@/components/player/Progress'
import Status from './Status'
import { usePlayerMusicInfo, useProgress } from '@/store/player/hook'
import { COMPONENT_IDS } from '@/config/constant'
import { usePageVisible } from '@/store/common/hook'
import { useBufferProgress } from '@/plugins/player'
import { useSettingValue } from '@/store/setting/hook'
import { useMobileColors } from '@/components/MobileDesign'

export default memo(function PlayInfo() {
  const { singer } = usePlayerMusicInfo()
  return <Status autoUpdate fallback={singer ?? ''} />
})

export function MiniProgress({ isHome }: { isHome: boolean }) {
  const colors = useMobileColors()
  const [autoUpdate, setAutoUpdate] = useState(true)
  const { progress, maxPlayTime } = useProgress(autoUpdate)
  const buffered = useBufferProgress()
  const seek = useSettingValue('common.allowProgressBarSeek')
  usePageVisible([COMPONENT_IDS.home], useCallback(visible => {
    if (isHome) setAutoUpdate(visible)
  }, [isHome]))

  const Bar = seek ? Progress : ProgressPlain
  return <View pointerEvents={seek ? 'auto' : 'none'} style={[styles.progress, { backgroundColor: colors.line }]}>
    <Bar progress={progress} duration={maxPlayTime} buffered={buffered} tint={colors.accent} />
  </View>
}

const styles = StyleSheet.create({
  progress: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3 },
})
