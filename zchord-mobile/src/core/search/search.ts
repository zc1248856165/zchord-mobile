import type { SearchType } from '@/store/search/state'
import searchActions from '@/store/search/action'
import settingState from '@/store/setting/state'
import { storageDataPrefix } from '@/config/constant'
import { getData, saveData } from '@/plugins/storage'

export const setSearchText: typeof searchActions['setSearchText'] = (text) => {
  searchActions.setSearchText(text)
}
export const setTipListInfo: typeof searchActions['setTipListInfo'] = (text, source) => {
  searchActions.setTipListInfo(text, source)
}
export const setTipList: typeof searchActions['setTipList'] = (list) => {
  searchActions.setTipList(list)
}

// Existing history has no type information. Keep it under the original song search key.
const keys = {
  music: storageDataPrefix.searchHistoryList,
  songlist: storageDataPrefix.playlistSearchHistoryList,
}
const histories: Partial<Record<SearchType, Promise<string[]>>> = {}

export async function getSearchHistory(type: SearchType) {
  return histories[type] ??= getData<string[]>(keys[type]).then(list => list ?? []).catch(() => [])
}

export function saveHistoryList(type: SearchType, list: string[]) {
  // Serialize writes for each key so clearing one search never races a pending save.
  const previous = histories[type] ?? Promise.resolve([])
  histories[type] = previous.then(async() => {
    await saveData(keys[type], list).catch(() => {})
    return list
  })
}

export const addHistoryWord = async(type: SearchType, word: string) => {
  if (!settingState.setting['search.isShowHistorySearch'] || !word) return
  const list = await getSearchHistory(type)
  if (list[0] !== word) saveHistoryList(type, [word, ...list.filter(value => value !== word)].slice(0, 15))
}
