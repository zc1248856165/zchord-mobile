import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Text from '@/components/common/Text'
import { useMobileColors } from '@/components/MobileDesign'
import { useI18n } from '@/lang'
import { confirmDialog } from '@/utils/tools'
import { getSearchHistory, removeHistory, type HistoryEntry } from '@/core/search/search'
import { Icon } from '@/components/common/Icon'
import type { SearchType } from '@/store/search/state'

interface HistorySearchProps {
  onSearch: (keyword: string, type: SearchType) => void
}

export default function HistorySearch({ onSearch }: HistorySearchProps) {
  const [list, setList] = useState<HistoryEntry[]>([])
  const t = useI18n()
  const colors = useMobileColors()
  useEffect(() => {
    let active = true
    void getSearchHistory().then(words => { if (active) setList(words) })
    return () => { active = false }
  }, [])

  const clear = async() => {
    if (await confirmDialog({ message: t('search_clear_both'), confirmButtonText: t('confirm') })) {
      setList(await removeHistory())
    }
  }

  if (!list.length) return null
  return <View>
    <View style={styles.titleRow}>
      <Text size={16} style={styles.title}>{t('search_history_search')}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t('search_clear_history')} onPress={() => { void clear() }} style={styles.clear}>
        <Icon name="eraser" color={colors.muted} size={16} />
      </Pressable>
    </View>
    <View style={styles.tags}>
      {list.map(entry => <Pressable key={entry.type + entry.word} accessibilityRole="button"
        accessibilityLabel={t(entry.type === 'music' ? 'search_type_music' : 'search_type_songlist') + ' ' + entry.word}
        onPress={() => { onSearch(entry.word, entry.type) }}
        onLongPress={() => { void removeHistory(entry).then(setList) }} style={[styles.tag, { backgroundColor: colors.panel }]}>
        <Icon name={entry.type === 'music' ? 'track-note' : 'track-list'} color={entry.type === 'music' ? colors.blue : colors.info} size={13} />
        <Text size={13} style={{ flexShrink: 1 }} numberOfLines={1}>{entry.word}</Text>
      </Pressable>)}
    </View>
  </View>
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  title: { fontWeight: '600' },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 34, borderRadius: 18, justifyContent: 'center', maxWidth: '100%' },
})
