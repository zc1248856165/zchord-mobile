import { playList } from '@/core/player/player'
import { useCallback, useMemo, useRef, useState, useEffect, forwardRef, useImperativeHandle } from 'react'
import { FlatList, TouchableOpacity, View, type NativeScrollEvent, type NativeSyntheticEvent, type FlatListProps } from 'react-native'

import playerState from '@/store/player/state'
import { getListPosition, saveListPosition } from '@/utils/data'
// import { useMusicList } from '@/store/list/hook'
import { getListMusics } from '@/core/list'
import { setNavActiveId } from '@/core/common'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import ListItem, { ITEM_HEIGHT } from './ListItem'
import { createStyle, getRowInfo } from '@/utils/tools'
import { usePlayInfo, usePlayMusicInfo } from '@/store/player/hook'
import type { SelectMode, SelectionCount } from '@/components/TrackSelection'
import { useSettingValue } from '@/store/setting/hook'

type FlatListType = FlatListProps<LX.Music.MusicInfo>

export interface ListProps {
  listId: string
  jumpRequest: number
  onShowMenu: (musicInfo: LX.Music.MusicInfo, index: number) => void
  selecting: boolean
  selectMode: SelectMode
  onSelectionChange: (selection: SelectionCount) => void
}
export interface ListType {
  selectAll: (isAll: boolean) => void
  getSelectedList: () => LX.List.ListMusics
  scrollToInfo: (info: LX.Music.MusicInfo) => void
  scrollToTop: () => void
}

const usePlayIndex = (listId: string) => {
  const playMusicInfo = usePlayMusicInfo()
  const playInfo = usePlayInfo()

  const playIndex = useMemo(() => {
    return playMusicInfo.listId == listId ? playInfo.playIndex : -1
  }, [listId, playInfo.playIndex, playMusicInfo.listId])

  return playIndex
}


