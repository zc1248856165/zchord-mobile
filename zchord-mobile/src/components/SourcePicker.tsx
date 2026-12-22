import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native'
import Modal from '@/components/common/AppModal'
import { useI18n } from '@/lang'
import { useMobileColors } from '@/components/MobileDesign'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { enabledSources, readSourcePreferences, type SourcePreferences } from '@/core/sourcePreferences'
import { createStyle } from '@/utils/tools'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'

interface PickerProps {
  available: readonly LX.OnlineSource[]
  selection: readonly LX.OnlineSource[]
  multiple?: boolean
  manage?: boolean
  renderTrigger?: (open: () => void) => React.ReactNode
  onApply?: (selection: LX.OnlineSource[]) => void
}

export default function SourcePicker({ available, selection, multiple = false, manage = false, renderTrigger, onApply }: PickerProps) {
  const t = useI18n()
  const colors = useMobileColors()
  const raw = useSettingValue('common.sourcePreferences')
  const nameType = useSettingValue('common.sourceNameType')
  const [draft, setDraft] = useState<SourcePreferences | null>(null)
  const [selected, setSelected] = useState<LX.OnlineSource[]>([])
  const name = (source: LX.OnlineSource) => t(`source_${nameType}_${source}`)

  const open = () => {
    const preferences = readSourcePreferences(raw)
    setDraft(preferences)
    const enabled = enabledSources(preferences, available)
    const current = enabled.filter(id => selection.includes(id))
    setSelected(current.length ? current : enabled.slice(0, 1))
  }

  const ordered = draft?.order.filter(id => available.includes(id)) ?? []
  const enabled = draft ? enabledSources(draft, available) : []
  const current = enabled.filter(id => selected.includes(id))
  const canApply = manage ? enabled.length > 0 : current.length > 0
  const primary = colors.blue

  const move = (source: LX.OnlineSource, direction: -1 | 1) => {
    if (!draft) return
    const neighbor = ordered[ordered.indexOf(source) + direction]
    if (!neighbor) return
    const order = [...draft.order]
    const from = order.indexOf(source)
    const to = order.indexOf(neighbor)
    order[from] = neighbor
    order[to] = source
    setDraft({ ...draft, order })
  }

  const toggle = (source: LX.OnlineSource, active: boolean) => {
    if (!draft) return
    const disabled = active ? draft.disabled.filter(id => id !== source) : [...draft.disabled, source]
    setDraft({ ...draft, disabled })
  }

  const choose = (source: LX.OnlineSource) => {
    if (!multiple) setSelected([source])
    else setSelected(selected.includes(source) ? selected.filter(id => id !== source) : [...selected, source])
  }

  const apply = () => {
    if (!draft || !canApply) return
    if (manage) updateSetting({ 'common.sourcePreferences': JSON.stringify(draft) })
    setDraft(null)
    onApply?.(current)
  }

  const title = t(manage ? 'source_manage' : multiple ? 'source_filter' : 'source_picker_title')
  const summary = manage ? title : selection.length === 1 ? name(selection[0])
    : selection.length > 1 ? t('mobile_source_count', { count: selection.length }) : t('source_picker_title')

  return (
    <>
      {renderTrigger ? renderTrigger(open) : <Pressable accessibilityRole="button" accessibilityLabel={title}
        onPress={open} style={[styles.trigger, { backgroundColor: colors.selected }]}>
        <Icon name="slider" color={primary} size={15} />
        <Text style={styles.triggerText} size={13} numberOfLines={1} color={primary}>{summary}</Text>
      </Pressable>}
      <Modal animationType="slide" transparent visible={draft != null} onRequestClose={() => { setDraft(null) }}>
        <View style={styles.overlay}>
          <Pressable style={styles.scrim} accessibilityLabel={t('cancel')} onPress={() => { setDraft(null) }} />
          <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.panel }]}>
            <View style={[styles.handle, { backgroundColor: colors.weak }]} />
            <View style={styles.header}>
              <Text size={20} style={styles.heading}>{title}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t('close')} onPress={() => { setDraft(null) }} style={styles.iconButton}>
                <Icon name="close" size={20} color={colors.muted} />
              </Pressable>
            </View>
            <Text size={13} color={colors.muted} style={styles.hint}>
              {t(manage ? 'source_manage_hint' : multiple ? 'source_filter_hint' : 'source_picker_single_hint')}
            </Text>
            <ScrollView>
              {(manage ? ordered : enabled).map((id, index) => {
                const active = enabled.includes(id)
                const checked = active && selected.includes(id)
                return (
                  <View key={id} style={[styles.row, { borderBottomColor: colors.line }]}>
                    {manage
                      ? <View style={styles.selection}><Text size={15} numberOfLines={1}>{name(id)}</Text></View>
                      : <Pressable accessibilityRole={multiple ? 'checkbox' : 'radio'} accessibilityLabel={name(id)}
                      accessibilityState={{ checked, disabled: !active }} disabled={!active} onPress={() => { choose(id) }}
                      style={styles.selection}>
                      <Text size={15} style={styles.sourceLabel} numberOfLines={1} color={active ? colors.text : colors.muted}>{name(id)}</Text>
                      <Icon name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'}
                        size={21} color={checked ? primary : colors.muted} />
                    </Pressable>}
                    {manage && <>
                    <Pressable accessibilityRole="button" accessibilityLabel={t('source_picker_move_up', { name: name(id) })}
                      disabled={index === 0} onPress={() => { move(id, -1) }} style={styles.arrowButton}>
                      <Text size={18} color={index === 0 ? colors.muted : primary}>↑</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={t('source_picker_move_down', { name: name(id) })}
                      disabled={index + 1 === ordered.length} onPress={() => { move(id, 1) }} style={styles.arrowButton}>
                      <Text size={18} color={index + 1 === ordered.length ? colors.muted : primary}>↓</Text>
                    </Pressable>
                    <Switch accessibilityLabel={t('source_picker_toggle', { name: name(id) })} value={active}
                      onValueChange={value => { toggle(id, value) }} trackColor={{ true: colors.accent }} />
                    </>}
                  </View>
                )
              })}
            </ScrollView>
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: !canApply }} disabled={!canApply}
              onPress={apply} style={[styles.apply, { backgroundColor: canApply ? colors.accent : colors.line }]}>
              <Text size={15} color={canApply ? colors.accentInk : colors.muted} style={styles.heading}>
                {t(canApply ? 'source_picker_apply' : 'source_picker_required')}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  )
}

const styles = createStyle({
  trigger: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 38, borderRadius: 12, maxWidth: '100%' },
  triggerText: { flexShrink: 1, fontWeight: '700' },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 4, opacity: 0.6 },
  sourceLabel: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.54)' },
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 540, maxHeight: '90%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 22 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { fontWeight: '700' },
  hint: { marginBottom: 8 },
  row: { minHeight: 57, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center' },
  selection: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  arrowButton: { width: 38, height: 44, justifyContent: 'center', alignItems: 'center' },
  apply: { height: 46, marginTop: 12, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
})
