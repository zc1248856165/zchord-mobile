import { Pressable, StyleSheet } from 'react-native'
import { useMobileColors } from '@/components/MobileDesign'
import Text from '@/components/common/Text'

interface Props {
  label: string
  check: boolean
  onChange: () => void
}

export default function Choice({ label, check, onChange }: Props) {
  const colors = useMobileColors()
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: check }} accessibilityLabel={label}
    onPress={() => { if (!check) onChange() }}
    style={({ pressed }) => [styles.choice, {
      backgroundColor: check ? colors.selected : colors.elevated,
      borderColor: check ? colors.blue : colors.line,
      opacity: pressed ? 0.7 : 1,
    }]}>
    <Text size={13} color={check ? colors.blue : colors.text} style={styles.label}>{label}</Text>
  </Pressable>
}

const styles = StyleSheet.create({
  choice: { paddingHorizontal: 13, minHeight: 38, borderRadius: 10, marginRight: 8, marginVertical: 4, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight: '500' },
})
