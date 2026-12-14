import { useEffect, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { type SearchType } from '@/store/search/state'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { getSearchSetting } from '@/utils/data'
import { useMobileColors } from '@/components/MobileDesign'

const types = ['music', 'songlist'] as const
export default function SearchTypeSelector() {
  const t = useI18n()
  const colors = useMobileColors()
  const [active, setActive] = useState<SearchType>('music')

  useEffect(() => {
    let mounted = true
    void getSearchSetting().then(info => { if (mounted) setActive(info.type) })
    return () => { mounted = false }
  }, [])

  return <View style={[styles.group, { backgroundColor: colors.panel, borderColor: colors.line }]}>
    {types.map(type => <TouchableOpacity key={type} accessibilityRole="tab"
      accessibilityState={{ selected: active === type }} onPress={() => {
        setActive(type)
        global.app_event.searchTypeChanged(type)
      }} style={[styles.tab, { backgroundColor: active === type ? colors.elevated : 'transparent' }]}>
      <Text size={12} color={active === type ? colors.text : colors.muted}>{t(`search_type_${type}`)}</Text>
    </TouchableOpacity>)}
  </View>
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, padding: 3, gap: 2 },
  tab: { minHeight: 34, borderRadius: 7, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
})
