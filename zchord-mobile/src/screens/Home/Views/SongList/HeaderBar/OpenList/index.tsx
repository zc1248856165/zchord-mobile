import { useRef, useState } from 'react'
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import Modal from '@/components/common/AppModal'
import { Artwork, useMobileColors } from '@/components/MobileDesign'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { getListDetail } from '@/core/songlist'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { findCollected, handleCollect } from '@/screens/SonglistDetail/listAction'
import commonState from '@/store/common/state'
import { useSettingValue } from '@/store/setting/hook'
import type { ListDetailInfo, Source } from '@/store/songlist/state'

interface Props {
  source: Source
  sources: Source[]
  onClose: () => void
}

function playlistId(value: string, source: Source) {
  const link = value.match(/https?:\/\/[^\s]+/i)?.[0] ?? value.trim()
  if (source === 'wy' && /music\.163\.com\/.*playlist/.test(link)) {
    return link.match(/[?&]id=(\d+)/)?.[1] ?? link
  }
  if (source === 'tx') return link.match(/\/playlist\/(\d+)/)?.[1] ?? link
  return link
}

export default function ImportSheet({ source: initial, sources, onClose }: Props) {
  const colors = useMobileColors()
  const t = useI18n()
  const nameType = useSettingValue('common.sourceNameType')
  const [source, setSource] = useState(initial)
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<ListDetailInfo>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const pending = useRef(false)
  const id = playlistId(text, source)
  const collected = !!preview && !!findCollected(id, source)
  const disabled = !id || busy || collected

  const close = () => {
    if (!preview || !pending.current) onClose()
  }
  const reset = () => {
    setPreview(undefined)
    setError(false)
  }
  const submit = async() => {
    if (disabled || pending.current) return
    pending.current = true
    Keyboard.dismiss()
    setBusy(true)
    setError(false)
    try {
      if (preview) {
        await handleCollect(id, source, preview.info.name!)
        onClose()
      } else {
        const data = await getListDetail(id, source, 1)
        if (!data.info.name || !data.list.length) throw new Error('Empty playlist')
        setPreview(data)
      }
    } catch {
      setError(true)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  const open = () => {
    if (!preview || busy) return
    onClose()
    navigations.pushSonglistDetailScreen(commonState.componentIds.home!, {
      id, source, name: preview.info.name!, author: preview.info.author ?? '', img: preview.info.img,
    })
  }

  return <Modal visible animationType="slide" transparent onRequestClose={close}>
    <View style={styles.overlay}>
      <Pressable accessibilityLabel={t('cancel')} style={StyleSheet.absoluteFill} onPress={close} />
      <View style={[styles.sheet, { backgroundColor: colors.panel }]}>
        <View style={styles.handle} />
        <View style={styles.titleRow}>
          <Text size={20} style={[styles.bold, styles.fill]}>{t('playlist_import')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('close')} onPress={close} style={styles.close}>
            <Icon name="close" size={19} color={colors.muted} />
          </Pressable>
        </View>
        <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text size={13} color={colors.muted}>{t('playlist_choose_source')}</Text>
          <View style={styles.sources}>
            {sources.map(s => <Pressable key={s} disabled={busy} accessibilityRole="radio" accessibilityState={{ checked: s === source }}
              onPress={() => { setSource(s); reset() }} style={[styles.chip, { backgroundColor: s === source ? colors.selected : colors.elevated }]}>
              <Text size={12} color={s === source ? colors.blue : colors.muted}>{t(`source_${nameType}_${s}`)}</Text>
            </Pressable>)}
          </View>
          <TextInput autoCapitalize="none" autoCorrect={false} editable={!busy} maxLength={500} returnKeyType="done"
            value={text} onChangeText={value => { setText(value); reset() }} onSubmitEditing={() => { if (!preview) void submit() }}
            placeholder={t('songlist_open_input_placeholder')} placeholderTextColor={colors.weak}
            style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.line }]} />
          {preview && <Pressable onPress={open} accessibilityRole="button" disabled={busy} style={styles.preview}>
            <Artwork url={preview.info.img} size={55} />
            <View style={styles.fill}>
              <Text size={15} numberOfLines={2} style={styles.bold}>{preview.info.name}</Text>
              <Text size={12} color={colors.muted} numberOfLines={1}>
                {[preview.info.author, t('playlist_count', { count: preview.total || preview.list.length })].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <Icon name="chevron-right" color={colors.muted} size={16} />
          </Pressable>}
          {error && <Text size={13} color={colors.danger}>{t(preview ? 'playlist_save_failed' : 'playlist_preview_failed')}</Text>}
          <Pressable disabled={disabled} onPress={() => { void submit() }} accessibilityRole="button"
            style={[styles.action, { backgroundColor: disabled ? colors.line : colors.accent }]}>
            {busy ? <ActivityIndicator color={colors.blue} />
              : <Text size={15} style={styles.bold} color={disabled ? colors.muted : colors.accentInk}>
                  {t(collected ? 'playlist_already_saved' : preview ? 'playlist_confirm_import' : 'playlist_preview')}
                </Text>}
          </Pressable>
        </ScrollView>
      </View>
    </View>
  </Modal>
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.54)' },
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 540, maxHeight: '92%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 8 },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 4, backgroundColor: 'rgba(135,150,155,0.55)' },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 5 },
  bold: { fontWeight: '700' },
  fill: { flex: 1, gap: 4 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { gap: 12, paddingBottom: 26 },
  sources: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 20, paddingHorizontal: 12, minHeight: 34, justifyContent: 'center' },
  input: { paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, minHeight: 48, fontSize: 15 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  action: { borderRadius: 13, minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 3 },
})
