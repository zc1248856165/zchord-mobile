import AsyncStorage from '@react-native-async-storage/async-storage'
import { formatPlayTime2 } from '@/utils/common'
import type { CatalogTrack, SourceCatalog } from './format'

const key = '@zchord_source_catalogs'
const maxStorage = 1024 * 1024

export async function loadCatalogs(): Promise<SourceCatalog[]> {
  const stored = await AsyncStorage.getItem(key)
  return stored ? JSON.parse(stored) as SourceCatalog[] : []
}

export async function saveCatalogs(catalogs: SourceCatalog[]) {
  const serialized = JSON.stringify(catalogs)
  if (serialized.length > maxStorage) throw new Error('catalog storage limit')
  await AsyncStorage.setItem(key, serialized)
}

export function toCatalogMusic(catalog: SourceCatalog, track: CatalogTrack): LX.Music.MusicInfoCatalog | null {
  if (!track.audioUrl) return null
  const songId = JSON.stringify([catalog.id, track.id])
  return {
    id: 'catalog_' + songId,
    source: 'catalog',
    name: track.title,
    singer: track.artist ?? '',
    interval: track.duration == null ? null : formatPlayTime2(track.duration),
    meta: {
      songId,
      albumName: track.album ?? '',
      catalogName: catalog.name,
      providerName: track.provider,
      picUrl: track.coverUrl,
      sourceUrl: track.sourceUrl,
      audioUrl: track.audioUrl,
      lyric: track.lyric,
      qualitys: [],
      _qualitys: {},
    },
  }
}
