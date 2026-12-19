// tsc --skipLibCheck --target es2020 --module commonjs --outDir build/tests scripts/heartGesture.test.ts
// node --test build/tests/scripts/heartGesture.test.js
import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { gestureAxis, swipeStep } from '../src/screens/Home/Views/Heart/gesture'

const start = { pageX: 160, pageY: 640, timestamp: 1000 }
const point = (x: number, y: number, ms = 300) => ({
  pageX: start.pageX + x,
  pageY: start.pageY + y,
  timestamp: start.timestamp + ms,
})

void test('a tap or thumb jitter does not seek or switch songs', () => {
  for (const end of [point(0, 0), point(9, 2), point(-5, 8), point(14, 14)]) {
    assert.equal(gestureAxis(start, end), null)
    assert.equal(swipeStep(start, end), 0)
  }
})

void test('vertical gestures switch from the wave as well as from artwork, with room for thumb drift', () => {
  assert.equal(gestureAxis(start, point(-7, -13)), 'vertical')
  assert.equal(swipeStep(start, point(25, -40)), 1)
  assert.equal(swipeStep(start, point(-28, 45)), -1)
  assert.equal(swipeStep(start, point(0, -39)), 0)
})

void test('short, quick flicks switch only above the distance threshold', () => {
  assert.equal(swipeStep(start, point(-10, -28, 145)), 1)
  assert.equal(swipeStep(start, point(12, 30, 180)), -1)
  assert.equal(swipeStep(start, point(2, 27, 90)), 0)
  assert.equal(swipeStep(start, point(4, 30, 230)), 0)
})

void test('only deliberate horizontal movement is eligible for seeking', () => {
  for (const end of [point(12, 4), point(-50, 25), point(110, -60)]) {
    assert.equal(gestureAxis(start, end), 'horizontal')
    assert.equal(swipeStep(start, end), 0)
  }
  assert.equal(gestureAxis(start, point(36, 38)), null)
  assert.equal(swipeStep(start, point(52, 49)), 0)
})
