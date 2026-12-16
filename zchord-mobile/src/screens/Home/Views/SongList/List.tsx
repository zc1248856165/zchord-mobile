import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ActivityIndicator, Animated, Image as Mask, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useMobileColors } from '@/components/MobileDesign'
import { Icon, PlayButtonIcon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { getList, getSortList } from '@/core/songlist'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { handlePlay } from '@/screens/SonglistDetail/listAction'
import commonState from '@/store/common/state'
import type { ListInfoItem, Source } from '@/store/songlist/state'
import { toast } from '@/utils/tools'
import ListItem from './components/Songlist/ListItem'
import { createRecommendations, type Batch } from './recommendations'
import DiscoveryScroll from './DiscoveryScroll'

const masks = { fade: require('@/theme/themes/images/gradient_fade.png') }
const openDetail = (item: ListInfoItem) => { navigations.pushSonglistDetailScreen(commonState.componentIds.home!, item) }

function FeaturedPlaylist({ item }: { item: ListInfoItem }) {
  const colors = useMobileColors()
  const t = useI18n()
  return <View style={styles.hero}>
    {!!item.img && <Image url={item.img} nativeID={NAV_SHEAR_NATIVE_IDS.songlistDetail_pic + '_from_' + item.id}
      style={StyleSheet.absoluteFillObject} />}
    <Mask accessible={false} source={masks.fade} fadeDuration={0} resizeMode="stretch" style={styles.leftShade} />
    <Mask accessible={false} source={masks.fade} fadeDuration={0} resizeMode="stretch" style={styles.bottomShade} />
    <Pressable accessibilityRole="button" accessibilityLabel={item.name} onPress={() => { openDetail(item) }} style={styles.body}>
      <View style={styles.badge}>
        <Icon name="leaderboard" size={15} color="#C3F1D6" />
        <Text size={11} color="#C3F1D6" style={styles.badgeText}>{t('mobile_featured_playlist')}</Text>
      </View>
      <Text size={22} color="#FFFFFF" style={styles.heroName} numberOfLines={2}>{item.name}</Text>
      {!!(item.author || item.play_count) && <Text size={11} color="#E2EDE9" numberOfLines={1}>{item.author || item.play_count}</Text>}
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t('play_all')} hitSlop={5}
      onPress={() => { void handlePlay(item.id, item.source).catch(() => { toast(t('list_error')) }) }}
      style={[styles.play, { backgroundColor: colors.accent }]}>
      <PlayButtonIcon size={17} color={colors.accentInk} />
    </Pressable>
  </View>
}

interface Props {
  source: Source
  tagId: string
  title?: string
  children?: ReactNode
  onMore?: () => void
  visible?: boolean
}

export default function List({ source, tagId, title, children, onMore, visible = true }: Props) {
  const featured = !!onMore
  const t = useI18n()
  const colors = useMobileColors()
  const [batch, setBatch] = useState<Batch>()
  const [status, setStatus] = useState<'loading' | 'refreshing' | 'changing' | 'idle' | 'error'>('loading')
  const opacity = useRef(new Animated.Value(1)).current
  const next = useRef<ReturnType<typeof createRecommendations>>()
  const busy = useRef(false)
  const revision = useRef(0)

  const load = useCallback((action: 'loading' | 'refreshing' | 'changing') => {
    if (busy.current) return
    busy.current = true
    const current = revision.current
    setStatus(action)
    const sorts = getSortList(source)
    const sortId = (sorts.find(sort => sort.tid === 'recommend') ?? sorts.find(sort => sort.tid === 'hot') ?? sorts[0]).id
    const request = action === 'changing' && next.current ? next.current : createRecommendations(async page => {
      if (current !== revision.current) throw new Error('Playlist filter changed')
      return getList(source, tagId, sortId, page, action === 'refreshing')
    }, featured)
    void request().then(result => {
      if (current !== revision.current) return
      next.current = request
      if (action === 'changing') {
        opacity.setValue(0.25)
        Animated.timing(opacity, { toValue: 1, duration: 210, useNativeDriver: true }).start()
      }
      setBatch(result)
      setStatus('idle')
    }).catch(() => {
      if (current !== revision.current) return
      if (action !== 'loading') toast(t('playlist_load_failed'))
      setStatus('error')
    }).finally(() => { if (current === revision.current) busy.current = false })
  }, [source, tagId, opacity, t, featured])

  // Keep the filter buttons mounted when quickly switching tags. Only the latest
  // request may populate the cards or release the loading lock.
  useLayoutEffect(() => {
    const current = revision.current
    next.current = undefined
    busy.current = false
    setBatch(undefined)
    setStatus('loading')
    return () => { revision.current = current + 1 }
  }, [source, tagId])

  // Each platform only permits one active playlist request. Leave the hidden home
  // grid idle while switching platforms in the category browser.
  useEffect(() => {
    if (visible && !next.current) load('loading')
  }, [load, visible])

  const content = batch
    ? !!batch.cards.length && <>
        <View style={styles.section}>
          <Text size={16} color={colors.text} style={styles.heading}>{title ?? t('playlist_recommended')}</Text>
          {batch.canChange && <Pressable accessibilityRole="button" accessibilityLabel={t('playlist_change')}
            disabled={status === 'changing' || status === 'refreshing'} onPress={() => { load('changing') }} style={styles.change}>
            {status === 'changing'
              ? <ActivityIndicator size="small" color={colors.blue} />
              : <Icon name="available_updates" size={17} color={colors.blue} />}
            <Text size={12} color={colors.blue} style={styles.strong}>{t('playlist_change')}</Text>
          </Pressable>}
        </View>
        <Animated.View style={[styles.cards, { opacity }]}>
          {batch.cards.map((item, index) => <ListItem item={item} index={index} key={item.id}
            showSource={false} onPress={openDetail} />)}
        </Animated.View>
      </>
    : status === 'error'
      ? <Pressable accessibilityRole="button" style={styles.message} onPress={() => { load('loading') }}>
          <Text size={14} color={colors.blue}>{t('list_error')}</Text>
        </Pressable>
      : <ActivityIndicator style={styles.message} color={colors.blue} />

  const refresh = () => { load('refreshing') }
  if (onMore) {
    return <DiscoveryScroll visible={visible} onMore={onMore} refreshing={status === 'refreshing'} onRefresh={refresh}
      hero={batch?.hero && <FeaturedPlaylist item={batch.hero} />}>
      {content}
    </DiscoveryScroll>
  }

  return <ScrollView style={styles.list} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}
    refreshControl={<RefreshControl refreshing={status === 'refreshing'} colors={[colors.blue]} onRefresh={refresh} />}>
    {children}
    {content}
  </ScrollView>
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 14 },
  message: { alignItems: 'center', paddingVertical: 52 },
  hero: { backgroundColor: '#172D28', borderRadius: 18, overflow: 'hidden' },
  leftShade: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', tintColor: '#041211', opacity: 0.79, transform: [{ scaleX: -1 }] },
  bottomShade: { position: 'absolute', bottom: 0, width: '100%', aspectRatio: 1, tintColor: '#051513', opacity: 0.59, transform: [{ rotate: '90deg' }] },
  body: { minHeight: 155, padding: 16, paddingRight: 68, justifyContent: 'flex-end', gap: 4 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  badgeText: { fontWeight: '600', letterSpacing: 1 },
  heroName: { fontWeight: '700' },
  play: { position: 'absolute', bottom: 16, right: 16, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 9, marginBottom: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  heading: { fontWeight: '700', flexShrink: 1 },
  strong: { fontWeight: '600' },
  change: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingLeft: 8 },
  cards: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, rowGap: 14 },
})
