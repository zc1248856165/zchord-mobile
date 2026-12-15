import { StyleSheet, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { getPalette } from '@/theme/themes/active'
import { Icon } from '@/components/common/Icon'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import ThemeGradient from './ThemeGradient'

export function useMobileColors() {
  const theme = useTheme()
  const palette = getPalette(theme.id)
  if (palette) return palette
  return {
    background: theme['c-main-background'],
    panel: theme['c-content-background'],
    elevated: theme['c-button-background'],
    line: theme['c-border-background'],
    text: theme['c-font'],
    muted: theme['c-font-label'],
    weak: theme['c-500'],
    blue: theme['c-primary-font'],
    selected: theme['c-primary-alpha-800'],
    accent: theme['c-primary'],
    accentInk: theme.isDark ? '#101A29' : '#FFFFFF',
    positive: theme['c-primary-font'],
    info: theme['c-primary-font'],
    danger: theme.isDark ? '#FFADB9' : '#A72A49',
  }
}

export function MobileButton({ label, icon, onPress, tone = 'neutral', selected, disabled }: {
  label: string
  icon?: string
  onPress: () => void
  tone?: 'neutral' | 'primary' | 'filter' | 'plain'
  selected?: boolean
  disabled?: boolean
}) {
  const colors = useMobileColors()
  const gradient = tone === 'primary' && 'accentEnd' in colors
  const backgroundColor = gradient ? 'transparent' : tone === 'primary' ? colors.accent : tone === 'filter' || selected ? colors.selected
    : tone === 'plain' ? 'transparent' : colors.panel
  const color = tone === 'primary' ? colors.accentInk : tone !== 'neutral' || selected ? colors.blue : colors.text
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled}
    onPress={onPress} activeOpacity={0.72} style={[styles.button, {
      backgroundColor,
      borderColor: colors.line,
      borderWidth: tone === 'neutral' && !selected ? StyleSheet.hairlineWidth : 0,
      opacity: disabled ? 0.45 : 1,
    }]}>
    {gradient && <ThemeGradient variant="button" radius={0} />}
    <View style={styles.buttonContent}>
      {icon && <Icon name={icon} size={14} color={color} />}
      <Text size={12} style={styles.strong} numberOfLines={1} color={color}>{label}</Text>
    </View>
  </TouchableOpacity>
}

export function Artwork({ url, size = 42, icon = 'album', style, nativeID }: {
  url?: string | number | null
  size?: number
  icon?: string
  style?: StyleProp<ViewStyle>
  nativeID?: string
}) {
  const colors = useMobileColors()
  const box = [styles.art, { width: size, height: size, backgroundColor: colors.selected }, style]
  if (url) return <View style={box}><Image url={url} style={StyleSheet.absoluteFillObject} nativeID={nativeID} /></View>
  return <View style={box} nativeID={nativeID} importantForAccessibility="no">
    <Icon name={icon} size={Math.max(17, size * 0.42)} color={colors.blue} />
  </View>
}

export function SectionLabel({ title }: { title: string }) {
  const colors = useMobileColors()
  return <Text size={15} color={colors.text} style={styles.strong}>{title}</Text>
}

const styles = StyleSheet.create({
  strong: { fontWeight: '700' },
  button: {
    overflow: 'hidden',
    borderRadius: 10,
    flexShrink: 1,
  },
  buttonContent: {
    minHeight: 38,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 11,
  },
  art: { overflow: 'hidden', borderRadius: 9, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
})
