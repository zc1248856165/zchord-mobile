import { memo } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { setNavActiveId } from '@/core/common'
import { useNavActiveId } from '@/store/common/hook'
import { useKeyboard } from '@/utils/hooks'
import { useMobileColors } from '@/components/MobileDesign'
import { useSettingValue } from '@/store/setting/hook'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import playerState from '@/store/player/state'
import { LIST_IDS } from '@/config/constant'

import Pic from './components/Pic'
import Title from './components/Title'
import PlayInfo, { MiniProgress } from './components/PlayInfo'
import ControlBtn from './components/ControlBtn'
import PlaybackBadges from '@/components/player/PlaybackBadges'

export default memo(({ isHome = false }: { isHome?: boolean }) => {
  const { keyboardShown } = useKeyboard()
  const colors = useMobileColors()
  const autoHidePlayBar = useSettingValue('common.autoHidePlayBar')
  const music = usePlayerMusicInfo()
  const t = useI18n()
  const active = useNavActiveId()
  if ((isHome && active === 'nav_heart') || (autoHidePlayBar && keyboardShown)) return null

  const showPlayer = () => {
    const screen = isHome ? commonState.componentIds.home : commonState.componentIds.songlistDetail
    if (music.id && screen) navigations.pushPlayDetailScreen(screen)
  }
  const locateTrack = () => {
    const listId = playerState.playMusicInfo.listId
    if (listId === LIST_IDS.HEART) setNavActiveId('nav_heart')
    else if (listId && listId !== LIST_IDS.DOWNLOAD) global.app_event.jumpListPosition()
  }

  return <View style={[styles.container, { backgroundColor: colors.panel, borderColor: colors.line }]}>
    {/* Keep the transport buttons and seek gestures separate from the full-size hit target. */}
    <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" disabled={!music.id}
      accessibilityLabel={t('player_open_detail', { name: [music.name, music.singer].filter(Boolean).join(' · ') })}
      onPress={showPlayer} onLongPress={isHome ? locateTrack : undefined} />
    <View pointerEvents="none" style={styles.track} importantForAccessibility="no-hide-descendants">
      <Pic />
      <View style={styles.center}>
        <Title name={music.name} />
        <View style={styles.subtitle}>
          <View style={styles.status}><PlayInfo /></View>
          {!!music.playbackAudio && <View style={styles.badges}><PlaybackBadges compact /></View>}
        </View>
      </View>
    </View>
    <View pointerEvents="box-none" style={styles.right}><ControlBtn /></View>
    <MiniProgress isHome={isHome} />
  </View>
})

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 8,
    marginTop: 4,
    marginBottom: 5,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
  },
  track: { flex: 1, minWidth: 0, paddingLeft: 8, paddingTop: 6, paddingBottom: 9, flexDirection: 'row', alignItems: 'center' },
  center: { flex: 1, minWidth: 0, paddingHorizontal: 9, gap: 3 },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  status: { flex: 1, minWidth: 0 },
  badges: { maxWidth: '56%' },
  right: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingRight: 6 },
})
