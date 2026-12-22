// node --test scripts/iosPlayer.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { compileFunction } = require('node:vm')
const ts = require('typescript')

function load(file, modules) {
  const source = readFileSync(join(__dirname, '../src/plugins/player/' + file + '.ts'), 'utf8')
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  })
  const api = {}
  compileFunction(result.outputText, ['require', 'exports'])(name => modules[name] ?? require(name), api)
  return api
}

function fixture() {
  const calls = []
  const recorder = new Proxy({}, { get: (target, key) => (...args) => calls.push([key, ...args]) })
  global.lx = { playerTrackId: '', playerStatus: {} }
  global.app_event = recorder
  const state = { musicInfo: { id: 'A', name: '歌名', singer: '作者', album: '专辑', pic: '/封 面.jpg' } }
  const bridge = {
    async setup() { calls.push(['setup']) },
    replace: recorder.replace,
    async snapshot() { return { duration: 211.7, position: 5.5, buffered: 0.6 } },
    updateMetadata: recorder.updateMetadata,
    stop: recorder.stop,
  }
  const player = load('applePlayer', {
    'react-native': { NativeEventEmitter: EventEmitter, NativeModules: { ZCPlayer: bridge } },
    '@/store/player/state': state,
    '@/store/setting/state': { setting: { 'player.isShowNotificationImage': true } },
  })
  const register = load('service.ios', {
    './applePlayer': player,
    '@/core/player/player': recorder,
    '@/core/player/timeoutExit': { cancelTimeoutExit: () => { global.lx.isPlayedStop = false } },
    '@/core/lyric': recorder,
    '@/core/player/progress': recorder,
  }).default
  register()
  register()
  return { player, calls, state }
}

test('concurrent setup, local paths, seconds and Now Playing lyrics', async() => {
  const { player, calls, state } = fixture()
  await Promise.all([player.initial({}), player.initial({})])
  assert.deepEqual(calls, [['setup']])
  state.lastLyric = '滚动歌词'
  player.setResource({ id: 'B' }, 'expired', 0)
  player.setResource({ id: 'A' }, '/private/音 乐#1.m4a', 5.5)
  assert.deepEqual(calls[1], ['replace', global.lx.playerTrackId, '/private/音 乐#1.m4a', 5.5, {
    title: '滚动歌词', artist: '歌名 - 作者', album: '专辑', artwork: '/封 面.jpg',
  }])
  assert.equal(await player.getPosition(), 5.5)
  assert.equal(await player.getDuration(), 211.7)
  await player.updateNowPlayingTitles({ title: '下一行' })
  assert.deepEqual(calls[2], ['updateMetadata', { title: '下一行' }])
})

test('ignore stale callbacks after quick skips, deliver each end exactly once and honor sleep timer', () => {
  const { player, calls } = fixture()
  const start = () => {
    player.setResource({ id: 'A' }, '/Music/A.mp3')
    return global.lx.playerTrackId
  }
  const emit = (id, state) => player.events.emit('zc-player-state', { id, state })
  const old = start()
  const current = start()
  calls.length = 0
  emit(old, 'Error')
  emit(old, 'Ended')
  emit(current, 'Playing')
  emit(current, 'Ended')
  emit(current, 'Ended')
  assert.deepEqual(calls.map(call => call[0]), ['playerPlaying', 'play', 'playerPause', 'pause', 'playerEmptied', 'playerEnded'])
  assert.equal(player.isEmpty(), true)
  const last = start()
  calls.length = 0
  global.lx.isPlayedStop = true
  emit(last, 'Ended')
  assert.equal(global.lx.isPlayedStop, false)
  assert.deepEqual(calls, [['playerPause'], ['pause'], ['playerEmptied'], ['setProgress', 0]])
})

test('lock-screen actions use shared queue, and a completed seek synchronizes lyric milliseconds', () => {
  const { player, calls } = fixture()
  player.setResource({ id: 'A' }, '/Music/A.mp3')
  calls.length = 0
  for (const action of ['play', 'pause', 'previous', 'next', 'seek']) {
    player.events.emit('zc-player-command', { action, position: 41.25 })
  }
  player.events.emit('zc-player-seeked', { id: 'stale', position: 23 })
  player.events.emit('zc-player-seeked', { id: global.lx.playerTrackId, position: 41.25 })
  assert.deepEqual(calls, [['play'], ['pause'], ['playPrev'], ['playNext'], ['setProgress', 41.25], ['handlePlay', 41250]])
})
