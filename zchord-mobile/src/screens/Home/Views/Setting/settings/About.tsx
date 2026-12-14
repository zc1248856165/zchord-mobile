import { memo } from 'react'
import { View, TouchableOpacity } from 'react-native'
import Section from '../components/Section'
import { createStyle, openUrl } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { showPactModal } from '@/core/common'
import { websiteOrigin, docsOrigin, downloadOrigin } from '@/config/zchord'

const links = [
  { label: '知弦音乐官网', url: websiteOrigin },
  { label: '使用文档', url: docsOrigin },
  { label: '应用下载', url: downloadOrigin },
  { label: 'LX Music 移动版上游源码', url: 'https://github.com/lyswhut/lx-music-mobile' },
]

export default memo(() => {
  const theme = useTheme()
  const t = useI18n()
  const linkStyle = { ...styles.text, color: theme['c-primary-font'], textDecorationLine: 'underline' } as const

  return (
    <Section title={t('setting_about')}>
      <View style={styles.part}>
        <Text style={styles.text}>知弦音乐 · ZChord</Text>
        <Text style={styles.text}>WikiCV · 基于 LX Music 移动版</Text>
      </View>
      {links.map(({ label, url }) => (
        <TouchableOpacity key={url} style={styles.part} onPress={() => { void openUrl(url) }}>
          <Text style={linkStyle}>{label}</Text>
        </TouchableOpacity>
      ))}
      <TouchableOpacity style={styles.part} onPress={showPactModal}>
        <Text style={linkStyle}>上游许可协议</Text>
      </TouchableOpacity>
    </Section>
  )
})

const styles = createStyle({
  part: {
    marginLeft: 15,
    marginRight: 15,
    marginBottom: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  text: {
    fontSize: 14,
    textAlignVertical: 'bottom',
  },
})
