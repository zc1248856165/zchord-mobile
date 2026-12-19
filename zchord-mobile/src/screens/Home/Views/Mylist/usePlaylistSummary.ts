import { useEffect, useState } from 'react'
import { playlistArtwork } from '@/core/music/localArtwork'
import { getListMusics } from '@/core/list'

interface PlaylistSummary {
  count: number
  cover?: string
}

export const usePlaylistSummary = (listId: string, withCover = true) => {
  const [summary, setSummary] = useState<PlaylistSummary | null>(null)

  useEffect(() => {
    let request = 0
    let mounted = true
    setSummary(null)
    const refresh = () => {
      const revision = ++request
      const active = () => mounted && revision === request
      void getListMusics(listId).then(async tracks => {
        if (!active()) return
        const count = tracks.length
        setSummary(previous => ({ count, cover: count ? previous?.cover : undefined }))
        if (!withCover || !count) return
        const cover = await playlistArtwork(tracks, active)
        if (active()) setSummary({ count, cover })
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
  }, [listId, withCover])

  return summary
}
