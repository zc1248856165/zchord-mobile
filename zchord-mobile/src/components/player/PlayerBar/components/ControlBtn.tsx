import { TouchableOpacity } from 'react-native'
import { Icon, PlayButtonIcon } from '@/components/common/Icon'
import { useIsPlay } from '@/store/player/hook'
import { useMobileColors } from '@/components/MobileDesign'
import ThemeGradient from '@/components/MobileDesign/ThemeGradient'
import { useI18n } from '@/lang'
import { playNext, playPrev, togglePlay } from '@/core/player/player'
import { createStyle } from '@/utils/tools'
import { useHorizontalMode } from '@/utils/hooks'

const BTN_SIZE = 18
const handlePlayPrev = () => {
  void playPrev()
}
const handlePlayNext = () => {
  void playNext()
}

const PlayPrevBtn = () => {
  const t = useI18n()
  const colors = useMobileColors()

  return (
    <TouchableOpacity style={styles.cotrolBtn} accessibilityRole="button" accessibilityLabel={t('player_previous')} activeOpacity={0.5} onPress={handlePlayPrev}>
      <Icon name='prevMusic' color={colors.muted} size={BTN_SIZE} />
    </TouchableOpacity>
  )
}

const PlayNextBtn = () => {
  const t = useI18n()
  const colors = useMobileColors()

  return (
    <TouchableOpacity style={styles.cotrolBtn} accessibilityRole="button" accessibilityLabel={t('player_next')} activeOpacity={0.5} onPress={handlePlayNext}>
      <Icon name='nextMusic' color={colors.muted} size={BTN_SIZE} />
    </TouchableOpacity>
  )
}

const TogglePlayBtn = () => {
  const isPlay = useIsPlay()
  const colors = useMobileColors()

  const t = useI18n()
  const accent = { backgroundColor: colors.accent, borderRadius: 100 }
  const ink = colors.accentInk
  return (
    <TouchableOpacity style={[styles.cotrolBtn, accent]} accessibilityRole="button" accessibilityLabel={t(isPlay ? 'mobile_pause' : 'play')} activeOpacity={0.5} onPress={togglePlay}>
      <ThemeGradient variant="button" radius={18} />
      <PlayButtonIcon playing={isPlay} color={ink} size={BTN_SIZE} />
    </TouchableOpacity>
  )
}

export default () => {
  const isHorizontalMode = useHorizontalMode()
  return (
    <>
      {/* <TouchableOpacity activeOpacity={0.5} onPress={toggleNextPlayMode}>
        <Text style={{ ...styles.cotrolBtn }}>
          <Icon name={playModeIcon} style={{ color: theme.secondary10 }} size={18} />
        </Text>
      </TouchableOpacity>
    */}
      {/* {btnPrev} */}
      { isHorizontalMode ? <PlayPrevBtn /> : null }
      <TogglePlayBtn />
      <PlayNextBtn />
    </>
  )
}


const styles = createStyle({
  cotrolBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',

    // backgroundColor: '#ccc',
    shadowOpacity: 1,
    textShadowRadius: 1,
  },
})
