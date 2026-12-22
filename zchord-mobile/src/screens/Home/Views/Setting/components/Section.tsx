import { createContext, useContext, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { useMobileColors } from '@/components/MobileDesign'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'

export const SettingsNavigation = createContext<{ back: () => void, horizontal: boolean } | null>(null)

export function PageTitle({ title, back }: { title: string, back?: () => void }) {
  const t = useI18n()
  const colors = useMobileColors()
  return <View style={styles.header}>
    {back && <Pressable style={styles.back} onPress={back} accessibilityRole="button" accessibilityLabel={t('back')}>
      <Icon name="chevron-left" size={17} color={colors.muted} />
    </Pressable>}
    <Text accessibilityRole="header" size={18} numberOfLines={1} adjustsFontSizeToFit style={styles.title}>{title}</Text>
  </View>
}

export default function Section({ title, children }: { title: string, children: ReactNode }) {
  const nav = useContext(SettingsNavigation)
  // Download preferences can also be embedded outside the settings navigator.
  if (!nav) return <View style={styles.content}><Text size={17} style={styles.embedded}>{title}</Text>{children}</View>
  return <View style={styles.fill}>
    <PageTitle title={title} back={nav.horizontal ? undefined : nav.back} />
    <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>{children}</ScrollView>
  </View>
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', gap: 5, alignItems: 'center', minHeight: 56, paddingHorizontal: 17 },
  back: { width: 40, height: 44, marginLeft: -11, justifyContent: 'center', alignItems: 'center' },
  title: { flex: 1, fontWeight: '700' },
  embedded: { fontWeight: '700' },
  content: { paddingHorizontal: 17, paddingTop: 8, paddingBottom: 26, gap: 16 },
})