const List = forwardRef<ListType, ListProps>(({
  listId, jumpRequest, selecting, selectMode, onShowMenu, onSelectionChange,
}, ref) => {
  const t = useI18n()
  const theme = useTheme()
  const activeIndex = usePlayIndex(listId)
  const flatListRef = useRef<FlatList>(null)
  const [currentList, setList] = useState<LX.List.ListMusics>([])
  const [loaded, setLoaded] = useState(false)
  const initialOffset = useRef<number | null>(null)
  const appliedJump = useRef(0)
  const prevSelectIndexRef = useRef(-1)
  const [selectedList, setSelectedList] = useState<LX.List.ListMusics>([])
  const selectedListRef = useRef<LX.List.ListMusics>([])
  const rowInfo = useRef(getRowInfo())
  const showSource = useSettingValue('list.isShowSource')
  const isShowAlbumName = useSettingValue('list.isShowAlbumName')
  const isShowInterval = useSettingValue('list.isShowInterval')
  // console.log('render music list')

  const updateSelection = useCallback((tracks: LX.List.ListMusics, total: number) => {
    selectedListRef.current = tracks
    setSelectedList(tracks)
    onSelectionChange({ count: tracks.length, total })
  }, [onSelectionChange])

  useImperativeHandle(ref, () => ({
    selectAll(isAll) {
      prevSelectIndexRef.current = -1
      updateSelection(isAll ? [...currentList] : [], currentList.length)
    },
    getSelectedList() {
      return selectedListRef.current
    },
    scrollToInfo(info) {
      void getListMusics(listId).then((list) => {
        const index = list.findIndex(m => m.id == info.id)
        if (index < 0) return
        flatListRef.current?.scrollToIndex({ index: Math.floor(index / (rowInfo.current.rowNum ?? 1)), viewPosition: 0.3, animated: true })
      })
    },
    scrollToTop() {
      flatListRef.current?.scrollToOffset({
        offset: 0,
        animated: true,
      })
    },
  }))

  useEffect(() => {
    let mounted = true
    let revision = 0
    const load = () => {
      const currentRevision = ++revision
      void Promise.all([getListMusics(listId), getListPosition(listId)]).then(([tracks, offset]) => {
        if (!mounted || revision !== currentRevision) return
        if (currentRevision === 1) initialOffset.current = offset
        const previous = selectedListRef.current
        const byId = previous.length ? new Map(tracks.map(track => [track.id, track])) : null
        const selection = byId
          ? previous.flatMap(track => {
            const updated = byId.get(track.id)
            return updated ? [updated] : []
          })
          : []
        prevSelectIndexRef.current = -1
        updateSelection(selection, tracks.length)
        setList([...tracks])
        setLoaded(true)
      }).catch(() => {
        if (mounted && revision === currentRevision) setLoaded(true)
      })
    }
    const onTracksChanged = (ids: string[]) => {
      if (ids.includes(listId)) load()
    }
    global.app_event.on('myListMusicUpdate', onTracksChanged)
    load()
    return () => {
      mounted = false
      global.app_event.off('myListMusicUpdate', onTracksChanged)
    }
  }, [listId, updateSelection])

  useEffect(() => {
    if (!loaded) return
    const frame = requestAnimationFrame(() => {
      if (jumpRequest !== 0 && jumpRequest !== appliedJump.current) {
        appliedJump.current = jumpRequest
        initialOffset.current = null
        const playingIndex = playerState.playInfo.playIndex
        if (playerState.playMusicInfo.listId === listId && playingIndex >= 0 && playingIndex < currentList.length) {
          const row = Math.floor(playingIndex / (rowInfo.current.rowNum ?? 1))
          flatListRef.current?.scrollToOffset({ offset: Math.max(0, row - 2) * ITEM_HEIGHT, animated: false })
        }
      } else if (initialOffset.current != null) {
        const offset = initialOffset.current
        initialOffset.current = null
        flatListRef.current?.scrollToOffset({ offset, animated: false })
      }
    })
    return () => { cancelAnimationFrame(frame) }
  }, [currentList.length, jumpRequest, listId, loaded])

  const handlePress = useCallback((item: LX.Music.MusicInfo, index: number) => {
    requestAnimationFrame(() => {
      if (!global.lx.homePagerIdle) return
      if (!selecting) {
        void playList(listId, index)
        return
      }

      const selected = selectedListRef.current
      const anchor = prevSelectIndexRef.current
      if (selectMode === 'single') {
        prevSelectIndexRef.current = index
        const next = selected.includes(item) ? selected.filter(track => track !== item) : [...selected, item]
        updateSelection(next, currentList.length)
      } else if (!selected.length || anchor < 0) {
        prevSelectIndexRef.current = index
        updateSelection([item], currentList.length)
      } else {
        const range = index === anchor ? [] : currentList.slice(Math.min(index, anchor), Math.max(index, anchor) + 1)
        if (index < anchor) range.reverse()
        updateSelection(range, currentList.length)
      }
    })
  }, [currentList, listId, selecting, selectMode, updateSelection])

  const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (loaded && initialOffset.current == null) {
      void saveListPosition(listId, nativeEvent.contentOffset.y)
    }
  }


  const renderItem: FlatListType['renderItem'] = ({ item, index }) => (
    <ListItem
      item={item}
      index={index}
      activeIndex={activeIndex}
      onPress={handlePress}
      onShowMenu={onShowMenu}
      selecting={selecting}
      checked={selectedList.includes(item)}
      rowInfo={rowInfo.current}
      showSource={showSource}
      isShowAlbumName={isShowAlbumName}
      isShowInterval={isShowInterval}
    />
  )
  const getkey: FlatListType['keyExtractor'] = item => item.id
  const getItemLayout: FlatListType['getItemLayout'] = (data, index) => {
    return { length: ITEM_HEIGHT, offset: ITEM_HEIGHT * index, index }
  }

  return (
    <FlatList
      ref={flatListRef}
      onScroll={handleScroll}
      style={styles.list}
      data={currentList}
      ListEmptyComponent={loaded
        ? <View style={styles.empty}>
            <Icon name="album" size={27} color={theme['c-primary-font']} />
            <Text size={15}>{t('playlist_no_tracks')}</Text>
            <TouchableOpacity accessibilityRole="button" style={styles.emptyAction} onPress={() => { setNavActiveId('nav_search') }}>
              <Text size={14} color={theme['c-primary-font']}>{t('playlist_find_tracks')}</Text>
            </TouchableOpacity>
          </View>
        : null}
      maxToRenderPerBatch={4}
      numColumns={rowInfo.current.rowNum}
      horizontal={false}
      // updateCellsBatchingPeriod={80}
      windowSize={8}
      removeClippedSubviews={true}
      initialNumToRender={12}
      renderItem={renderItem}
      keyExtractor={getkey}
      extraData={activeIndex}
      getItemLayout={getItemLayout}
    />
  )
})

const styles = createStyle({
  empty: { alignItems: 'center', paddingTop: 44, paddingHorizontal: 16, gap: 12 },
  emptyAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  list: {
    flexGrow: 1,
    flexShrink: 1,
  },
})

export default List
