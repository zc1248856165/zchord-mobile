import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useMobileColors } from '@/components/MobileDesign'
import { useEffect, useRef } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import songlistState from '@/store/songlist/state'
import { categoryGroups, languageTags } from '../../SongList/recommendations'
import HistorySearch from './HistorySearch'
import HotSearch, { type HotSearchType } from './HotSearch'

interface BlankViewProps {
  playlistSource?: LX.OnlineSource
  hotSource?: LX.OnlineSource
  onSearch: (keyword: string) => void
}

function suggestions(source: LX.OnlineSource) {
  const info = songlistState.tags[source]
  const tags = info?.tags ?? []
  const picks = [
    ...languageTags(tags).slice(0, 2),
    ...categoryGroups(tags).flatMap(group => group.tags.slice(0, 2)),
    ...(info?.hotTag ?? []),
  ]
  return [...new Set(picks.map(tag => tag.name?.trim()).filter(Boolean))].slice(0, 10)
}

export default function BlankView({ playlistSource, hotSource, onSearch }: BlankViewProps) {
  const hotSearchRef = useRef<HotSearchType>(null)
  const showHot = useSettingValue('search.isShowHotSearch')
  const showHistory = useSettingValue('search.isShowHistorySearch')
  const t = useI18n()
  const colors = useMobileColors()
  const keywords = showHot && playlistSource ? suggestions(playlistSource) : []
  const showHotSongs = showHot && !playlistSource && hotSource

  useEffect(() => {
    if (showHotSongs) hotSearchRef.current?.show(showHotSongs)
  }, [showHotSongs])

  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    {showHotSongs && <HotSearch ref={hotSearchRef} onSearch={onSearch} />}
    {showHistory && <HistorySearch type={playlistSource ? 'songlist' : 'music'} onSearch={onSearch} />}
    {!!keywords.length && <View style={styles.suggestions}>
      <Text size={16} style={styles.title}>{t('playlist_suggestions')}</Text>
      <View style={styles.tags}>
        {keywords.map(word => <Pressable key={word} accessibilityRole="button" onPress={() => { onSearch(word) }}
          style={[styles.tag, { backgroundColor: colors.panel }]}>
          <Text size={13} color={colors.muted}>{word}</Text>
        </Pressable>)}
      </View>
    </View>}
    {!showHotSongs && !showHistory && !keywords.length && <Text size={16} color={colors.muted} style={styles.suggestions}>
      {t(playlistSource ? 'playlist_search' : 'search__welcome')}
    </Text>}
  </ScrollView>
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 15 },
  suggestions: { marginTop: 20 },
  title: { fontWeight: '600' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  tag: { paddingHorizontal: 14, minHeight: 34, borderRadius: 18, justifyContent: 'center' },
})
