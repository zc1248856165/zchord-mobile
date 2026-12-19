// tsc --skipLibCheck --target es2020 --module commonjs --outDir build/tests scripts/heartQueue.test.ts src/types/{music,common}.d.ts
// node --test build/tests/scripts/heartQueue.test.js
import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { recommendPercent } from '../src/config/heart'
import { buildQueue, libraryIndex, songKey, type Candidate, type Song } from '../src/core/player/heartQueue'

function track(id: string, singer = id, name = id): LX.Music.MusicInfo_online_common {
  return { id, name, singer, source: 'kw', interval: null, meta: { songId: id, albumName: '', qualitys: [], _qualitys: {} } }
}

const likes = Array.from({ length: 50 }, (_, i) => track('like' + i))
const library: Candidate[] = Array.from({ length: 500 }, (_, i) => ({
  song: track('own' + i), origin: ['', 'Mine', 'Imported'][i % 3],
}))
const outside: Candidate[] = Array.from({ length: 80 }, (_, i) => ({
  song: track('out' + i), origin: 'New', chart: true,
}))
const pool = [...library, ...outside]
const known = libraryIndex(likes, library)

void test('default mix includes seven recommendations and three library songs per ten', () => {
  for (const favorites of [likes, []]) {
    const queue = buildQueue('heart', favorites, pool, null, new Set())
    assert.equal(queue.length, 40)
    assert.equal(new Set(queue.map(songKey)).size, 40)
    for (let i = 0; i < queue.length; i += 10) assert.equal(queue.slice(i, i + 10).filter(known).length, 3)
  }
})

void test('a cross-provider match counts as familiar even if its original provider is disabled', () => {
  const original = track('original', 'A / Ｂ', 'Song  Name')
  const copy: Song = { ...track('copy', 'b & a', ' song Name '), source: 'wy' }
  const inLibrary = libraryIndex([], [{ song: original, origin: 'Imported' }])
  const queue = buildQueue('heart', [], [
    { song: copy, seed: likes[1], origin: 'Related' },
    { song: { ...original, id: 'other' }, chart: true, origin: 'New' },
    ...outside,
  ], null, new Set(), { inLibrary })
  assert.equal(queue.filter(inLibrary).length, 1)
  assert.equal(queue[3].id, 'copy')
})

void test('each slider value survives repeated queue refreshes without replaying recent songs', () => {
  for (let percent = 0; percent <= 100; percent += 10) {
    const played: Song[] = []
    for (let i = 0; i < 40; i++) {
      const current = played[played.length - 1] ?? null
      const previous = played.slice(-9, -1)
      const next = buildQueue('heart', likes, pool, current, new Set(), {
        recommendationPercent: percent, previous, inLibrary: known,
      })
      assert.equal(next.some(song => played.slice(-9).includes(song)), false)
      assert.equal(next.length, 40)
      assert.equal(next.filter(known).length, 40 - percent * 4 / 10)
      played.push(next[0])
      if (played.length >= 10) assert.equal(played.slice(-10).filter(known).length, 10 - percent / 10)
    }
  }
})

void test('switching ratios replaces the upcoming mix without compensating for earlier preferences', () => {
  for (const previous of [likes.slice(0, 8), outside.slice(0, 8).map(item => item.song)]) {
    for (const percent of [0, 10, 30, 50, 70, 80, 90, 100]) {
      const current = likes[9]
      const queue = buildQueue('heart', likes, pool, current, new Set(), { previous, recommendationPercent: percent })
      assert.equal(queue.slice(0, 10).filter(known).length, 10 - percent / 10)
      assert.equal(queue.includes(current), false)
    }
  }
})

void test('exclusive settings never fill an empty pool with the opposite type', () => {
  const onlyLibrary = { recommendationPercent: 0 }
  const onlyOutside = { recommendationPercent: 100 }
  assert.deepEqual(buildQueue('heart', [], outside, null, new Set(), onlyLibrary), [])
  assert.deepEqual(buildQueue('heart', likes, library, null, new Set(), onlyOutside), [])
  assert.equal(buildQueue('heart', likes, library, null, new Set(), onlyLibrary).length, 40)
  assert.equal(buildQueue('heart', [], outside, null, new Set(), onlyOutside).length, 40)
})

void test('missing and malformed preferences default to 70 and values use slider steps', () => {
  assert.equal(recommendPercent(), 70)
  assert.equal(recommendPercent(NaN), 70)
  assert.equal(recommendPercent(-1), 0)
  assert.equal(recommendPercent(62), 60)
  assert.equal(recommendPercent(110), 100)
})

