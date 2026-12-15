import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Loading from '@/components/common/Loading'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useListFetching } from '@/store/list/hook'
import { Artwork, MobileButton, useMobileColors } from '@/components/MobileDesign'
import { useHorizontalMode } from '@/utils/hooks'
import { SelectionButton } from '@/components/TrackSelection'

export interface ActiveListProps {
  listId: string
  name: string
  cover?: string
  count?: number
  visible: boolean
  onBack: () => void
  onShowSearchBar: () => void
  onScrollToTop: () => void
  onPlayAll: () => void
  onStartSelection: () => void
}

export default function ActiveList({
  listId, name, cover, count, visible, onBack, onShowSearchBar, onScrollToTop, onPlayAll, onStartSelection,
}: ActiveListProps) {
  const colors = useMobileColors()
  const t = useI18n()
  const fetching = useListFetching(listId)
  const horizontal = useHorizontalMode()
  const canPlay = count != null && count > 0
  if (!visible) return <View style={styles.searchSpace} />

  const summary = <TouchableOpacity style={styles.summary} onPress={onScrollToTop} activeOpacity={0.75}>
    <Artwork url={cover} size={horizontal ? 43 : 65} style={styles.cover} />
    <View style={styles.name}>
      <Text size={horizontal ? 16 : 20} style={styles.strong} numberOfLines={1}>{name}</Text>
      {count != null && <Text size={12} color={colors.muted}>{t('playlist_track_count', { count })}</Text>}
    </View>
  </TouchableOpacity>

  return <View style={[styles.header, horizontal && styles.wide]}>
    <View style={[styles.titleRow, horizontal && styles.wideTitle]}>
      <TouchableOpacity style={styles.back} accessibilityRole="button" accessibilityLabel={t('playlist_back')} onPress={onBack}>
        <Icon name="chevron-left" size={17} color={colors.muted} />
      </TouchableOpacity>
      {horizontal ? summary : <Text size={17} numberOfLines={1} style={[styles.strong, styles.fill]}>{t('playlist_detail_title')}</Text>}
      {fetching && <Loading color={colors.blue} />}
      <TouchableOpacity style={styles.search} accessibilityRole="button" accessibilityLabel={t('playlist_search_tracks')} onPress={onShowSearchBar}>
        <Icon name="search-2" size={17} color={colors.muted} />
      </TouchableOpacity>
      {!horizontal && <SelectionButton onPress={onStartSelection} disabled={!canPlay} />}
    </View>
    {!horizontal && summary}
    <View style={styles.actions}>
      <MobileButton label={t('play_all')} icon="play" tone="primary" disabled={!canPlay} onPress={onPlayAll} />
      <SelectionButton labelled onPress={onStartSelection} disabled={!canPlay} />
    </View>
  </View>
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 15, paddingVertical: 9, gap: 12 },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  titleRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 6 },
  wideTitle: { flex: 1 },
  fill: { flex: 1 },
  back: { width: 37, height: 42, alignItems: 'center', justifyContent: 'center', marginLeft: -9 },
  search: { width: 39, height: 42, alignItems: 'center', justifyContent: 'center' },
  searchSpace: { height: 55 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1, flexGrow: 1 },
  cover: { borderRadius: 14 },
  name: { flex: 1, minWidth: 0, gap: 6 },
  strong: { fontWeight: '700' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 9 },
})
