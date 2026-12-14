import { memo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { useI18n } from '@/lang'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useTrackDownloaded } from '@/core/trackDownloadRecords'
import { Artwork, useMobileColors } from './index'

function qualityName(track: LX.Music.MusicInfo) {
  if (track.source === 'local') return track.meta.ext?.toUpperCase()
  const quality = track.meta._qualitys
  if (quality?.flac24bit) return '24bit'
  if (quality?.flac) return 'FLAC'
  if (quality?.ape) return 'APE'
  if (quality?.['320k']) return '320K'
}

export default memo(function TrackRow({ track, width, height, detail, interval, rank, selecting, checked, active, dimmed, onPress, onMore }: {
  track: LX.Music.MusicInfo
  width: `${number}%`
  height: number
  detail: string
  interval?: string | null
  rank?: number
  selecting: boolean
  checked: boolean
  active?: boolean
  dimmed?: boolean
  onPress: () => void
  onMore: () => void
}) {
  const colors = useMobileColors()
  const t = useI18n()
  const downloaded = useTrackDownloaded(track)
  const quality = qualityName(track)
  return <View style={{ width, height, paddingHorizontal: 16, opacity: dimmed && !selecting && !active ? 0.75 : 1 }}>
    <View style={[styles.row, {
      backgroundColor: checked ? colors.selected : 'transparent',
      borderBottomColor: checked ? 'transparent' : colors.line,
      borderRadius: checked ? 10 : 0,
      paddingLeft: checked ? 6 : 0,
    }]}>
      <TouchableOpacity style={styles.body} accessibilityRole={selecting ? 'checkbox' : 'button'}
        accessibilityState={selecting ? { checked } : undefined}
        onPress={onPress} onLongPress={selecting ? undefined : onMore}>
        {selecting
          ? <Icon name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'} size={19} color={checked ? colors.blue : colors.weak} />
          : rank != null && <Text style={styles.rank} size={12} color={rank <= 3 ? colors.blue : colors.weak}>{String(rank).padStart(2, '0')}</Text>}
        <Artwork url={track.meta.picUrl} icon={active ? 'play' : 'album'} size={40} />
        <View style={styles.copy}>
          <Text size={14} style={styles.title} color={active ? colors.positive : colors.text} numberOfLines={1}>{track.name}</Text>
          <View style={styles.details}>
            <Text size={11} color={colors.muted} style={styles.artist} numberOfLines={1}>{detail}</Text>
            {quality && <Text size={9} color={colors.positive} style={styles.quality}>{quality}</Text>}
            {downloaded && <Text size={9} color={colors.positive} style={styles.quality}>{t('track_downloaded')}</Text>}
          </View>
        </View>
        {!!interval && !selecting && <Text size={11} color={colors.muted}>{interval}</Text>}
      </TouchableOpacity>
      {!selecting && <TouchableOpacity style={styles.more} accessibilityRole="button"
        accessibilityLabel={t('track_menu_open', { name: track.name })} onPress={onMore}>
        <Icon name="dots-vertical" size={16} color={colors.muted} />
      </TouchableOpacity>}
    </View>
  </View>
})

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  body: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', gap: 9 },
  copy: { flex: 1, minWidth: 0 },
  title: { fontWeight: '600' },
  details: { marginTop: 3, flexDirection: 'row', gap: 5, alignItems: 'center' },
  artist: { flexShrink: 1 },
  quality: { fontWeight: '700', flexShrink: 0 },
  rank: { width: 19, textAlign: 'center', fontWeight: '800', fontVariant: ['tabular-nums'] },
  more: { width: 43, height: '100%', alignItems: 'center', justifyContent: 'center' },
})
