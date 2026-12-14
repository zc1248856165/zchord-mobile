import { memo } from 'react'

import Theme from '../Theme'
import Section from '../../components/Section'
import SourcePicker from '@/components/SourcePicker'
import { platformSources } from '@/core/sourcePreferences'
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
    <IsShowBackBtn />
    <IsShowExitBtn />
    {!horizontal && <AppActions />}
    <IsHomePageScroll />
    <IsUseSystemFileSelector />
    <ShareType />
    <Language />
  </Section>
})

export function AppearanceSettings() {
  const t = useI18n()
  return <Section title={t('setting_appearance')}>
    <Theme />
    <FontSize />
    <IsAutoHidePlayBar />
    <IsAlwaysKeepStatusbarHeight />
    <DrawerLayoutPosition />
  </Section>
}

export function SourceSettings() {
  const t = useI18n()
  return <Section title={t('setting_sources')}>
    <SourcePicker available={platformSources} selection={[]} manage />
    <Source />
    <SourceName />
  </Section>
}
