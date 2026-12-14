import { useCallback, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { setNavActiveId } from '@/core/common'
import { useI18n } from '@/lang'
import commonState from '@/store/common/state'
import { useTheme } from '@/store/theme/hook'
import { useHorizontalMode } from '@/utils/hooks'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import SettingDetails, { settingsGroups, type SettingScreenIds } from './Main'

export default function Settings() {
  const horizontal = useHorizontalMode()
  const theme = useTheme()
  const t = useI18n()
  const [screen, setScreen] = useState<SettingScreenIds | null>(null)
  useBackHandler(useCallback(() => {
    if (Object.keys(commonState.componentIds).length !== 1 || commonState.navActiveId !== 'nav_setting') return false
    if (screen) setScreen(null)
    else setNavActiveId(commonState.lastNavActiveId)
    return true
  }, [screen]))

  return <View style={[styles.container, horizontal && styles.wide]}>
    {(horizontal || !screen) && <ScrollView style={horizontal ? styles.sidebar : styles.fill}
      contentContainerStyle={styles.menu}>
      {settingsGroups.map(group => <View key={group.title} style={styles.group}>
        <Text size={13} style={styles.groupLabel} color={theme['c-font-label']}>{t(group.title)}</Text>
        <View style={[styles.card, { backgroundColor: theme['c-primary-alpha-900'] }]}>
          {group.items.map((id, index) => {
            const active = screen === id
            const color = active ? theme['c-primary-font'] : theme['c-font']
            return <Pressable key={id} accessibilityRole="button" accessibilityLabel={t(`setting_${id}`)} accessibilityState={{ selected: active }}
              onPress={() => { setScreen(id) }}
              style={[styles.menuRow, index > 0 && { borderTopColor: theme['c-border-background'], borderTopWidth: StyleSheet.hairlineWidth }]}>
              <Text style={styles.fill} size={15} color={color}>{t(`setting_${id}`)}</Text>
              <Icon name="chevron-right" size={14} color={active ? color : theme['c-font-label']} />
            </Pressable>
          })}
        </View>
      </View>)}
    </ScrollView>}
    {screen && <View style={styles.fill}>
      {!horizontal && <Pressable style={styles.back} accessibilityRole="button" accessibilityLabel={t('settings_back')} onPress={() => { setScreen(null) }}>
        <Icon name="chevron-right" size={15} color={theme['c-primary-font']} style={styles.backIcon} />
        <Text size={14} color={theme['c-primary-font']}>{t('settings_back')}</Text>
      </Pressable>}
      <ScrollView key={screen} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.details}>
        <SettingDetails id={screen} />
      </ScrollView>
    </View>}
    {horizontal && !screen && <View style={styles.placeholder}>
      <Text color={theme['c-font-label']}>{t('settings_pick_item')}</Text>
    </View>}
  </View>
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  wide: { flexDirection: 'row' },
  fill: { flex: 1 },
  sidebar: { width: '34%' },
  menu: { paddingHorizontal: 16, paddingVertical: 12, gap: 17 },
  group: { gap: 7 },
  groupLabel: { paddingHorizontal: 8 },
  card: { borderRadius: 14, overflow: 'hidden' },
  menuRow: { minHeight: 49, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  back: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 8, minHeight: 46, paddingHorizontal: 16 },
  backIcon: { transform: [{ rotate: '180deg' }] },
  details: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24 },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
