export interface TouchOrigin {
  pageX: number
  pageY: number
  timestamp: number
}

// A thumb often travels in a slight arc. Require a clearer horizontal intent
// for seeking, and leave taps and small diagonal movements undecided.
export function gestureAxis(start: TouchOrigin, point: TouchOrigin) {
  const dx = Math.abs(point.pageX - start.pageX)
  const dy = Math.abs(point.pageY - start.pageY)
  if (dy >= 9 && dy >= dx * 1.15) return 'vertical'
  if (dx >= 12 && dx >= dy * 1.4) return 'horizontal'
  return null
}

export function swipeStep(start: TouchOrigin, end: TouchOrigin) {
  if (gestureAxis(start, end) !== 'vertical') return 0
  const dy = end.pageY - start.pageY
  const elapsed = end.timestamp - start.timestamp
  const threshold = elapsed > 0 && elapsed <= 180 ? 28 : 40
  return Math.abs(dy) < threshold ? 0 : dy < 0 ? 1 : -1
}
