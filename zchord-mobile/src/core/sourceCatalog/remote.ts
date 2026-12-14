import { apiOrigin } from '@/config/zchord'
import { parseCatalog, type SourceCatalog } from './format'

interface Feed {
  loading?: Promise<SourceCatalog[]>
  cached?: { catalogs: SourceCatalog[], loadedAt: number }
}

const publicFeed: Feed = {}
const playbackFeed: Feed = {}

async function loadFeed(path: string, feed: Feed): Promise<SourceCatalog[]> {
  if (feed.loading) return feed.loading
  const origin = __DEV__ ? 'http://127.0.0.1:8080' : apiOrigin
  const controller = new AbortController()
  const timeout = setTimeout(() => { controller.abort() }, 9000)
  feed.loading = fetch(origin + path, { signal: controller.signal })
    .then(async response => {
      if (!response.ok) throw new Error('catalog request failed')
      const body = await response.text()
      if (body.length > 12 * 512 * 1024) throw new Error('catalog response too large')
      const result = JSON.parse(body) as { code?: unknown, data?: unknown }
      if (result.code !== 200 || !Array.isArray(result.data) || result.data.length > 12) {
        throw new Error('invalid catalog response')
      }
      const catalogs = result.data.map((entry: unknown) => parseCatalog(JSON.stringify(entry)))
      feed.cached = { catalogs, loadedAt: Date.now() }
      return catalogs
    })
    .finally(() => {
      clearTimeout(timeout)
      feed.loading = undefined
    })
  return feed.loading
}

export async function loadPublishedCatalogs() {
  return loadFeed('/mobile/v1/source-catalogs', publicFeed)
}

function recent(feed: Feed, refresh: boolean) {
  return !refresh && feed.cached && Date.now() - feed.cached.loadedAt < 30_000 ? feed.cached.catalogs : undefined
}

export async function loadPublishedPlaybackCatalogs(refresh: boolean) {
  const [linked, published] = await Promise.allSettled([
    recent(playbackFeed, refresh) ?? loadFeed('/mobile/v1/playback-catalogs', playbackFeed),
    recent(publicFeed, refresh) ?? loadPublishedCatalogs(),
  ])
  return [
    ...(linked.status === 'fulfilled' ? linked.value : []),
    ...(published.status === 'fulfilled' ? published.value : []),
  ]
}
