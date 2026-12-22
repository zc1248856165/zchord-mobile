import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Modal from '@/components/common/AppModal'
import { MobileButton, useMobileColors } from '@/components/MobileDesign'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { type BoardItem } from '@/store/leaderboard/state'

export default function ChartPicker({ boards, activeId, onSelect, onPlay, onCollect, onClose }: {
  boards: BoardItem[]
  activeId: string | null
  onSelect: (id: string) => void
  onPlay: (id: string) => void
  onCollect: (board: BoardItem) => void
  onClose: () => void
}) {
  const colors = useMobileColors()
  const t = useI18n()
  const [menu, setMenu] = useState<BoardItem | null>(null)
  const back = () => { if (menu) setMenu(null); else onClose() }

  return <Modal transparent animationType="slide" onRequestClose={back}>
    <View style={styles.overlay}>
      <Pressable style={styles.scrim} accessibilityLabel={t('cancel')} onPress={onClose} />
      <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.panel }]}>
        <View style={[styles.handle, { backgroundColor: colors.weak }]} />
        <View style={styles.header}>
          <Text size={18} style={[styles.grow, styles.bold]} numberOfLines={2}>{menu?.name ?? t('mobile_all_charts')}</Text>
          <MobileButton label={t(menu ? 'back' : 'close')} tone="plain" onPress={back} />
        </View>
        {menu ? <View style={styles.actions}>
          <MobileButton label={t('mobile_play_chart')} icon="play" tone="primary" onPress={() => { onClose(); onPlay(menu.id) }} />
          <MobileButton label={t('collect')} icon="love" onPress={() => {
            onClose()
            requestAnimationFrame(() => { onCollect(menu) })
          }} />
        </View> : <ScrollView style={styles.scroll} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {boards.map(board => {
            const selected = board.id === activeId
            return <View key={board.id} style={[styles.item, {
              backgroundColor: selected ? colors.selected : colors.elevated,
            }]}>
              <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={board.name}
                style={[styles.row, styles.grow]} onPress={() => { onSelect(board.id) }} onLongPress={() => { setMenu(board) }}>
                <Icon name={selected ? 'checkbox-marked' : 'album'} size={17} color={selected ? colors.positive : colors.muted} />
                <Text style={styles.grow} size={14} color={selected ? colors.blue : colors.text} numberOfLines={2}>{board.name}</Text>
              </Pressable>
              <Pressable style={styles.more} accessibilityRole="button"
                accessibilityLabel={t('mobile_chart_actions', { name: board.name })} onPress={() => { setMenu(board) }}>
                <Icon name="dots-vertical" size={18} color={colors.blue} />
              </Pressable>
            </View>
          })}
        </ScrollView>}
      </View>
    </View>
  </Modal>
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.54)' },
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 560, maxHeight: '78%', paddingHorizontal: 16, paddingTop: 9, paddingBottom: 16, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 4, opacity: 0.65 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52 },
  grow: { flex: 1, minWidth: 0 },
  bold: { fontWeight: '700' },
  scroll: { flexShrink: 1 },
  list: { gap: 5, paddingBottom: 3 },
  item: { flexDirection: 'row', borderRadius: 10, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 47, paddingLeft: 12, gap: 9 },
  more: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, paddingVertical: 6 },
})
