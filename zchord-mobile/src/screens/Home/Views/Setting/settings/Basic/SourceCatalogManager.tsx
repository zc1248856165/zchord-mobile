import { useRef, useState } from 'react'
import { FlatList, ScrollView, TextInput, TouchableOpacity, View } from 'react-native'
import ChoosePath, { type ChoosePathType } from '@/components/common/ChoosePath'
import Dialog, { type DialogType } from '@/components/common/Dialog'
import Text from '@/components/common/Text'
import MusicMultiAddModal, { type MusicMultiAddModalType } from '@/components/MusicMultiAddModal'
import { playCatalogTrack } from '@/core/player/player'
import { loadCatalogs, saveCatalogs, toCatalogMusic } from '@/core/sourceCatalog'
import { CatalogFormatError, MAX_CATALOG_BYTES, parseCatalog, type SourceCatalog } from '@/core/sourceCatalog/format'
import { referenceProfiles } from '@/core/sourceCatalog/profiles'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { readFile, stat } from '@/utils/fs'
import { createStyle, openUrl, toast } from '@/utils/tools'
import Button from '../../components/Button'

const capabilityKeys = {
  search: 'source_catalog_cap_search',
  lists: 'source_catalog_cap_lists',
  charts: 'source_catalog_cap_charts',
  lyric: 'source_catalog_cap_lyric',
  audio: 'source_catalog_cap_audio',
} as const

type CatalogChange =
  | { action: 'replace', catalog: SourceCatalog, previousName: string }
  | { action: 'remove', catalog: SourceCatalog }

