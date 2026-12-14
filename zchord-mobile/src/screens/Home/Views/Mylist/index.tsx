import { useCallback, useEffect, useRef, useState } from 'react'
import MusicList from './MusicList'
import MyList from './MyList'
import { useMyList } from '@/store/list/hook'
import playerState from '@/store/player/state'
import { setActiveList } from '@/core/list'
import { LIST_IDS } from '@/config/constant'
import { useI18n } from '@/lang'

export default () => {
  const lists = useMyList()
  const t = useI18n()
  const [selection, setSelection] = useState<{ id: string, jump: number } | null>(null)
  const jumpSequence = useRef(0)
  const closeList = useCallback(() => { setSelection(null) }, [])

  const openList = useCallback((id: string) => {
    setActiveList(id)
    setSelection({ id, jump: 0 })
  }, [])

  const openPlayingList = useCallback(() => {
    global.lx.jumpMyListPosition = false
    const id = playerState.playMusicInfo.listId
    if (!id || id === LIST_IDS.DOWNLOAD) return
    setActiveList(id)
    setSelection({ id, jump: ++jumpSequence.current })
  }, [])

  useEffect(() => {
    global.app_event.on('jumpListPosition', openPlayingList)
    global.app_event.on('showPlaylistOverview', closeList)
    if (global.lx.jumpMyListPosition) openPlayingList()
    const onNavigation = (id: string) => {
      if (id !== 'nav_love') setSelection(null)
    }
    global.state_event.on('navActiveIdUpdated', onNavigation)
    return () => {
      global.app_event.off('jumpListPosition', openPlayingList)
      global.app_event.off('showPlaylistOverview', closeList)
      global.state_event.off('navActiveIdUpdated', onNavigation)
    }
  }, [openPlayingList, closeList])
  const detailName = selection && (
    lists.find(list => list.id === selection.id)?.name ??
    (selection.id === LIST_IDS.TEMP ? t('list_name_temp') : null)
  )

  useEffect(() => {
    if (selection && detailName == null) closeList()
  }, [selection, detailName, closeList])

  if (selection && detailName != null) {
    return <MusicList key={selection.id} listId={selection.id} name={detailName} jumpRequest={selection.jump} onBack={closeList} />
  }

  return <MyList lists={lists} onOpen={openList} />
}
