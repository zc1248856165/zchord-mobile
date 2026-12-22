import { SettingsCard, SettingsRow } from '../../components/SettingsCard'
import { memo } from 'react'

import Theme from '../Theme'
import Section from '../../components/Section'
import SourcePicker from '@/components/SourcePicker'
import { platformSources, readSourcePreferences, enabledSources } from '@/core/sourcePreferences'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { isAndroid, toast } from '@/utils/tools'
import CheckBoxItem from '../../components/CheckBoxItem'
import Source from './Source'
import SourceName from './SourceName'
import Language from './Language'
import FontSize from './FontSize'
import ShareType from './ShareType'
import IsAutoHidePlayBar from './IsAutoHidePlayBar'
import IsHomePageScroll from './IsHomePageScroll'
import IsUseSystemFileSelector from './IsUseSystemFileSelector'
import IsAlwaysKeepStatusbarHeight from './IsAlwaysKeepStatusbarHeight'
import IsShowBackBtn from './IsShowBackBtn'
import IsShowExitBtn from './IsShowExitBtn'
import AppActions from './AppActions'
import DrawerLayoutPosition from './DrawerLayoutPosition'
import { useI18n } from '@/lang'
import { useHorizontalMode } from '@/utils/hooks'

export default memo(function BasicSettings() {
  const t = useI18n()
  const horizontal = useHorizontalMode()
  return <Section title={t('setting_basic')}>
    {isAndroid && <SettingsCard>
      <IsShowBackBtn />
      <IsShowExitBtn />
      {!horizontal && <AppActions />}
    </SettingsCard>}
    <SettingsCard>
      <IsHomePageScroll />
      <IsUseSystemFileSelector />
    </SettingsCard>
    <ShareType />
    <Language />
  </Section>
})

export function AppearanceSettings() {
  const t = useI18n()
  return <Section title={t('setting_appearance')}>
    <Theme />
    <FontSize />
    <SettingsCard>
      <IsAutoHidePlayBar />
      {isAndroid && <IsAlwaysKeepStatusbarHeight />}
    </SettingsCard>
    <DrawerLayoutPosition />
  </Section>
}

export function SourceSettings() {
  const t = useI18n()
  const nameType = useSettingValue('common.sourceNameType')
  const preferences = readSourcePreferences(useSettingValue('common.sourcePreferences'))
  const enabled = enabledSources(preferences, platformSources)
  const setEnabled = (id: LX.OnlineSource, value: boolean) => {
    if (!value && enabled.length <= 1) {
      toast(t('source_picker_required'))
      return
    }
    const disabled = value ? preferences.disabled.filter(source => source !== id) : [...preferences.disabled, id]
    updateSetting({ 'common.sourcePreferences': JSON.stringify({ ...preferences, disabled }) })
  }

  return <Section title={t('setting_sources')}>
    <SettingsCard>
      {preferences.order.map(id => <CheckBoxItem key={id} label={t(`source_${nameType}_${id}`)}
        check={enabled.includes(id)} onChange={value => { setEnabled(id, value) }} />)}
      <SourcePicker available={platformSources} selection={[]} manage renderTrigger={open =>
        <SettingsRow icon="list-order" label={t('settings_source_order')} onPress={open} />} />
    </SettingsCard>
    <Source />
    <SourceName />
  </Section>
}
