import { memo, useRef } from 'react'
import { SectionList, TouchableOpacity, View } from 'react-native'
import { Artwork, MobileButton, SectionLabel, useMobileColors } from '@/components/MobileDesign'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import Loading from '@/components/common/Loading'
import { LIST_IDS } from '@/config/constant'
import { useI18n } from '@/lang'
import { useListFetching } from '@/store/list/hook'
import { createStyle } from '@/utils/tools'
import { usePlaylistSummary } from '../usePlaylistSummary'
import type { Position, SelectInfo } from './ListMenu'

type ShowMenu = (info: SelectInfo, position: Position) => void

const PlaylistRow = memo(({ item, index, onOpen, onShowMenu }: {
  item: LX.List.MyListInfo
  index: number
  onOpen: (id: string) => void
  onShowMenu: ShowMenu
}) => {
  const colors = useMobileColors()
  const t = useI18n()
  const summary = usePlaylistSummary(item.id)
  const fetching = useListFetching(item.id)
  const moreRef = useRef<TouchableOpacity>(null)
  const icon = item.id === LIST_IDS.LOVE ? 'love' : item.id === LIST_IDS.DEFAULT ? 'play-outline' : 'album'
  const showMenu = () => moreRef.current?.measure((_x, _y, w, h, x, y) => {
    onShowMenu({ listInfo: item, index }, { x, y, w, h })
  })

  return (
    <View style={[styles.row, { borderBottomColor: colors.line }]}>
      <TouchableOpacity style={styles.rowMain} accessibilityRole="button" onPress={() => { onOpen(item.id) }}>
        <Artwork size={43} url={summary?.cover} icon={icon} />
        <View style={styles.rowText}>
          <Text size={15} numberOfLines={1} style={styles.strong}>{item.name}</Text>
          {summary != null && <Text size={12} color={colors.muted}>{t('playlist_track_count', { count: summary.count })}</Text>}
        </View>
        {fetching ? <Loading color={colors.blue} /> : null}
      </TouchableOpacity>
      <TouchableOpacity
        ref={moreRef}
        accessibilityRole="button"
        accessibilityLabel={t('playlist_more', { name: item.name })}
        onPress={showMenu}
        style={styles.more}
      >
        <Icon name="dots-vertical" size={17} color={colors.muted} />
      </TouchableOpacity>
    </View>
  )
})

function PlaylistShortcut({ item, index, onOpen, onShowMenu }: {
  item: LX.List.MyListInfo
  index: number
  onOpen: (id: string) => void
  onShowMenu: ShowMenu
}) {
  const colors = useMobileColors()
  const t = useI18n()
  const summary = usePlaylistSummary(item.id, false)
  const control = useRef<TouchableOpacity>(null)
  const showMenu = () => control.current?.measure((_x, _y, w, h, x, y) => {
    onShowMenu({ listInfo: item, index }, { x, y, w, h })
  })
  return <TouchableOpacity ref={control} style={[styles.shortcut, { backgroundColor: colors.panel, borderColor: colors.line }]}
    accessibilityRole="button" accessibilityActions={[{ name: 'longpress', label: t('mobile_more') }]}
    onAccessibilityAction={event => { if (event.nativeEvent.actionName === 'longpress') showMenu() }}
    onPress={() => { onOpen(item.id) }} onLongPress={showMenu}>
    <Icon name={item.id === LIST_IDS.LOVE ? 'love' : 'music_time'} color={colors.positive} size={19} />
    <Text size={12} numberOfLines={1}>{item.name}</Text>
    {!!summary && <Text size={10} color={colors.muted}>{t('playlist_track_count', { count: summary.count })}</Text>}
  </TouchableOpacity>
}

export default function LibraryList({ lists, onOpen, onCreate, onShowMenu, onDownloads, downloadCount }: {
  lists: LX.List.MyListInfo[]
  onOpen: (id: string) => void
  onCreate: () => void
  onShowMenu: ShowMenu
  onDownloads: () => void
  downloadCount: number
}) {
  const colors = useMobileColors()
  const t = useI18n()
  const builtIn = lists.slice(0, 2)
  const userLists = lists.slice(2)
  return <SectionList
    sections={[{ data: userLists }]}
    stickySectionHeadersEnabled={false}
    contentContainerStyle={styles.scrollContent}
    keyExtractor={item => item.id}
    ListHeaderComponent={<>
      <View style={styles.toolbar}>
        <Text size={25} style={styles.strong} color={colors.text}>{t('nav_love')}</Text>
        <MobileButton label={t('playlist_create')} icon="add_folder" tone="primary" onPress={onCreate} />
      </View>
      <View style={styles.shortcuts}>
        {builtIn[1] && <PlaylistShortcut item={builtIn[1]} index={1} onOpen={onOpen} onShowMenu={onShowMenu} />}
        <TouchableOpacity accessibilityRole="button" style={[styles.shortcut, { backgroundColor: colors.panel, borderColor: colors.line }]} onPress={onDownloads}>
          <Icon name="download-2" color={colors.info} size={19} />
          <Text numberOfLines={1} size={12}>{t('download_manager')}</Text>
          <Text size={10} color={colors.muted}>{t('mobile_download_file_count', { count: downloadCount })}</Text>
        </TouchableOpacity>
        {builtIn[0] && <PlaylistShortcut item={builtIn[0]} index={0} onOpen={onOpen} onShowMenu={onShowMenu} />}
      </View>
      <View style={styles.heading}><SectionLabel title={t('playlist_user')} /></View>
    </>}
    ListEmptyComponent={<Text size={13} color={colors.muted} style={styles.empty}>{t('playlist_no_user_lists')}</Text>}
    renderItem={({ item, index }) => <PlaylistRow item={item} index={index + builtIn.length} onOpen={onOpen} onShowMenu={onShowMenu} />}
  />
}

const styles = createStyle({
  toolbar: { minHeight: 50, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 },
  shortcuts: { flexDirection: 'row', gap: 7, marginBottom: 8 },
  shortcut: { flex: 1, minHeight: 78, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 18 },
  heading: { paddingTop: 10, paddingBottom: 7 },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  rowMain: { flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center' },
  rowText: { flex: 1, marginHorizontal: 10, gap: 3 },
  more: { width: 43, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  strong: { fontWeight: '800' },
  empty: { paddingVertical: 10 },
})
