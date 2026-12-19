import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import type { Source } from '@/store/hotSearch/state'
import { getList } from '@/core/hotSearch'
import Text from '@/components/common/Text'
import { useMobileColors } from '@/components/MobileDesign'
import { useI18n } from '@/lang'

export default function HotSearch({ source, onSearch }: { source: Source, onSearch: (keyword: string) => void }) {
  const [list, setList] = useState<string[]>([])
  const t = useI18n()
  const colors = useMobileColors()
  useEffect(() => {
    let active = true
    setList([])
    void getList(source).then(items => { if (active) setList(items) }).catch(() => {})
    return () => { active = false }
  }, [source])

  if (!list.length) return null
  return <View>
    <Text style={styles.title} size={16}>{t('search_hot_search')}</Text>
    <View style={styles.list}>
      {list.map((keyword, index) => <Pressable accessibilityRole="button" key={keyword} onPress={() => { onSearch(keyword) }}
        style={[styles.button, { backgroundColor: colors.panel }]}>
        <Text numberOfLines={1} color={index < 3 ? colors.blue : colors.text} size={13}>{keyword}</Text>
      </Pressable>)}
    </View>
  </View>
}

const styles = StyleSheet.create({
  title: { marginTop: 22, fontWeight: '600', marginBottom: 12 },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { paddingHorizontal: 14, minHeight: 34, borderRadius: 18, justifyContent: 'center', maxWidth: '100%' },
})
