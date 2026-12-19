type LocalSong = LX.Music.MusicInfoLocal

export interface CoverSong {
  name: string
  singer: string
  albumName?: string
  interval?: string | null
  img?: string
}

const normalize = (value = '') => value.normalize('NFKC').toLowerCase().replace(/[\s·.,，'"’_()（）-]/g, '')
const artistNames = (singer: string) => singer.split(/[,，;；、&/]| feat\.? /i).map(normalize).filter(Boolean)
const seconds = (time?: string | null) => time ? time.split(':').reduce((n, s) => n * 60 + Number(s), 0) : 0

// Some imports have no artist tag and use "artist - title" as their display name.
// Never put a filesystem path or a content URI into a provider query.
export function coverQueries(song: LocalSong): CoverSong[] {
  const title = song.name?.trim().replace(/\.(mp3|flac|wav|ogg|aac|m4a|ape|wma|opus)$/i, '').trim()
  const tag = song.singer?.trim() ?? ''
  const artist = /^(?:未知.*|佚名|<unknown>|unknown(?: artist)?|n\/a)$/i.test(tag) ? '' : tag
  if (!title || title.length > 160 || artist.length > 120 || /[\\/@\r\n]|^(?:content|file|https?):/i.test(title) ||
      /[\\@\r\n]|^(?:\/|content:|file:|https?:|[a-z]:\/)/i.test(artist)) return []
  const make = (name: string, singer: string) => ({ name, singer, albumName: song.meta.albumName, interval: song.interval })
  const parts = title.split(/\s+[-–—]\s+/)
  if (parts.length === 2 && parts.every(Boolean)) {
    const [first, second] = parts
    if (!artist) return [make(second, first), make(first, second)]
    if (normalize(first) === normalize(artist)) return [make(second, artist)]
    if (normalize(second) === normalize(artist)) return [make(first, artist)]
  }
  return [make(title, artist)]
}

// Require a title match and, when available, an artist in common. Album and
// duration help distinguish recordings without confusing covers by other artists.
export function coverScore(wanted: CoverSong, item: CoverSong): number {
  if (!item.name || normalize(wanted.name) !== normalize(item.name)) return 0
  const names = artistNames(wanted.singer)
  const matched = artistNames(item.singer || '').filter(name => names.includes(name))
  if (names.length && !matched.length) return 0
  const sameAlbum = !!wanted.albumName && normalize(wanted.albumName) === normalize(item.albumName ?? '')
  const diff = Math.abs(seconds(wanted.interval) - seconds(item.interval))
  const timed = !!wanted.interval && !!item.interval
  if (!names.length && !sameAlbum && timed && diff > 6) return 0
  return 1 + matched.length + (sameAlbum ? 5 : 0) + (timed && diff <= 5 ? 3 : 0)
}
