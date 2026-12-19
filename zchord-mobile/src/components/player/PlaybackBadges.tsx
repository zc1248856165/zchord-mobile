import { StyleSheet, View } from 'react-native'
import Text from '@/components/common/Text'
import { useMobileColors } from '@/components/MobileDesign'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { qualityLabel } from '@/core/downloadQuality'
import { useI18n } from '@/lang'
import { setSpText } from '@/utils/pixelRatio'

export default function PlaybackBadges({ compact = false, qualityOnly = false }: { compact?: boolean, qualityOnly?: boolean }) {
  const { playbackAudio } = usePlayerMusicInfo()
  const colors = useMobileColors()
  const t = useI18n()
  const compactText = { lineHeight: setSpText(14), includeFontPadding: false }
  if (!playbackAudio) {
    if (!compact) return null
    return <View style={[styles.row, styles.compact]} importantForAccessibility="no-hide-descendants">
      <View style={styles.badge}><Text size={10} style={compactText}>{' '}</Text></View>
    </View>
  }

  const { source, provider, quality, format, bitrate } = playbackAudio
  const localQuality = [format?.toUpperCase(), bitrate ? `${bitrate} kbps` : ''].filter(Boolean)
  const qualityText = quality === 'flac24bit'
    ? 'FLAC 24-bit'
    : quality ? qualityLabel(quality, t) : (localQuality.length ? localQuality.join(' · ') : t('player_audio_quality_unknown'))
  const channel = source === 'local' ? t('player_local_file_source')
    : source === 'catalog' ? provider ?? t('source_catalog_published') : source.toUpperCase()
  if (qualityOnly || (compact && (source === 'local' || source === 'catalog'))) {
    const label = quality ? qualityText : localQuality[0]
    if (!label && !compact) return null
    return <Text size={compact ? 10 : 11} numberOfLines={1} color={colors.info}
      accessibilityLabel={t('player_audio_info', { source: channel, quality: qualityText })}
      style={compact ? [styles.badge, styles.text, compactText, { backgroundColor: colors.elevated }] : [styles.quality, { borderColor: colors.info }]}>
      {label ?? channel}
    </Text>
  }

  return (
    <View accessible accessibilityLabel={t('player_audio_info', { source: channel, quality: qualityText })}
      style={[styles.row, compact ? styles.compact : styles.full]}>
      <View style={[styles.badge, { backgroundColor: colors.elevated }]}>
        <Text numberOfLines={1} size={compact ? 10 : 12} color={colors.blue} style={[styles.text, compact && compactText]}>{channel}</Text>
      </View>
      <View style={[styles.badge, { backgroundColor: colors.elevated }]}>
        <Text numberOfLines={1} size={compact ? 10 : 12} color={colors.info} style={[styles.text, compact && compactText]}>{qualityText}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  compact: { marginTop: 2 },
  full: { justifyContent: 'center', marginBottom: 4 },
  quality: { fontWeight: '700', borderWidth: 1, borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 },
  badge: { flexShrink: 1, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  text: { fontWeight: '700' },
})
