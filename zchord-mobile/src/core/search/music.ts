import searchMusicState, { type Source } from '@/store/search/music/state'
import searchMusicActions, { type SearchResult } from '@/store/search/music/action'
import musicSdk from '@/utils/musicSdk'

export const setSource: typeof searchMusicActions['setSource'] = (source) => {
  searchMusicActions.setSource(source)
}
export const setSearchText: typeof searchMusicActions['setSearchText'] = (text) => {
  searchMusicActions.setSearchText(text)
}
export const clearListInfo: typeof searchMusicActions.clearListInfo = (source) => {
  searchMusicActions.clearListInfo(source)
}


let revision = 0

export const search = async(text: string, page: number, selected: readonly LX.OnlineSource[]): Promise<LX.Music.MusicInfoOnline[]> => {
  const request = ++revision
  if (!text || !selected.length) return []
  const source: Source = selected.length === 1 ? selected[0] : 'all'
  const listInfo = searchMusicState.listInfos[source]!
  const fetchSource = async(id: LX.OnlineSource) => {
    const result = await (musicSdk[id].musicSearch.search(text, page, listInfo.limit) as Promise<SearchResult>)
    return { ...result, source: id }
  }
  const requested = source === 'all' && page > 1
    ? selected.filter(id => (searchMusicState.maxPages[id] ?? 0) >= page)
    : selected
  const results = await Promise.allSettled(requested.map(fetchSource))
  if (request !== revision) return []
  if (source === 'all' && page === 1) {
    for (const id of selected) searchMusicState.maxPages[id] = 0
  }
  const successful = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
  if (!successful.length && results.length) throw new Error('Search sources unavailable')
  setSearchText(text)
  setSource(source)
  return searchMusicActions.setListInfo(source === 'all' ? successful : successful[0], page)
}
