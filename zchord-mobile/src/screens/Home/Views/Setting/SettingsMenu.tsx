import { useState } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { useMobileColors } from '@/components/MobileDesign'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { SettingsCard, SettingsRow } from './components/SettingsCard'
import AppIdentity from './components/AppIdentity'
import { ProjectLinks } from './settings/About'
import { extraSettingsGroups, type SettingScreenIds } from './Main'
import { DownloadManager } from './settings/Download'
import { ThemeShortcuts } from './settings/Theme/Theme'

const music = [
  { id: 'player', icon: 'play', label: 'setting_player' },
  { id: 'sources', icon: 'slider', label: 'setting_sources' },
  { id: 'download', icon: 'download-2', label: 'mobile_download_settings' },
  { id: 'manager', icon: 'folder', label: 'download_manager' },
] as const

interface MenuProps {
  screen: SettingScreenIds | null
  open: (id: SettingScreenIds) => void
}

export function MoreSettings({ screen, open }: MenuProps) {
  const t = useI18n()
  return <>
    {extraSettingsGroups.map(({ title, items }) => <View key={title} style={styles.moreGroup}>
      <Text size={17} style={styles.title}>{t(title)}</Text>
      <SettingsCard>
        {items.map(({ id, icon }, index) => <SettingsRow key={id} icon={icon} label={t(Platform.OS === 'ios' && id === 'lyric_desktop' ? 'setting_lyric_floating' : `setting_${id}`)}
          selected={screen === id} divider={index > 0} onPress={() => { open(id) }} />)}
      </SettingsCard>
    </View>)}
  </>
}

export default function SettingsMenu({ screen, open, onMore }: MenuProps & { onMore: () => void }) {
  const t = useI18n()
  const colors = useMobileColors()
  const [manager, setManager] = useState(false)

  return <>
    <View style={styles.group}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('setting_appearance')} onPress={() => { open('appearance') }}
        style={styles.header}>
        <Text size={17} style={styles.heading}>{t('setting_appearance')}</Text>
        <Text size={12} color={colors.blue}>{t('setting_basic_theme_more_btn_show')}</Text>
        <Icon name="chevron-right" size={12} color={colors.blue} />
      </Pressable>
      <ThemeShortcuts />
    </View>
    <View style={styles.group}>
      <Text size={17} style={styles.title}>{t('settings_group_music')}</Text>
      <SettingsCard>
        {music.map(({ id, label, icon }, index) =>
          <SettingsRow key={id} icon={icon} label={t(label)} selected={screen === id} divider={index > 0}
            onPress={() => {
              if (id === 'manager') setManager(true)
              else open(id)
            }} />)}
      </SettingsCard>
    </View>
    <SettingsCard>
      <SettingsRow label={t('settings_more')} icon="grid" value={t('settings_more_hint')} onPress={onMore} />
    </SettingsCard>
    <View style={styles.group}>
      <Text size={17} style={styles.title}>{t('settings_about_title')}</Text>
      <View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('setting_about')} style={styles.aboutRow}
          onPress={() => { open('about') }}>
          <View style={styles.identity}><AppIdentity /></View>
          <Icon name="chevron-right" size={13} color={colors.muted} />
        </Pressable>
        <ProjectLinks />
      </View>
    </View>
    {manager && <DownloadManager onClose={() => { setManager(false) }} onOpenSettings={() => {
      setManager(false)
      open('download')
    }} />}
  </>
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  moreGroup: { gap: 9 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 34 },
  heading: { fontWeight: '700', flex: 1 },
  title: { fontWeight: '700' },
  aboutRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 14 },
  identity: { flex: 1 },
})
