import { useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import TrackActionSheet from '@/components/TrackSelection/ActionSheet'
import { updateSetting } from '@/core/common'
import { downloadFileLocation } from '@/core/downloadFileLocation'
import { toast } from '@/utils/tools'
import { chooseDownloadDirectory, downloadNamePresets, formatDownloadName, isDownloadNameTemplate } from '@/core/downloadPreferences'
import { qualityLabel, qualityOrder } from '@/core/downloadQuality'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import Section from '../../components/Section'
import DownloadManager from './DownloadManager'

export { DownloadManager }

export default function DownloadSettings({ hideManager = false }: { hideManager?: boolean }) {
  const t = useI18n()
  const theme = useTheme()
  const preferred = useSettingValue('download.preferredQuality')
  const directory = useSettingValue('download.directory')
  const legacyName = useSettingValue('download.fileName')
  const format = useSettingValue('download.filenameTemplate') || legacyName
  const [visible, setVisible] = useState(false)
  const [chooser, setChooser] = useState<'quality' | 'filename' | null>(null)
  const [custom, setCustom] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const primary = theme['c-primary-font']
  const muted = theme['c-font-label']
  const qualityOptions = ['highest', ...qualityOrder] as const
  const qualityText = (quality: typeof qualityOptions[number]) => quality === 'highest'
    ? t('download_quality_highest')
    : qualityLabel(quality, t)
  const nameText = (template: string) => {
    if (template === '歌名 - 歌手') return t('download_name_title_artist')
    if (template === '歌手 - 歌名') return t('download_name_artist_title')
    if (template === '歌名') return t('download_name_title_only')
    return t('download_name_custom')
  }
  const chooseFolder = () => {
    setPicking(true)
    void chooseDownloadDirectory().then(path => {
      if (path) updateSetting({ 'download.directory': path })
    }).catch(() => {
      toast(t('track_download_folder_error'))
    }).finally(() => { setPicking(false) })
  }

  return <Section title={t('setting_download')}>
    <Pressable style={styles.settingRow} accessibilityRole="button" onPress={() => { setChooser('quality') }}>
      <Text style={styles.fill}>{t('download_preferred_quality')}</Text>
      <Text color={primary}>{qualityText(preferred)}</Text>
      <Icon name="chevron-right" color={muted} size={13} />
    </Pressable>
    <Text size={12} color={muted} style={styles.preferenceHint}>{t('download_quality_fallback_hint')}</Text>
    <Pressable style={styles.settingRow} accessibilityRole="button" disabled={picking} onPress={chooseFolder}>
      <Text style={styles.fill}>{t('download_directory')}</Text>
      <Text color={primary}>{t(directory ? 'download_directory_change' : 'download_directory_choose')}</Text>
      <Icon name="chevron-right" color={muted} size={13} />
    </Pressable>
    <Text selectable size={12} color={muted} style={styles.preferenceHint}>
      {directory ? downloadFileLocation(directory, '').directory : t('download_directory_ask')}
    </Text>
    {directory ? <Pressable style={styles.action} accessibilityRole="button" disabled={picking}
      onPress={() => { updateSetting({ 'download.directory': '' }) }}>
      <Text color={primary}>{t('download_directory_ask')}</Text>
    </Pressable> : null}
    <Pressable style={styles.settingRow} accessibilityRole="button" onPress={() => { setChooser('filename') }}>
      <Text style={styles.fill}>{t('download_filename_format')}</Text>
      <Text color={primary}>{nameText(format)}</Text>
      <Icon name="chevron-right" color={muted} size={13} />
    </Pressable>
    <Text size={12} color={muted} style={styles.preferenceHint}>{t('download_filename_preview', {
      name: formatDownloadName(custom ?? format, t('download_example_title'), t('download_example_artist'), t('download_example_album')) + '.flac',
    })}</Text>
    {custom != null && <View style={styles.custom}>
      <Text size={12} color={muted}>{t('download_filename_tokens')}</Text>
      <TextInput value={custom} onChangeText={setCustom} maxLength={100}
        autoCapitalize="none" autoCorrect={false} accessibilityLabel={t('download_name_custom')}
        style={[styles.input, { borderColor: theme['c-border-background'], color: theme['c-font'] }]} />
      <View style={styles.controls}>
        <Pressable style={styles.action} accessibilityRole="button" onPress={() => { setCustom(null) }}>
          <Text color={muted}>{t('cancel')}</Text>
        </Pressable>
        <Pressable style={styles.action} accessibilityRole="button" onPress={() => {
          const next = custom.trim()
          if (!isDownloadNameTemplate(next)) {
            toast(t('download_filename_invalid'))
            return
          }
          updateSetting({ 'download.filenameTemplate': next })
          setCustom(null)
        }}>
          <Text color={primary}>{t('download_filename_save')}</Text>
        </Pressable>
      </View>
    </View>}
    {!hideManager && <Pressable style={styles.settingRow} accessibilityRole="button" onPress={() => { setVisible(true) }}>
      <Text style={styles.fill} color={primary}>{t('download_manager')}</Text>
      <Icon name="chevron-right" color={muted} size={13} />
    </Pressable>}
    <TrackActionSheet
      visible={chooser != null}
      title={t(chooser === 'quality' ? 'download_preferred_quality' : 'download_filename_format')}
      menus={chooser === 'quality'
        ? qualityOptions.map(quality => ({ action: quality, label: qualityText(quality) }))
        : [...downloadNamePresets.map(template => ({ action: template, label: nameText(template) })),
            { action: 'custom', label: t('download_name_custom') }]}
      onClose={() => { setChooser(null) }}
      onPress={({ action }) => {
        if (chooser === 'quality') {
          const next = qualityOptions.find(quality => quality === action)
          if (next) updateSetting({ 'download.preferredQuality': next })
        } else if (action === 'custom') {
          setCustom(format.includes('{') ? format : '{歌名} - {歌手}')
        } else {
          setCustom(null)
          updateSetting({ 'download.filenameTemplate': action })
        }
      }}
    />
    {visible && <DownloadManager onClose={() => { setVisible(false) }} onOpenSettings={() => { setVisible(false) }} />}
  </Section>
}

const styles = StyleSheet.create({
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, paddingHorizontal: 12 },
  preferenceHint: { marginHorizontal: 12, marginBottom: 9 },
  custom: { marginHorizontal: 12, gap: 8 },
  input: { minHeight: 44, paddingHorizontal: 10, borderWidth: 1, borderRadius: 8 },
  fill: { flex: 1 },
  controls: { flexDirection: 'row', gap: 8 },
  action: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 12 },
})
