import { useEffect, useState } from 'react'
import { getListMusics } from '@/core/list'

interface PlaylistSummary {
  count: number
  cover?: string
}

export const usePlaylistSummary = (listId: string) => {
  const [summary, setSummary] = useState<PlaylistSummary | null>(null)

  useEffect(() => {
    let request = 0
    let mounted = true
    setSummary(null)
    const refresh = () => {
      const revision = ++request
      void getListMusics(listId).then(tracks => {
        if (!mounted || revision !== request) return
        setSummary({ count: tracks.length, cover: tracks.find(track => track.meta.picUrl)?.meta.picUrl ?? undefined })
      }).catch(() => {})
    }
    const onTracksChanged = (ids: string[]) => {
      if (ids.includes(listId)) refresh()
    }
    refresh()
    global.app_event.on('myListMusicUpdate', onTracksChanged)
    return () => {
      mounted = false
      global.app_event.off('myListMusicUpdate', onTracksChanged)
    }
  }, [listId])

  return summary
}
