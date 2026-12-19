import type { SearchType } from '@/store/search/state'
import searchActions from '@/store/search/action'
import settingState from '@/store/setting/state'
import { storageDataPrefix } from '@/config/constant'
import { getData, saveData, removeDataMultiple } from '@/plugins/storage'

export const setSearchText: typeof searchActions['setSearchText'] = (text) => {
  searchActions.setSearchText(text)
}
export const setTipListInfo: typeof searchActions['setTipListInfo'] = (text, source) => {
  searchActions.setTipListInfo(text, source)
}
export const setTipList: typeof searchActions['setTipList'] = (list) => {
  searchActions.setTipList(list)
}

export interface HistoryEntry {
  type: SearchType
  word: string
}

async function readHistory(): Promise<HistoryEntry[]> {
  const saved = await getData<HistoryEntry[]>(storageDataPrefix.combinedSearchHistory)
  if (saved) return saved
  // v1.11 stored two lists with no timestamps. Keep the order within each.
  const [songs, lists] = await Promise.all([
    getData<string[]>(storageDataPrefix.searchHistoryList),
    getData<string[]>(storageDataPrefix.playlistSearchHistoryList),
  ])
  const entries: HistoryEntry[] = []
  for (let i = 0; i < Math.max(songs?.length ?? 0, lists?.length ?? 0); i++) {
    if (songs?.[i]) entries.push({ type: 'music', word: songs[i] })
    if (lists?.[i]) entries.push({ type: 'songlist', word: lists[i] })
  }
  return entries
}

let history: Promise<HistoryEntry[]> | undefined

export async function getSearchHistory() {
  return history ??= readHistory().catch(() => {
    history = undefined
    return []
  })
}

async function updateHistory(update: (items: HistoryEntry[]) => HistoryEntry[], removeLegacy = false) {
  history = getSearchHistory().then(async entries => {
    const next = update(entries)
    try {
      await saveData(storageDataPrefix.combinedSearchHistory, next)
      if (removeLegacy) await removeDataMultiple([storageDataPrefix.searchHistoryList, storageDataPrefix.playlistSearchHistoryList])
    } catch { /* Keep this session usable when storage is unavailable. */ }
    return next
  })
  return history
}

export async function removeHistory(entry?: HistoryEntry) {
  return updateHistory(items => entry ? items.filter(item => item.type !== entry.type || item.word !== entry.word) : [], true)
}

export async function addHistoryWord(type: SearchType, word: string) {
  if (!settingState.setting['search.isShowHistorySearch'] || !word) return
  return updateHistory(items => [{ type, word }, ...items.filter(item => item.word !== word || item.type !== type)].slice(0, 30))
}
