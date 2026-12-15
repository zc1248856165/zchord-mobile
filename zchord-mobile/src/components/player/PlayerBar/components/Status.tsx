import { useMobileColors } from '@/components/MobileDesign'
import { useLrcPlay } from '@/plugins/lyric'
import { useIsPlay, useStatusText } from '@/store/player/hook'
import Text from '@/components/common/Text'
import { setSpText } from '@/utils/pixelRatio'

export default function Status({ autoUpdate, fallback = '' }: { autoUpdate: boolean, fallback?: string }) {
  const { text } = useLrcPlay(autoUpdate)
  const colors = useMobileColors()
  const statusText = useStatusText()
  const isPlay = useIsPlay()
  const status = (isPlay ? text : statusText) || fallback

  return <Text color={colors.muted} numberOfLines={1} size={11} style={{ lineHeight: setSpText(16), includeFontPadding: false }}>{status || ' '}</Text>
}
