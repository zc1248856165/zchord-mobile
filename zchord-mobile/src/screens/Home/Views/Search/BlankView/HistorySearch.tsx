import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Text from '@/components/common/Text'
import { useMobileColors } from '@/components/MobileDesign'
import { useI18n } from '@/lang'
import { getSearchHistory, saveHistoryList } from '@/core/search/search'
import { Icon } from '@/components/common/Icon'
import type { SearchType } from '@/store/search/state'

interface HistorySearchProps {
  type: SearchType
  onSearch: (keyword: string) => void
}

export default function HistorySearch({ type, onSearch }: HistorySearchProps) {
  const [list, setList] = useState<string[]>([])
  const t = useI18n()
  const colors = useMobileColors()
  useEffect(() => {
    let active = true
    void getSearchHistory(type).then(words => { if (active) setList(words) })
    return () => { active = false }
  }, [type])

  const update = (words: string[]) => {
    setList(words)
    saveHistoryList(type, words)
  }

  if (!list.length) return null
  return <View>
    <View style={styles.titleRow}>
      <Text size={16} style={styles.title}>{t('search_history_search')}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t('search_clear_history')} onPress={() => { update([]) }} style={styles.clear}>
        <Icon name="eraser" color={colors.muted} size={16} />
      </Pressable>
    </View>
    <View style={styles.tags}>
      {list.map(word => <Pressable key={word} accessibilityRole="button" onPress={() => { onSearch(word) }}
        onLongPress={() => { update(list.filter(value => value !== word)) }} style={[styles.tag, { backgroundColor: colors.panel }]}>
        <Text size={13} numberOfLines={1}>{word}</Text>
      </Pressable>)}
    </View>
  </View>
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  title: { fontWeight: '600' },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { paddingHorizontal: 14, minHeight: 34, borderRadius: 18, justifyContent: 'center', maxWidth: '100%' },
})
