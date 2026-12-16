import type { ListInfo, ListInfoItem, TagInfo } from '@/store/songlist/state'

export interface Tag { id: string, name: string }

const groups = [
  ['playlist_style', /^(风格|風格|曲风流派|曲風流派|流派|曲风|曲風)$/],
  ['playlist_scene', /^(场景|場景)$/],
  ['playlist_mood', /^(情感|心情|情绪|情緒)$/],
  ['playlist_theme', /^(主题|主題)$/],
  ['playlist_years', /^(年代|時代|时代)$/],
  ['playlist_special', /^(专区|專區)$/],
] as const

function readTags(tags: TagInfo['tags'], match: RegExp): Tag[] {
  const group = tags.find(tag => match.test(tag.name.trim()))
  const unique = new Map<string, Tag>()
  for (const tag of group?.list ?? []) {
    // Some platforms return numeric IDs. Keep the provider's ID, not the displayed name.
    if (tag.id == null || !tag.name || unique.has(tag.name)) continue
    unique.set(tag.name, { id: String(tag.id), name: tag.name })
  }
  return [...unique.values()]
}

export function languageTags(tags: TagInfo['tags']) {
  return readTags(tags, /^(语种|语言|語種|語言)$/)
}

export function categoryGroups(tags: TagInfo['tags']) {
  return groups.map(([key, match]) => ({ key, tags: readTags(tags, match) })).filter(group => group.tags.length)
}

const BATCH = 4

export interface Batch { hero?: ListInfoItem, cards: ListInfoItem[], canChange: boolean }

export function createRecommendations(fetchPage: (page: number) => Promise<ListInfo>, featured = true) {
  const seen = new Set<string>()
  const pool: ListInfoItem[] = []
  let hero: ListInfoItem | undefined
  let cursor = 0
  let page = 0
  let ended = false

  const append = (result: ListInfo) => {
    page++
    const before = seen.size
    for (const item of result.list) {
      if (!item.id || !item.name || seen.has(item.id)) continue
      seen.add(item.id)
      if (featured && !hero) hero = item
      else pool.push(item)
    }
    ended = seen.size === before || (result.total > 0 && result.limit > 0 && page * result.limit >= result.total)
  }

  return async(): Promise<Batch> => {
    // Migu may repeat entire pages and reports a placeholder total. Bound each tap.
    for (let attempt = 0; attempt < 3; attempt++) {
      if (ended || pool.length - cursor >= BATCH) break
      append(await fetchPage(page + 1))
    }

    if (!seen.size) throw new Error('No playlists available')
    if (cursor >= pool.length) cursor = 0
    const cards = pool.slice(cursor, cursor + BATCH)
    cursor += cards.length
    if (cards.length < BATCH && pool.length > BATCH) {
      cursor = BATCH - cards.length
      cards.push(...pool.slice(0, cursor))
    }
    return { hero, cards, canChange: !ended || pool.length > BATCH }
  }
}
