import { useEffect, useState } from 'react'
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native'
import Modal from '@/components/common/AppModal'
import { Artwork, MobileButton, useMobileColors } from '@/components/MobileDesign'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { downloadFileLocation } from '@/core/downloadFileLocation'
import { qualityLabel } from '@/core/downloadQuality'
import { canManageDownload, manageDownloads, useDownloadQueue, type DownloadAction, type DownloadTask } from '@/core/trackDownload'
import { deleteDownloadedFiles, refreshDownloads, useDownloadedFiles, type DownloadedFile } from '@/core/trackDownloadRecords'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { clipboardWriteText, toast } from '@/utils/tools'

type Tab = 'tasks' | 'files'
type Item = DownloadTask | DownloadedFile
const itemId = (item: Item) => 'track' in item ? item.track.id : item.id
const taskActions = [
  { action: 'pause', label: 'download_pause_selected', icon: 'pause' },
  { action: 'resume', label: 'download_resume_selected', icon: 'play' },
  { action: 'cancel', label: 'download_cancel_selected' },
] as const

export default function DownloadManager({ onClose, onOpenSettings }: { onClose: () => void, onOpenSettings: () => void }) {
  const t = useI18n()
  const colors = useMobileColors()
  const directory = useSettingValue('download.directory')
  const tasks = useDownloadQueue()
  const files = useDownloadedFiles()
  const [tab, setTab] = useState<Tab | null>(null)
  const [selection, setSelection] = useState<Set<string> | null>(null)
  const [deleting, setDeleting] = useState(false)
  const visibleTab = tab ?? (tasks.length || !files.length ? 'tasks' : 'files')
  const isTaskTab = visibleTab === 'tasks'
  const items: Item[] = isTaskTab ? tasks : files
  const selectable = items.flatMap(item => 'track' in item && !canManageDownload(item.status, 'cancel') ? [] : [itemId(item)])
  const selectedIds = selectable.filter(id => selection?.has(id))
  const allSelected = selectable.length > 0 && selectedIds.length === selectable.length

  useEffect(() => { void refreshDownloads().catch(() => {}) }, [])

  const close = () => {
    if (deleting) return
    if (selection) setSelection(null)
    else onClose()
  }

  const toggle = (id: string) => {
    setSelection(current => {
      if (!current) return current
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const startSelection = (id?: string) => {
    setTab(visibleTab)
    setSelection(new Set(id == null ? [] : [id]))
  }

  const taskTargets = (action: DownloadAction) => tasks.filter(task =>
    selection?.has(task.track.id) && canManageDownload(task.status, action),
  ).map(task => task.track.id)

  const confirmCancel = (ids: string[]) => {
    if (!ids.length) return
    Alert.alert(t('download_cancel'), t('download_cancel_tasks_confirm', { count: ids.length }), [
      { text: t('close'), style: 'cancel' },
      {
        text: t('download_cancel'),
        style: 'destructive',
        onPress: () => {
          const count = manageDownloads('cancel', ids)
          setSelection(current => current ? new Set([...current].filter(id => !ids.includes(id))) : null)
          if (count) toast(t('download_cancel_tasks_done', { count }))
        },
      },
    ])
  }

  const showLocation = (file: DownloadedFile) => {
    const { full } = downloadFileLocation(file.folder, file.name, file.uri)
    Alert.alert(t('download_file_location'), full, [
      { text: t('close'), style: 'cancel' },
      {
        text: t('download_copy_location'),
        onPress: () => {
          clipboardWriteText(full)
          toast(t('download_location_copied'))
        },
      },
    ])
  }

  const confirmDelete = (targets: DownloadedFile[]) => {
    if (!targets.length || deleting) return
    const preview = targets.slice(0, 4).map(file => file.name).join('\n')
    const extra = targets.length > 4 ? '\n' + t('download_delete_more', { count: targets.length - 4 }) : ''
    const message = targets.length === 1
      ? t('download_delete_confirm', { name: targets[0].name }) + '\n\n' +
        downloadFileLocation(targets[0].folder, targets[0].name, targets[0].uri).full
      : t('download_delete_batch_confirm', { count: targets.length }) + '\n\n' + preview + extra

    Alert.alert(t('download_delete'), message, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('download_delete'),
        style: 'destructive',
        onPress: () => {
          setDeleting(true)
          void deleteDownloadedFiles(targets).then(({ deleted, failed }) => {
            setSelection(current => current && (failed.length ? new Set(failed) : null))
            if (failed.length) {
              Alert.alert(t('download_delete'), t('download_delete_batch_result', { deleted: deleted.length, failed: failed.length }))
            } else {
              toast(t('download_delete_success', { count: deleted.length }))
            }
          }).catch(() => {
            Alert.alert(t('download_delete'), t('download_delete_failed'))
          }).finally(() => { setDeleting(false) })
        },
      },
    ])
  }

  const checkbox = (checked: boolean) => <Icon name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'} size={21}
    color={checked ? colors.blue : colors.muted} />

  const renderTask = (task: DownloadTask) => {
    const { track, status, quality, progress, failure } = task
    const id = track.id
    const checked = selectedIds.includes(id)
    const locked = !canManageDownload(status, 'cancel')
    const state = t(`download_state_${status}`)
    const statusColor = status === 'failed' ? colors.danger : status === 'paused' ? colors.muted : colors.positive
    return <View style={[styles.card, { borderColor: colors.line, backgroundColor: checked ? colors.selected : colors.panel }]}>
      <Pressable accessibilityRole={selection ? 'checkbox' : 'button'}
        accessibilityLabel={selection ? `${track.name} · ${state}` : t('download_select_task_named', { name: track.name })}
        accessibilityState={{ checked: selection ? checked : undefined, disabled: locked }}
        disabled={locked} onPress={() => { if (selection) toggle(id); else startSelection(id) }}
        style={styles.row}>
        {selection ? checkbox(checked) : <Artwork url={track.meta.picUrl} size={38} icon="download-2" />}
        <View style={styles.fill}>
          <Text size={14} style={styles.bold} numberOfLines={1}>{track.name}</Text>
          <Text size={12} color={colors.muted} numberOfLines={1}>
            {[track.singer, quality && qualityLabel(quality, t)].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Text size={12} color={statusColor} style={styles.status} numberOfLines={2}>
          {status === 'downloading' && progress != null ? `${state} ${progress}%` : state}
        </Text>
      </Pressable>
      {progress != null && <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: progress }}
        style={[styles.progress, { backgroundColor: colors.line }]}>
        <View style={{ width: `${progress}%`, height: '100%', backgroundColor: colors.accent }} />
      </View>}
      {failure && <Text size={12} color={colors.danger} style={styles.failure}>{t(`download_failure_${failure}`)}</Text>}
      {!selection && !locked && <View style={styles.taskActions}>
        {canManageDownload(status, 'pause') && <MobileButton label={t('download_pause')} icon="pause"
          tone="plain" onPress={() => { manageDownloads('pause', [id]) }} />}
        {canManageDownload(status, 'resume') && <MobileButton label={t(status === 'paused' ? 'download_resume' : 'download_retry')}
          icon="play" tone="plain" onPress={() => { manageDownloads('resume', [id]) }} />}
        <MobileButton label={t('download_cancel')} tone="plain" onPress={() => { confirmCancel([id]) }} />
      </View>}
    </View>
  }

  const renderFile = (file: DownloadedFile) => {
    const checked = selectedIds.includes(file.id)
    const location = downloadFileLocation(file.folder, file.name, file.uri)
    return <View style={[styles.card, styles.row, { borderColor: colors.line, backgroundColor: checked ? colors.selected : colors.panel }]}>
      <Pressable accessibilityRole={selection ? 'checkbox' : 'button'}
        accessibilityLabel={selection ? file.name : t('download_file_location_named', { name: file.name })}
        accessibilityState={{ checked: selection ? checked : undefined, disabled: deleting }}
        disabled={deleting} style={[styles.row, styles.fill]}
        onPress={() => { if (selection) toggle(file.id); else showLocation(file) }}
        onLongPress={selection ? undefined : () => { startSelection(file.id) }}>
        {selection ? checkbox(checked) : <Artwork size={38} icon="download-2" />}
        <View style={styles.fill}>
          <Text numberOfLines={1} size={14} style={styles.bold}>{file.title ?? file.name}</Text>
          {file.title && file.title !== file.name && <Text numberOfLines={1} size={12} color={colors.muted}>{file.name}</Text>}
          <Text numberOfLines={1} ellipsizeMode="middle" size={11} color={colors.muted}>{location.directory}</Text>
        </View>
        {!selection && <Icon name="chevron-right" size={15} color={colors.blue} />}
      </Pressable>
      {!selection && <Pressable accessibilityRole="button" accessibilityLabel={t('download_delete_named', { name: file.name })}
        style={styles.iconButton} disabled={deleting} onPress={() => { confirmDelete([file]) }}>
        <Icon name="remove" size={15} color={colors.danger} />
      </Pressable>}
    </View>
  }

  return <Modal animationType="slide" onRequestClose={close}>
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('back')} disabled={deleting} onPress={close} style={styles.iconButton}>
          <Icon name="chevron-right" style={styles.backIcon} color={colors.blue} size={17} />
        </Pressable>
        <Text size={20} style={[styles.fill, styles.bold]} color={colors.text}>{t('download_manager')}</Text>
        <MobileButton label={t(selection ? 'mobile_selection_done' : 'download_select_files')}
          icon={selection ? undefined : 'checkbox-marked'} disabled={deleting || (!selection && !selectable.length)}
          onPress={() => { if (selection) setSelection(null); else startSelection() }} />
      </View>

      <View style={[styles.tabBar, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        {([
          { id: 'tasks', label: 'download_queue_title', count: tasks.length },
          { id: 'files', label: 'track_downloaded', count: files.length },
        ] as const).map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={t(item.label)}
          accessibilityState={{ selected: visibleTab === item.id, disabled: deleting }} disabled={deleting}
          onPress={() => { setTab(item.id); if (visibleTab !== item.id) setSelection(null) }}
          style={[styles.tab, { backgroundColor: visibleTab === item.id ? colors.selected : 'transparent' }]}>
          <Text size={14} color={visibleTab === item.id ? colors.blue : colors.muted} style={styles.bold}>{t(item.label)}</Text>
          <Text size={12} color={visibleTab === item.id ? colors.blue : colors.muted}>{item.count}</Text>
        </Pressable>)}
      </View>

      {selection
        ? <View style={styles.summary}>
            <Text style={[styles.fill, styles.bold]} size={14}>{t('download_selected_count', { count: selectedIds.length })}</Text>
            <MobileButton label={t(allSelected ? 'track_selection_clear' : 'list_select_all')}
              tone="plain" disabled={deleting || !selectable.length} onPress={() => { setSelection(new Set(allSelected ? [] : selectable)) }} />
          </View>
        : <View style={styles.summary}>
            <Text numberOfLines={1} ellipsizeMode="middle" size={12} style={styles.fill} color={colors.muted}>
              {directory ? downloadFileLocation(directory, '').directory : t('download_directory_ask')}
            </Text>
            <MobileButton label={t('mobile_download_settings')} icon="setting" tone="plain" disabled={deleting} onPress={onOpenSettings} />
          </View>}

      <FlatList<Item> key={visibleTab} data={items} extraData={selection} keyExtractor={itemId} style={styles.fill}
        contentContainerStyle={styles.content} renderItem={({ item }) => 'track' in item ? renderTask(item) : renderFile(item)}
        ListEmptyComponent={<View style={[styles.empty, { backgroundColor: colors.panel }]}>
          <Artwork size={42} icon="download-2" />
          <Text size={14} color={colors.muted}>{t(isTaskTab ? 'download_queue_empty' : 'download_files_empty')}</Text>
        </View>} />

      {selection && <View style={[styles.batch, { borderTopColor: colors.line, backgroundColor: colors.panel }]}>
        {isTaskTab ? taskActions.map(({ action, label, ...props }) => {
          const ids = taskTargets(action)
          return <MobileButton key={action} label={t(label)} {...props} disabled={!ids.length}
            tone={action === 'resume' ? 'primary' : 'neutral'} onPress={() => {
              if (action === 'cancel') confirmCancel(ids)
              else manageDownloads(action, ids)
            }} />
        }) : <MobileButton label={t(deleting ? 'download_deleting' : 'download_delete_selected')}
          disabled={deleting || !selectedIds.length} onPress={() => { confirmDelete(files.filter(file => selection.has(file.id))) }} />}
      </View>}
    </View>
  </Modal>
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  fill: { flex: 1, minWidth: 0 },
  bold: { fontWeight: '700' },
  backIcon: { transform: [{ rotate: '180deg' }] },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 58, paddingRight: 16, paddingLeft: 4, gap: 6 },
  tabBar: { flexDirection: 'row', gap: 4, padding: 4, marginHorizontal: 16, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 40, borderRadius: 8 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 16 },
  content: { paddingHorizontal: 16, paddingBottom: 20 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, marginBottom: 8, paddingHorizontal: 12, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 46, gap: 9 },
  status: { flexShrink: 1, maxWidth: '37%', textAlign: 'right' },
  taskActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4 },
  failure: { marginTop: 4 },
  progress: { height: 4, borderRadius: 3, overflow: 'hidden', marginTop: 5, marginBottom: 4 },
  empty: { alignItems: 'center', gap: 12, borderRadius: 12, paddingVertical: 28 },
  batch: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, padding: 12, gap: 6, flexWrap: 'wrap' },
})
