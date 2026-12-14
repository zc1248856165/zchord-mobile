import { externalStorageDirectoryPath } from '@/utils/fs'

export function downloadFileLocation(folder: string, name: string, uri?: string) {
  const match = /^content:\/\/com\.android\.externalstorage\.documents\/tree\/([^/]+)(?:\/document\/([^/]+))?$/.exec(folder)
  if (match) {
    try {
      const document = decodeURIComponent(match[2] ?? match[1])
      const separator = document.indexOf(':')
      const volume = document.slice(0, separator)
      const directory = document.slice(separator + 1)
      const root = volume === 'primary'
        ? externalStorageDirectoryPath
        : /^[0-9A-F]{4}-[0-9A-F]{4}$/i.test(volume) ? `/storage/${volume}` : undefined
      if (root && separator > 0) {
        const directoryPath = directory ? `${root}/${directory}` : root
        return { directory: directoryPath, full: `${directoryPath}/${name}` }
      }
    } catch {
      // Use the provider's URI if the document ID cannot be decoded.
    }
  }
  if (folder.startsWith('/')) return { directory: folder, full: `${folder.replace(/\/$/, '')}/${name}` }
  return { directory: folder, full: uri ?? folder }
}
