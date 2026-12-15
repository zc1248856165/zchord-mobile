import { useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { SettingsCard, SettingsRow } from '../../components/SettingsCard'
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

  return <Section title={t('mobile_download_settings')}>
    <SettingsCard>
      <SettingsRow icon="slider" label={t('download_preferred_quality')} value={qualityText(preferred)}
        hint={t('download_quality_fallback_hint')} onPress={() => { setChooser('quality') }} />
      <SettingsRow divider icon="folder" label={t('download_directory')} disabled={picking}
        value={t(directory ? 'download_directory_change' : 'download_directory_choose')} onPress={chooseFolder} />
      <Text selectable size={12} color={muted} style={styles.preferenceHint}>
        {directory ? downloadFileLocation(directory, '').directory : t('download_directory_ask')}
      </Text>
      {!!directory && <Pressable style={[styles.action, styles.ask]} accessibilityRole="button" disabled={picking}
        onPress={() => { updateSetting({ 'download.directory': '' }) }}>
        <Text size={13} color={primary}>{t('download_directory_ask')}</Text>
      </Pressable>}
      <SettingsRow divider icon="document" label={t('download_filename_format')} value={nameText(format)}
        hint={t('download_filename_preview', {
          name: formatDownloadName(custom ?? format, t('download_example_title'), t('download_example_artist'), t('download_example_album')) + '.flac',
        })} onPress={() => { setChooser('filename') }} />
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
      {!hideManager && <SettingsRow divider icon="folder" label={t('download_manager')} onPress={() => { setVisible(true) }} />}
    </SettingsCard>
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
  preferenceHint: { marginLeft: 41, marginRight: 14, marginBottom: 7 },
  ask: { marginLeft: 29 },
  custom: { marginHorizontal: 12, gap: 8 },
  input: { minHeight: 44, paddingHorizontal: 10, borderWidth: 1, borderRadius: 8 },
  controls: { flexDirection: 'row', gap: 8 },
  action: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 12 },
})
