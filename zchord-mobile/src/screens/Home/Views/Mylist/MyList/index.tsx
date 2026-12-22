import { useEffect, useRef, useState } from 'react'
import { StyleSheet, ScrollView, View } from 'react-native'
import Modal from '@/components/common/AppModal'
import DownloadSettings, { DownloadManager } from '../../Setting/settings/Download'
import { MobileButton, useMobileColors } from '@/components/MobileDesign'
import { useI18n } from '@/lang'
import { refreshDownloads, useDownloadedFiles } from '@/core/trackDownloadRecords'

import ListMenu, { type ListMenuType } from './ListMenu'
import ListNameEdit, { type ListNameEditType } from './ListNameEdit'
import List from './List'
import ListImportExport, { type ListImportExportType } from './ListImportExport'
import { handleRemove, handleSync } from './listAction'
import ListMusicSort, { type ListMusicSortType } from './ListMusicSort'
import DuplicateMusic, { type DuplicateMusicType } from './DuplicateMusic'


export default ({ lists, onOpen }: {
  lists: LX.List.MyListInfo[]
  onOpen: (id: string) => void
}) => {
  const [downloadView, setDownloadView] = useState<'manager' | 'settings' | null>(null)
  const downloads = useDownloadedFiles()
  const t = useI18n()
  const colors = useMobileColors()
  useEffect(() => { void refreshDownloads().catch(() => {}) }, [])
  const listMenuRef = useRef<ListMenuType>(null)
  const listNameEditRef = useRef<ListNameEditType>(null)
  const listMusicSortRef = useRef<ListMusicSortType>(null)
  const duplicateMusicRef = useRef<DuplicateMusicType>(null)
  const listImportExportRef = useRef<ListImportExportType>(null)

  return (
    <>
      <List
        lists={lists}
        downloadCount={downloads.length}
        onDownloads={() => { setDownloadView('manager') }}
        onOpen={onOpen}
        onCreate={() => listNameEditRef.current?.showCreate(0)}
        onShowMenu={(info, position) => listMenuRef.current?.show(info, position)}
      />
      {downloadView === 'manager' && <DownloadManager onClose={() => { setDownloadView(null) }}
        onOpenSettings={() => { setDownloadView('settings') }} />}
      {downloadView === 'settings' && <Modal animationType="slide" onRequestClose={() => { setDownloadView('manager') }}>
        <ScrollView automaticallyAdjustKeyboardInsets style={{ backgroundColor: colors.background }} contentContainerStyle={styles.downloadSettings}>
          <View style={styles.back}>
            <MobileButton label={t('download_manager')} tone="plain" onPress={() => { setDownloadView('manager') }} />
          </View>
          <DownloadSettings hideManager />
        </ScrollView>
      </Modal>}
      <ListNameEdit ref={listNameEditRef} onCreated={onOpen} />
      <ListMusicSort ref={listMusicSortRef} />
      <DuplicateMusic ref={duplicateMusicRef} />
      <ListImportExport ref={listImportExportRef} />
      <ListMenu
        ref={listMenuRef}
        onNew={index => listNameEditRef.current?.showCreate(index)}
        onRename={info => listNameEditRef.current?.show(info)}
        onSort={info => listMusicSortRef.current?.show(info)}
        onDuplicateMusic={info => duplicateMusicRef.current?.show(info)}
        onImport={(info, position) => listImportExportRef.current?.import(info, position)}
        onExport={(info, position) => listImportExportRef.current?.export(info, position)}
        onRemove={info => { handleRemove(info) }}
        onSync={info => { handleSync(info) }}
        onSelectLocalFile={(info, position) => listImportExportRef.current?.selectFile(info, position)}
      />
    </>
  )
}


const styles = StyleSheet.create({
  downloadSettings: { padding: 16, paddingTop: 26 },
  back: { alignItems: 'flex-start', marginBottom: 12 },
})