void test('scarce or offline recommendations never become an all-library queue', () => {
  for (const [available, expected] of [[0, 0], [3, 3], [4, 5], [8, 10]]) {
    const queue = buildQueue('heart', likes, [...library, ...outside.slice(0, available)], null, new Set(), { recommendationPercent: 80 })
    assert.equal(queue.length, expected)
    assert.equal(queue.filter(known).length, Math.floor(available / 4))
  }
  assert.equal(buildQueue('heart', [], outside, null, new Set()).filter(known).length, 0)
})

void test('recent listening and verified playlist matches outrank unrelated hits and repeats', () => {
  const seed = track('heard', 'artist')
  const matches = [
    { song: track('related'), seed, origin: 'Related' },
    { song: track('same artist', 'artist'), chart: true, origin: 'New' },
    { song: seed, chart: true, origin: 'New' },
  ]
  const queue = buildQueue('heart', likes, [...outside, ...matches], null, new Set(), { history: [seed] })
  assert.deepEqual(queue.slice(0, 2).map(song => song.id), ['related', 'same artist'])
  assert.equal(queue.includes(seed), false)
})

void test('a matching song takes priority over an unrelated hit even when the singer repeats', () => {
  const seed = track('recent', 'artist')
  const song = track('another', 'artist')
  const queue = buildQueue('heart', [], [...outside, { song, seed, origin: '' }], seed, new Set(), { history: [seed] })
  assert.equal(queue[0], song)
})

void test('skips exclude other copies and lower the priority of that artist', () => {
  const skipped = new Set([songKey(track('other', 'B', 'Skip'))])
  const options = ['Skip', 'Another'].map(name => ({ song: track(name, 'b'), chart: true, origin: '' }))
  const queue = buildQueue('heart', [], [...options, outside[0]], null, skipped)
  assert.deepEqual(queue.map(song => song.id), ['out0', 'Another'])
})

const related = Array.from({ length: 60 }, (_, i) => ({
  song: track('match' + i), seed: likes[0], origin: 'Related',
}))
const hot = Array.from({ length: 60 }, (_, i) => ({
  song: track('hot' + i), popular: true, origin: 'Popular playlist',
}))
const discovery = [...library, ...related, ...hot, ...outside]
const mixCounts = (songs: Song[]) => [
  songs.filter(song => song.id.startsWith('match')).length,
  songs.filter(song => song.id.startsWith('hot')).length,
  songs.filter(known).length,
]

void test('discover defaults to seven related, two popular and one library track with no chart fillers', () => {
  const queue = buildQueue('discover', likes, discovery, null, new Set())
  assert.deepEqual(mixCounts(queue), [28, 8, 4])
  assert.equal(new Set(queue.map(songKey)).size, 40)
})

void test('the discovery slider divides nine slots independently of the heart slider, even across refills', () => {
  for (let percent = 0; percent <= 90; percent += 10) {
    const played: Song[] = []
    for (let i = 0; i < 25; i++) {
      const current = played[played.length - 1] ?? null
      const queue = buildQueue('discover', likes, discovery, current, new Set(), {
        recommendationPercent: 0, discoverRelated: percent, previous: played.slice(-9, -1), inLibrary: known,
      })
      played.push(queue[0])
      const expected = [percent / 10, 9 - percent / 10, 1]
      assert.deepEqual(mixCounts(queue.slice(0, 10)), expected)
      if (i >= 9) assert.deepEqual(mixCounts(played.slice(-10)), expected)
    }
  }
})

void test('discover counts playlist copies as familiar and moves familiar artists out of the popular pool', () => {
  const seed = track('heard', 'A')
  const copy = { ...library[0].song, id: 'copy' }
  const matches = [
    { song: copy, popular: true, origin: 'Popular playlist' },
    { song: track('matched', 'A'), popular: true, origin: 'Popular playlist' },
  ]
  const queue = buildQueue('discover', [], [...matches, ...hot], null, new Set(), {
    history: [seed], discoverRelated: 0, inLibrary: known,
  })
  assert.equal(queue[9].id, 'copy')
  assert.equal(queue.some(song => song.id === 'matched'), false)
  assert.equal(queue.slice(0, 9).every(song => song.id.startsWith('hot')), true)
})

void test('missing sources do not inflate the library share or play library-only discovery', () => {
  assert.deepEqual(buildQueue('discover', likes, library, null, new Set()), [])
  assert.equal(buildQueue('discover', likes, pool, null, new Set()).filter(known).length, 4)
  assert.deepEqual(mixCounts(buildQueue('discover', likes, [...library, ...hot], null, new Set())), [0, 36, 4])
  assert.deepEqual(mixCounts(buildQueue('discover', [], [...related, ...hot], null, new Set()).slice(0, 9)), [7, 2, 0])
})
