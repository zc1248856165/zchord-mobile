import { StyleSheet, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { Icon } from '@/components/common/Icon'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'

const dark = {
  background: '#0E1522',
  panel: '#172235',
  elevated: '#202E45',
  line: '#273447',
  text: '#F2F6FC',
  muted: '#9DAEC2',
  weak: '#8496AB',
  blue: '#94B8FF',
  selected: '#253A57',
  accent: '#83EFC4',
  accentInk: '#062E27',
  positive: '#83EFC4',
  danger: '#FFADB9',
}
const light = {
  background: '#F6F8FB',
  panel: '#FFFFFF',
  elevated: '#EDF2F8',
  line: '#DCE4EF',
  text: '#17263B',
  muted: '#4D6077',
  weak: '#637891',
  blue: '#235CAF',
  selected: '#E2EDFE',
  accent: '#A0EBCF',
  accentInk: '#07362B',
  positive: '#087359',
  danger: '#A72A49',
}

export function useMobileColors() {
  const theme = useTheme()
  if (theme.id === 'zchord_dark') return dark
  if (theme.id === 'zchord') return light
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
    danger: theme.isDark ? dark.danger : light.danger,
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
  const backgroundColor = tone === 'primary' ? colors.accent : tone === 'filter' || selected ? colors.selected
    : tone === 'plain' ? 'transparent' : colors.panel
  const color = tone === 'primary' ? colors.accentInk : tone !== 'neutral' || selected ? colors.blue : colors.text
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled}
    onPress={onPress} activeOpacity={0.72} style={[styles.button, {
      backgroundColor,
      borderColor: tone === 'neutral' && !selected ? colors.line : 'transparent',
      opacity: disabled ? 0.45 : 1,
    }]}>
    {icon && <Icon name={icon} size={14} color={color} />}
    <Text size={12} style={styles.strong} numberOfLines={1} color={color}>{label}</Text>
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
    minHeight: 38,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 11,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    flexShrink: 1,
  },
  art: { overflow: 'hidden', borderRadius: 9, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
})
