import type { SearchType } from '@/store/search/state'
import MusicList from './MusicList'
import BlankView from './BlankView'
import SonglistList from './SonglistList'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import hotSearchState from '@/store/hotSearch/state'

interface ListProps {
  query: string
  submission: number
  playlistSource?: LX.OnlineSource
  sources: LX.OnlineSource[]
  visibleSources: LX.OnlineSource[]
  onSearch: (keyword: string, type?: SearchType) => void
}

export default function List({ query, submission, playlistSource, sources, visibleSources, onSearch }: ListProps) {
  const t = useI18n()
  const theme = useTheme()
  const first = sources.find(id => hotSearchState.sources.includes(id))

  if (!query) return <BlankView playlistSource={playlistSource} hotSource={first} onSearch={onSearch} />
  if (!sources.length) return <Text style={{ padding: 18 }} color={theme['c-font-label']}>{t('source_picker_required')}</Text>
  return playlistSource
    ? <SonglistList text={query} sources={sources} visibleSources={visibleSources} submission={submission} />
    : <MusicList text={query} sources={sources} visibleSources={visibleSources} submission={submission} />
}
