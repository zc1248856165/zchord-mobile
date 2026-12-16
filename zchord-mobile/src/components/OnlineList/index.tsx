import { useRef, forwardRef, useImperativeHandle, useState, type ReactElement } from 'react'
import { View } from 'react-native'
import { SectionLabel } from '@/components/MobileDesign'
import { useI18n } from '@/lang'
import List, { type ListProps, type ListType, type Status, type RowInfoType } from './List'
import ListMenu, { type ListMenuType } from './ListMenu'
import ListMusicMultiAdd, { type MusicMultiAddModalType as ListAddMultiType } from '@/components/MusicMultiAddModal'
import ListMusicAdd, { type MusicAddModalType as ListMusicAddType } from '@/components/MusicAddModal'
import MultipleModeBar, { SelectionActions, SelectionButton, type SelectMode } from '@/components/TrackSelection'
import { collectTracks } from '@/components/TrackSelection/actions'
import { useDownloadChoice } from '@/components/TrackSelection/DownloadQualityPicker'
import { downloadTracks } from '@/core/trackDownload'
import { clearMusicUrl, handleDislikeMusic, handlePlay, handlePlayLater, handleShare, handleShowMusicSourceDetail } from './listAction'
import { createStyle } from '@/utils/tools'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import commonState, { type InitState as CommonState } from '@/store/common/state'
import { COMPONENT_IDS } from '@/config/constant'

export interface OnlineListProps {
  onRefresh: ListProps['onRefresh']
  onLoadMore: ListProps['onLoadMore']
  onPlayList?: ListProps['onPlayList']
  progressViewOffset?: ListProps['progressViewOffset']
  ListHeaderComponent?: ReactElement
  checkHomePagerIdle?: boolean
  rowType?: RowInfoType
  selectionPage?: CommonState['navActiveId']
}
export interface OnlineListType {
  setList: (list: LX.Music.MusicInfoOnline[], isAppend?: boolean, showSource?: boolean) => void
  setStatus: (val: Status) => void
}

export default forwardRef<OnlineListType, OnlineListProps>(({
  onRefresh, onLoadMore, onPlayList, progressViewOffset, ListHeaderComponent,
  checkHomePagerIdle = false, rowType, selectionPage,
}, ref) => {
  const t = useI18n()
  const { chooseDownload, qualityDialog } = useDownloadChoice()
  const listRef = useRef<ListType>(null)
  const listMusicAddRef = useRef<ListMusicAddType>(null)
  const listMusicMultiAddRef = useRef<ListAddMultiType>(null)
  const listMenuRef = useRef<ListMenuType>(null)
  const [selecting, setSelecting] = useState(false)
  const [mode, setMode] = useState<SelectMode>('single')
  const [selection, setSelection] = useState({ count: 0, total: 0 })
  const [hasRows, setHasRows] = useState(false)

  const exitSelection = () => {
    listRef.current?.selectAll(false)
    setSelecting(false)
  }

  useBackHandler(() => {
    const top = Object.keys(commonState.componentIds).at(-1)
    const active = selectionPage
      ? top === COMPONENT_IDS.home && commonState.navActiveId === selectionPage
      : top === COMPONENT_IDS.songlistDetail
    if (!selecting || !active) return false
    exitSelection()
    return true
  })

  useImperativeHandle(ref, () => ({
    setList(list, isAppend = false, showSource = false) {
      listRef.current?.setList(list, isAppend, showSource)
      setHasRows(list.length > 0)
      if (!list.length) setSelecting(false)
    },
    setStatus(val) {
      listRef.current?.setStatus(val)
    },
  }))

  const showMenu = (musicInfo: LX.Music.MusicInfoOnline, index: number) => {
    if (selecting || (checkHomePagerIdle && !global.lx.homePagerIdle)) return
    listMenuRef.current?.show({ musicInfo, index, single: false, selectedList: [] })
  }

  const withSelection = (action: (tracks: LX.Music.MusicInfoOnline[]) => void) => {
    const tracks = listRef.current?.getSelectedList()
    if (tracks?.length) action([...tracks])
  }

  const addMany = (tracks: LX.Music.MusicInfoOnline[]) => {
    listMusicMultiAddRef.current?.show({ selectedList: tracks, listId: '', isMove: false })
  }
  const collectMany = (tracks: LX.Music.MusicInfoOnline[]) => {
    void collectTracks(tracks).then(ok => { if (ok && selecting) exitSelection() })
  }

  const selectionRow = hasRows && !selecting && (
    <View style={[styles.header, ListHeaderComponent && styles.playlistHeader]}>
      <View style={styles.headerLabel}><SectionLabel title={t(selectionPage === 'nav_search' ? 'mobile_search_results'
        : selectionPage === 'nav_top' ? 'mobile_rank_tracks' : 'search_type_music')} /></View>
      <SelectionButton labelled onPress={() => { setMode('single'); setSelecting(true) }} />
    </View>
  )
  // Keep the playlist header mounted so its loaded details survive selection mode.
  const listHeader = ListHeaderComponent && (
    <View style={selecting ? styles.hidden : undefined}>
      {ListHeaderComponent}
      {selectionRow}
    </View>
  )

  return (
    <View style={styles.container}>
      {selecting
        ? <MultipleModeBar count={selection.count} total={selection.total} mode={mode}
            onSwitchMode={setMode} onSelectAll={all => listRef.current?.selectAll(all)} onCancel={exitSelection} />
        : !ListHeaderComponent && selectionRow}
      <List ref={listRef}
        onShowMenu={showMenu} selecting={selecting} selectMode={mode} onSelectionChange={setSelection}
        onRefresh={onRefresh} onLoadMore={onLoadMore} onPlayList={onPlayList}
        progressViewOffset={progressViewOffset} ListHeaderComponent={listHeader}
        checkHomePagerIdle={checkHomePagerIdle} rowType={rowType} ranked={selectionPage === 'nav_top'} />
      {selecting && <SelectionActions count={selection.count}
        onDownload={() => { withSelection(tracks => { void downloadTracks(tracks) }) }}
        onAdd={() => { withSelection(addMany) }}
        onCollect={() => { withSelection(collectMany) }}
        onPlayLater={() => { withSelection(tracks => { handlePlayLater(tracks[0], tracks, exitSelection) }) }} />}
      <ListMusicAdd ref={listMusicAddRef} />
      <ListMusicMultiAdd ref={listMusicMultiAddRef} onAdded={exitSelection} />
      {qualityDialog}
      <ListMenu ref={listMenuRef}
        onPlay={info => { handlePlay(info.musicInfo) }}
        onPlayLater={info => { handlePlayLater(info.musicInfo, [], exitSelection) }}
        onCopyName={info => { handleShare(info.musicInfo) }}
        onAdd={info => { listMusicAddRef.current?.show({ musicInfo: info.musicInfo, listId: '', isMove: false }) }}
        onCollect={info => { collectMany([info.musicInfo]) }}
        onDownload={info => { chooseDownload(info.musicInfo) }}
        onMusicSourceDetail={info => { void handleShowMusicSourceDetail(info.musicInfo) }}
        onRemoveCache={info => { void clearMusicUrl(info.musicInfo) }}
        onDislikeMusic={info => { void handleDislikeMusic(info.musicInfo) }} />
    </View>
  )
})

const styles = createStyle({
  container: { flex: 1 },
  hidden: { display: 'none' },
  playlistHeader: { paddingTop: 9, paddingBottom: 5 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  headerLabel: { flex: 1 },
})
