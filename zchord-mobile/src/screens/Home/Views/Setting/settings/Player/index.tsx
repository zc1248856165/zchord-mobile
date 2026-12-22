import { SettingsCard } from '../../components/SettingsCard'
import { memo } from 'react'

import IsStartupAutoPlay from '../Basic/IsStartupAutoPlay'
import IsStartupPushPlayDetailScreen from '../Basic/IsStartupPushPlayDetailScreen'
import IsAllowProgressBarSeek from '../Basic/IsAllowProgressBarSeek'
import Section from '../../components/Section'
import IsSavePlayTime from './IsSavePlayTime'
import PlayHighQuality from './PlayHighQuality'
import IsHandleAudioFocus from './IsHandleAudioFocus'
import IsEnableAudioOffload from './IsEnableAudioOffload'
import IsAutoCleanPlayedList from './IsAutoCleanPlayedList'
import IsShowBluetoothLyric from './IsShowBluetoothLyric'
import IsShowBluetoothFullLyric from './IsShowBluetoothFullLyric'
import IsShowNotificationImage from './IsShowNotificationImage'
import IsShowLyricTranslation from './IsShowLyricTranslation'
import IsShowLyricRoma from './IsShowLyricRoma'
import IsS2T from './IsS2T'
import MaxCache from './MaxCache'
import CheckBoxItem from '../../components/CheckBoxItem'
import Text from '@/components/common/Text'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { updateSetting } from '@/core/common'
import { isAndroid } from '@/utils/tools'
import { useI18n } from '@/lang'


export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const preferLocal = useSettingValue('player.preferLocalFile')

  return (
    <Section title={t('setting_player')}>
      <SettingsCard>
        <CheckBoxItem check={preferLocal} label={t('setting_play_prefer_local')} hint={t('setting_play_prefer_local_hint')}
          onChange={value => { updateSetting({ 'player.preferLocalFile': value }) }} />
        <PlayHighQuality />
      </SettingsCard>
      <Text size={16} style={{ fontWeight: '700' }}>{t('settings_play_behavior')}</Text>
      <SettingsCard>
        <IsStartupAutoPlay />
        <IsStartupPushPlayDetailScreen />
        <IsAllowProgressBarSeek />
        <IsSavePlayTime />
        <IsAutoCleanPlayedList />
        <IsShowNotificationImage />
      </SettingsCard>
      <Text size={16} style={{ fontWeight: '700' }}>{t('settings_audio_engine')}</Text>
      <SettingsCard>
        <IsHandleAudioFocus />
        {isAndroid && <IsEnableAudioOffload />}
        <MaxCache />
      </SettingsCard>
      <Text size={12} color={theme['c-font-label']}>{t(isAndroid ? 'setting_play_engine_restart_hint' : 'ios_engine_restart_hint')}</Text>
    </Section>
  )
})

export function LyricsSettings() {
  const t = useI18n()
  return <Section title={t('setting_lyrics')}>
    <SettingsCard>
      <IsShowLyricTranslation />
      <IsShowLyricRoma />
      <IsS2T />
    </SettingsCard>
    <SettingsCard>
      <IsShowBluetoothLyric />
      {isAndroid && <IsShowBluetoothFullLyric />}
    </SettingsCard>
  </Section>
}
