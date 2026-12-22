import { useEffect, useState } from 'react'
import { NativeEventEmitter, NativeModules, type NativeModule } from 'react-native'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'

type PlayStatus = 'None' | 'Ready' | 'Playing' | 'Paused' | 'Stopped' | 'Buffering' | 'Connecting'
interface NowPlaying {
  title?: string
  artist?: string
  album?: string
  artwork?: string
  lyric?: string
}
interface PlayerOptions {
  volume: number
  playRate: number
  cacheSize: number
  isHandleAudioFocus: boolean
  isEnableAudioOffload: boolean
}
interface Player extends NativeModule {
  setup: (options: PlayerOptions) => Promise<void>
  replace: (id: string, url: string, position: number, metadata: NowPlaying) => void
  play: () => void
  pause: () => void
  stop: () => void
  seek: (position: number) => void
  setVolume: (value: number) => void
  setRate: (value: number) => void
  snapshot: () => Promise<{ position: number, duration: number, buffered: number }>
  updateMetadata: (metadata: NowPlaying) => void
  isCached: (url: string) => Promise<boolean>
  cacheSize: () => Promise<number>
  clearCache: () => Promise<void>
}
export interface PlaybackEvent {
  id: string
  state: PlayStatus | 'Ended' | 'Error'
  message?: string
}

const player = NativeModules.ZCPlayer as Player
export const events = new NativeEventEmitter(player)
let setupPromise: Promise<void> | undefined
export const isInitialized = () => global.lx.playerStatus.isInitialized

export const initial = async(options: PlayerOptions) => {
  if (isInitialized()) return
  const status = global.lx.playerStatus
  status.isIniting = true
  setupPromise ??= player.setup(options).then(() => {
    status.isInitialized = true
  }).finally(() => {
    status.isIniting = false
    setupPromise = undefined
  })
  return setupPromise
}

const metadata = (info: LX.Player.MusicInfo): NowPlaying => {
  const lyric = playerState.lastLyric
  return {
    title: lyric ?? info.name,
    artist: lyric ? info.name + (info.singer ? ' - ' + info.singer : '') : info.singer,
    album: info.album,
    artwork: settingState.setting['player.isShowNotificationImage'] ? info.pic ?? '' : '',
  }
}

// The shared JS queue owns repeat, shuffle, temporary songs and Heart recommendations.
// A new generation also distinguishes consecutive plays of the same song.
let generation = 0
export const setResource = (info: LX.Player.PlayMusic, url: string, position = 0) => {
  if (info.id !== playerState.musicInfo.id) return
  const id = String(++generation)
  global.lx.playerTrackId = id
  player.replace(id, url, position, metadata(playerState.musicInfo))
}

export const isEmpty = (id = global.lx.playerTrackId) => !id
export const setPlay = async() => { player.play() }
export const setPause = async() => { player.pause() }
export const setStop = async() => {
  global.lx.playerTrackId = ''
  player.stop()
}
export const destroy = async() => {
  await setStop()
  global.lx.playerStatus.isInitialized = false
}
export const getPosition = async() => (await player.snapshot()).position
export const getDuration = async() => (await player.snapshot()).duration
export const setCurrentTime = async(time: number) => { player.seek(time) }
export const setVolume = async(volume: number) => { player.setVolume(volume) }
export const setPlaybackRate = async(rate: number) => { player.setRate(rate) }
export const resetPlay = async() => {
  player.pause()
  player.seek(0)
}

export const delayUpdateMusicInfo = (info: LX.Player.MusicInfo) => {
  if (info.id && info.id === playerState.musicInfo.id) player.updateMetadata(metadata(info))
}
export const updateMetaData = async(info: LX.Player.MusicInfo, isPlay: boolean, force = false) => {
  if (force || isPlay === playerState.isPlay) delayUpdateMusicInfo(info)
}
export const initTrackInfo = async(info: LX.Player.PlayMusic, current: LX.Player.MusicInfo) => {
  if (info.id === current.id) delayUpdateMusicInfo(current)
}
export const updateNowPlayingTitles = async(titles: NowPlaying) => { player.updateMetadata(titles) }
export const isCached = async(url: string) => player.isCached(url)
export const getCacheSize = async() => player.cacheSize()
export const clearCache = async() => player.clearCache()

export const onStateChange = async(listener: (state: PlayStatus) => void) => {
  const sub = events.addListener('zc-player-state', ({ state, id }: PlaybackEvent) => {
    if (id === global.lx.playerTrackId) listener(state === 'Error' || state === 'Ended' ? 'Stopped' : state)
  })
  return () => { sub.remove() }
}

export function useBufferProgress() {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    let live = true
    const id = global.lx.playerTrackId
    void player.snapshot().then(({ buffered }) => {
      if (live && id === global.lx.playerTrackId) setProgress(buffered)
    })
    const sub = events.addListener('zc-player-buffer', (e: { id: string, buffered: number }) => {
      if (e.id === global.lx.playerTrackId) setProgress(e.buffered)
    })
    return () => {
      live = false
      sub.remove()
    }
  }, [])
  return progress
}
