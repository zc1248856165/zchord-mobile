import { useCallback, useRef, useState } from 'react'

import commonState from '@/store/common/state'
import { getListMusics } from '@/core/list'
import { playList } from '@/core/player/player'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import { usePlaylistSummary } from '../usePlaylistSummary'
import ListMenu, { type ListMenuType, type SelectInfo } from './ListMenu'
import { clearMusicUrl, handleDislikeMusic, handlePlay, handlePlayLater, handleRemove, handleShare, handleShowMusicSourceDetail, handleUpdateMusicInfo, handleUpdateMusicPosition } from './listAction'
import List, { type ListType } from './List'
import ListMusicAdd, { type MusicAddModalType as ListMusicAddType } from '@/components/MusicAddModal'
import ListMusicMultiAdd, { type MusicMultiAddModalType as ListAddMultiType } from '@/components/MusicMultiAddModal'
import { createStyle } from '@/utils/tools'
import { type LayoutChangeEvent, View } from 'react-native'
import ActiveList from './ActiveList'
import MultipleModeBar, { SelectionActions, type SelectMode } from '@/components/TrackSelection'
import { collectTracks } from '@/components/TrackSelection/actions'
import { useDownloadChoice } from '@/components/TrackSelection/DownloadQualityPicker'
import { downloadTracks } from '@/core/trackDownload'
import { LIST_IDS } from '@/config/constant'
import ListSearchBar, { type ListSearchBarType } from './ListSearchBar'
import ListMusicSearch, { type ListMusicSearchType } from './ListMusicSearch'
import MusicPositionModal, { type MusicPositionModalType } from './MusicPositionModal'
import MetadataEditModal, { type MetadataEditType, type MetadataEditProps } from '@/components/MetadataEditModal'
import MusicToggleModal, { type MusicToggleModalType } from './MusicToggleModal'


