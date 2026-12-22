// Run with node --test scripts/iosStorage.test.cjs. The only mocks are the two native bridges.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { readFile, writeFile, mkdtemp, rm } = require('node:fs/promises')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { compileFunction } = require('node:vm')
const { gzipSync, gunzipSync } = require('node:zlib')
const ts = require('typescript')

const script = ts.transpileModule(readFileSync(join(__dirname, '../src/utils/fs.ios.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
}).outputText
function storage(picker = {}, fs = {}) {
  const api = {}
  compileFunction(script, ['require', 'exports'])(name => {
    if (name === 'react-native') return { NativeModules: { ZCFilePicker: { resolvePath: async path => path, ...picker } } }
    if (name === 'react-native-fs') return { readFile, writeFile, ...fs }
    return require(name)
  }, api)
  return api
}

test('iOS backups and sync messages interoperate with standard gzip and base64', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'zc-backup-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const api = storage({ writeBackup: (file, data) => writeFile(file, data, 'base64') })
  const text = JSON.stringify({ type: 'playList_v2', data: [{ name: '知弦 🎧' }] })
  const raw = join(dir, 'test.json')
  const compressed = join(dir, '备份.lxmc')
  await writeFile(raw, text)
  await api.gzipFile(raw, compressed)
  assert.equal(gunzipSync(await readFile(compressed)).toString(), text)
  await writeFile(compressed, gzipSync(text))
  await api.unGzipFile(compressed, raw)
  assert.equal(await readFile(raw, 'utf8'), text)
  assert.equal(await api.unGzipString(await api.gzipString(text)), text)
  await assert.rejects(api.unGzipString('not-a-gzip-payload'))
})

const item = path => ({ path, mtime: new Date(42), size: 15, isDirectory: () => false, isFile: () => true })

test('restores scoped folders and identifies encoded audio paths, cancellation and non-audio imports', async() => {
  const picker = {
    resolvePath: async path => path.replace('/previous/', '/current/'),
    importURL: async(url, audio) => (audio ? '/Music/' : '/tempFile/') + decodeURIComponent(url.split('/').pop()),
    pick: async() => null,
  }
  const api = storage(picker, {
    readDir: async path => [item(path + '/一 首.FLAC'), item(path + '/cover.png')],
    stat: async path => item(path),
  })
  const [track, cover] = await api.readDir('/previous/Album')
  assert.equal(track.path, '/current/Album/一 首.FLAC')
  assert.equal(track.name, '一 首.FLAC')
  assert.equal(track.lastModified, 42)
  assert.equal(track.mimeType, 'audio/flac')
  assert.equal(cover.mimeType, 'image/png')
  assert.equal(await api.selectManagedFolder(true), null)
  assert.equal(await api.selectFile({}), null)
  assert.equal((await api.openIncomingFile('file:///Inbox/A%20B.M4A')).path, '/Music/A B.M4A')
  assert.equal((await api.openIncomingFile('file:///Inbox/backup.lxmc')).path, '/tempFile/backup.lxmc')
  await assert.rejects(api.openIncomingFile('file:///Inbox/wrong.pdf'))
})

test('download progress, native cancellation and errors reach the queue', async() => {
  const progress = []
  let fail
  const api = storage({}, {
    downloadFile({ fromUrl, toFile, cacheable, progress }) {
      assert.equal(fromUrl, 'https://example.com/track.mp3')
      assert.equal(toFile, '/cache/file')
      assert.equal(cacheable, false)
      progress({ bytesWritten: 5 })
      return { jobId: 7, promise: new Promise((resolve, reject) => { fail = reject }) }
    },
    stopDownload(id) {
      assert.equal(id, 7)
      fail(new Error('cancelled'))
    },
  })
  const job = api.downloadFile('https://example.com/track.mp3', '/cache/file', {
    progress: event => progress.push(event.bytesWritten),
  })
  api.stopDownload(job.jobId)
  await assert.rejects(job.promise, /cancelled/)
  assert.deepEqual(progress, [5])
})
