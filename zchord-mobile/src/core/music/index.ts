// if (targetSong.key) { // 如果是已下载的歌曲
//   const filePath = path.join(appSetting['download.savePath'], targetSong.metadata.fileName)
//   // console.log(filePath)

import {
  getMusicUrl as getOnlineMusicUrl,
  getPicUrl as getOnlinePicUrl,
  getLyricInfo as getOnlineLyricInfo,
} from './online'
import {
  getMusicUrl as getDownloadMusicUrl,
  getPicUrl as getDownloadPicUrl,
  getLyricInfo as getDownloadLyricInfo,
} from './download'
import {
  getMusicUrl as getLocalMusicUrl,
  getPicUrl as getLocalPicUrl,
  getLyricInfo as getLocalLyricInfo,
} from './local'
import { buildLyricInfo } from './utils'
import { isHttpsUrl } from '@/core/sourceCatalog/format'
import { resolvePlatformAudio } from '@/core/sourceCatalog/platformPlayback'
import { requestMsg } from '@/utils/message'


export const resolveMusicAudio = async({
  musicInfo,
  quality,
  isRefresh = false,
  onToggleSource,
  allowToggleSource,
  allowCatalogFallback = true,
}: {
  musicInfo: LX.Music.MusicInfo | LX.Download.ListItem
  isRefresh?: boolean
  quality?: LX.Quality
  onToggleSource?: (musicInfo?: LX.Music.MusicInfoOnline) => void
  allowToggleSource?: boolean
  allowCatalogFallback?: boolean
}): Promise<LX.Player.ResolvedAudio> => {
  if ('progress' in musicInfo) {
    return getDownloadMusicUrl({ musicInfo, isRefresh, onToggleSource, allowToggleSource })
  } else if (musicInfo.source == 'local') {
    return getLocalMusicUrl({ musicInfo, isRefresh, onToggleSource, allowToggleSource })
  } else if (musicInfo.source === 'catalog') {
    if (!isHttpsUrl(musicInfo.meta.audioUrl)) throw new Error('Invalid catalog audio URL')
    return { url: musicInfo.meta.audioUrl, source: 'catalog', provider: musicInfo.meta.providerName ?? musicInfo.meta.catalogName }
  } else {
    try {
      return await getOnlineMusicUrl({ musicInfo, isRefresh, quality, onToggleSource, allowToggleSource })
    } catch (error) {
      if (error instanceof Error && error.message === requestMsg.cancelRequest) throw error
      if (!allowCatalogFallback) throw error
      const linked = await resolvePlatformAudio(musicInfo, isRefresh)
      if (!linked) throw error
      return { url: linked.url, source: 'catalog', provider: linked.name, quality: linked.quality }
    }
  }
}

export const getMusicUrl = async(options: Parameters<typeof resolveMusicAudio>[0]) => (
  (await resolveMusicAudio(options)).url
)

export const getPicPath = async({
  musicInfo,
  isRefresh = false,
  listId,
  onToggleSource,
}: {
  musicInfo: LX.Music.MusicInfo | LX.Download.ListItem
  listId?: string | null
  isRefresh?: boolean
  onToggleSource?: (musicInfo?: LX.Music.MusicInfoOnline) => void
}): Promise<string> => {
  if ('progress' in musicInfo) {
    return getDownloadPicUrl({ musicInfo, isRefresh, listId, onToggleSource })
  } else if (musicInfo.source == 'local') {
    return getLocalPicUrl({ musicInfo, isRefresh, listId, onToggleSource })
  } else if (musicInfo.source === 'catalog') {
    return isHttpsUrl(musicInfo.meta.picUrl) ? musicInfo.meta.picUrl : ''
  } else {
    return getOnlinePicUrl({ musicInfo, isRefresh, listId, onToggleSource })
  }
}

export const getLyricInfo = async({
  musicInfo,
  isRefresh = false,
  onToggleSource,
}: {
  musicInfo: LX.Music.MusicInfo | LX.Download.ListItem
  isRefresh?: boolean
  onToggleSource?: (musicInfo?: LX.Music.MusicInfoOnline) => void
}): Promise<LX.Player.LyricInfo> => {
  if ('progress' in musicInfo) {
    return getDownloadLyricInfo({ musicInfo, isRefresh, onToggleSource })
  } else if (musicInfo.source == 'local') {
    return getLocalLyricInfo({ musicInfo, isRefresh, onToggleSource })
  } else if (musicInfo.source === 'catalog') {
    return buildLyricInfo({ lyric: musicInfo.meta.lyric ?? '' })
  } else {
    return getOnlineLyricInfo({ musicInfo, isRefresh, onToggleSource })
  }
}
