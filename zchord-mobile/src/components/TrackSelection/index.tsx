import { useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { MobileButton, useMobileColors } from '@/components/MobileDesign'
import TrackActionSheet from './ActionSheet'

export type SelectMode = 'single' | 'range'

export default function MultipleModeBar({ count, all, mode, onSwitchMode, onSelectAll, onCancel }: {
  count: number
  all: boolean
  mode: SelectMode
  onSwitchMode: (mode: SelectMode) => void
  onSelectAll: (selectAll: boolean) => void
  onCancel: () => void
}) {
  const colors = useMobileColors()
  const t = useI18n()
  return <View style={styles.header}>
    <View style={styles.topRow}>
      <Text size={18} color={colors.text} style={styles.strong}>{t('track_selection_count', { count })}</Text>
      <MobileButton label={t(all ? 'track_selection_clear' : 'list_select_all')} onPress={() => { onSelectAll(!all) }} />
      <MobileButton tone="filter" label={t('mobile_selection_done')} onPress={onCancel} />
    </View>
    <View style={[styles.modes, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      {(['single', 'range'] as const).map(item => (
        <TouchableOpacity key={item} accessibilityRole="tab" accessibilityState={{ selected: item === mode }}
          onPress={() => { onSwitchMode(item) }}
          style={[styles.mode, { backgroundColor: item === mode ? colors.elevated : 'transparent' }]}>
          <Text size={12} color={item === mode ? colors.text : colors.muted}>
            {t(item === 'single' ? 'track_selection_individual' : 'track_selection_range')}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  </View>
}

export function SelectionButton({ onPress, disabled, labelled }: { onPress: () => void, disabled?: boolean, labelled?: boolean }) {
  const t = useI18n()
  const colors = useMobileColors()
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('track_selection_open')}
    accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={styles.selectionButton}>
    <Icon name="checkbox-marked" size={17} color={disabled ? colors.weak : colors.blue} />
    {labelled && <Text size={12} color={disabled ? colors.weak : colors.blue}>{t('download_select_files')}</Text>}
  </TouchableOpacity>
}

export function SelectionActions({ count, onAdd, onMove, onPlayLater, onReorder, onRemove, onDownload, onCollect }: {
  count: number
  onAdd: () => void
  onMove?: () => void
  onPlayLater: () => void
  onReorder?: () => void
  onRemove?: () => void
  onDownload?: () => void
  onCollect?: () => void
}) {
  const colors = useMobileColors()
  const t = useI18n()
  const [overflow, showOverflow] = useState(false)
  const disabled = count === 0
  const primary = [
    { icon: 'download-2', label: t('track_download'), onPress: onDownload, accent: true },
    { icon: 'add-music', label: t('track_selection_add'), onPress: onAdd },
    { icon: 'love', label: t('collect'), onPress: onCollect },
    { icon: 'remove', label: t('list_remove'), onPress: onRemove, destructive: true },
  ].filter(action => action.onPress)
  const secondary = [
    { icon: 'add_folder', label: t('track_selection_move'), onPress: onMove },
    { icon: 'music_time', label: t('play_later'), onPress: onPlayLater },
    { icon: 'slider', label: t('track_selection_reorder'), onPress: onReorder },
  ].filter(action => action.onPress)
  if (secondary.length === 1 && primary.length < 4) primary.push(...secondary.splice(0, 1))
  if (secondary.length) primary.push({ icon: 'dots-vertical', label: t('mobile_more'), onPress: () => { showOverflow(true) } })

  return <View style={[styles.actions, { backgroundColor: colors.panel, borderTopColor: colors.line }]}>
    {primary.map(action => {
      const color = disabled ? colors.weak : action.accent ? colors.accentInk
        : action.destructive ? colors.danger : colors.muted
      return <TouchableOpacity key={action.icon} accessibilityRole="button" accessibilityLabel={action.label}
        accessibilityState={{ disabled }} disabled={disabled} style={[styles.action, {
          backgroundColor: action.accent && !disabled ? colors.accent : 'transparent',
        }]} onPress={action.onPress}>
        <Icon name={action.icon} size={18} color={color} />
        <Text size={10} numberOfLines={2} color={color} style={styles.actionLabel}>{action.label}</Text>
      </TouchableOpacity>
    })}
    {overflow && <TrackActionSheet visible title={t('mobile_more')}
      menus={secondary.map(action => ({ action: action.icon, label: action.label }))}
      onClose={() => { showOverflow(false) }}
      onPress={item => { secondary.find(action => action.icon === item.action)?.onPress?.() }} />}
  </View>
}

const styles = StyleSheet.create({
  selectionButton: { minHeight: 44, minWidth: 43, gap: 5, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 16, paddingBottom: 8, gap: 4 },
  topRow: { flexDirection: 'row', alignItems: 'center', minHeight: 47, gap: 6 },
  strong: { flex: 1, fontWeight: '700' },
  modes: { flexDirection: 'row', gap: 3, alignSelf: 'flex-start', padding: 3, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10 },
  mode: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 7 },
  actions: { flexDirection: 'row', gap: 3, paddingHorizontal: 10, paddingVertical: 5, borderTopWidth: StyleSheet.hairlineWidth },
  action: { flex: 1, minHeight: 46, borderRadius: 9, paddingHorizontal: 2, justifyContent: 'center', alignItems: 'center', gap: 3 },
  actionLabel: { textAlign: 'center', fontWeight: '600' },
})
