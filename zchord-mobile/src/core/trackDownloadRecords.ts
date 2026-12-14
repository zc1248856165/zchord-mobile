import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppState } from 'react-native'
import { useEffect, useSyncExternalStore } from 'react'
import { readDir, type FileType } from '@/utils/fs'
import { deleteStorageFile } from '@/utils/nativeModules/utils'

interface DownloadRecord {
  folder: string
  name: string
  size: number
  title?: string
  artist?: string
  uri?: string
}

export type DownloadedFile = DownloadRecord & { id: string }

const key = 'zchord.trackDownloads'
const listeners = new Set<() => void>()
const records = new Map<string, DownloadRecord>()
let downloaded = new Set<string>()
let savedFiles: DownloadedFile[] = []
let pending: Promise<void> | undefined
const history = { loaded: false }

function publish(ids: Set<string>) {
  downloaded = ids
  savedFiles = [...records].flatMap(([id, record]) => ids.has(id) ? [{ id, ...record }] : [])
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export async function refreshDownloads() {
  pending ??= (async() => {
    if (!history.loaded) {
      const saved = await AsyncStorage.getItem(key)
      if (saved) {
        for (const [id, record] of Object.entries(JSON.parse(saved) as Record<string, DownloadRecord>)) {
          records.set(id, record)
        }
      }
      history.loaded = true
    }
    const folders = new Map<string, Promise<Map<string, FileType>>>()
    const snapshot = new Map(records)
    for (const [, record] of snapshot) {
      if (!folders.has(record.folder)) {
        folders.set(record.folder, readDir(record.folder).then(files =>
          new Map(files.filter(file => file.isFile).map(file => [file.name, file])),
        ).catch(() => new Map()))
      }
    }
    const ids = new Set<string>()
    await Promise.all([...snapshot].map(async([id, record]) => {
      const files = await folders.get(record.folder)
      const file = files?.get(record.name)
      if (records.get(id) === record && file?.size === record.size) {
        record.uri = file.path
        ids.add(id)
      }
    }))
    for (const [id, record] of records) {
      if (snapshot.get(id) !== record) ids.add(id)
    }
    publish(ids)
  })().finally(() => { pending = undefined })
  return pending
}

export async function getDownloadedFile(id: string) {
  if (!history.loaded) await refreshDownloads()
  const record = records.get(id)
  if (!record) return
  const files = await readDir(record.folder)
  if (records.get(id) !== record) return
  return files.find(file => file.isFile && file.name === record.name && file.size === record.size)
}

export function isTrackDownloaded(track: LX.Music.MusicInfo) {
  return downloaded.has(track.id)
}

async function saveRecords() {
  return AsyncStorage.setItem(key, JSON.stringify(Object.fromEntries(records)))
}

export function useDownloadedFiles() {
  return useSyncExternalStore(subscribe, () => savedFiles)
}

export async function deleteDownloadedFiles(selection: readonly DownloadedFile[]) {
  const folders = new Map<string, ReturnType<typeof readDir>>()
  const deleted: string[] = []
  const failed: string[] = []
  for (const selected of new Map(selection.map(file => [file.id, file])).values()) {
    const { id, folder, name, size } = selected
    try {
      const current = records.get(id)
      if (!current || current.folder !== folder || current.name !== name || current.size !== size) {
        throw new Error('Downloaded file record changed')
      }
      let listing = folders.get(folder)
      if (!listing) {
        listing = readDir(folder)
        folders.set(folder, listing)
      }
      const file = (await listing).find(file => file.name === name)
      if (records.get(id) !== current) throw new Error('Downloaded file record changed')
      if (file && (!file.isFile || file.size !== size || !await deleteStorageFile(file.path))) {
        throw new Error('Could not delete downloaded file')
      }
      records.delete(id)
      deleted.push(id)
      const remaining = new Set(downloaded)
      remaining.delete(id)
      publish(remaining)
    } catch {
      failed.push(id)
    }
  }
  if (deleted.length) await saveRecords()
  return { deleted, failed }
}

export async function rememberDownload(track: LX.Music.MusicInfo, record: DownloadRecord) {
  records.set(track.id, { title: track.name, artist: track.singer, ...record })
  publish(new Set(downloaded).add(track.id))
  await saveRecords()
}

let watchingApp = false
export function useTrackDownloaded(track: LX.Music.MusicInfo) {
  useEffect(() => {
    if (watchingApp) return
    watchingApp = true
    const refresh = () => { void refreshDownloads().catch(() => {}) }
    AppState.addEventListener('change', state => { if (state === 'active') refresh() })
    refresh()
  }, [])
  return useSyncExternalStore(subscribe, () => isTrackDownloaded(track))
}
