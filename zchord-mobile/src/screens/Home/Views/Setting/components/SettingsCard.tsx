import { type ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useMobileColors } from '@/components/MobileDesign'

export function SettingsCard({ children, inset = false }: { children: ReactNode, inset?: boolean }) {
  const colors = useMobileColors()
  return <View style={[styles.card, inset && styles.inset, { backgroundColor: colors.panel, borderColor: colors.line }]}>
    {children}
  </View>
}

function RowIcon({ icon, tint, background }: { icon: string, tint: string, background: string }) {
  const border = { borderColor: tint }
  if (icon === 'grid') {
    return <View style={styles.grid}>
      {[0, 1, 2, 3].map(key => <View key={key} style={[styles.cell, border]} />)}
    </View>
  }
  if (icon === 'folder') {
    return <View style={[styles.folder, border]}>
      <View style={[styles.tab, border, { backgroundColor: background }]} />
    </View>
  }
  if (icon === 'document') {
    return <View style={[styles.document, border]}>
      <View style={[styles.rule, { backgroundColor: tint }]} />
      <View style={[styles.rule, { backgroundColor: tint }]} />
    </View>
  }
  if (icon === 'desktop') {
    return <View style={styles.icon}>
      <View style={[styles.screen, border]} />
      <View style={[styles.base, { backgroundColor: tint }]} />
    </View>
  }
  return <Icon name={icon} size={16} color={tint} />
}

interface RowProps {
  label: string
  icon: string
  value?: string
  hint?: string
  divider?: boolean
  selected?: boolean
  disabled?: boolean
  onPress: () => void
}

export function SettingsRow({ label, icon, value, hint, divider, selected, disabled, onPress }: RowProps) {
  const colors = useMobileColors()
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={value ? { text: value } : undefined}
    accessibilityHint={hint} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}>
    {({ pressed }) => {
      const backgroundColor = pressed ? colors.elevated : selected ? colors.selected : colors.panel
      return <View style={[styles.row, divider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
        { backgroundColor, opacity: disabled ? 0.5 : 1 }]}>
        <View style={styles.icon}><RowIcon icon={icon} tint={colors.blue} background={backgroundColor} /></View>
        <View style={styles.body}>
          <View style={styles.line}>
            <Text style={styles.label} size={14} color={selected ? colors.blue : colors.text}>{label}</Text>
            {!!value && <Text size={12} color={colors.muted} style={styles.value} numberOfLines={2}>{value}</Text>}
          </View>
          {!!hint && <Text size={12} color={colors.muted} style={styles.hint}>{hint}</Text>}
        </View>
        <Icon name="chevron-right" size={13} color={colors.blue} />
      </View>
    }}
  </Pressable>
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  inset: { padding: 14 },
  row: { minHeight: 51, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13, paddingVertical: 11 },
  icon: { width: 18, justifyContent: 'center', alignItems: 'center' },
  body: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  label: { flex: 1, fontWeight: '600' },
  value: { maxWidth: '48%', textAlign: 'right' },
  hint: { marginTop: 5 },
  grid: { width: 16, flexDirection: 'row', gap: 3, flexWrap: 'wrap' },
  cell: { width: 6.5, height: 6.5, borderWidth: 1.3, borderRadius: 2 },
  folder: { width: 15, height: 11, marginTop: 2, borderWidth: 1.4, borderRadius: 2 },
  tab: { position: 'absolute', top: -3, left: -1.4, width: 8, height: 3, borderWidth: 1.4, borderBottomWidth: 0, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  document: { width: 13, height: 16, borderWidth: 1.4, borderRadius: 2.5, alignItems: 'center', justifyContent: 'center', gap: 2.5 },
  rule: { width: 6, height: 1.2, borderRadius: 1 },
  screen: { width: 17, height: 12, borderRadius: 2.5, borderWidth: 1.4 },
  base: { width: 10, height: 1.5, marginTop: 2, borderRadius: 1 },
})
