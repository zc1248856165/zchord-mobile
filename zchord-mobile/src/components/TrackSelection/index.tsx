import { useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { MobileButton, useMobileColors } from '@/components/MobileDesign'
import ThemeGradient from '@/components/MobileDesign/ThemeGradient'
import TrackActionSheet from './ActionSheet'

export type SelectMode = 'single' | 'range'
export interface SelectionCount {
  count: number
  total: number
}

interface PlaylistOptions {
  onMove: () => void
  onPlayLater: () => void
  onReorder: () => void
}

function PlaylistMore({ disabled, options }: { disabled: boolean, options: PlaylistOptions }) {
  const [visible, setVisible] = useState(false)
  const t = useI18n()
  const colors = useMobileColors()
  const menu = [
    { action: 'move', label: t('track_selection_move'), handler: options.onMove },
    { action: 'playLater', label: t('play_later'), handler: options.onPlayLater },
    { action: 'changePosition', label: t('track_selection_reorder'), handler: options.onReorder },
  ]
  return <>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('mobile_more')} disabled={disabled}
      style={styles.more} onPress={() => { setVisible(true) }}>
      <Icon name="dots-vertical" size={16} color={disabled ? colors.weak : colors.muted} />
    </TouchableOpacity>
    {visible && <TrackActionSheet visible title={t('mobile_more')} menus={menu}
      onClose={() => { setVisible(false) }} onPress={item => { menu.find(action => action.action === item.action)?.handler() }} />}
  </>
}

