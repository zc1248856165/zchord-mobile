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
import { useI18n } from '@/lang'


export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const preferLocal = useSettingValue('player.preferLocalFile')

  return (
    <Section title={t('setting_player')}>
      <IsStartupAutoPlay />
      <IsStartupPushPlayDetailScreen />
      <IsAllowProgressBarSeek />
      <IsSavePlayTime />
      <IsAutoCleanPlayedList />
      <IsHandleAudioFocus />
      <IsEnableAudioOffload />
      <IsShowNotificationImage />
      <MaxCache />
      <Text size={12} color={theme['c-font-label']} style={{ paddingHorizontal: 25, marginBottom: 12 }}>
        {t('setting_play_engine_restart_hint')}
      </Text>
      <PlayHighQuality />
      <CheckBoxItem check={preferLocal} label={t('setting_play_prefer_local')}
        onChange={value => { updateSetting({ 'player.preferLocalFile': value }) }} />
      <Text size={12} color={theme['c-font-label']} style={{ paddingHorizontal: 25, marginTop: 6 }}>
        {t('setting_play_prefer_local_hint')}
      </Text>
    </Section>
  )
})

export function LyricsSettings() {
  const t = useI18n()
  return <Section title={t('setting_lyrics')}>
    <IsShowLyricTranslation />
    <IsShowLyricRoma />
    <IsS2T />
    <IsShowBluetoothLyric />
    <IsShowBluetoothFullLyric />
  </Section>
}
