import Basic, { AppearanceSettings, SourceSettings } from './settings/Basic'
import Player, { LyricsSettings } from './settings/Player'
import LyricDesktop from './settings/LyricDesktop'
import Download from './settings/Download'
import Search from './settings/Search'
import List from './settings/List'
import Sync from './settings/Sync'
import Backup from './settings/Backup'
import Other from './settings/Other'
import Version from './settings/Version'
import About from './settings/About'

const screens = {
  basic: Basic,
  appearance: AppearanceSettings,
  player: Player,
  lyrics: LyricsSettings,
  lyric_desktop: LyricDesktop,
  sources: SourceSettings,
  search: Search,
  download: Download,
  list: List,
  sync: Sync,
  backup: Backup,
  other: Other,
  version: Version,
  about: About,
}

export type SettingScreenIds = keyof typeof screens

export const extraSettingsGroups = [
  {
    title: 'settings_group_app',
    items: [
      { id: 'basic', icon: 'setting' },
      { id: 'search', icon: 'search-2' },
      { id: 'list', icon: 'list-order' },
    ],
  },
  {
    title: 'settings_group_lyrics',
    items: [
      { id: 'lyrics', icon: 'lyric-on' },
      { id: 'lyric_desktop', icon: 'desktop' },
    ],
  },
  {
    title: 'settings_group_data',
    items: [
      { id: 'sync', icon: 'list-loop' },
      { id: 'backup', icon: 'sd-card' },
    ],
  },
  {
    title: 'settings_group_support',
    items: [
      { id: 'other', icon: 'eraser' },
      { id: 'version', icon: 'available_updates' },
    ],
  },
] as const satisfies ReadonlyArray<{
  title: `settings_group_${string}`
  items: ReadonlyArray<{ id: Exclude<SettingScreenIds, 'player' | 'sources' | 'download' | 'about' | 'appearance'>, icon: string }>
}>

export default function SettingDetails({ id }: { id: SettingScreenIds }) {
  const Content = screens[id]
  return <Content />
}
