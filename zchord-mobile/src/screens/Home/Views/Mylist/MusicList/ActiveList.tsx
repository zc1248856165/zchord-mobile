import { TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Loading from '@/components/common/Loading'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useListFetching } from '@/store/list/hook'
import { Artwork, MobileButton, useMobileColors } from '@/components/MobileDesign'
import { usePlaylistSummary } from '../usePlaylistSummary'
import { createStyle } from '@/utils/tools'
import { SelectionButton } from '@/components/TrackSelection'

export interface ActiveListProps {
  listId: string
  name: string
  count?: number
  visible: boolean
  onBack: () => void
  onShowSearchBar: () => void
  onScrollToTop: () => void
  onPlayAll: () => void
  onStartSelection: () => void
}

export default function ActiveList({
  listId, name, count, visible, onBack, onShowSearchBar, onScrollToTop, onPlayAll, onStartSelection,
}: ActiveListProps) {
  const colors = useMobileColors()
  const summary = usePlaylistSummary(listId)
  const t = useI18n()
  const fetching = useListFetching(listId)
  const canPlay = count != null && count > 0

  return (
    <View pointerEvents={visible ? 'auto' : 'none'} importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      style={[styles.header, {
        opacity: visible ? 1 : 0,
        borderBottomColor: colors.line,
      }]}>
      <View style={styles.titleRow}>
        <TouchableOpacity style={styles.iconButton} accessibilityRole="button"
          accessibilityLabel={t('playlist_back')} onPress={onBack}>
          <Icon name="chevron-left" size={19} color={colors.blue} />
        </TouchableOpacity>
        <Artwork url={summary?.cover} size={47} />
        <TouchableOpacity style={styles.titleBox} onPress={onScrollToTop}>
          <Text size={18} numberOfLines={1} style={styles.strong}>{name}</Text>
          {count != null && <Text size={12} color={colors.muted}>{t('playlist_track_count', { count })}</Text>}
        </TouchableOpacity>
        {fetching ? <Loading color={colors.blue} /> : null}
        <TouchableOpacity style={styles.iconButton} accessibilityRole="button"
          accessibilityLabel={t('playlist_search_tracks')} onPress={onShowSearchBar}>
          <Icon name="search-2" size={19} color={colors.blue} />
        </TouchableOpacity>
        <SelectionButton onPress={onStartSelection} disabled={!canPlay} />
      </View>
      <View style={styles.play}>
        <MobileButton label={t('play_all')} icon="play" tone="primary" disabled={!canPlay} onPress={onPlayAll} />
      </View>
    </View>
  )
}

const styles = createStyle({
  header: { borderBottomWidth: 1, paddingBottom: 10 },
  titleRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingRight: 5 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  titleBox: { flex: 1, paddingRight: 8, paddingLeft: 10, gap: 3 },
  strong: { fontWeight: '600' },
  play: { marginTop: 6, marginHorizontal: 16, alignItems: 'flex-start' },
})
