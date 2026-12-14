import { loadCatalogs } from './index'
import { isHttpsUrl, isLinkedPlatform, type SourceCatalog } from './format'
import { loadPublishedPlaybackCatalogs } from './remote'

export class PlatformPlaybackSourceMissing extends Error {}

export function findPlatformAudio(catalogs: SourceCatalog[], music: LX.Music.MusicInfoOnline) {
  if (!isLinkedPlatform(music.source)) return
  const ids = [String(music.meta.songId)]
  if (music.source === 'tx' && music.meta.id != null) ids.push(String(music.meta.id))
  if (music.source === 'kg' && music.meta.hash) ids.push(music.meta.hash.toLowerCase())

  for (const catalog of catalogs) {
    for (const track of catalog.tracks) {
      if (track.platform !== music.source || !isHttpsUrl(track.audioUrl) || !track.platformTrackId) continue
      const id = music.source === 'kg' ? track.platformTrackId.toLowerCase() : track.platformTrackId
      if (ids.some(candidate => (music.source === 'kg' ? candidate.toLowerCase() : candidate) === id)) return { url: track.audioUrl, name: track.provider ?? catalog.name, quality: track.audioQuality }
    }
  }
}

export async function resolvePlatformAudio(music: LX.Music.MusicInfoOnline, refresh: boolean) {
  if (!isLinkedPlatform(music.source)) return
  const [local, server] = await Promise.allSettled([loadCatalogs(), loadPublishedPlaybackCatalogs(refresh)])
  const catalogs = [
    ...(server.status === 'fulfilled' ? server.value : []),
    ...(local.status === 'fulfilled' ? local.value : []),
  ]
  return findPlatformAudio(catalogs, music)
}
