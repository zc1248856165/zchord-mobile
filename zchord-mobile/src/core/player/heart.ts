import { LIST_IDS } from '@/config/constant'
import { getBoardsList, getListDetail } from '@/core/leaderboard'
import { hasDislike } from '@/core/dislikeList'
import { enabledSources, readSourcePreferences } from '@/core/sourcePreferences'
import settingState from '@/store/setting/state'
import boardState from '@/store/leaderboard/state'
import listState from '@/store/list/state'
import { getListMusics, setMusicList } from '@/utils/listManage'
import { saveListMusics, savePlayInfo } from '@/utils/data'
import { assertApiSupport } from '@/utils/tools'
import playerState from '@/store/player/state'
import playerActions from '@/store/player/action'
import { playList, resetRandomNextMusicInfo } from './player'
import { updatePlayIndex } from './playInfo'
import { type Candidate, type Song } from './heartQueue'

export const radioId = LIST_IDS.HEART

export async function getLibrary() {
  const user = listState.userList.slice()
  const [favorites, defaults, ...lists] = await Promise.all(
    [LIST_IDS.LOVE, LIST_IDS.DEFAULT, ...user.map(item => item.id)].map(async id => getListMusics(id).catch(() => [])),
  )
  const entries: Candidate[] = defaults.map(song => ({ song, origin: '' }))
  lists.forEach((list, i) => {
    for (const song of list) entries.push({ song, origin: user[i].name })
  })
  return { favorites, entries }
}

export async function getChartPicks(raw: string) {
  const sources = enabledSources(readSourcePreferences(raw), boardState.sources)
  const supported = sources.filter(assertApiSupport)
  const preferred = supported.length ? supported : sources
  const charts = await Promise.all(preferred.slice(0, 2).map(async(source, index) => {
    try {
      const boards = await getBoardsList(source)
      const chart = boards.find(b => (index ? /热歌|熱門|飙升/ : /新歌|新曲/).test(b.name)) ?? boards[0]
      if (!chart) return []
      const result = await getListDetail(chart.id, 1)
      return result.list.map(song => ({ song, origin: chart.name, chart: true }))
    } catch { return [] }
  }))
  return charts.flat()
}

export function allowed(song: Song, disabled: LX.OnlineSource[]) {
  return (song.source === 'local' || song.source === 'catalog' || !disabled.includes(song.source)) && !hasDislike(song)
}

// Use a dedicated queue. Only an explicit playback or mode action can take over
// the player, and the normal playlist, shuffle preference and favorites survive.
let writing = Promise.resolve()
export function startQueue(songs: Song[], index: number, keepPlaying = false) {
  if (!songs[index]) return
  if (keepPlaying && playerState.playMusicInfo.musicInfo?.id !== songs[index].id) return
  setMusicList(radioId, songs)
  writing = writing.then(async() => saveListMusics([{ id: radioId, musics: songs }])).catch(() => {})
  if (keepPlaying) {
    resetRandomNextMusicInfo()
    playerActions.clearPlayedList()
    playerActions.setPlayListId(radioId)
    playerActions.moveCurrentToList(radioId)
    updatePlayIndex()
    const { nowPlayTime, maxPlayTime } = playerState.progress
    void savePlayInfo({
      time: settingState.setting['player.isSavePlayTime'] ? nowPlayTime : 0,
      maxTime: maxPlayTime,
      listId: radioId,
      index,
    }).catch(() => {})
  } else {
    void playList(radioId, index)
  }
}
