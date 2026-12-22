import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Modal from '@/components/common/AppModal'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useMobileColors } from '@/components/MobileDesign'
import type { Menus } from '@/components/common/Menu'

const actionIcons: Record<string, string> = {
  play: 'play',
  playLater: 'music_time',
  download: 'download-2',
  add: 'add-music',
  collect: 'love',
  remove: 'remove',
  move: 'add_folder',
  changePosition: 'slider',
  toggleSource: 'slider',
  musicSourceDetail: 'album',
}

export default function TrackActionSheet({ visible, title, menus, onClose, onPress }: {
  visible: boolean
  title: string
  menus: Menus
  onClose: () => void
  onPress: (action: Menus[number]) => void
}) {
  const colors = useMobileColors()
  const t = useI18n()

  return <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <Pressable style={styles.scrim} accessibilityLabel={t('cancel')} onPress={onClose} />
      <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.panel, borderTopColor: colors.line }]}>
        <View style={[styles.handle, { backgroundColor: colors.weak }]} />
        <View style={styles.header}>
          <Text size={17} numberOfLines={2} style={styles.title}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('close')} style={styles.close} onPress={onClose}>
            <Icon name="close" size={20} color={colors.muted} />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }} contentContainerStyle={[styles.items, { borderColor: colors.line }]}>
          {menus.map((item, index) => (
            <Pressable key={item.action} accessibilityRole="button" accessibilityState={{ disabled: item.disabled }}
              style={[styles.item, { borderBottomColor: colors.line, borderBottomWidth: index === menus.length - 1 ? 0 : StyleSheet.hairlineWidth }]} disabled={item.disabled}
              onPress={() => {
                onClose()
                requestAnimationFrame(() => { onPress(item) })
              }}>
              {actionIcons[item.action] && <Icon name={actionIcons[item.action]} size={16}
                color={item.action === 'remove' ? colors.danger : colors.blue} />}
              <Text style={styles.label} size={15} color={item.disabled ? colors.weak : item.action === 'remove' ? colors.danger : colors.text}>{item.label}</Text>
              <Icon name="chevron-right" size={13} color={colors.weak} />
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </View>
  </Modal>
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.52)' },
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 560, maxHeight: '88%', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingTop: 9, borderTopWidth: StyleSheet.hairlineWidth },
  header: { minHeight: 45, flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, fontWeight: '700' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 4, opacity: 0.6 },
  items: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, overflow: 'hidden' },
  label: { flex: 1 },
  item: { minHeight: 47, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 11 },
})
