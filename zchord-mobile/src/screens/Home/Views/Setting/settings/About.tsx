import { memo } from 'react'
import { Platform } from 'react-native'
import Section from '../components/Section'
import AppIdentity from '../components/AppIdentity'
import { SettingsCard, SettingsRow } from '../components/SettingsCard'
import { openUrl } from '@/utils/tools'
import { useMobileColors } from '@/components/MobileDesign'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { showPactModal } from '@/core/common'
import { websiteOrigin, officialWebsiteHost, temporaryWebsiteHost, docsOrigin, downloadOrigin } from '@/config/zchord'

const links = [
  { icon: 'home', label: 'settings_website', url: websiteOrigin },
  { icon: 'help', label: 'settings_docs', url: docsOrigin },
  { icon: 'download-2', label: 'settings_website_download', url: downloadOrigin },
  { icon: 'share', label: 'settings_upstream', url: 'https://github.com/lyswhut/lx-music-mobile' },
] as const

export default memo(function About() {
  const colors = useMobileColors()
  const t = useI18n()
  return <Section title={t('setting_about')}>
    <AppIdentity />
    <SettingsCard>
      {links.map(({ label, url, icon }, index) =>
        <SettingsRow key={url} label={t(label)} icon={icon} divider={index > 0}
          hint={label === 'settings_website' && temporaryWebsiteHost
            ? t('settings_website_filing', { official: officialWebsiteHost, temporary: temporaryWebsiteHost })
            : undefined}
          onPress={() => { void openUrl(url) }} />)}
      <SettingsRow divider icon="document" label={t('settings_license')} onPress={showPactModal} />
    </SettingsCard>
    <Text color={colors.muted} size={12}>
      {t('settings_credits')}
      {Platform.OS === 'android' && `\n${t('settings_apk_notice')}`}
    </Text>
  </Section>
})
