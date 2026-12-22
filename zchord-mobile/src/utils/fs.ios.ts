import { Buffer } from 'buffer'
import { gzip, ungzip } from 'pako'
import { NativeModules } from 'react-native'
import RNFS from 'react-native-fs'
import type { Encoding, FileType, HashAlgorithm, OpenDocumentOptions } from 'react-native-file-system'

export type { FileType } from 'react-native-file-system'

// The Android package exposes types for the shared API but has no iOS native implementation.
const picker = NativeModules.ZCFilePicker as {
  resolvePath: (path: string) => Promise<string>
  pick: (folder: boolean, persist: boolean, image: boolean) => Promise<string | null>
  getManagedFolders: () => Promise<string[]>
  removeManagedFolder: (path: string) => Promise<void>
  importURL: (url: string, audio: boolean) => Promise<string>
  copyFile: (from: string, to: string) => Promise<void>
  writeBackup: (path: string, base64: string) => Promise<void>
}

const mimeTypes = new Map(Object.entries({
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  m4b: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  wave: 'audio/wav',
  flac: 'audio/flac',
  aif: 'audio/aiff',
  aiff: 'audio/aiff',
  caf: 'audio/x-caf',
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  ape: 'audio/x-ape',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  json: 'application/json',
  js: 'text/javascript',
}))
export const extname = (name: string) => name.lastIndexOf('.') > 0 ? name.substring(name.lastIndexOf('.') + 1) : ''
export const temporaryDirectoryPath = RNFS.CachesDirectoryPath
export const externalStorageDirectoryPath = RNFS.DocumentDirectoryPath
export const privateStorageDirectoryPath = RNFS.LibraryDirectoryPath
export const getExternalStoragePaths = async(isRemovable?: boolean) => isRemovable ? [] : [externalStorageDirectoryPath]
export const getManagedFolders = async() => picker.getManagedFolders()
export const removeManagedFolder = async(path: string) => picker.removeManagedFolder(path)
export const getPersistedUriList = getManagedFolders

function fileInfo(item: RNFS.ReadDirItem | RNFS.StatResult): FileType {
  const name = item.name ?? item.path.substring(item.path.lastIndexOf('/') + 1)
  const isDirectory = item.isDirectory()
  return {
    name,
    path: item.path,
    isDirectory,
    isFile: item.isFile(),
    lastModified: Number(item.mtime) || 0,
    canRead: true,
    data: '',
    mimeType: isDirectory ? 'inode/directory' : mimeTypes.get(extname(name).toLowerCase()) ?? 'application/octet-stream',
    size: Number(item.size),
  }
}

// RNFS, AVFoundation and the player all use unescaped, absolute paths.
const resolve = async(path: string) => picker.resolvePath(path)
export const readDir = async(path: string) => (await RNFS.readDir(await resolve(path))).map(fileInfo)
export const stat = async(path: string) => fileInfo(await RNFS.stat(await resolve(path)))
export const openIncomingFile = async(url: string) => {
  const type = extname(decodeURIComponent(url.split(/[?#]/)[0])).toLowerCase()
  const audio = mimeTypes.get(type)?.startsWith('audio/') ?? false
  if (!audio && !['json', 'lxmc', 'bin', 'js'].includes(type)) throw new Error('Unknown file type')
  return stat(await picker.importURL(url, audio))
}

export const selectManagedFolder = async(isPersist = false) => {
  const path = await picker.pick(true, isPersist, false)
  return path ? stat(path) : null
}

export const selectFile = async(options: OpenDocumentOptions) => {
  const images = options.extTypes?.every(ext => mimeTypes.get(ext)?.startsWith('image/')) ?? false
  const path = await picker.pick(false, false, images)
  if (!path) return null
  const file = await stat(path)
  file.data = options.toPath ? file.path : await readFile(path, options.encoding)
  return file
}

export const unlink = async(path: string) => {
  const file = await resolve(path)
  if (!await RNFS.exists(file)) return false
  await RNFS.unlink(file)
  return true
}
export const mkdir = async(path: string) => {
  const dir = await resolve(path)
  await RNFS.mkdir(dir)
  return stat(dir)
}
export const hash = async(path: string, algorithm: HashAlgorithm) => RNFS.hash(await resolve(path), algorithm)
export const existsFile = async(path: string) => RNFS.exists(await resolve(path))
export const readFile = async(path: string, encoding: Encoding = 'utf8') => RNFS.readFile(await resolve(path), encoding)
export const writeFile = async(path: string, data: string, encoding: Encoding = 'utf8') => RNFS.writeFile(await resolve(path), data, encoding)
export const appendFile = async(path: string, data: string, encoding: Encoding = 'utf8') => RNFS.appendFile(await resolve(path), data, encoding)
export const copyFile = async(from: string, to: string) => picker.copyFile(from, to)
export const moveFile = async(from: string, to: string) => {
  await RNFS.moveFile(await resolve(from), await resolve(to))
  return true
}
export const rename = async(path: string, name: string) => moveFile(path, path.substring(0, path.lastIndexOf('/') + 1) + name)

// Shared with the Android .lxmc backup format and the sync client's cg_ messages.
export const gzipString = async(data: string, encoding: Encoding = 'utf8') =>
  Buffer.from(gzip(Buffer.from(data, encoding))).toString('base64')
export const unGzipString = async(data: string, encoding: Encoding = 'utf8') =>
  Buffer.from(ungzip(Buffer.from(data, 'base64'))).toString(encoding)
export const gzipFile = async(from: string, to: string) =>
  picker.writeBackup(to, await gzipString(await readFile(from, 'base64'), 'base64'))
export const unGzipFile = async(from: string, to: string) =>
  writeFile(to, await unGzipString(await readFile(from, 'base64'), 'base64'), 'base64')

export const downloadFile = (url: string, path: string, options: Omit<RNFS.DownloadFileOptions, 'fromUrl' | 'toFile'> = {}) => {
  return RNFS.downloadFile({
    fromUrl: url,
    toFile: path,
    cacheable: false,
    ...options,
  })
}
export const stopDownload = (jobId: number) => { RNFS.stopDownload(jobId) }
