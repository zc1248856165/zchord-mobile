import { useCallback, useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { createStyle } from '@/utils/tools'

import MusicList, { type MusicListType } from '../MusicList'
import { getLeaderboardSetting, saveLeaderboardSetting } from '@/utils/data'
import HeaderBar, { type HeaderBarType, type HeaderBarProps } from './HeaderBar'
import settingState from '@/store/setting/state'
import { getBoardsList } from '@/core/leaderboard'
import { handleCollect, handlePlay } from '../listAction'
import ChartPicker from './ChartPicker'
import boardState, { type BoardItem } from '@/store/leaderboard/state'
import { enabledSources, readSourcePreferences } from '@/core/sourcePreferences'


export default () => {
  const [pickerVisible, setPickerVisible] = useState(false)
  const [boards, setBoards] = useState<BoardItem[]>([])
  const musicListRef = useRef<MusicListType>(null)
  const isUnmountedRef = useRef(false)
  const headerBarRef = useRef<HeaderBarType>(null)
  const boundInfo = useRef<{ source: LX.OnlineSource, id: string | null }>({ source: 'kw', id: null })

  const handleBoundChange = useCallback((source: LX.OnlineSource, id: string) => {
    musicListRef.current?.loadList(source, id)
    void saveLeaderboardSetting({
      source,
      boardId: id,
    })
  }, [])
  const onBoundChange = (id: string) => {
    const bound = boards.find(board => board.id === id)
    if (!bound) return
    const { source } = boundInfo.current
    boundInfo.current.id = id
    headerBarRef.current?.setBound(source, id, bound.name, boards)
    setPickerVisible(false)
    handleBoundChange(source, id)
  }
  const onPlay = (id: string) => {
    const loaded = boardState.listDetailInfo
    void handlePlay(id, loaded.id === id ? loaded.list : undefined).catch(() => {})
  }
  const onSourceChange = useCallback<HeaderBarProps['onSourceChange']>((source) => {
    boundInfo.current.source = source
    boundInfo.current.id = null
    setBoards([])
    setPickerVisible(false)
    headerBarRef.current?.setBound(source, '', '', [])
    void getBoardsList(source).then(list => {
      if (isUnmountedRef.current || boundInfo.current.source !== source || !list.length) return
      const id = list[0].id
      const name = list[0].name
      boundInfo.current.id = id
      setBoards(list)
      headerBarRef.current?.setBound(source, id, name, list)
      handleBoundChange(source, id)
    }).catch(() => {})
  }, [handleBoundChange])

  useEffect(() => {
    isUnmountedRef.current = false
    void getLeaderboardSetting().then(({ source, boardId }) => {
      if (isUnmountedRef.current) return
      const enabled = enabledSources(readSourcePreferences(settingState.setting['common.sourcePreferences']), boardState.sources)
      if (!enabled.includes(source) && enabled[0]) {
        headerBarRef.current?.setBound(enabled[0], '', '')
        onSourceChange(enabled[0])
        return
      }
      boundInfo.current.source = source
      boundInfo.current.id = boardId
      void getBoardsList(source).then(list => {
        if (isUnmountedRef.current || boundInfo.current.source !== source || boundInfo.current.id !== boardId) return
        const bound = list.find(l => l.id == boardId)
        setBoards(list)
        headerBarRef.current?.setBound(source, boardId, bound?.name ?? '', list)
      })
      musicListRef.current?.loadList(source, boardId)
    })

    return () => {
      isUnmountedRef.current = true
    }
  }, [onSourceChange])


  return <View style={styles.container}>
    <HeaderBar ref={headerBarRef} onShowBound={() => { if (boards.length) setPickerVisible(true) }} onSourceChange={onSourceChange}
      onSelectBound={onBoundChange} onPlayBound={onPlay} />
    <MusicList ref={musicListRef} />
    {pickerVisible && <ChartPicker boards={boards} activeId={boundInfo.current.id} onSelect={onBoundChange} onPlay={onPlay}
      onCollect={board => { void handleCollect(board.id, board.name, boundInfo.current.source).catch(() => {}) }}
      onClose={() => { setPickerVisible(false) }} />}
  </View>
}

const styles = createStyle({ container: { width: '100%', flex: 1 } })
