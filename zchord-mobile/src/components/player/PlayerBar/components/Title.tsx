import Text from '@/components/common/Text'
import { useMobileColors } from '@/components/MobileDesign'

export default function Title({ name }: { name: string }) {
  const colors = useMobileColors()
  return <Text color={colors.text} size={13} style={{ fontWeight: '700', includeFontPadding: false }} numberOfLines={1}>{name || ' '}</Text>
}
