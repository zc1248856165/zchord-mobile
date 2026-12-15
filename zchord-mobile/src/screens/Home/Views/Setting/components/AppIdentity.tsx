import { Image, StyleSheet, View } from 'react-native'
import { useMobileColors } from '@/components/MobileDesign'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import themes from '@/theme/themes/themes'

export default function AppIdentity() {
  const theme = useTheme()
  const colors = useMobileColors()
  const t = useI18n()
  const builtin = themes.find(item => item.id === theme.id)
  const name = builtin ? t(`theme_${builtin.id}`) : theme.name
  return <View style={styles.row}>
    <Image source={require('@/resources/images/zchord.png')} style={styles.logo} resizeMode="contain" />
    <View style={styles.copy}>
      <Text size={17} color={colors.text} style={styles.name}>{t('settings_app_name')}</Text>
      <Text size={12} color={colors.muted} numberOfLines={1}>ZChord · {name}</Text>
    </View>
  </View>
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  copy: { flex: 1, gap: 4 },
  name: { fontWeight: '700' },
  logo: { width: 44, height: 44 },
})
