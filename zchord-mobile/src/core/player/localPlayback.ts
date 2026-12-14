import { LIST_IDS } from '@/config/constant'
import { getDownloadedFile } from '@/core/trackDownloadRecords'
import listState from '@/store/list/state'
import { getListMusics } from '@/utils/listManage'
import { extname } from '@/utils/fs'
import { getLocalFilePath } from '@/utils/music'

function normalize(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
}

function seconds(interval: string | null) {
  if (!interval) return
  const fields = interval.split(':').map(Number)
  if (fields.length < 2 || fields.some(value => !Number.isFinite(value))) return
  return fields.reduce((total, field) => total * 60 + field, 0)
}

export async function getPreferredLocalPlayback(track: LX.Music.MusicInfo): Promise<LX.Player.ResolvedAudio | undefined> {
  if (track.source === 'local') return
  const downloaded = await getDownloadedFile(track.id).catch(() => undefined)
  if (downloaded) return { url: downloaded.path, source: 'local', format: extname(downloaded.name) }

  const title = normalize(track.name)
  const artist = normalize(track.singer)
  if (!title || !artist) return
  const duration = seconds(track.interval)
  const ids = [LIST_IDS.DEFAULT, LIST_IDS.LOVE, ...listState.userList.map(list => list.id)]
  const lists = await Promise.all(ids.map(async id => getListMusics(id).catch(() => [])))
  const matches = new Map<string, LX.Music.MusicInfoLocal>()
  for (const list of lists) {
    for (const item of list) {
      if (item.source !== 'local' || normalize(item.name) !== title || normalize(item.singer) !== artist) continue
      const localDuration = seconds(item.interval)
      if (duration != null && localDuration != null && Math.abs(duration - localDuration) > 3) continue
      matches.set(item.meta.filePath, item)
    }
  }

  if (matches.size !== 1) return
  const [match] = matches.values()
  const url = await getLocalFilePath(match).catch(() => undefined)
  if (url) return { url, source: 'local', format: match.meta.ext }
}
