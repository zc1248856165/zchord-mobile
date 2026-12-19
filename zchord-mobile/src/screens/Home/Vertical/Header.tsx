import { View } from 'react-native'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import { scaleSizeH } from '@/utils/pixelRatio'
import { HEADER_HEIGHT } from '@/config/constant'
import { useMobileColors } from '@/components/MobileDesign'

export default function Header() {
  const id = useNavActiveId()
  const t = useI18n()
  const colors = useMobileColors()
  const statusBarHeight = useStatusbarHeight()

  return (
    <>
      <StatusBar />
      <View style={{ paddingTop: statusBarHeight }}>
        {id !== 'nav_love' && id !== 'nav_setting' && id !== 'nav_search' && id !== 'nav_heart' && (
          <View style={[styles.row, { height: scaleSizeH(HEADER_HEIGHT + 8) }]}>
            <Text style={styles.title} size={25} color={colors.text}>{t(id)}</Text>
          </View>
        )}
      </View>
    </>
  )
}

const styles = createStyle({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  title: { flex: 1, fontWeight: '800' },
})
