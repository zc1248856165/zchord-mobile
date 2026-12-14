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

export const settingsGroups = [
  { title: 'settings_group_app', items: ['basic', 'appearance'] },
  { title: 'settings_group_music', items: ['player', 'lyrics', 'lyric_desktop', 'sources', 'search', 'download', 'list'] },
  { title: 'settings_group_data', items: ['sync', 'backup'] },
  { title: 'settings_group_support', items: ['other', 'version', 'about'] },
] satisfies Array<{
  title: `settings_group_${string}`
  items: SettingScreenIds[]
}>

export default function SettingDetails({ id }: { id: SettingScreenIds }) {
  const Content = screens[id]
  return <Content />
}
