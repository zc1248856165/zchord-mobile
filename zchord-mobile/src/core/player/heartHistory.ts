import { useSyncExternalStore } from 'react'
import BackgroundTimer from 'react-native-background-timer'
import { getData, saveData } from '@/plugins/storage'
import playerState from '@/store/player/state'
import { songKey, type Listen } from './heartQueue'

const storageKey = '@zchord_heart_listens_v1'
const minimumMs = 30000
let history: Listen[] = []
let writing = Promise.resolve()
const listeners = new Set<() => void>()
const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}
export const useHeartHistory = () => useSyncExternalStore(subscribe, () => history)

function remember({ name, singer, source }: Listen) {
  const entry = { name, singer, source }
  const key = songKey(entry)
  if (history.length && songKey(history[0]) === key && history[0].source === source) return
  history = [entry, ...history.filter(item => songKey(item) !== key)].slice(0, 40)
  const snapshot = history
  writing = writing.then(async() => saveData(storageKey, snapshot)).catch(() => {})
  for (const notify of listeners) notify()
}

// Measure time in the playing state, not the seek position. A single timer also
// works when the screen is off and UI progress updates are suspended.
export async function initHeartHistory() {
  const saved = await getData<Listen[]>(storageKey).catch(() => null)
  if (Array.isArray(saved)) history = saved.slice(0, 40)
  let remaining = minimumMs
  let started = 0
  let timer: number | undefined
  const pause = () => {
    if (timer == null) return
    BackgroundTimer.clearTimeout(timer)
    timer = undefined
    remaining = Math.max(1, remaining - Math.max(0, Date.now() - started))
  }
  const reset = () => {
    pause()
    remaining = minimumMs
  }
  const play = () => {
    const track = playerState.playMusicInfo.musicInfo
    if (!track || timer != null || remaining === 0) return
    started = Date.now()
    const id = BackgroundTimer.setTimeout(() => {
      if (id !== timer || track !== playerState.playMusicInfo.musicInfo) return
      timer = undefined
      remaining = 0
      if (playerState.isPlay) remember('progress' in track ? track.metadata.musicInfo : track)
    }, remaining)
    timer = id
  }
  global.app_event.on('play', play)
  global.app_event.on('pause', pause)
  global.app_event.on('error', pause)
  global.app_event.on('playerWaiting', pause)
  global.app_event.on('playerLoadstart', pause)
  global.app_event.on('stop', reset)
  global.app_event.on('musicToggled', reset)
  if (playerState.isPlay) play()
}
