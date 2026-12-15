import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useMobileColors } from '@/components/MobileDesign'
import { ThemeSwatch } from '@/components/MobileDesign/ThemeGradient'
import Text from '@/components/common/Text'
import { setTheme } from '@/core/theme'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { getAllThemes } from '@/theme/themes'
import { DEFAULT_THEME_ID } from '@/theme/themes/defaults'
import themes from '@/theme/themes/themes'

function ThemeCard({ id, label, color }: { id: string, label: string, color: string }) {
  const theme = useTheme()
  const colors = useMobileColors()
  const checked = theme.id === id
  const tint = checked ? colors.blue : colors.text
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked }} accessibilityLabel={label}
    onPress={() => { setTheme(id) }}
    style={({ pressed }) => [styles.card, {
      backgroundColor: pressed ? colors.elevated : colors.panel,
      borderColor: checked ? colors.blue : colors.line,
    }]}>
    <ThemeSwatch id={id} fallback={color} />
    <View style={styles.caption}>
      <Text style={styles.label} size={12} numberOfLines={1} adjustsFontSizeToFit color={tint}>{label}</Text>
      {checked && <View style={[styles.check, { borderColor: tint }]} />}
    </View>
  </Pressable>
}

const shortcuts = ['zchord_dark', DEFAULT_THEME_ID] as const

export function ThemeShortcuts() {
  const t = useI18n()
  return <View style={styles.grid}>
    {shortcuts.map(id => <ThemeCard key={id} id={id} label={t(`theme_${id}`)} color="transparent" />)}
  </View>
}

export default function ThemePicker() {
  const t = useI18n()
  const [custom, setCustom] = useState<LX.Theme[]>([])
  useEffect(() => {
    void getAllThemes().then(({ userThemes }) => { setCustom(userThemes) })
  }, [])

  return <View style={styles.section}>
    <Text style={styles.heading}>{t('setting_basic_theme')}</Text>
    <View style={styles.grid}>
      {themes.map(({ id, config }) =>
        <ThemeCard key={id} id={id} label={t(`theme_${id}`)} color={config.themeColors['c-theme']} />)}
      {custom.map(({ id, name, config }) =>
        <ThemeCard key={id} id={id} label={name} color={config.themeColors['c-theme']} />)}
    </View>
  </View>
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  heading: { fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  card: { width: '48.6%', gap: 9, padding: 11, borderRadius: 14, borderWidth: 1 },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 17 },
  label: { flex: 1 },
  check: { width: 6, height: 10, borderRightWidth: 1.6, borderBottomWidth: 1.6, transform: [{ rotate: '45deg' }], marginRight: 4, marginBottom: 3 },
})
