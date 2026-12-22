import RNFS from 'react-native-fs'
import { Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useSyncExternalStore } from 'react'
import { Buffer } from 'buffer'
import { updateSetting } from '@/core/common'
import { getMusicUrl } from '@/core/music'
import { copyFile, downloadFile, readDir, stopDownload, temporaryDirectoryPath, unlink } from '@/utils/fs'
import { filterFileName } from '@/utils/common'
import settingState from '@/store/setting/state'
import { toast } from '@/utils/tools'
import { batchDownloadQualities } from './downloadQuality'
import { formatDownloadName, resolveDownloadDirectory } from './downloadPreferences'
import { deleteStorageFile } from '@/utils/nativeModules/utils'
import { log } from '@/utils/log'
import { isTrackDownloaded, refreshDownloads, rememberDownload } from './trackDownloadRecords'

const mediaExtensions = new Map(Object.entries({
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/flac': 'flac',
  'audio/x-flac': 'flac',
  'audio/aac': 'aac',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/ogg': 'ogg',
  'application/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/x-ape': 'ape',
  'audio/opus': 'opus',
  'audio/webm': 'webm',
}))

type Failure = 'source' | 'network' | 'format' | 'save'
class DownloadError extends Error {
  constructor(readonly reason: Failure, message: string) {
    super(message)
  }
}

type Status = 'queued' | 'fetching' | 'downloading' | 'saving' | 'paused' | 'failed'
export interface DownloadTask {
  track: LX.Music.MusicInfo
  folder: string
  filenameTemplate?: string
  qualities: Array<LX.Quality | undefined>
  status: Status
  progress?: number
  quality?: LX.Quality
  failure?: Failure
}

const jobs = new Map<string, DownloadTask>()
const listeners = new Set<() => void>()
const state = { choosing: false, running: false, nativeJob: undefined as number | undefined }
let snapshot: DownloadTask[] = []
let loading: Promise<void> | undefined
let writes = Promise.resolve()
const key = 'zchord.downloadQueue'

function publish(persist = true) {
  snapshot = [...jobs.values()]
  if (persist) {
    const data = JSON.stringify(snapshot.map(job => ({ ...job, qualities: job.qualities.map(q => q ?? null) })))
    writes = writes.then(async() => AsyncStorage.setItem(key, data))
      .catch(error => { reportError('Download queue persistence failed', error) })
  }
  for (const listener of listeners) listener()
}

function updateTask(id: string, patch: Partial<DownloadTask>, persist = true) {
  const job = jobs.get(id)
  if (!job) return
  jobs.set(id, { ...job, ...patch })
  publish(persist)
}

