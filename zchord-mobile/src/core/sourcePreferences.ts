export const platformSources: LX.OnlineSource[] = ['kw', 'kg', 'tx', 'wy', 'mg']

export interface SourcePreferences {
  order: LX.OnlineSource[]
  disabled: LX.OnlineSource[]
}

function sourceIds(value: unknown): LX.OnlineSource[] {
  if (!Array.isArray(value)) return []
  const ids: unknown[] = value
  return [...new Set(ids.filter((id): id is LX.OnlineSource => platformSources.some(source => source === id)))]
}

export function readSourcePreferences(raw: string): SourcePreferences {
  try {
    const data = JSON.parse(raw) as Partial<SourcePreferences> | null
    const order = sourceIds(data?.order)
    return {
      order: [...order, ...platformSources.filter(id => !order.includes(id))],
      disabled: sourceIds(data?.disabled),
    }
  } catch {
    return { order: [...platformSources], disabled: [] }
  }
}

export function enabledSources(preferences: SourcePreferences, available: readonly LX.OnlineSource[]) {
  return preferences.order.filter(id => available.includes(id) && !preferences.disabled.includes(id))
}

