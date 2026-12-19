import { useRef, useEffect, useMemo, useState } from 'react'
import { type LayoutChangeEvent, Pressable, View } from 'react-native'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useMobileColors } from '@/components/MobileDesign'
import { useI18n } from '@/lang'
import type { SearchType } from '@/store/search/state'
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
  source: LX.OnlineSource
  onBack: () => void
}

export default function Search({ source, onBack }: SearchProps) {
  const t = useI18n()
  const colors = useMobileColors()
  const [kind, setKind] = useState<SearchType>('music')
  const playlist = kind === 'songlist'
  const draft = useRef('')
  const header = useRef<HeaderBarType>(null)
  const tips = useRef<TipListType>(null)
  const height = useRef(0)
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [filters, setFilters] = useState<LX.OnlineSource[]>([])
  const [query, setQuery] = useState('')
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
    setTipListInfo('', searchState.temp_source)
    setTipList([])
    return () => {
      if (timeout.current) clearTimeout(timeout.current)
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

  const submit = (value: string, type: SearchType = kind) => {
    const text = value.trim()
    hideTips()
    draft.current = text
    setKind(type)
    if (type === 'music') setSearchText(text)
    header.current?.setText(text)
    header.current?.blur()
    void addHistoryWord(type, text)
    setQuery(text)
    setSubmission(revision => revision + 1)
  }

  const handleLayout = (event: LayoutChangeEvent) => { height.current = event.nativeEvent.layout.height }

  return (
    <View style={styles.container}>
      <HeaderBar ref={header} onBack={onBack} available={selected} selected={visible} onFilter={ids => {
        hideTips()
        setFilters(ids)
      }}
        onTipSearch={text => {
          draft.current = text
          if (!text) setQuery('')
          if (tipSource) schedule(() => { tips.current?.search(text, height.current) })
        }}
        onSearch={submit} onHideTipList={hideTips}
        onShowTipList={() => {
          if (tipSource) schedule(() => { tips.current?.show(height.current) })
        }} />
      <View style={[styles.switcher, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        {(['music', 'songlist'] as const).map(type => (
          <Pressable key={type} accessibilityRole="tab" accessibilityState={{ selected: kind === type }}
            onPress={() => { if (kind !== type) submit(draft.current, type) }}
            style={[styles.tab, kind === type && { backgroundColor: colors.selected }]}>
            <Icon name={type === 'music' ? 'track-note' : 'track-list'} size={15} color={kind === type ? colors.blue : colors.muted} />
            <Text size={14} style={{ fontWeight: '600' }} color={kind === type ? colors.blue : colors.muted}>
              {t(type === 'music' ? 'search_type_music' : 'search_type_songlist')}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.content} onLayout={handleLayout}>
        {tipSource && <TipList ref={tips} onSearch={submit} />}
        <List query={query} submission={submission} playlistSource={playlist ? source : undefined} sources={selected} visibleSources={visible} onSearch={submit} />
      </View>
    </View>
  )
}

const styles = createStyle({
  container: { flex: 1, width: '100%' },
  content: { flex: 1 },
  switcher: { flexDirection: 'row', padding: 3, marginHorizontal: 16, marginBottom: 6, borderRadius: 13, borderWidth: 1 },
  tab: { flex: 1, height: 37, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 10 },
})
