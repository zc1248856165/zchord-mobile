import { memo, type ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import Text from '@/components/common/Text'
import { SettingsCard } from './SettingsCard'

export default memo(function SettingBlock({ title, children }: { title: string, children: ReactNode }) {
  return <SettingsCard inset>
    <Text size={14} style={styles.title}>{title}</Text>
    {children}
  </SettingsCard>
})

const styles = StyleSheet.create({
  title: { fontWeight: '600', marginBottom: 11 },
})
