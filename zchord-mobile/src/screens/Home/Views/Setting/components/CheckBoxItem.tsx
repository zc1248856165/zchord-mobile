import { memo } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useMobileColors } from '@/components/MobileDesign'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { tipDialog } from '@/utils/tools'

interface Props {
  label: string
  check: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
  helpDesc?: string
  hint?: string
}

export default memo(function ToggleRow({ label, check, onChange, disabled, helpDesc, hint }: Props) {
  const colors = useMobileColors()
  const t = useI18n()
  return <View style={[styles.container, { borderBottomColor: colors.line }]}>
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityHint={hint}
      accessibilityState={{ checked: check, disabled }} disabled={disabled} onPress={() => { onChange(!check) }}
      style={({ pressed }) => [styles.toggle, { opacity: disabled ? 0.45 : pressed ? 0.72 : 1 }]}>
      <View style={[styles.body, !!helpDesc && styles.withHelp]}>
        <Text size={14} style={styles.label}>{label}</Text>
        {!!hint && <Text size={12} color={colors.muted} style={styles.hint}>{hint}</Text>}
      </View>
      <View style={[styles.track, { backgroundColor: check ? colors.blue : colors.line, alignItems: check ? 'flex-end' : 'flex-start' }]}>
        <View style={[styles.thumb, { backgroundColor: check ? colors.background : colors.weak }]} />
      </View>
    </Pressable>
    {!!helpDesc && <Pressable accessibilityRole="button" accessibilityLabel={`${label} · ${t('settings_help')}`}
      style={styles.help} onPress={() => { void tipDialog({ title: label, message: helpDesc, btnText: t('understand') }) }}>
      <Icon name="help" size={15} color={colors.muted} />
    </Pressable>}
  </View>
})

const styles = StyleSheet.create({
  container: { borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center' },
  toggle: { flex: 1, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', gap: 12, alignItems: 'center' },
  body: { flex: 1 },
  label: { fontWeight: '500' },
  hint: { marginTop: 5 },
  withHelp: { paddingRight: 30 },
  help: { position: 'absolute', right: 56, width: 38, height: 44, alignItems: 'center', justifyContent: 'center' },
  track: { width: 38, height: 22, padding: 3, borderRadius: 12, justifyContent: 'center' },
  thumb: { width: 16, height: 16, borderRadius: 8 },
})
