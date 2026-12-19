import { readSourcePreferences } from '@/core/sourcePreferences'
import type { ListInfoItem, SortInfo } from '@/store/songlist/state'
import { toNewMusicInfo } from '@/utils'
import musicSdk from '@/utils/musicSdk'
import { artists, songKey, type Candidate, type Listen, type Song } from './heartQueue'

// Use the providers directly so recommendation queries never replace search
// results, touch the user's search history, or cancel a search in progress.
const cache = new Map<string, Promise<Candidate[]>>()
async function cached(key: string, load: () => Promise<Candidate[]>) {
  const existing = cache.get(key)
  if (existing) return existing
  if (cache.size >= 24) cache.delete(cache.keys().next().value!)
  let timeout: ReturnType<typeof setTimeout>
  const deadline = new Promise<Candidate[]>(resolve => {
    timeout = setTimeout(() => { resolve([]) }, 6500)
  })
  const job = Promise.race([load(), deadline]).catch(() => []).finally(() => { clearTimeout(timeout) })
  cache.set(key, job)
  const result = await job
  if (!result.length && cache.get(key) === job) cache.delete(key)
  return result
}

async function byArtist(source: LX.OnlineSource, artist: string): Promise<Candidate[]> {
  const result = await musicSdk[source].musicSearch.search(artist, 1, 24) as { list: unknown[] }
  return result.list.map(toNewMusicInfo)
    .filter(song => artists(song).includes(artist))
    .map(song => ({ song, origin: '' }))
}

async function byPlaylist(source: LX.OnlineSource, seed: Listen, artist?: string): Promise<Candidate[]> {
  const api = musicSdk[source].songList
  const result = await api.search(artist ?? seed.name, 1, artist ? 20 : 10) as { list: ListInfoItem[] }
  const lists = result.list.filter(item => item.id && (!item.total || (Number(item.total) >= 5 && Number(item.total) <= 180)))
  if (artist) {
    // Prioritize mixes over one-artist discographies. Verify the actual tracks below.
    const likelyMix = (item: ListInfoItem) => /[、，,|×&+/]|群星|群組|拼盘|拼盤|合辑|合輯|various artists/i.test(item.name) && !/全集|全收录/.test(item.name)
    lists.sort((a, b) => Number(likelyMix(b)) - Number(likelyMix(a)))
  }
  const key = songKey(seed)
  for (const playlist of lists.slice(0, artist ? 2 : 1)) {
    const detail = await api.getListDetail(playlist.id, 1) as { list: unknown[] }
    const tracks: Song[] = detail.list.slice(0, 180).map(toNewMusicInfo)
    if (artist) {
      if (!tracks.some(song => artists(song).includes(artist))) continue
      const others = tracks.filter(song => song.singer && !artists(song).includes(artist))
      if (others.length) return others.map(song => ({ song, origin: playlist.name }))
    } else if (tracks.some(song => songKey(song) === key)) {
      return tracks.filter(song => songKey(song) !== key).map(song => ({ song, origin: playlist.name, seed }))
    }
  }
  return []
}

// A local title may be a filename. Only a usable artist tag may be sent to
// music search, never the title, file path or the local track object.
function localArtist(seed: Listen) {
  const tag = seed.singer?.trim()
  if (!tag || tag.length > 100 || /[\\:@?#<>]|\S\/\S|^\/|\.(mp3|flac|m4a|ogg|wav|aac)$/i.test(tag)) return
  const artist = artists(seed)[0]
  if (!artist || /^(?:未知.*|佚名|群星|unknown(?: artist)?|various artists|n\/a|null)$/i.test(artist)) return
  return artist
}

export async function getSimilarPicks(raw: string, history: readonly Listen[], skipped: Set<string>) {
  const { disabled, order } = readSourcePreferences(raw)
  const enabled = order.filter(id => !disabled.includes(id))
  const selected = new Set<string>()
  const tasks: Array<Promise<Candidate[]>> = []
  for (const seed of history) {
    if (seed.source === 'catalog' || skipped.has(songKey(seed))) continue
    const source = seed.source === 'local' ? enabled[0] : seed.source
    if (!source || disabled.includes(source)) continue
    const artist = seed.source === 'local' ? localArtist(seed) : artists(seed)[0]
    if (!artist || selected.has(artist)) continue
    selected.add(artist)
    const key = songKey(seed)
    if (seed.source !== 'local' && seed.name) {
      tasks.push(cached('playlist:' + source + ':' + key, async() => byPlaylist(source, seed)))
    }
    // For the latest artist, also look for other musicians who share public
    // mixes, even when all of this artist's own songs are in the library.
    const alternate = selected.size === 1 && enabled.find(id => id !== source)
    for (const id of alternate ? [source, alternate] : [source]) {
      tasks.push(cached('artist:' + id + ':' + artist, async() => byArtist(id, artist)).then(items =>
        items.filter(item => songKey(item.song) !== key).map(item => ({ ...item, seed })),
      ))
      if (selected.size === 1) {
        tasks.push(cached('mix:' + id + ':' + artist, async() => byPlaylist(id, seed, artist)).then(items =>
          items.map(item => ({ ...item, seed })),
        ))
      }
    }
    if (selected.size === 3) break
  }
  return (await Promise.all(tasks)).flat()
}

async function popularPlaylists(source: LX.OnlineSource): Promise<Candidate[]> {
  // These SDK adapters cancel their previous list request. Keep discovery's
  // request handles separate from the user's playlist browsing session.
  const api = {
    ...musicSdk[source].songList,
    _requestObj_list: null,
    _requestObj_listInfo: null,
    _requestObj_listRecommend: null,
    currentTagInfo: { id: null, info: null },
  }
  const sorts = api.sortList as SortInfo[]
  const sort = sorts.find(item => item.tid === 'hot') ?? sorts.find(item => item.tid === 'recommend')
  if (!sort) return []
  const result = await api.getList(sort.id, '', 1) as { list: ListInfoItem[] }
  const lists = result.list.filter(item => item.id && (!item.total || Number(item.total) <= 500)).slice(0, 12)
  const choices = []
  while (lists.length && choices.length < 2) {
    const [item] = lists.splice(Math.floor(Math.random() * lists.length), 1)
    choices.push(item)
  }
  const batches = await Promise.all(choices.map(async item => {
    try {
      const detail = await api.getListDetail(item.id, 1) as { list: unknown[] }
      return detail.list.slice(0, 60).map(toNewMusicInfo).map(song => ({ song, popular: true, origin: item.name }))
    } catch { return [] }
  }))
  return batches.flat()
}

export async function getPopularPicks(raw: string) {
  const { disabled, order } = readSourcePreferences(raw)
  const sources = order.filter(id => !disabled.includes(id)).slice(0, 2)
  const batches = await Promise.all(sources.map(async source =>
    cached('popular:' + source, async() => popularPlaylists(source)),
  ))
  return batches.flat()
}
