export const MAX_CATALOG_BYTES = 512 * 1024
export const MAX_TRACKS = 500
export type LinkedPlatform = 'wy' | 'kw' | 'tx' | 'kg'

export const isLinkedPlatform = (value: unknown): value is LinkedPlatform =>
  value === 'wy' || value === 'kw' || value === 'tx' || value === 'kg'

export interface CatalogTrack {
  id: string
  title: string
  artist?: string
  provider?: string
  platform?: LinkedPlatform
  platformTrackId?: string
  album?: string
  duration?: number
  coverUrl?: string
  sourceUrl?: string
  audioUrl?: string
  audioQuality?: LX.Quality
  lyric?: string
}

export interface SourceCatalog {
  version: 1
  id: string
  name: string
  kind?: 'playlist' | 'chart' | 'playback'
  tracks: CatalogTrack[]
}

type FormatError = 'size' | 'syntax' | 'format' | 'track' | 'duplicate' | 'url'

export class CatalogFormatError extends Error {
  constructor(readonly reason: FormatError, readonly row?: number) {
    super(reason)
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => (
  value != null && typeof value === 'object' && !Array.isArray(value)
)

const text = (value: unknown, limit: number) => (
  typeof value === 'string' && value.trim().length <= limit ? value.trim() : ''
)

const trackId = (value: unknown) => text(typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value, 160)

export const isHttpsUrl = (value: unknown): value is string => (
  typeof value === 'string' && value.length <= 2048 &&
  /^https:\/\/[a-z0-9]+(?:[.-][a-z0-9]+)*\.[a-z][a-z0-9-]*(?::[0-9]{1,5})?(?:[/?#][^\s\\]*)?$/i.test(value)
)

function url(value: unknown, row: number) {
  if (value == null || value === '') return undefined
  if (!isHttpsUrl(value)) throw new CatalogFormatError('url', row)
  return value
}

function parseTrack(value: unknown, row: number): CatalogTrack {
  if (!isRecord(value)) throw new CatalogFormatError('track', row)
  const id = trackId(value.id ?? value.externalId)
  const title = text(value.title ?? value.name, 250)
  if (!id || !title) throw new CatalogFormatError('track', row)
  const platform = value.platform
  const platformTrackId = trackId(value.platformTrackId)
  if ((platform != null || value.platformTrackId != null) &&
    (!isLinkedPlatform(platform) || !/^[A-Za-z0-9_-]{1,160}$/.test(platformTrackId))) {
    throw new CatalogFormatError('track', row)
  }

  const duration = typeof value.duration === 'number' && Number.isFinite(value.duration) &&
    value.duration >= 0 && value.duration <= 86400 ? Math.floor(value.duration) : undefined
  return {
    id,
    title,
    artist: text(value.artist ?? value.singer, 250) || undefined,
    provider: text(value.provider, 100) || undefined,
    platform: isLinkedPlatform(platform) ? platform : undefined,
    platformTrackId: platformTrackId || undefined,
    album: text(value.album ?? value.albumName, 250) || undefined,
    duration,
    coverUrl: url(value.coverUrl ?? value.artwork, row),
    sourceUrl: url(value.sourceUrl, row),
    audioUrl: url(value.audioUrl, row),
    audioQuality: (['128k', '320k', 'flac', 'flac24bit'] as const).find(quality => quality === value.audioQuality),
    lyric: text(value.lyric, 24000) || undefined,
  }
}

export function parseCatalog(raw: string): SourceCatalog {
  if (raw.length > MAX_CATALOG_BYTES) throw new CatalogFormatError('size')
  let value: unknown
  try {
    value = JSON.parse(raw.replace(/^\uFEFF/, ''))
  } catch {
    throw new CatalogFormatError('syntax')
  }

  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.tracks)) throw new CatalogFormatError('format')
  const id = text(value.id, 160)
  const name = text(value.name, 100)
  if (!id || !name || !value.tracks.length || value.tracks.length > MAX_TRACKS) throw new CatalogFormatError('format')
  const kind = value.kind ?? 'playlist'
  if (kind !== 'playlist' && kind !== 'chart' && kind !== 'playback') throw new CatalogFormatError('format')
  const ids = new Set<string>()
  const tracks = value.tracks.map((item: unknown, index: number) => {
    const track = parseTrack(item, index + 1)
    if (ids.has(track.id)) throw new CatalogFormatError('duplicate', index + 1)
    ids.add(track.id)
    return track
  })
  return { version: 1, id, name, kind, tracks }
}
