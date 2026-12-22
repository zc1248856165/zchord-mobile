import { Image } from 'react-native'
import { readSourcePreferences } from '@/core/sourcePreferences'
import { getData, saveData } from '@/plugins/storage'
import settingState from '@/store/setting/state'
import { readPic } from '@/utils/localMediaMetadata'
import musicSdk from '@/utils/musicSdk'
import { coverQueries, coverScore, type CoverSong } from './coverMatch'

type LocalSong = LX.Music.MusicInfoLocal
type Cached = [key: string, url: string]
const storageKey = '@zchord_local_artwork_v1'
const cacheSize = 500
const resolved = new Map<string, string>()
const misses = new Map<string, number>()
const pending = new Map<string, Promise<string>>()
let saved: Promise<Map<string, string>> | undefined
let saveTimer: ReturnType<typeof setTimeout> | undefined

function remember<T>(map: Map<string, T>, key: string, value: T) {
  map.delete(key)
  map.set(key, value)
  if (map.size > cacheSize) map.delete(map.keys().next().value!)
}

async function storedCovers() {
  saved ??= getData<Cached[]>(storageKey).then(entries => new Map(entries ?? [])).catch(() => new Map<string, string>())
  return saved
}

function persist(covers: Map<string, string>) {
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = undefined
    void saveData(storageKey, Array.from(covers)).catch(() => {})
  }, 500)
}

async function limited<T>(task: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout>
  const deadline = new Promise<null>(resolve => { timer = setTimeout(() => { resolve(null) }, ms) })
  return Promise.race([task, deadline]).catch(() => null).finally(() => { clearTimeout(timer) })
}

// Validate before choosing a playlist cover, so a dead URL or a corrupt embedded
// picture doesn't prevent a later track from supplying the image.
async function usable(value?: string | null) {
  let uri = value?.trim()
  if (!uri) return ''
  if (uri.startsWith('/')) uri = 'file://' + uri
  if (!/^(https?|file|content):\/\//i.test(uri)) return ''
  const valid = await limited(new Promise<boolean>(resolve => {
    Image.getSize(uri, (w, h) => { resolve(w > 1 && h > 1) }, () => { resolve(false) })
  }), 5000)
  return valid ? uri : ''
}

async function searchCover(query: CoverSong, source: LX.OnlineSource) {
  const api = musicSdk[source]
  const keyword = [query.name, query.singer].filter(Boolean).join(' ')
  const result = await api.musicSearch.search(keyword, 1, 15) as { list: CoverSong[] }
  const candidates = result.list.map(item => ({ item, score: coverScore(query, item) }))
    .filter(match => match.score > 0).sort((a, b) => b.score - a.score)
  for (const { item } of candidates.slice(0, 2)) {
    const candidate = item.img?.trim() ? item.img : await api.getPic(item) as string
    const url = await usable(candidate)
    if (url) return url
  }
  return ''
}

const identity = (song: LocalSong) => JSON.stringify([song.id, song.name, song.singer, song.meta.albumName, song.meta.picUrl])
export const cachedArtwork = (song: LocalSong) => resolved.get(identity(song))

// A cover-only edit leaves the song identity unchanged. Discard both misses
// and in-flight lookups so an old image cannot overwrite the edited artwork.
export function invalidateLocalArtwork(song: LocalSong) {
  const key = identity(song)
  resolved.delete(key)
  misses.delete(key)
  pending.delete(key)
}

async function resolveCover(song: LocalSong) {
  const embedded = await limited(readPic(song.meta.filePath), 3500)
  const existing = await usable(embedded) || await usable(song.meta.picUrl)
  if (existing) return existing

  const queries = coverQueries(song)
  if (!queries.length) return ''
  const key = JSON.stringify(queries[0])
  const covers = await storedCovers()
  if (covers.has(key)) {
    const url = await usable(covers.get(key))
    if (url) return url
    covers.delete(key)
    persist(covers)
  }
  const { order, disabled } = readSourcePreferences(settingState.setting['common.sourcePreferences'])
  for (const source of order) {
    if (disabled.includes(source)) continue
    for (const query of queries) {
      const url = await limited(searchCover(query, source), 7000)
      if (!url) continue
      remember(covers, key, url)
      persist(covers)
      return url
    }
  }
  return ''
}

// A screen can mount many rows at once. Share work across lists and playback,
// prioritizing the currently playing song over pending thumbnail lookups.
const waiting: Array<{ key: string, start: () => void }> = []
let running = 0
function drain() {
  while (running < 3 && waiting.length) {
    running++
    waiting.shift()!.start()
  }
}

export async function getLocalArtwork(song: LocalSong, priority = false): Promise<string> {
  const key = identity(song)
  const cached = resolved.get(key)
  if (cached) return cached
  if ((misses.get(key) ?? 0) > Date.now()) return ''
  const request = pending.get(key)
  if (request) {
    if (priority) {
      const index = waiting.findIndex(job => job.key === key)
      if (index > 0) waiting.unshift(...waiting.splice(index, 1))
    }
    return request
  }
  const result = new Promise<string>(resolve => {
    const job = {
      key,
      start() {
        void resolveCover(song).catch(() => '').then(url => {
          if (pending.get(key) === result) {
            if (url) remember(resolved, key, url)
            else remember(misses, key, Date.now() + 30000)
            pending.delete(key)
          }
          running--
          resolve(url)
          drain()
        })
      },
    }
    if (priority) waiting.unshift(job)
    else waiting.push(job)
  })
  pending.set(key, result)
  drain()
  return result
}

export async function playlistArtwork(tracks: LX.Music.MusicInfo[], active: () => boolean) {
  const ready = tracks.find(track => track.source !== 'local' && track.meta.picUrl?.trim())
  if (ready) return ready.meta.picUrl!
  for (const song of tracks) {
    if (!active()) break
    if (song.source !== 'local') continue
    const cover = await getLocalArtwork(song)
    if (cover) return cover
  }
  return undefined
}
