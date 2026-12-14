import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { FlatList, TouchableOpacity, View } from 'react-native'
import { MobileButton } from '@/components/MobileDesign'
import Text from '@/components/common/Text'
import MusicMultiAddModal, { type MusicMultiAddModalType } from '@/components/MusicMultiAddModal'
import { loadCatalogs, toCatalogMusic } from '@/core/sourceCatalog'
import { loadPublishedCatalogs } from '@/core/sourceCatalog/remote'
import type { CatalogTrack, SourceCatalog } from '@/core/sourceCatalog/format'
import { playCatalogTrack } from '@/core/player/player'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { createStyle, openUrl, toast } from '@/utils/tools'

export default function PublishedSources({ kind, children }: { kind: 'playlist' | 'chart', children: ReactNode }) {
  const t = useI18n()
  const theme = useTheme()
  const [show, setShow] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const [catalogs, setCatalogs] = useState<SourceCatalog[]>([])
  const [id, setId] = useState('')
  const add = useRef<MusicMultiAddModalType>(null)
  const current = catalogs.find(catalog => catalog.id === id)

  const refresh = useCallback(async() => {
    setPending(true)
    const [local, remote] = await Promise.allSettled([loadCatalogs(), loadPublishedCatalogs()])
    const entries = [...(local.status === 'fulfilled' ? local.value : []), ...(remote.status === 'fulfilled' ? remote.value : [])]
    const merged = [...new Map(entries.map(entry => [entry.id, entry])).values()]
    setCatalogs(merged.filter(entry => (entry.kind ?? 'playlist') === kind))
    setError(local.status === 'rejected' || remote.status === 'rejected')
    setPending(false)
  }, [kind])

  useEffect(() => {
    if (show) void refresh()
  }, [show, refresh])

  const button = (label: string, onPress: () => void, active = false) => (
    <MobileButton label={label} onPress={onPress} selected={active} />
  )

  const renderTrack = ({ item, index }: { item: CatalogTrack, index: number }) => {
    if (!current) return null
    const track = toCatalogMusic(current, item)
    const origin = item.sourceUrl
    return (
      <View style={[styles.item, { borderBottomColor: theme['c-border-background'] }]}>
        <Text size={15}>{kind === 'chart' ? `${index + 1}. ` : ''}{item.title}</Text>
        <Text size={12} color={theme['c-font-label']}>{[item.artist, item.provider ?? current.name].filter(Boolean).join(' · ')}</Text>
        <View style={styles.row}>
          {track
            ? <>
                {button(t('play'), () => { void playCatalogTrack(track).catch(() => { toast(t('source_catalog_error')) }) })}
                {button(t('track_selection_add'), () => {
                  add.current?.show({ listId: '', isMove: false, selectedList: [track] })
                })}
              </>
            : <Text size={12} color={theme['c-font-label']}>{t('source_catalog_no_audio')}</Text>}
          {origin && button(t('source_catalog_open_origin'), () => {
            void openUrl(origin).catch(() => { toast(t('source_catalog_error')) })
          })}
        </View>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.tabs}>
        {button(t('source_catalog_platforms'), () => { setShow(false) }, !show)}
        {button(t('source_catalog_published'), () => { setShow(true) }, show)}
      </View>
      <View style={[styles.container, show && styles.hidden]}>{children}</View>
      {show && <View style={styles.container}>
        <View style={styles.tabs}>
          {current && button(t('back'), () => { setId('') })}
          {current && <Text style={styles.title} size={16} numberOfLines={1}>{current.name}</Text>}
          {!pending && button(t('source_catalog_sync'), () => { void refresh() })}
        </View>
        {error && <Text style={styles.hint} color={theme['c-font-label']}>{t('source_catalog_sync_failed')}</Text>}
        {current
          ? <FlatList key={current.id} data={current.tracks} keyExtractor={track => track.id} renderItem={renderTrack} />
          : <FlatList key="catalogs" data={catalogs} keyExtractor={catalog => catalog.id}
              ListEmptyComponent={<Text style={styles.hint} color={theme['c-font-label']}>
                {t(pending ? 'source_catalog_syncing' : kind === 'chart' ? 'source_catalog_empty_charts' : 'source_catalog_empty_lists')}
              </Text>}
              renderItem={({ item }) => (
                <TouchableOpacity accessibilityRole="button"
                  style={[styles.item, { borderBottomColor: theme['c-border-background'] }]}
                  onPress={() => { setId(item.id) }}>
                  <Text size={16}>{item.name}</Text>
                  <Text size={12} color={theme['c-font-label']}>
                    {t('source_catalog_playable_count', { count: item.tracks.filter(track => !!track.audioUrl).length, total: item.tracks.length })}
                  </Text>
                </TouchableOpacity>
              )}
            />}
      </View>}
      <MusicMultiAddModal ref={add} />
    </View>
  )
}

const styles = createStyle({
  container: { flex: 1 },
  hidden: { display: 'none' },
  tabs: { paddingHorizontal: 16, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontWeight: '700' },
  item: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  hint: { paddingHorizontal: 16, paddingVertical: 10 },
})
