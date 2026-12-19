import { useContext, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import SourcePicker from '@/components/SourcePicker'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useMobileColors } from '@/components/MobileDesign'
import { useI18n } from '@/lang'
import { type Source } from '@/store/songlist/state'
import { toast } from '@/utils/tools'
import { CancelHomeSwipe } from '../../../HomeSwipe'
import type { Tag } from '../recommendations'
import ImportSheet from './OpenList'

interface Props {
  source: Source
  sources: Source[]
  onChoose: (source: Source) => void
  onSearch: () => void
  back?: () => void
}

function ImportPlaylistIcon() {
  const colors = useMobileColors()
  return <View accessible={false} pointerEvents="none" style={styles.importIcon}>
    <View style={[styles.outline, { borderColor: colors.text }]}>
      {[0, 1, 2].map(row => <View key={row}
        style={[styles.stroke, { backgroundColor: colors.text, width: row === 1 ? 4.5 : 8 }]} />)}
    </View>
    <View style={[styles.opening, { backgroundColor: colors.background }]} />
    <View style={[styles.arrow, { backgroundColor: colors.blue }]} />
    <View style={[styles.arrowHead, { borderColor: colors.blue }]} />
  </View>
}

export default function HeaderBar({ source, sources, onChoose, onSearch, back }: Props) {
  const t = useI18n()
  const colors = useMobileColors()
  const [importing, setImporting] = useState(false)
  return <>
    <View style={styles.top}>
      {back && <Pressable onPress={back} accessibilityRole="button" accessibilityLabel={t('back')} style={[styles.icon, styles.back]}>
        <Icon name="chevron-left" size={17} color={colors.muted} />
      </Pressable>}
      {back && <Text accessibilityRole="header" numberOfLines={1} size={19} style={styles.title}>{t('mobile_more_playlists')}</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel={t('search_combined')} onPress={onSearch}
        style={back ? styles.icon : [styles.search, { borderColor: colors.line, backgroundColor: colors.panel }]}>
        <Icon name="search-2" size={back ? 21 : 17} color={back ? colors.text : colors.muted} />
        {!back && <Text size={13} style={{ flex: 1 }} numberOfLines={1} color={colors.muted}>{t('search_combined')}</Text>}
      </Pressable>
      {!back && <Pressable accessibilityRole="button" accessibilityLabel={t('playlist_import')} style={styles.icon}
        onPress={() => { setImporting(true) }} onLongPress={() => { toast(t('playlist_import')) }}>
        <ImportPlaylistIcon />
      </Pressable>}
      <SourcePicker available={sources} selection={[source]} onApply={([next]) => { if (next) onChoose(next) }}
        renderTrigger={open => <Pressable accessibilityRole="button" accessibilityLabel={t('source_picker_title')}
          style={styles.icon} onPress={open}>
          <Icon name="slider" size={22} color={colors.text} />
        </Pressable>} />
    </View>
    {importing && <ImportSheet source={source} sources={sources} onClose={() => { setImporting(false) }} />}
  </>
}

export function TagTabs({ tags, selected, onTag, retry, wrap }: {
  tags: Tag[]
  selected?: string
  onTag: (id: string) => void
  retry?: () => void
  wrap?: boolean
}) {
  const t = useI18n()
  const colors = useMobileColors()
  const cancelSwipe = useContext(CancelHomeSwipe)
  const chips = tags.map(({ id, name }) => {
    const active = selected === id
    return <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: active }} hitSlop={{ top: 4, bottom: 4 }}
      onPress={() => { onTag(id) }} style={[styles.chip, wrap && styles.tag, { backgroundColor: active ? colors.selected : colors.panel }]}>
      <Text size={12} color={active ? colors.blue : colors.muted} style={active && styles.strong}>{name}</Text>
    </Pressable>
  })
  if (wrap) return <View style={styles.wrap}>{chips}</View>
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.row}
    onTouchStart={cancelSwipe}>
    {chips}
    {retry && <Pressable accessibilityRole="button" style={styles.chip} onPress={retry}>
      <Text size={12} color={colors.blue}>{t('playlist_retry_tags')}</Text>
    </Pressable>}
  </ScrollView>
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingLeft: 16, paddingRight: 7 },
  search: { flex: 1, height: 44, marginVertical: 6, marginRight: 4, borderRadius: 14, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 13 },
  title: { flex: 1, fontWeight: '800' },
  icon: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  importIcon: { width: 24, height: 20 },
  outline: { flex: 1, marginLeft: 6, borderWidth: 1.6, borderRadius: 3.5, paddingRight: 2.4, paddingVertical: 3.2, alignItems: 'flex-end', justifyContent: 'space-between' },
  stroke: { height: 1.5, borderRadius: 1 },
  opening: { position: 'absolute', left: 5, top: 5, width: 3, height: 10 },
  arrow: { position: 'absolute', left: 0, top: 9, width: 12.5, height: 2, borderRadius: 1 },
  arrowHead: { position: 'absolute', left: 5, top: 6.4, width: 7.2, height: 7.2, borderRightWidth: 2, borderTopWidth: 2, transform: [{ rotate: '45deg' }] },
  back: { marginLeft: -13 },
  tabs: { flexGrow: 0, flexShrink: 0 },
  row: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 16, gap: 8 },
  chip: { minHeight: 32, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center' },
  tag: { borderRadius: 9, paddingHorizontal: 13 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 5 },
  strong: { fontWeight: '700' },
})
