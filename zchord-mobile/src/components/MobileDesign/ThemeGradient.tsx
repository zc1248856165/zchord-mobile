import { Image, StyleSheet, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { getPalette } from '@/theme/themes/active'

const greenFills = {
  button: require('@/theme/themes/images/zchord_green_button.png'),
  progress: require('@/theme/themes/images/zchord_green_progress.png'),
}
const masks = {
  fade: require('@/theme/themes/images/gradient_fade.png'),
  middle: require('@/theme/themes/images/gradient_middle.png'),
  end: require('@/theme/themes/images/gradient_end.png'),
}

// Alpha masks keep gradients native, including while the player is seeking.
export default function ThemeGradient({ variant, radius }: { variant: keyof typeof greenFills, radius: number }) {
  const theme = useTheme()
  const palette = getPalette(theme.id)
  if (!palette) return null
  const green = theme.id === 'zchord_green'
  const tint = green ? null : { tintColor: palette.accentEnd, backgroundColor: palette.accent }
  return <Image accessible={false} source={green ? greenFills[variant] : masks.fade} resizeMode="stretch" fadeDuration={0}
    style={[styles.fill, tint, { borderRadius: radius }]} />
}

const swatches: Partial<Record<string, string[]>> = {
  zchord_green: ['#1A4934', '#88D69F', '#68ABEF'],
  zchord_dark: ['#1B344F', '#769BDF', '#94E6C5'],
  china_ink: ['#263D36', '#749187', '#E1E8DC'],
  happy_new_year: ['#84291D', '#C65242', '#F7C999'],
}

export function ThemeSwatch({ id, fallback }: { id: string, fallback: string }) {
  const palette = getPalette(id)
  const colors = palette && (swatches[id] ?? [palette.isDark ? palette.selected : palette.blue, palette.accent, palette.accentEnd])

  return <View style={[styles.swatch, { backgroundColor: colors?.[0] ?? fallback }]}>
    {colors && <>
      <Image source={masks.middle} style={[styles.fill, { tintColor: colors[1] }]} resizeMode="stretch" fadeDuration={0} />
      <Image source={masks.end} style={[styles.fill, { tintColor: colors[2] }]} resizeMode="stretch" fadeDuration={0} />
    </>}
  </View>
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  swatch: { height: 34, borderRadius: 8, overflow: 'hidden' },
})