export default ({ listId, name, jumpRequest, onBack }: {
  listId: string
  name: string
  jumpRequest: number
  onBack: () => void
}) => {
  const { chooseDownload, qualityDialog } = useDownloadChoice()
  const summary = usePlaylistSummary(listId)
  const [selecting, setSelecting] = useState(false)
  const [selection, setSelection] = useState({ count: 0, total: 0 })
  const [selectMode, setSelectMode] = useState<SelectMode>('single')
  const [searching, setSearching] = useState(false)
  const listMusicSearchRef = useRef<ListMusicSearchType>(null)
  const listRef = useRef<ListType>(null)
  const listSearchBarRef = useRef<ListSearchBarType>(null)
  const listMusicAddRef = useRef<ListMusicAddType>(null)
  const listMusicMultiAddRef = useRef<ListAddMultiType>(null)
  const musicPositionModalRef = useRef<MusicPositionModalType>(null)
  const metadataEditTypeRef = useRef<MetadataEditType>(null)
  const listMenuRef = useRef<ListMenuType>(null)
  const musicToggleModalRef = useRef<MusicToggleModalType>(null)
  const layoutHeightRef = useRef<number>(0)
  const selectedInfoRef = useRef<SelectInfo>()

  const startSelection = useCallback(() => {
    setSelectMode('single')
    setSelecting(true)
  }, [])

  const exitSelection = useCallback(() => {
    listRef.current?.selectAll(false)
    setSelecting(false)
  }, [])

  const hancelScrollToTop = useCallback(() => {
    listRef.current?.scrollToTop()
  }, [])

  const showMenu = useCallback((musicInfo: LX.Music.MusicInfo, index: number) => {
    listMenuRef.current?.show({
      musicInfo,
      index,
      listId,
      single: false,
      selectedList: [],
    })
  }, [listId])
  const handleShowSearch = useCallback(() => {
    setSearching(true)
    listSearchBarRef.current?.show()
  }, [])
  const handleExitSearch = useCallback(() => {
    setSearching(false)
    listMusicSearchRef.current?.hide()
    listSearchBarRef.current?.hide()
  }, [])
  useBackHandler(useCallback(() => {
    if (commonState.navActiveId !== 'nav_love' || Object.keys(commonState.componentIds).length !== 1) return false
    if (searching) handleExitSearch()
    else if (selecting) exitSelection()
    else onBack()
    return true
  }, [searching, selecting, handleExitSearch, exitSelection, onBack]))

  const handlePlayAll = useCallback(() => {
    void getListMusics(listId).then(async tracks => {
      if (tracks.length) await playList(listId, 0)
    }).catch(() => {})
  }, [listId])

  const handleScrollToInfo = useCallback((info: LX.Music.MusicInfo) => {
    listRef.current?.scrollToInfo(info)
    handleExitSearch()
  }, [handleExitSearch])
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    layoutHeightRef.current = e.nativeEvent.layout.height
  }, [])

  const handleAddMusic = useCallback((info: SelectInfo) => {
    if (info.selectedList.length) {
      listMusicMultiAddRef.current?.show({ selectedList: info.selectedList, listId: info.listId, isMove: false })
    } else {
      listMusicAddRef.current?.show({ musicInfo: info.musicInfo, listId: info.listId, isMove: false })
    }
  }, [])
  const handleMoveMusic = useCallback((info: SelectInfo) => {
    if (info.selectedList.length) {
      listMusicMultiAddRef.current?.show({ selectedList: info.selectedList, listId: info.listId, isMove: true })
    } else {
      listMusicAddRef.current?.show({ musicInfo: info.musicInfo, listId: info.listId, isMove: true })
    }
  }, [])
  const withSelection = (action: (info: SelectInfo) => void) => {
    const selectedList = listRef.current?.getSelectedList()
    const musicInfo = selectedList?.[0]
    if (!selectedList || !musicInfo) return
    action({ listId, index: -1, single: false, musicInfo, selectedList: [...selectedList] })
  }

  const handleEditMetadata = useCallback((info: SelectInfo) => {
    if (info.musicInfo.source != 'local') return
    selectedInfoRef.current = info
    metadataEditTypeRef.current?.show(info.musicInfo.meta.filePath)
  }, [])
  const handleUpdateMetadata = useCallback<MetadataEditProps['onUpdate']>((info) => {
    if (!selectedInfoRef.current || selectedInfoRef.current.musicInfo.source != 'local') return
    handleUpdateMusicInfo(selectedInfoRef.current.listId, selectedInfoRef.current.musicInfo, info)
  }, [])


  return (
    <View style={styles.container}>
      <View style={{ zIndex: 2 }}>
        {selecting && !searching
          ? <MultipleModeBar
              count={selection.count}
              total={selection.total}
              mode={selectMode}
              onSwitchMode={setSelectMode}
              onSelectAll={isAll => listRef.current?.selectAll(isAll)}
              onCancel={exitSelection}
              options={{
                onMove: () => { withSelection(handleMoveMusic) },
                onPlayLater: () => { withSelection(info => { handlePlayLater(info.listId, info.musicInfo, info.selectedList, exitSelection) }) },
                onReorder: () => { withSelection(info => musicPositionModalRef.current?.show(info)) },
              }}
            />
          : <ActiveList
              listId={listId}
              name={name}
              cover={summary?.cover}
              count={summary?.count}
              visible={!searching}
              onBack={onBack}
              onShowSearchBar={handleShowSearch}
              onScrollToTop={hancelScrollToTop}
              onPlayAll={handlePlayAll}
              onStartSelection={startSelection}
            />}
        <ListSearchBar
          ref={listSearchBarRef}
          onSearch={keyword => listMusicSearchRef.current?.search(keyword, layoutHeightRef.current)}
          onExitSearch={handleExitSearch}
        />
      </View>
      <View style={{ flex: 1 }} onLayout={onLayout}>
        <List
          ref={listRef}
          listId={listId}
          jumpRequest={jumpRequest}
          onShowMenu={showMenu}
          selecting={selecting}
          selectMode={selectMode}
          onSelectionChange={setSelection}
        />
        <ListMusicSearch
          ref={listMusicSearchRef}
          onScrollToInfo={handleScrollToInfo}
        />
      </View>
      {selecting && !searching && <SelectionActions
        count={selection.count}
        onAdd={() => { withSelection(handleAddMusic) }}
        onDownload={() => { withSelection(info => { void downloadTracks(info.selectedList) }) }}
        onCollect={listId === LIST_IDS.LOVE ? undefined : () => {
          withSelection(info => { void collectTracks(info.selectedList).then(ok => { if (ok) exitSelection() }) })
        }}
        onRemove={() => { withSelection(info => { handleRemove(info.listId, info.musicInfo, info.selectedList, exitSelection) }) }}
      />}
      <ListMusicAdd ref={listMusicAddRef} />
      <ListMusicMultiAdd ref={listMusicMultiAddRef} onAdded={exitSelection} />
      <MusicPositionModal ref={musicPositionModalRef}
        onUpdatePosition={(info, postion) => { handleUpdateMusicPosition(postion, info.listId, info.musicInfo, info.selectedList, exitSelection) }} />
      {qualityDialog}
      <ListMenu
        ref={listMenuRef}
        onPlay={info => { handlePlay(info.listId, info.index) }}
        onPlayLater={info => { handlePlayLater(info.listId, info.musicInfo, info.selectedList, exitSelection) }}
        onRemove={info => { handleRemove(info.listId, info.musicInfo, info.selectedList, exitSelection) }}
        onDislikeMusic={info => { void handleDislikeMusic(info.musicInfo) }}
        onCopyName={info => { handleShare(info.musicInfo) }}
        onMusicSourceDetail={info => { void handleShowMusicSourceDetail(info.musicInfo) }}
        onAdd={handleAddMusic}
        onDownload={info => { chooseDownload(info.musicInfo) }}
        onCollect={info => { void collectTracks([info.musicInfo]) }}
        onMove={handleMoveMusic}
        onEditMetadata={handleEditMetadata}
        onChangePosition={info => musicPositionModalRef.current?.show(info)}
        onToggleSource={info => musicToggleModalRef.current?.show(info)}
        onRemoveCache={info => { void clearMusicUrl(info.musicInfo) }}
      />
      <MetadataEditModal
        ref={metadataEditTypeRef}
        onUpdate={handleUpdateMetadata}
      />
      <MusicToggleModal ref={musicToggleModalRef} />
    </View>
  )
}


const styles = createStyle({
  container: {
    flex: 1,
    flexDirection: 'column',
  },
})
