import { formatPlayTime, sizeFormate } from '../../index'
import { formatSingerName } from '../utils'

export function normalizeTracks(songs, privileges) {
  const privilegesById = new Map((privileges ?? []).filter(Boolean).map(privilege => [String(privilege.id), privilege]))
  return (songs ?? []).flatMap(resource => {
    const song = resource?.baseInfo?.simpleSongData ?? resource
    if (!song || !/^\d+$/.test(String(song.id)) || !(song.pc?.sn ?? song.name)) return []

    const privilege = privilegesById.get(String(song.id)) ?? song.privilege
    const maxBitrate = Number(privilege?.maxbr)
    const maxLevel = privilege?.maxBrLevel
    const highResolution = maxLevel === 'hires'
    const lossless = highResolution || maxLevel === 'lossless' || maxBitrate >= 999000
    const high = lossless || maxLevel === 'exhigh' || maxBitrate >= 320000
    const standard = high || ['standard', 'higher'].includes(maxLevel) || maxBitrate >= 128000
    const types = []
    if (standard) types.push({ type: '128k', size: song.l?.size ? sizeFormate(song.l.size) : null })
    if (high) types.push({ type: '320k', size: song.h?.size ? sizeFormate(song.h.size) : null })
    if (lossless) types.push({ type: 'flac', size: song.sq?.size ? sizeFormate(song.sq.size) : null })
    if (highResolution) types.push({ type: 'flac24bit', size: song.hr?.size ? sizeFormate(song.hr.size) : null })

    return [{
      singer: song.pc?.ar ?? formatSingerName(song.ar ?? [], 'name'),
      name: song.pc?.sn ?? song.name,
      albumName: song.pc?.alb ?? song.al?.name ?? '',
      albumId: song.al?.id,
      source: 'wy',
      interval: song.dt == null ? null : formatPlayTime(song.dt / 1000),
      songmid: song.id,
      img: song.al?.picUrl ?? '',
      lrc: null,
      types,
      _types: Object.fromEntries(types.map(({ type, size }) => [type, { size }])),
      typeUrl: {},
    }]
  })
}
