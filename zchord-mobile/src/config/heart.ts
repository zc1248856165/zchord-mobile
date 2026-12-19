export const DEFAULT_RECOMMEND_PERCENT = 70
export const DISCOVER_OUTSIDE_PERCENT = 90
export const DEFAULT_DISCOVER_RELATED = 70
export const RECOMMEND_STEP = 10

export function recommendPercent(value?: number) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_RECOMMEND_PERCENT
  return Math.round(Math.max(0, Math.min(100, value)) / RECOMMEND_STEP) * RECOMMEND_STEP
}

export function discoverRelatedPercent(value?: number) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_DISCOVER_RELATED
  return Math.min(DISCOVER_OUTSIDE_PERCENT, recommendPercent(value))
}