async function loadQueue() {
  loading ??= AsyncStorage.getItem(key).then(raw => {
    if (!raw) return
    const saved = JSON.parse(raw) as Array<Omit<DownloadTask, 'qualities'> & { qualities: Array<LX.Quality | null> }>
    for (const job of saved) {
      if (!job.track?.id || !Array.isArray(job.qualities)) continue
      jobs.set(job.track.id, {
        ...job,
        qualities: job.qualities.map(quality => quality ?? undefined),
        status: job.status === 'failed' ? 'failed' : 'paused',
        progress: undefined,
      })
    }
    publish(false)
  }).catch(error => { reportError('Could not load download queue', error) })
  return loading
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useDownloadQueue() {
  useEffect(() => { void loadQueue() }, [])
  return useSyncExternalStore(subscribe, () => snapshot)
}

const isTransfer = (job?: DownloadTask) => job?.status === 'fetching' || job?.status === 'downloading'

function checkTransfer(id: string) {
  if (!isTransfer(jobs.get(id))) throw new Error('Download interrupted')
}

export type DownloadAction = 'pause' | 'resume' | 'cancel'

export function canManageDownload(status: Status, action: DownloadAction) {
  if (action === 'cancel') return status !== 'saving'
  if (action === 'resume') return status === 'paused' || status === 'failed'
  return status === 'queued' || status === 'fetching' || status === 'downloading'
}

export function manageDownloads(action: DownloadAction, ids: readonly string[]) {
  let changed = 0
  let stopTransfer = false
  for (const id of new Set(ids)) {
    const job = jobs.get(id)
    if (!job || !canManageDownload(job.status, action)) continue
    if (action !== 'resume' && isTransfer(job)) stopTransfer = true
    if (action === 'cancel') jobs.delete(id)
    else {
      jobs.set(id, {
        ...job,
        status: action === 'pause' ? 'paused' : 'queued',
        progress: undefined,
        failure: undefined,
      })
    }
    changed++
  }
  if (!changed) return 0

  publish()
  if (stopTransfer && state.nativeJob !== undefined) stopDownload(state.nativeJob)
  if (action === 'resume') void runQueue()
  return changed
}

function getFilenameTemplate() {
  return settingState.setting['download.filenameTemplate'] || settingState.setting['download.fileName']
}

function filename(track: LX.Music.MusicInfo, template = getFilenameTemplate()) {
  const name = formatDownloadName(template, track.name, track.singer, track.meta.albumName)
  let safeName = ''
  let bytes = 0
  for (const char of filterFileName(name)) {
    if (char.charCodeAt(0) < 32) continue
    bytes += Buffer.byteLength(char, 'utf8')
    if (bytes > 220) break
    safeName += char
  }
  return safeName.trim() || 'ZChord'
}

function availableName(name: string, ext: string, existing: Map<string, unknown>) {
  let entry = `${name}.${ext}`
  for (let duplicate = 2; existing.has(entry.toLowerCase()); duplicate++) entry = `${name} (${duplicate}).${ext}`
  return entry
}

function audioExtension(bytes: Buffer, mime: string, url: string) {
  if (mime.startsWith('text/') || mime === 'application/json') return
  const marker = bytes.toString('latin1', 0, 4)
  if (marker === 'fLaC') return 'flac'
  if (marker === 'MAC ') return 'ape'
  if (marker === 'OggS') return bytes.toString('latin1').includes('OpusHead') ? 'opus' : 'ogg'
  if (marker === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WAVE') return 'wav'
  if (marker.startsWith('ID3')) return 'mp3'
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
    return (bytes[1] & 0x06) === 0 ? 'aac' : 'mp3'
  }
  if (bytes.toString('latin1', 4, 8) === 'ftyp' &&
    (bytes.toString('latin1').includes('M4A ') || /\.m4a(?:[?#]|$)/i.test(url))) return 'm4a'
  return mediaExtensions.get(mime)
}

async function downloadAudio(
  track: Exclude<LX.Music.MusicInfo, LX.Music.MusicInfoLocal>,
  path: string,
  quality: LX.Quality | undefined,
  isRefresh = false,
): Promise<string> {
  checkTransfer(track.id)
  updateTask(track.id, { status: 'fetching', progress: undefined, quality })
  const url = await getMusicUrl({
    musicInfo: track,
    isRefresh,
    quality,
    allowToggleSource: quality == null,
    allowCatalogFallback: quality == null,
  }).catch(() => { throw new DownloadError('source', 'No playable audio URL at the requested quality') })
  checkTransfer(track.id)
  if (!/^https?:\/\//i.test(url)) throw new DownloadError('source', 'Unsupported audio URL scheme')

  let mime = ''
  let expectedBytes = 0
  const transfer = downloadFile(url, path, {
    connectionTimeout: 10000,
    readTimeout: 30000,
    progressInterval: 300,
    begin(event) {
      const header = Object.entries(event.headers).find(([key]) => key.toLowerCase() === 'content-type')?.[1]
      mime = header?.split(';', 1)[0].trim().toLowerCase() ?? ''
      expectedBytes = event.contentLength
    },
    progress(event) {
      if (!isTransfer(jobs.get(track.id)) || event.contentLength <= 0) return
      updateTask(track.id, { progress: Math.min(100, Math.floor(event.bytesWritten / event.contentLength * 100)) }, false)
    },
  })
  state.nativeJob = transfer.jobId
  updateTask(track.id, { status: 'downloading' })
  const response = await transfer.promise
    .catch(() => { throw new DownloadError('network', 'Audio transfer failed') })
    .finally(() => { state.nativeJob = undefined })
  checkTransfer(track.id)
  if (!isRefresh && track.source !== 'catalog' && [401, 403, 404, 410].includes(response.statusCode)) {
    return downloadAudio(track, path, quality, true)
  }
  if (response.statusCode !== 200 || !response.bytesWritten || (expectedBytes > 0 && response.bytesWritten < expectedBytes)) {
    throw new DownloadError('network', `HTTP ${response.statusCode} with ${response.bytesWritten} bytes`)
  }

  const bytes = Buffer.from(await RNFS.read(path, 64, 0, 'base64'), 'base64')
  const ext = audioExtension(bytes, mime, url)
  const required = quality === 'flac24bit' ? 'flac' : quality
  if (!ext || ((required === 'flac' || required === 'wav' || required === 'ape') && required !== ext)) {
    throw new DownloadError('format', `Unexpected audio format (${mime || 'no MIME type'})`)
  }
  if (quality === 'flac24bit' && bytes.length >= 22 && bytes.toString('latin1', 0, 4) === 'fLaC') {
    const bitsPerSample = (((bytes[20] & 1) << 4) | (bytes[21] >> 4)) + 1
    if (bitsPerSample < 24) throw new DownloadError('format', 'Audio is below 24-bit')
  }
  return ext
}

function reportError(context: string, error: unknown) {
  log.warn(context, error instanceof Error ? error.message.replace(/https?:\/\/[^\s]+/g, '[URL]') : 'Unknown error')
}

async function transferTask(job: DownloadTask) {
  const { track, folder, qualities } = job
  const id = track.id
  const staging = `${temporaryDirectoryPath}/track-download-${Date.now()}`
  try {
    if (isTrackDownloaded(track)) {
      jobs.delete(id)
      publish()
      return
    }

    let ext: string | undefined
    let failure: unknown
    const sourceFile = track.source === 'local' ? track.meta.filePath : staging
    if (track.source === 'local') {
      ext = track.meta.ext.toLowerCase()
    } else {
      if (!qualities.length) throw new DownloadError('source', 'No available quality at or below the preferred quality')
      for (const quality of qualities) {
        if (!isTransfer(jobs.get(id))) return
        try {
          ext = await downloadAudio(track, staging, quality)
          break
        } catch (error) {
          failure = error
        }
      }
    }
    checkTransfer(id)
    if (!ext || !/^[a-z0-9]{2,5}$/.test(ext)) {
      throw failure instanceof Error ? failure : new DownloadError('format', 'Unsupported audio format')
    }

    updateTask(id, { status: 'saving' })
    const existing = new Map((await readDir(folder)).map(file => [file.name.toLowerCase(), file]))
    const name = availableName(filename(track, job.filenameTemplate), ext, existing)
    let copied = false
    const file = await copyFile(sourceFile, `${folder}/${name}`).then(async() => {
      copied = true
      const entry = (await readDir(folder)).find(file => file.name === name && file.isFile)
      if (!entry?.size) throw new DownloadError('save', 'Saved file could not be verified')
      return entry
    }).catch(async(error: unknown) => {
      // iOS copyItem fails if a file with this name appears after the directory listing.
      // Never remove a file we didn't create.
      if (copied || Platform.OS === 'android') {
        const incomplete = (await readDir(folder).catch(() => [])).find(file => file.name === name && file.isFile)
        if (incomplete) await deleteStorageFile(incomplete.path).catch(() => {})
      }
      throw error instanceof Error ? error : new DownloadError('save', 'Could not save audio')
    })
    await rememberDownload(track, { folder, name: file.name, size: file.size, uri: file.path })
      .catch(error => { reportError('Could not store download history', error) })
    jobs.delete(id)
    publish()
  } catch (error) {
    const current = jobs.get(id)
    if (isTransfer(current) || current?.status === 'saving') {
      reportError(`Track download failed (${track.source})`, error)
      updateTask(id, { status: 'failed', failure: error instanceof DownloadError ? error.reason : 'save' })
    }
  } finally {
    await unlink(staging).catch(() => {})
  }
}

async function runQueue() {
  if (state.running) return
  state.running = true
  try {
    for (;;) {
      const job = [...jobs.values()].find(task => task.status === 'queued')
      if (!job) break
      updateTask(job.track.id, { status: 'fetching' })
      await transferTask(job)
    }
  } finally {
    state.running = false
  }
}

export async function downloadTracks(tracks: LX.Music.MusicInfo[], options?: { quality?: LX.Quality }) {
  const t = global.i18n.t.bind(global.i18n)
  if (state.choosing) return false

  state.choosing = true
  try {
    await loadQueue()
    await refreshDownloads().catch(error => { reportError('Download history unavailable', error) })
    const unique = new Map(tracks.map(track => [track.id, track]))
    const remaining = [...unique.values()].filter(track => !isTrackDownloaded(track) && !jobs.has(track.id))
    if (!remaining.length) {
      toast(t([...unique.values()].some(track => jobs.has(track.id)) ? 'download_already_queued' : 'track_download_already'))
      return false
    }

    const configured = settingState.setting['download.directory']
    const folder = await resolveDownloadDirectory(configured)
    if (!folder) return false
    if (configured && configured !== folder) updateSetting({ 'download.directory': folder })
    const filenameTemplate = getFilenameTemplate()
    for (const track of remaining) {
      const qualities = options ? [options.quality] : batchDownloadQualities(track, settingState.setting['download.preferredQuality'])
      jobs.set(track.id, { track, folder, filenameTemplate, qualities, status: 'queued' })
    }
    publish()
    toast(t('download_added_to_queue', { count: remaining.length }))
    void runQueue()
    return true
  } catch (error) {
    reportError('Download folder unavailable', error)
    toast(t('track_download_folder_error'))
    return false
  } finally {
    state.choosing = false
  }
}
