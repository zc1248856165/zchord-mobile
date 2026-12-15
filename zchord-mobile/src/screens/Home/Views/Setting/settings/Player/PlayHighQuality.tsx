import { useState } from 'react'
import TrackActionSheet from '@/components/TrackSelection/ActionSheet'
import { qualityLabel, qualityOrder } from '@/core/downloadQuality'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { SettingsRow } from '../../components/SettingsCard'

export default function PlayHighQuality() {
  const t = useI18n()
  const selected = useSettingValue('player.playQuality')
  const [visible, setVisible] = useState(false)
  const title = t('setting_play_play_quality')
  return <>
    <SettingsRow icon="slider" label={title} value={qualityLabel(selected, t)}
      hint={t('setting_play_quality_scope')} onPress={() => { setVisible(true) }} />
    {visible && <TrackActionSheet visible title={title} onClose={() => { setVisible(false) }}
      menus={qualityOrder.map(quality => ({ action: quality, label: qualityLabel(quality, t) }))}
      onPress={({ action }) => {
        const next = qualityOrder.find(quality => quality === action)
        if (next) updateSetting({ 'player.playQuality': next })
      }} />}
  </>
}
