import { useCallback, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import Text from '@/components/common/Text'
import { useMobileColors } from '@/components/MobileDesign'
import { setNavActiveId } from '@/core/common'
import { useI18n } from '@/lang'
import commonState from '@/store/common/state'
import { useHorizontalMode } from '@/utils/hooks'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import { PageTitle, SettingsNavigation } from './components/Section'
import SettingDetails, { type SettingScreenIds } from './Main'
import SettingsMenu, { MoreSettings } from './SettingsMenu'

export default function Settings() {
  const horizontal = useHorizontalMode()
  const colors = useMobileColors()
  const t = useI18n()
  const [more, setMore] = useState(false)
  const [screen, setScreen] = useState<SettingScreenIds | null>(null)
  const back = useCallback(() => {
    if (screen) setScreen(null)
    else if (more) setMore(false)
    else setNavActiveId(commonState.lastNavActiveId)
  }, [screen, more])

  useBackHandler(useCallback(() => {
    if (Object.keys(commonState.componentIds).length !== 1 || commonState.navActiveId !== 'nav_setting') return false
    back()
    return true
  }, [back]))

  const changeMenu = (showMore: boolean) => {
    setScreen(null)
    setMore(showMore)
  }

  return <View style={[styles.fill, horizontal && styles.wide]}>
    <View style={horizontal ? styles.sidebar : screen ? styles.hidden : styles.fill}>
      {more
        ? <PageTitle title={t('settings_more')} back={() => { changeMenu(false) }} />
        : !horizontal && <Text accessibilityRole="header" size={25} style={styles.title}>{t('nav_setting')}</Text>}
      <ScrollView key={more ? 'more' : 'main'} contentContainerStyle={[styles.menu, more && styles.moreMenu]}>
        {more
          ? <MoreSettings screen={screen} open={setScreen} />
          : <SettingsMenu screen={screen} open={setScreen} onMore={() => { changeMenu(true) }} />}
      </ScrollView>
    </View>
    {screen && <SettingsNavigation.Provider value={{ back, horizontal }}>
      <SettingDetails key={screen} id={screen} />
    </SettingsNavigation.Provider>}
    {horizontal && !screen && <View style={styles.placeholder}>
      <Text color={colors.muted}>{t('settings_pick_item')}</Text>
    </View>}
  </View>
}

const styles = StyleSheet.create({
  wide: { flexDirection: 'row' },
  fill: { flex: 1 },
  sidebar: { width: '36%' },
  hidden: { display: 'none' },
  title: { fontWeight: '800', paddingHorizontal: 17, paddingVertical: 5 },
  menu: { paddingHorizontal: 17, paddingTop: 8, paddingBottom: 24, gap: 21 },
  moreMenu: { gap: 14, paddingBottom: 12 },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