export default function MultipleModeBar({ count, total, mode, onSwitchMode, onSelectAll, onCancel, options }: SelectionCount & {
  mode: SelectMode
  onSwitchMode: (mode: SelectMode) => void
  onSelectAll: (selectAll: boolean) => void
  onCancel: () => void
  options?: PlaylistOptions
}) {
  const colors = useMobileColors()
  const t = useI18n()
  const all = total > 0 && count === total
  return <View style={styles.header}>
    <View style={styles.topRow}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('back')} onPress={onCancel} style={styles.back}>
        <Icon name="chevron-left" size={17} color={colors.muted} />
      </TouchableOpacity>
      <Text size={17} numberOfLines={1} adjustsFontSizeToFit color={colors.text} style={styles.strong}>{t('track_selection_count', { count })}</Text>
      <MobileButton disabled={!total} label={t(all ? 'track_selection_clear' : 'list_select_all')} onPress={() => { onSelectAll(!all) }} />
      <MobileButton tone="filter" label={t('mobile_selection_done')} onPress={onCancel} />
    </View>
    <View style={styles.bottomRow}>
      <View style={[styles.modes, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        {(['single', 'range'] as const).map(item => (
          <TouchableOpacity key={item} accessibilityRole="tab" accessibilityState={{ selected: item === mode }}
            onPress={() => { onSwitchMode(item) }}
            style={[styles.mode, { backgroundColor: item === mode ? colors.elevated : 'transparent' }]}>
            <Text size={12} numberOfLines={1} adjustsFontSizeToFit style={styles.modeName} color={item === mode ? colors.text : colors.muted}>
              {t(item === 'single' ? 'track_selection_individual' : 'track_selection_range')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text size={12} color={colors.muted} style={styles.total}>{t('track_selection_total', { count: total })}</Text>
      {options && <PlaylistMore options={options} disabled={!count} />}
    </View>
  </View>
}

export function SelectionButton({ onPress, disabled, labelled }: { onPress: () => void, disabled?: boolean, labelled?: boolean }) {
  const t = useI18n()
  const colors = useMobileColors()
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('track_selection_open')}
    accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.selectionButton, { backgroundColor: colors.panel, borderColor: colors.line }]}>
    <View style={styles.checklist}>
      {[0, 1].map(row => <View key={row} style={styles.checkRow}>
        <View style={[styles.tick, { borderColor: disabled ? colors.weak : colors.blue }]} />
        <View style={[styles.dash, { backgroundColor: disabled ? colors.weak : colors.blue }]} />
      </View>)}
    </View>
    {labelled && <Text size={12} color={disabled ? colors.weak : colors.blue}>{t('download_select_files')}</Text>}
  </TouchableOpacity>
}

function ActionIcon({ icon, color }: { icon: string, color: string }) {
  const stroke = { backgroundColor: color }
  if (icon === 'add-music') {
    return <View style={styles.glyph}>
      <View style={[styles.plus, stroke]} />
      <View style={[styles.plus, stroke, styles.vertical]} />
    </View>
  }
  if (icon === 'remove') {
    return <View style={styles.glyph}>
      <View style={[styles.handle, stroke]} />
      <View style={[styles.lid, stroke]} />
      <View style={[styles.bin, { borderColor: color }]}>
        <View style={[styles.slit, stroke]} />
        <View style={[styles.slit, stroke]} />
      </View>
    </View>
  }
  return <Icon name={icon} size={18} color={color} />
}

export function SelectionActions({ count, onAdd, onPlayLater, onRemove, onDownload, onCollect }: {
  count: number
  onAdd: () => void
  onPlayLater?: () => void
  onRemove?: () => void
  onDownload: () => void
  onCollect?: () => void
}) {
  const colors = useMobileColors()
  const t = useI18n()
  const disabled = count === 0
  const actions = [
    { icon: 'download-2', label: t('setting_download'), onPress: onDownload, accent: true },
    { icon: 'add-music', label: t('track_selection_add'), onPress: onAdd },
    { icon: 'love', label: t('collect'), onPress: onCollect },
    { icon: 'music_time', label: t('play_later'), onPress: onPlayLater },
    { icon: 'remove', label: t('list_remove'), onPress: onRemove, destructive: true },
  ].filter(action => action.onPress)

  return <View style={[styles.actions, { backgroundColor: colors.panel, borderTopColor: colors.line }]}>
    {actions.map(action => {
      const color = action.accent ? colors.accentInk : action.destructive ? colors.danger : colors.muted
      return <TouchableOpacity key={action.icon} accessibilityRole="button" accessibilityLabel={action.label}
        accessibilityState={{ disabled }} disabled={disabled} style={[styles.action, {
          opacity: disabled ? 0.45 : 1,
          backgroundColor: action.accent ? colors.accent : 'transparent',
        }]} onPress={action.onPress}>
        {action.accent && <ThemeGradient variant="button" radius={0} />}
        <ActionIcon icon={action.icon} color={color} />
        <Text size={10} numberOfLines={2} color={color} style={styles.actionLabel}>{action.label}</Text>
      </TouchableOpacity>
    })}
  </View>
}

const styles = StyleSheet.create({
  glyph: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  plus: { position: 'absolute', width: 14, height: 1.5, borderRadius: 1 },
  vertical: { transform: [{ rotate: '90deg' }] },
  handle: { width: 6, height: 1.4, borderRadius: 1, marginBottom: 1 },
  lid: { width: 15, height: 1.4, borderRadius: 1 },
  bin: { width: 11, height: 11, borderWidth: 1.4, borderTopWidth: 0, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  slit: { width: 1.2, height: 6, borderRadius: 1 },
  checklist: { gap: 3 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tick: { width: 3.5, height: 6, borderBottomWidth: 1.4, borderRightWidth: 1.4, transform: [{ rotate: '45deg' }] },
  dash: { width: 7, height: 1.4, borderRadius: 1 },
  selectionButton: { minHeight: 38, minWidth: 38, borderRadius: 10, paddingHorizontal: 11, borderWidth: 1, gap: 7, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 17, paddingTop: 5, paddingBottom: 5, gap: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 6 },
  back: { width: 36, height: 44, marginLeft: -9, justifyContent: 'center', alignItems: 'center' },
  strong: { flex: 1, fontWeight: '700' },
  bottomRow: { flexDirection: 'row', alignItems: 'center' },
  modes: { flexDirection: 'row', flexShrink: 1, gap: 3, padding: 3, borderWidth: 1, borderRadius: 11 },
  mode: { flexShrink: 1, minHeight: 31, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 8 },
  modeName: { fontWeight: '600' },
  total: { marginLeft: 'auto', paddingLeft: 6, fontVariant: ['tabular-nums'] },
  more: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: -9 },
  actions: { flexDirection: 'row', gap: 4, paddingHorizontal: 9, paddingVertical: 7, borderTopWidth: 1 },
  action: { flex: 1, minHeight: 46, borderRadius: 10, overflow: 'hidden', justifyContent: 'center', alignItems: 'center', gap: 3 },
  actionLabel: { textAlign: 'center', fontWeight: '600' },
})
