import { DISCOVER_OUTSIDE_PERCENT, discoverRelatedPercent, recommendPercent, RECOMMEND_STEP } from '../../config/heart'

export type HeartMode = 'heart' | 'discover'
export type Song = LX.Music.MusicInfo
export type Listen = Pick<Song, 'name' | 'singer' | 'source'>
export interface Candidate {
  song: Song
  origin: string
  chart?: boolean
  popular?: boolean
  seed?: Listen
}

const normalize = (value = '') => (value ?? '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
export const artists = (song: Listen) => normalize(song.singer).split(/[,、&/]| feat\.? /i).map(normalize).filter(Boolean)
export const songKey = (song: Listen) => normalize(song.name) + '\n' + artists(song).sort().join(',')
export const sameArtist = (a: Listen, b: Listen) => {
  const names = artists(a)
  return artists(b).some(name => names.includes(name))
}

function shuffle<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = items[i]
    items[i] = items[j]
    items[j] = temp
  }
  return items
}

export function libraryIndex(favorites: Song[], entries: Candidate[]) {
  const ids = new Set<string>()
  const keys = new Set<string>()
  const add = (song: Song) => {
    ids.add(song.id)
    keys.add(songKey(song))
  }
  favorites.forEach(add)
  for (const item of entries) {
    if (!item.chart && !item.seed && !item.popular) add(item.song)
  }
  return (song: Song) => ids.has(song.id) || keys.has(songKey(song))
}

interface Context {
  recommendationPercent?: number
  discoverRelated?: number
  history?: readonly Listen[]
  previous?: readonly Song[]
  inLibrary?: (song: Song) => boolean
}

// Past tracks are excluded before mixing. Filtering a finished queue would change its ratio.
export function buildQueue(mode: HeartMode, favorites: Song[], others: Candidate[], current: Song | null, skipped: Set<string>, context: Context = {}) {
  const { history = [], previous = [], inLibrary = libraryIndex(favorites, others) } = context
  const seen = new Set(skipped)
  const ids = new Set<string>()
  const prior = current ? [...previous, current] : [...previous]
  for (const song of prior) {
    seen.add(songKey(song))
    ids.add(song.id)
  }
  const familiar: Candidate[] = []
  const fresh: Candidate[] = []
  const include = (entry: Candidate) => {
    const { song } = entry
    const key = songKey(song)
    if (ids.has(song.id) || seen.has(key)) return
    seen.add(key)
    ids.add(song.id)
    if (inLibrary(song)) familiar.push(entry)
    else fresh.push(entry)
  }
  for (const song of favorites) include({ song, origin: '' })
  for (const entry of others) include(entry)

  const discover = mode === 'discover'
  const percent = discover ? DISCOVER_OUTSIDE_PERCENT : recommendPercent(context.recommendationPercent)
  const relatedShare = discoverRelatedPercent(context.discoverRelated)
  if (percent > 0 && !fresh.length) return []

  const muted = new Set(Array.from(skipped, key => key.split('\n')[1]))
  const heard = new Set(history.map(songKey))
  const affinity = new Map<string, number>()
  history.forEach((song, i) => {
    for (const artist of artists(song)) {
      affinity.set(artist, (affinity.get(artist) ?? 0) + 1 / (i + 1))
    }
  })
  const order = (items: Candidate[]) => shuffle(items).map(({ song, seed, origin, popular }) => {
    const key = songKey(song)
    const names = key.split('\n')[1]
    const affinityScore = names.split(',').reduce((total, artist) => total + (affinity.get(artist) ?? 0), 0)
    // Promote verified co-occurrences, including artists the listener hasn't heard yet.
    const match = seed && !skipped.has(songKey(seed)) ? (origin ? 3 : 2) : 0
    const penalty = (heard.has(key) ? 8 : 0) + (muted.has(names) ? 16 : 0)
    return {
      song,
      score: match + Math.min(2, affinityScore) - penalty,
      artist: names,
      related: match > 0 || affinityScore > 0,
      popular,
    }
  }).sort((a, b) => b.score - a.score)

  const known = percent === 100 ? [] : order(familiar)
  const outside = percent === 0 ? [] : order(fresh)
  const related = discover ? outside.filter(item => item.related) : []
  const popular = discover ? outside.filter(item => !item.related && item.popular) : []
  const backup = discover ? outside.filter(item => !item.related && !item.popular) : []
  const queue: Song[] = []
  // Each position earns a share of a library track. Reconstruct the remainder
  // from the last nine plays so a refresh doesn't restart the pattern.
  const libraryShare = 100 - percent
  let credit = 0
  for (const song of prior.slice(1 - 100 / RECOMMEND_STEP)) {
    credit = Math.max(0, Math.min(100 - RECOMMEND_STEP, credit + libraryShare - (inLibrary(song) ? 100 : 0)))
  }
  // Discovery reserves one library slot per ten. Spread popular songs evenly
  // over the other nine slots, independently of the heart-mode preference.
  const popularShare = DISCOVER_OUTSIDE_PERCENT - relatedShare
  let popularCredit = 0
  if (discover && known.length) {
    popularCredit = (credit / RECOMMEND_STEP * popularShare + DISCOVER_OUTSIDE_PERCENT / 2) % DISCOVER_OUTSIDE_PERCENT
  } else if (discover && prior.length) {
    // Without a library track to mark each group, recover progress from past picks.
    const matches = new Set(others.filter(item => item.seed).map(item => songKey(item.song)))
    for (const song of prior.slice(1 - DISCOVER_OUTSIDE_PERCENT / RECOMMEND_STEP)) {
      const matched = matches.has(songKey(song)) || artists(song).some(name => affinity.has(name))
      popularCredit = Math.max(0, Math.min(DISCOVER_OUTSIDE_PERCENT - RECOMMEND_STEP,
        popularCredit + popularShare - (matched ? 0 : DISCOVER_OUTSIDE_PERCENT)))
    }
  }
  let lastArtist = current ? songKey(current).split('\n')[1] : ''
  while (queue.length < 40) {
    credit += libraryShare
    const useKnown = credit >= 100 && known.length > 0
    credit %= 100
    let pool = useKnown ? known : outside
    if (discover && !useKnown) {
      popularCredit += popularShare
      const wantPopular = popularCredit >= DISCOVER_OUTSIDE_PERCENT
      popularCredit %= DISCOVER_OUTSIDE_PERCENT
      // Prefer actual popular playlists. A chart can cover a failed playlist
      // source, but an unavailable source must never inflate the library share.
      if (wantPopular) {
        pool = popular.length ? popular : backup
        if (!pool.length && relatedShare > 0) pool = related
      } else {
        pool = related.length ? related : backup
        if (!related.length && popularShare > 0 && popular.length) pool = popular
      }
    }
    if (!pool.length) break
    // Artist variety should not push unrelated chart hits ahead of matches.
    const index = pool.findIndex(item => item.artist !== lastArtist &&
      (pool[0].score > 0 ? item.score > 0 : item.score === pool[0].score))
    const [item] = pool.splice(Math.max(0, index), 1)
    queue.push(item.song)
    lastArtist = item.artist
  }
  return queue
}
