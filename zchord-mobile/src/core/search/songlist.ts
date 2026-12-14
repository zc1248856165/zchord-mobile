import searchSonglistState, { type Source, type ListInfoItem } from '@/store/search/songlist/state'
import searchSonglistActions, { type SearchResult } from '@/store/search/songlist/action'
import musicSdk from '@/utils/musicSdk'

export const setSource: typeof searchSonglistActions['setSource'] = (source) => {
  searchSonglistActions.setSource(source)
}
export const setSearchText: typeof searchSonglistActions['setSearchText'] = (text) => {
  searchSonglistActions.setSearchText(text)
}
const setListInfo: typeof searchSonglistActions.setListInfo = (result, page) => {
  return searchSonglistActions.setListInfo(result, page)
}

export const clearListInfo: typeof searchSonglistActions.clearListInfo = (source) => {
  searchSonglistActions.clearListInfo(source)
}


let revision = 0

export const search = async(text: string, page: number, selected: readonly LX.OnlineSource[]): Promise<ListInfoItem[]> => {
  const request = ++revision
  if (!text || !selected.length) return []
  const source: Source = selected.length === 1 ? selected[0] : 'all'
  const listInfo = searchSonglistState.listInfos[source]!
  const fetchSource = async(id: LX.OnlineSource) => {
    const result = await (musicSdk[id].songList.search(text, page, listInfo.limit) as Promise<SearchResult>)
    return { ...result, source: id }
  }
  const requested = source === 'all' && page > 1
    ? selected.filter(id => (searchSonglistState.maxPages[id] ?? 0) >= page)
    : selected
  const results = await Promise.allSettled(requested.map(fetchSource))
  if (request !== revision) return []
  if (source === 'all' && page === 1) {
    for (const id of selected) searchSonglistState.maxPages[id] = 0
  }
  const successful = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
  if (!successful.length && results.length) throw new Error('Search sources unavailable')
  setSearchText(text)
  setSource(source)
  return setListInfo(source === 'all' ? successful : successful[0], page)
}
