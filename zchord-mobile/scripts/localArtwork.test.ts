// tsc --skipLibCheck --target es2020 --module commonjs --outDir build/tests scripts/localArtwork.test.ts src/types/{music,common}.d.ts
// node --test build/tests/scripts/localArtwork.test.js
import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { coverQueries, coverScore } from '../src/core/music/coverMatch'

function track(name: string, singer = ''): LX.Music.MusicInfoLocal {
  return {
    id: '/storage/private/track.flac',
    source: 'local',
    name,
    singer,
    interval: '04:12',
    meta: { filePath: '/storage/private/track.flac', songId: 'local', albumName: '专辑', ext: 'flac' },
  }
}

void test('untagged display names can be matched in both artist-title orders', () => {
  const queries = coverQueries(track('示例乐队 - 夜航信号.flac', '未知歌手'))
  assert.deepEqual(queries.map(q => [q.name, q.singer]), [
    ['夜航信号', '示例乐队'], ['示例乐队', '夜航信号'],
  ])
  assert.ok(!JSON.stringify(queries).includes('/storage'))
  assert.equal(coverQueries(track('歌手 - 歌名', '歌手'))[0].name, '歌名')
})

void test('do not search using a file path or content URI', () => {
  for (const name of ['/storage/private/a.flac', 'file:///a.mp3', 'C:\\dir\\song.wav', 'content://media/audio/1']) {
    assert.deepEqual(coverQueries(track(name)), [])
  }
})

void test('reject different artists and recordings and prefer the matching album', () => {
  const [query] = coverQueries(track('夜航', '甲 / 乙'))
  const matching = { name: '夜 航', singer: '乙、甲', albumName: '专辑', interval: '04:10' }
  assert.equal(coverScore(query, { ...matching, singer: '丙' }), 0)
  assert.equal(coverScore(query, { ...matching, name: '夜航 (Live)' }), 0)
  assert.ok(coverScore(query, matching) > coverScore(query, { ...matching, albumName: '其他', interval: '05:00' }))
  assert.ok(coverScore(query, { ...matching, singer: '乙' }) > 0)
})

void test('duration disambiguates tracks without an artist tag', () => {
  const [query] = coverQueries(track('夜航'))
  assert.equal(coverScore(query, { name: '夜航', singer: '乙', interval: '06:00' }), 0)
  assert.ok(coverScore(query, { name: '夜航', singer: '甲', interval: '04:14' }) > 0)
})