export default function SourceCatalogManager() {
  const t = useI18n()
  const theme = useTheme()
  const dialog = useRef<DialogType>(null)
  const picker = useRef<ChoosePathType>(null)
  const addModal = useRef<MusicMultiAddModalType>(null)
  const operation = useRef(false)
  const [busy, setBusy] = useState(false)
  const [catalogs, setCatalogs] = useState<SourceCatalog[]>([])
  const [selectedId, setSelectedId] = useState<string>()
  const [query, setQuery] = useState('')
  const [pending, setPending] = useState<CatalogChange>()

  const current = catalogs.find(catalog => catalog.id === selectedId)
  const search = query.trim().toLowerCase()

  const run = async(action: () => Promise<void>) => {
    if (operation.current) return
    operation.current = true
    setBusy(true)
    try {
      await action()
    } catch (error) {
      if (error instanceof CatalogFormatError) {
        switch (error.reason) {
          case 'size':
            toast(t('source_catalog_size'))
            break
          case 'track':
          case 'duplicate':
          case 'url':
            toast(t('source_catalog_invalid_track', { row: error.row ?? '' }))
            break
          default:
            toast(t('source_catalog_bad_format'))
        }
      } else {
        toast(t('source_catalog_error'))
      }
    } finally {
      operation.current = false
      setBusy(false)
    }
  }

  const select = (id?: string) => {
    setSelectedId(id)
    setQuery('')
  }

  const show = () => {
    void run(async() => {
      setCatalogs(await loadCatalogs())
      select()
      setPending(undefined)
      dialog.current?.setVisible(true)
    })
  }

  const importFile = (path: string) => {
    void run(async() => {
      if ((await stat(path)).size > MAX_CATALOG_BYTES) throw new CatalogFormatError('size')
      const catalog = parseCatalog(await readFile(path))
      const previous = catalogs.find(item => item.id === catalog.id)
      if (previous) {
        setPending({ action: 'replace', catalog, previousName: previous.name })
        return
      }

      const next = [...catalogs, catalog]
      await saveCatalogs(next)
      setCatalogs(next)
      select(catalog.id)
    })
  }

  const applyChange = (change: CatalogChange) => {
    void run(async() => {
      const { catalog } = change
      const next = change.action === 'replace'
        ? catalogs.map(item => item.id === catalog.id ? catalog : item)
        : catalogs.filter(item => item.id !== catalog.id)
      await saveCatalogs(next)
      setCatalogs(next)
      select(change.action === 'replace' ? catalog.id : undefined)
      setPending(undefined)
    })
  }

  return (
    <>
      <Button onPress={show}>{t('source_catalog_title')}</Button>
      <Dialog ref={dialog} title={t('source_catalog_title')} height="75%">
        <View style={styles.body}>
          {pending
            ? <View style={styles.confirm}>
                <Text size={16}>{pending.action === 'replace'
                  ? t('source_catalog_replace', { name: pending.previousName })
                  : t('source_catalog_remove', { name: pending.catalog.name })}</Text>
                <View style={styles.trackActions}>
                  <Button disabled={busy} onPress={() => { setPending(undefined) }}>{t('cancel')}</Button>
                  <Button disabled={busy} onPress={() => { applyChange(pending) }}>
                    {t(pending.action === 'replace' ? 'source_catalog_replace_action' : 'delete')}
                  </Button>
                </View>
              </View>
            : current
              ? <>
                <View style={styles.toolbar}>
                  <Button onPress={() => { select() }}>{t('back')}</Button>
                  <Text style={styles.title} numberOfLines={1} size={16}>{current.name}</Text>
                  <Button disabled={busy} onPress={() => { setPending({ action: 'remove', catalog: current }) }}>{t('delete')}</Button>
                </View>
                <TextInput
                  accessibilityLabel={t('source_catalog_search')}
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('source_catalog_search')}
                  placeholderTextColor={theme['c-font-label']}
                  style={[styles.search, { color: theme['c-font'], borderColor: theme['c-border-background'] }]}
                />
                <FlatList
                  data={current.tracks.filter(track => [track.title, track.artist, track.album]
                    .some(value => value?.toLowerCase().includes(search)))}
                  keyExtractor={track => track.id}
                  keyboardShouldPersistTaps="handled"
                  ListEmptyComponent={<Text color={theme['c-font-label']}>{t('source_catalog_empty_search')}</Text>}
                  renderItem={({ item }) => {
                    const music = toCatalogMusic(current, item)
                    const origin = item.sourceUrl
                    return (
                      <View style={[styles.track, { borderBottomColor: theme['c-border-background'] }]}>
                        <Text size={15} numberOfLines={2}>{item.title}</Text>
                        {item.artist && <Text color={theme['c-font-label']} size={12}>{item.artist}</Text>}
                        <View style={styles.trackActions}>
                          {music
                            ? <>
                                <Button onPress={() => {
                                  void playCatalogTrack(music).then(() => {
                                    dialog.current?.setVisible(false)
                                  }).catch(() => { toast(t('source_catalog_error')) })
                                }}>{t('play')}</Button>
                                <Button onPress={() => {
                                  addModal.current?.show({ listId: '', selectedList: [music], isMove: false })
                                }}>{t('track_selection_add')}</Button>
                              </>
                            : <Text size={12} color={theme['c-font-label']}>{t('source_catalog_metadata_only')}</Text>}
                          {origin && (
                            <Button onPress={() => {
                              void openUrl(origin).catch(() => { toast(t('source_catalog_error')) })
                            }}>{t('source_catalog_open_origin')}</Button>
                          )}
                        </View>
                      </View>
                    )
                  }}
                />
              </>
              : <>
                <View style={styles.toolbar}>
                  <Button disabled={busy} onPress={() => {
                    picker.current?.show({ title: t('source_catalog_import'), filter: ['json'], mimeTypes: ['*/*'] })
                  }}>{t('source_catalog_import')}</Button>
                </View>
                <ScrollView>
                  {!catalogs.length && <Text style={styles.note} color={theme['c-font-label']}>{t('source_catalog_empty')}</Text>}
                  {catalogs.map(catalog => (
                    <TouchableOpacity accessibilityRole="button" key={catalog.id}
                      style={[styles.track, { borderBottomColor: theme['c-border-background'] }]}
                      onPress={() => { select(catalog.id) }}>
                      <Text size={16}>{catalog.name}</Text>
                      <Text size={12} color={theme['c-font-label']}>{t('playlist_track_count', { count: catalog.tracks.length })}</Text>
                    </TouchableOpacity>
                  ))}
                  <Text style={styles.referenceTitle} size={15}>{t('source_catalog_references')}</Text>
                  {referenceProfiles.map(profile => (
                    <View key={profile.id} style={[styles.track, { borderBottomColor: theme['c-border-background'] }]}>
                      <Text size={14}>{profile.name} · {profile.version}</Text>
                      <Text size={12} color={theme['c-font-label']}>
                        {profile.capabilities.map(capability => t(capabilityKeys[capability])).join(' / ')}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </>}
        </View>
      </Dialog>
      <ChoosePath ref={picker} onConfirm={importFile} />
      <MusicMultiAddModal ref={addModal} />
    </>
  )
}

const styles = createStyle({
  body: { width: 350, maxWidth: '100%', flex: 1, padding: 12 },
  toolbar: { flexDirection: 'row', alignItems: 'center', paddingBottom: 10 },
  title: { flex: 1, marginRight: 8, fontWeight: '700' },
  note: { marginBottom: 12 },
  confirm: { gap: 16, paddingTop: 12 },
  referenceTitle: { marginTop: 14, marginBottom: 4, fontWeight: '700' },
  search: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 8 },
  track: { borderBottomWidth: 1, paddingVertical: 10, gap: 4 },
  trackActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 6 },
})
