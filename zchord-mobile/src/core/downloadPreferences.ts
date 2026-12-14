import { readDir, selectManagedFolder } from '@/utils/fs'
import { filterFileName } from '@/utils/common'
import { formatMusicName } from '@/utils/tools'

export const downloadNamePresets = ['歌名 - 歌手', '歌手 - 歌名', '歌名'] as const

export function formatDownloadName(template: string, name: string, singer: string, album: string) {
  if (!template.includes('{')) return formatMusicName(template, name, singer)
  const fields = { 歌名: name, 歌手: singer, 专辑: album }
  return template.replace(/\{(歌名|歌手|专辑)\}/g, (_, field: keyof typeof fields) => fields[field]).trim() || name
}

export function isDownloadNameTemplate(template: string) {
  return template.includes('{歌名}') && filterFileName(template) === template &&
    Array.from(template).every(char => char.charCodeAt(0) >= 32)
}

export async function chooseDownloadDirectory() {
  const folder = await selectManagedFolder(true)
  if (!folder?.isDirectory) return
  await readDir(folder.path)
  return folder.path
}

export async function resolveDownloadDirectory(saved: string) {
  if (saved) {
    try {
      await readDir(saved)
      return saved
    } catch {
      // A folder grant or an external drive can become unavailable.
    }
  }
  return chooseDownloadDirectory()
}
