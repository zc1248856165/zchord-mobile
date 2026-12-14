import { memo } from 'react'
import { View, TouchableOpacity, StyleSheet } from 'react-native'
import { type ListInfoItem } from '@/store/songlist/state'
import Text from '@/components/common/Text'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import Image from '@/components/common/Image'
import { useMobileColors } from '@/components/MobileDesign'
import { Icon } from '@/components/common/Icon'

export default memo(({ item, index, width, showSource, onPress }: {
  item: ListInfoItem
  index: number
  showSource: boolean
  width: number
  onPress: (item: ListInfoItem, index: number) => void
}) => {
  const colors = useMobileColors()
  const nativeID = `${NAV_SHEAR_NATIVE_IDS.songlistDetail_pic}_from_${item.id}`
  return <TouchableOpacity accessibilityRole="button" style={[styles.card, { width }]} activeOpacity={0.75}
    onPress={() => { onPress(item, index) }}>
    <View style={[styles.cover, { backgroundColor: colors.selected }]}>
      {item.img ? <Image url={item.img} nativeID={nativeID} style={StyleSheet.absoluteFillObject} />
        : <View nativeID={nativeID} style={styles.placeholder}><Icon name="album" size={30} color={colors.blue} /></View>}
      {showSource && <Text style={styles.source} size={9} color="#FFFFFF">{item.source.toUpperCase()}</Text>}
    </View>
    <Text style={styles.title} size={13} numberOfLines={1} color={colors.text}>{item.name}</Text>
    {!!(item.author || item.play_count) && <Text size={10} color={colors.muted} numberOfLines={1}>
      {[item.author, item.play_count].filter(Boolean).join(' · ')}
    </Text>}
  </TouchableOpacity>
})

const styles = StyleSheet.create({
  card: { paddingHorizontal: 5, paddingTop: 6, paddingBottom: 8, gap: 3 },
  cover: { width: '100%', aspectRatio: 1.5, borderRadius: 12, overflow: 'hidden' },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '700' },
  source: { position: 'absolute', right: 0, bottom: 0, paddingHorizontal: 5, backgroundColor: '#10182AAA', borderTopLeftRadius: 6 },
})
