import { handlePlay as restartLyrics } from '@/core/lyric'
import { setMaxplayTime } from '@/core/player/progress'
import { play, pause, playNext, playPrev } from '@/core/player/player'
import { cancelTimeoutExit } from '@/core/player/timeoutExit'
import { events, type PlaybackEvent } from './applePlayer'

interface Command {
  action: 'play' | 'pause' | 'next' | 'previous' | 'seek'
  position: number
}
function handleCommand({ action, position }: Command) {
  switch (action) {
    case 'play': play(); break
    case 'pause': void pause(); break
    case 'next': void playNext(); break
    case 'previous': void playPrev(); break
    case 'seek': global.app_event.setProgress(position); break
  }
}

function handleState({ id, state, message }: PlaybackEvent) {
  if (!id || id !== global.lx.playerTrackId) return
  const event = global.app_event
  switch (state) {
    case 'Connecting':
      event.playerLoadstart()
      break
    case 'Buffering':
      // A temporary stall must not trigger the sleep timer's finish-current-track action.
      if (!global.lx.isPlayedStop) event.pause()
      event.playerWaiting()
      break
    case 'Playing':
      event.playerPlaying()
      event.play()
      break
    case 'Paused':
      if (global.lx.isPlayedStop) cancelTimeoutExit()
      event.playerPause()
      event.pause()
      break
    case 'Ended':
      global.lx.playerTrackId = ''
      event.playerPause()
      event.pause()
      event.playerEmptied()
      if (global.lx.isPlayedStop) {
        cancelTimeoutExit()
        event.setProgress(0)
      } else event.playerEnded()
      break
    case 'Error': {
      console.warn('iOS playback error', message)
      const stop = global.lx.isPlayedStop
      event.error()
      event.playerError()
      if (stop) {
        cancelTimeoutExit()
        global.lx.playerTrackId = ''
      }
      break
    }
  }
}

export default () => {
  if (global.lx.playerStatus.isRegisteredService) return
  events.addListener('zc-player-command', handleCommand)
  events.addListener('zc-player-state', handleState)
  events.addListener('zc-player-seeked', ({ id, position }: { id: string, position: number }) => {
    if (id === global.lx.playerTrackId) restartLyrics(position * 1000)
  })
  events.addListener('zc-player-duration', ({ id, duration }: { id: string, duration: number }) => {
    if (id === global.lx.playerTrackId) setMaxplayTime(duration)
  })
  global.lx.playerStatus.isRegisteredService = true
}
