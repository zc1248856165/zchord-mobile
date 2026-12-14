import { useEffect, useRef } from 'react'
import type { SearchType } from '@/store/search/state'
import MusicList from './MusicList'
import BlankView, { type BlankViewType } from './BlankView'
import SonglistList from './SonglistList'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import hotSearchState from '@/store/hotSearch/state'

interface ListProps {
  query: string
  submission: number
  type: SearchType
  sources: LX.OnlineSource[]
  visibleSources: LX.OnlineSource[]
  onSearch: (keyword: string) => void
}

export default function List({ query, submission, type, sources, visibleSources, onSearch }: ListProps) {
  const blank = useRef<BlankViewType>(null)
  const t = useI18n()
  const theme = useTheme()
  const first = sources.find(id => hotSearchState.sources.includes(id))

  useEffect(() => {
    if (!query) blank.current?.show(first)
  }, [first, query])

  if (!query) return <BlankView ref={blank} onSearch={onSearch} />
  if (!sources.length) return <Text style={{ padding: 18 }} color={theme['c-font-label']}>{t('source_picker_required')}</Text>
  return type === 'songlist'
    ? <SonglistList text={query} sources={sources} visibleSources={visibleSources} submission={submission} />
    : <MusicList text={query} sources={sources} visibleSources={visibleSources} submission={submission} />
}
