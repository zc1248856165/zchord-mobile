import { memo } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import Section from '../components/Section'
import AppIdentity from '../components/AppIdentity'
import { SettingsCard, SettingsRow } from '../components/SettingsCard'
import { openUrl, toast } from '@/utils/tools'
import { useMobileColors } from '@/components/MobileDesign'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { showPactModal } from '@/core/common'
import { websiteOrigin, websiteHost, officialWebsiteHost, temporaryWebsiteHost, repository, docsOrigin, downloadOrigin } from '@/config/zchord'

const links = [
  { icon: 'home', label: 'settings_website', url: websiteOrigin },
  { icon: 'share', label: 'settings_repository', url: repository },
  { icon: 'help', label: 'settings_docs', url: docsOrigin },
  { icon: 'download-2', label: 'settings_website_download', url: downloadOrigin },
  { icon: 'share', label: 'settings_upstream', url: 'https://github.com/lyswhut/lx-music-mobile' },
] as const

function useOpenLink() {
  const t = useI18n()
  return (url: string) => {
    void openUrl(url).catch(() => { toast(t('settings_link_failed')) })
  }
}

export function ProjectLinks() {
  const t = useI18n()
  const colors = useMobileColors()
  const open = useOpenLink()
  const siteLabel = t(temporaryWebsiteHost ? 'settings_temporary_site' : 'settings_website')
  return <View style={styles.links}>
    <Pressable accessibilityRole="link" accessibilityLabel={`${siteLabel} ${websiteHost}`}
      onPress={() => { open(websiteOrigin) }} style={styles.link}>
      <Text size={12} color={colors.muted}>{siteLabel}</Text>
      <Text size={12} color={colors.blue} style={styles.address}>{websiteHost} ↗︎</Text>
    </Pressable>
    <Pressable accessibilityRole="link" accessibilityLabel={t('settings_repository')}
      onPress={() => { open(repository) }} style={styles.link}>
      <Text size={12} color={colors.blue} style={styles.address}>GitHub ↗︎</Text>
    </Pressable>
  </View>
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20, marginLeft: 54 },
  link: { minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', maxWidth: '100%' },
  address: { fontWeight: '600', flexShrink: 1 },
})

export default memo(function About() {
  const colors = useMobileColors()
  const t = useI18n()
  const open = useOpenLink()
  return <Section title={t('setting_about')}>
    <AppIdentity />
    <SettingsCard>
      {links.map(({ label, url, icon }, index) =>
        <SettingsRow key={url} label={t(label)} icon={icon} divider={index > 0}
          hint={label === 'settings_website' && temporaryWebsiteHost
            ? t('settings_website_filing', { official: officialWebsiteHost, temporary: temporaryWebsiteHost })
            : undefined}
          onPress={() => { open(url) }} />)}
      <SettingsRow divider icon="document" label={t('settings_license')} onPress={showPactModal} />
    </SettingsCard>
    <Text color={colors.muted} size={12}>
      {t('settings_credits')}
      {Platform.OS === 'android' && `\n${t('settings_apk_notice')}`}
    </Text>
  </Section>
})
