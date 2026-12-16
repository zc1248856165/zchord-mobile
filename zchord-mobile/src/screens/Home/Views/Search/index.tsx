import { useRef, useEffect, useMemo, useState } from 'react'
import { type LayoutChangeEvent, View } from 'react-native'
import HeaderBar, { type HeaderBarType } from './HeaderBar'
import searchState from '@/store/search/state'
import searchMusicState from '@/store/search/music/state'
import searchSonglistState from '@/store/search/songlist/state'
import { createStyle } from '@/utils/tools'
import TipList, { type TipListType } from './TipList'
import List from './List'
import { addHistoryWord, setSearchText, setTipList, setTipListInfo } from '@/core/search/search'
import { enabledSources, readSourcePreferences } from '@/core/sourcePreferences'
import { useSettingValue } from '@/store/setting/hook'

const musicSources = searchMusicState.sources.filter(id => id !== 'all')
const songlistSources = searchSonglistState.sources.filter(id => id !== 'all')

interface SearchProps {
  playlist?: { source: LX.OnlineSource, onBack: () => void }
}

export default function Search({ playlist }: SearchProps) {
  const header = useRef<HeaderBarType>(null)
  const tips = useRef<TipListType>(null)
  const height = useRef(0)
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [filters, setFilters] = useState<LX.OnlineSource[]>([])
  const [query, setQuery] = useState(playlist ? '' : searchState.searchText)
  const [submission, setSubmission] = useState(0)
  const raw = useSettingValue('common.sourcePreferences')
  const available = playlist ? songlistSources : musicSources
  const selected = useMemo(() => enabledSources(readSourcePreferences(raw), available), [raw, available])
  const visible = useMemo(() => {
    const filtered = selected.filter(id => filters.includes(id))
    return filtered.length ? filtered : selected
  }, [filters, selected])
  const tipSource = !playlist && selected.includes('kw') ? 'kw' : undefined

  useEffect(() => {
    if (!playlist) header.current?.setText(searchState.searchText)
    return () => {
      if (timeout.current) clearTimeout(timeout.current)
    }
  }, [playlist])

  useEffect(() => {
    if (!playlist && !tipSource) {
      if (timeout.current) clearTimeout(timeout.current)
      setTipListInfo('', searchState.temp_source)
      setTipList([])
      tips.current?.hide()
    }
  }, [playlist, tipSource])

  const schedule = (action: () => void) => {
    if (timeout.current) clearTimeout(timeout.current)
    timeout.current = setTimeout(action, 300)
  }

  const hideTips = () => {
    if (timeout.current) clearTimeout(timeout.current)
    tips.current?.hide()
  }

  const submit = (value: string) => {
    const text = value.trim()
    hideTips()
    if (!playlist) setSearchText(text)
    header.current?.setText(text)
    header.current?.blur()
    void addHistoryWord(playlist ? 'songlist' : 'music', text)
    setQuery(text)
    setSubmission(revision => revision + 1)
  }

  const handleLayout = (event: LayoutChangeEvent) => { height.current = event.nativeEvent.layout.height }

  return (
    <View style={styles.container}>
      <HeaderBar ref={header} onBack={playlist?.onBack} available={selected} selected={visible} onFilter={ids => {
        hideTips()
        setFilters(ids)
      }}
        onTipSearch={text => {
          if (tipSource) schedule(() => { tips.current?.search(text, height.current) })
        }}
        onSearch={submit} onHideTipList={hideTips}
        onShowTipList={() => {
          if (tipSource) schedule(() => { tips.current?.show(height.current) })
        }} />
      <View style={styles.content} onLayout={handleLayout}>
        {tipSource && <TipList ref={tips} onSearch={submit} />}
        <List query={query} submission={submission} playlistSource={playlist?.source} sources={selected} visibleSources={visible} onSearch={submit} />
      </View>
    </View>
  )
}

const styles = createStyle({
  container: { flex: 1, width: '100%' },
  content: { flex: 1 },
})
