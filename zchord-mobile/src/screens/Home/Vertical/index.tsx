import { Platform, View, TouchableOpacity } from 'react-native'
import Content from './Content'
import PlayerBar from '@/components/player/PlayerBar'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { NAV_MENUS } from '@/config/constant'
import { setNavActiveId } from '@/core/common'
import { useNavActiveId } from '@/store/common/hook'
import { useMobileColors } from '@/components/MobileDesign'
import { useKeyboard } from '@/utils/hooks'
import { useI18n } from '@/lang'

function Tabs() {
  const active = useNavActiveId()
  const colors = useMobileColors()
  const t = useI18n()
  const { keyboardShown } = useKeyboard()
  if (keyboardShown) return null
  return (
    <View style={{ flexDirection: 'row', backgroundColor: Platform.OS === 'ios' ? 'transparent' : colors.background, borderTopColor: colors.line, borderTopWidth: 1, paddingTop: 2, paddingBottom: 3 }}>
      {NAV_MENUS.map(({ id, icon }) => {
        const selected = id === active
        const color = selected ? colors.blue : colors.muted
        return (
          <TouchableOpacity key={id} accessibilityRole="tab" accessibilityState={{ selected }}
            accessibilityLabel={t(id)} onPress={() => {
              if (id === 'nav_love' && selected) global.app_event.showPlaylistOverview()
              else setNavActiveId(id)
            }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 49 }}>
            <View style={{ paddingVertical: 2, paddingHorizontal: 11 }}>
              <Icon name={icon} size={19} color={color} />
            </View>
            <Text size={10} style={selected ? { fontWeight: '700' } : undefined} numberOfLines={1} color={color}>{t(id)}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

export default () => (
  <>
    <Content />
    <PlayerBar isHome />
    <Tabs />
  </>
)
