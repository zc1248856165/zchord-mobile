import { useRef, useEffect, useMemo, useState } from 'react'
import { type LayoutChangeEvent, View } from 'react-native'
import HeaderBar, { type HeaderBarType } from './HeaderBar'
import searchState, { type SearchType } from '@/store/search/state'
import searchMusicState from '@/store/search/music/state'
import searchSonglistState from '@/store/search/songlist/state'
import { getSearchSetting, saveSearchSetting } from '@/utils/data'
import { createStyle } from '@/utils/tools'
import TipList, { type TipListType } from './TipList'
import List from './List'
import { addHistoryWord, setSearchText, setTipList, setTipListInfo } from '@/core/search/search'
import { enabledSources, readSourcePreferences } from '@/core/sourcePreferences'
import { useSettingValue } from '@/store/setting/hook'

const musicSources = searchMusicState.sources.filter(id => id !== 'all')
const songlistSources = searchSonglistState.sources.filter(id => id !== 'all')

export default function Search() {
  const header = useRef<HeaderBarType>(null)
  const tips = useRef<TipListType>(null)
  const height = useRef(0)
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [type, setType] = useState<SearchType>('music')
  const [filters, setFilters] = useState<Partial<Record<SearchType, LX.OnlineSource[]>>>({})
  const [query, setQuery] = useState(searchState.searchText)
  const [submission, setSubmission] = useState(0)
  const [ready, setReady] = useState(false)
  const raw = useSettingValue('common.sourcePreferences')
  const available = type === 'music' ? musicSources : songlistSources
  const selected = useMemo(() => enabledSources(readSourcePreferences(raw), available), [raw, available])
  const visible = useMemo(() => {
    const filtered = selected.filter(id => filters[type]?.includes(id))
    return filtered.length ? filtered : selected
  }, [filters, selected, type])
  const tipSource = selected.includes('kw') ? 'kw' : undefined

  useEffect(() => {
    let active = true
    void getSearchSetting().then(info => {
      if (!active) return
      setType(info.type)
      setReady(true)
    })

    const changeType = (value: SearchType) => {
      setType(value)
      void saveSearchSetting({ type: value })
    }
    global.app_event.on('searchTypeChanged', changeType)
    return () => {
      active = false
      if (timeout.current) clearTimeout(timeout.current)
      global.app_event.off('searchTypeChanged', changeType)
    }
  }, [])

  useEffect(() => {
    header.current?.setText(searchState.searchText)
  }, [])

  useEffect(() => {
    if (timeout.current) clearTimeout(timeout.current)
    if (!tipSource) {
      setTipListInfo('', searchState.temp_source)
      setTipList([])
      tips.current?.hide()
    }
  }, [tipSource])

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
    setSearchText(text)
    header.current?.setText(text)
    header.current?.blur()
    void addHistoryWord(text)
    setQuery(text)
    setSubmission(revision => revision + 1)
  }

  const handleLayout = (event: LayoutChangeEvent) => { height.current = event.nativeEvent.layout.height }

  return (
    <View style={styles.container}>
      <HeaderBar ref={header} available={selected} selected={visible} onFilter={ids => {
        hideTips()
        setFilters(current => ({ ...current, [type]: ids }))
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
        {ready && <List query={query} submission={submission} type={type} sources={selected} visibleSources={visible} onSearch={submit} />}
      </View>
    </View>
  )
}

const styles = createStyle({
  container: { flex: 1, width: '100%' },
  content: { flex: 1 },
})
