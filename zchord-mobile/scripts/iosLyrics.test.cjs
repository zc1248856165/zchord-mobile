// node --test scripts/iosLyrics.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { compileFunction } = require('node:vm')
const ts = require('typescript')

function load(path, modules) {
  const code = ts.transpileModule(readFileSync(join(__dirname, '..', 'src', path), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText
  const api = {}
  compileFunction(code, ['require', 'exports'])(name => modules[name] || require(name), api)
  return api
}

function desktop(OS, lyric, LyricModule) {
  return load('utils/nativeModules/lyricDesktop.ts', {
    '@/plugins/lyric': lyric,
    'react-native': { Platform: { OS }, NativeModules: { LyricModule } },
  })
}

test('iOS shares parsed timestamps, embedded offsets and extended lyrics with the player', async() => {
  const lyric = load('plugins/lyric.ts', { 'lrc-file-parser': (await import('lrc-file-parser')).default })
  await lyric.init()
  let timeline
  const bridge = desktop('ios', lyric, {
    setTimeline(lines, offset) { timeline = { lines, offset } },
  })
  await bridge.checkOverlayPermission()
  const song = ['[offset:120]\n[00:00.00]hello\n[00:01.00]world', '[00:00.00]你好', '[00:00.00]nihao']
  lyric.setLyric(...song)
  await bridge.setLyric(...song)
  assert.deepEqual(timeline, {
    offset: 220,
    lines: [{ text: 'hello', time: 0, extendedLyrics: [] }, { text: 'world', time: 1000, extendedLyrics: [] }],
  })
  lyric.toggleTranslation(true)
  await bridge.toggleTranslation(true)
  assert.deepEqual(timeline.lines[0].extendedLyrics, ['你好'])
  lyric.toggleRoma(true)
  await bridge.toggleRoma(true)
  assert.deepEqual(timeline.lines[0].extendedLyrics, ['你好', 'nihao'])
  lyric.setLyric('')
  await bridge.setLyric('')
  assert.deepEqual(timeline, { lines: [], offset: 100 })
})

test('Android continues to use the native LRC parser and overlay permission', async() => {
  const calls = []
  const bridge = desktop('android', {}, {
    checkOverlayPermission() { calls.push('permission') },
    setLyric(...args) { calls.push(args) },
    setColor(...args) { calls.push(args) },
  })
  await bridge.checkOverlayPermission()
  await bridge.setLyric('lyrics', 'translation')
  await bridge.setColor('#000', '#fff', '#ccc')
  assert.deepEqual(calls, ['permission', ['lyrics', 'translation', ''], ['#000', '#fff', '#ccc']])
})
