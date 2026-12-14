import { View, StyleSheet } from 'react-native'
import SubTitle from '../../components/SubTitle'
import CheckBox from '@/components/common/CheckBox'
import Text from '@/components/common/Text'
import { qualityLabel, qualityOrder } from '@/core/downloadQuality'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'

export default function PlayHighQuality() {
  const t = useI18n()
  const theme = useTheme()
  const selected = useSettingValue('player.playQuality')
  return <SubTitle title={t('setting_play_play_quality')}>
    <View style={styles.list}>
      {qualityOrder.map(quality => <CheckBox key={quality} marginRight={8} check={selected === quality}
        label={qualityLabel(quality, t)} onChange={() => { updateSetting({ 'player.playQuality': quality }) }} need />)}
    </View>
    <Text size={12} color={theme['c-font-label']}>{t('setting_play_quality_scope')}</Text>
  </SubTitle>
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap' },
})
