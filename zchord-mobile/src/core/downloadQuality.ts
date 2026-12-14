import { type Message } from '@/lang'

export const qualityOrder: readonly LX.Quality[] = ['flac24bit', 'wav', 'flac', 'ape', '320k', '192k', '128k']

export function downloadQualities(track: LX.Music.MusicInfo) {
  if (track.source === 'local' || track.source === 'catalog') return []
  const supported = global.lx.qualityList[track.source] ?? []
  const available = new Set([
    ...Object.keys(track.meta._qualitys ?? {}),
    ...(track.meta.qualitys ?? []).map(item => item.type),
  ])
  return qualityOrder.filter(quality => supported.includes(quality) && available.has(quality))
}

export function qualitiesAtOrBelow(track: LX.Music.MusicInfoOnline, preferred: LX.Quality) {
  const ceiling = qualityOrder.indexOf(preferred)
  const available = downloadQualities(track)
  const options = available.filter(quality => qualityOrder.indexOf(quality) >= ceiling)
  const supported = global.lx.qualityList[track.source]
  if ((!supported || supported.includes('128k')) && !options.includes('128k')) options.push('128k')
  return options
}

export function batchDownloadQualities(track: LX.Music.MusicInfo, preferred: LX.AppSetting['download.preferredQuality']) {
  if (track.source === 'local' || track.source === 'catalog') return [undefined]
  if (preferred !== 'highest') return qualitiesAtOrBelow(track, preferred)
  return [...qualitiesAtOrBelow(track, qualityOrder[0]), undefined]
}

export function qualityLabel(quality: LX.Quality | undefined, t: (key: keyof Message) => string) {
  switch (quality) {
    case 'flac24bit': return t('download_quality_24bit')
    case 'flac': return 'FLAC'
    case 'wav': return 'WAV'
    case 'ape': return 'APE'
    case '320k': return '320 kbps'
    case '192k': return '192 kbps'
    case '128k': return '128 kbps'
    default: return t('download_quality_original')
  }
}
