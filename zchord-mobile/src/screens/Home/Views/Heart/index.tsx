import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Animated, Image, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native'
import { Icon, PlayButtonIcon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { MobileButton, useMobileColors } from '@/components/MobileDesign'
import ThemeGradient from '@/components/MobileDesign/ThemeGradient'
import PlaybackBadges from '@/components/player/PlaybackBadges'
import { useI18n } from '@/lang'
import { useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { getPicPath } from '@/core/music'
import { useNavActiveId } from '@/store/common/hook'
import commonState from '@/store/common/state'
import { usePlayerMusicInfo, useStatusText } from '@/store/player/hook'
import { navigations } from '@/navigation'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import type { Song } from '@/core/player/heartQueue'
import useHeart from './useHeart'
import { gestureAxis, swipeStep, type TouchOrigin } from './gesture'
import Wave from './Wave'
import Sheets from './Sheets'

function Lyrics({ ready }: { ready: boolean }) {
  const t = useI18n()
  const colors = useMobileColors()
  const lines = useLrcSet()
  const { line } = useLrcPlay()
  const index = Math.max(0, line)
  return <View style={styles.lyrics}>
    {ready && lines.length ? [-2, -1, 0, 1, 2].map(offset => (
      <Text key={offset} numberOfLines={offset ? 1 : 2} size={offset ? 13 : 17}
        style={{ textAlign: 'center', fontWeight: offset ? '400' : '700', opacity: offset ? 0.7 : 1 }}
        color={offset ? '#FFFFFF' : colors.accent}>
        {lines[index + offset]?.text || ' '}
      </Text>
    )) : <Text color="#FFFFFF">{t('heart_no_lyrics')}</Text>}
  </View>
}

function Poster({ song, url, lyrics, size, show, ready }: {
  song: Song
  url?: string | null
  lyrics: boolean
  size: number
  show: () => void
  ready: boolean
}) {
  const t = useI18n()
  const colors = useMobileColors()
  const [resolved, setResolved] = useState('')
  const [failed, setFailed] = useState('')
  const sources = song.source === 'local' ? [resolved, url, song.meta.picUrl] : [url, song.meta.picUrl, resolved]
  const pic = sources.find(uri => uri?.trim() && uri !== failed)
  useEffect(() => {
    if (song.source !== 'local' && [url, song.meta.picUrl].some(uri => uri?.trim())) return
    let active = true
    void getPicPath({ musicInfo: song }).then(uri => { if (active) setResolved(uri) }).catch(() => {})
    return () => { active = false }
  }, [song, url])
  return <Pressable accessibilityRole="button" accessibilityLabel={t('heart_lyrics')} onPress={show}
    style={[styles.cover, { width: size, height: size, backgroundColor: colors.selected }]}>
    {pic
      ? <Image source={{ uri: pic.startsWith('/') ? 'file://' + pic : pic }} style={StyleSheet.absoluteFill}
          onError={() => { setFailed(pic) }} resizeMode="cover" />
      : <Image source={require('@/resources/images/zchord.png')} style={styles.logo} resizeMode="contain" />}
    {lyrics && <Lyrics ready={ready} />}
  </Pressable>
}

function Controls({ heart, open, compact }: { heart: ReturnType<typeof useHeart>, open: () => void, compact: boolean }) {
  const colors = useMobileColors()
  const t = useI18n()
  const { track, step, playing, select, songs, less } = heart
  const diameter = compact ? 54 : 66
  const toggle = () => { select(songs.findIndex(song => song.id === track.id)) }
  return <View style={styles.controls}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('heart_less')} onPress={less} style={styles.icon}>
      <View style={[styles.minus, { borderColor: colors.muted }]}>
        <View style={{ width: 9, height: 1.7, borderRadius: 1, backgroundColor: colors.muted }} />
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t('player_previous')} onPress={() => { step(-1) }} style={styles.icon}>
      <Icon name="prevMusic" rawSize={23} color={colors.text} />
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t(playing ? 'mobile_pause' : 'play')} onPress={toggle}
      style={({ pressed }) => [styles.center, { width: diameter, height: diameter, borderRadius: diameter / 2, backgroundColor: colors.accent, opacity: pressed ? 0.76 : 1 }]}>
      <ThemeGradient variant="button" radius={diameter / 2} />
      <PlayButtonIcon rawSize={24} color={colors.accentInk} playing={playing} />
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t('player_next')} onPress={() => { step(1) }} style={styles.icon}>
      <Icon name="nextMusic" rawSize={23} color={colors.text} />
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t('heart_queue')} onPress={open} style={styles.icon}>
      <Icon name="track-list" rawSize={23} color={colors.muted} />
    </Pressable>
  </View>
}

function useSwipe(step: (direction: number) => void) {
  const start = useRef<TouchOrigin | null>(null)
  const shift = useRef(new Animated.Value(0)).current
  const reset = () => {
    start.current = null
    Animated.spring(shift, { toValue: 0, useNativeDriver: true, friction: 9, tension: 140 }).start()
  }
  const move = ({ nativeEvent: point }: GestureResponderEvent) => {
    if (!start.current) return
    if (point.touches.length !== 1) {
      reset()
      return
    }
    shift.setValue(Math.max(-40, Math.min(40, (point.pageY - start.current.pageY) * 0.28)))
  }
  const handlers = {
    // Capture vertical motion across the whole body, including the progress
    // bar. Measure from touch-down, before any child button loses its press.
    onStartShouldSetResponderCapture: ({ nativeEvent: point }: GestureResponderEvent) => {
      start.current = point.touches.length === 1 ? point : null
      return false
    },
    onMoveShouldSetResponderCapture: ({ nativeEvent: point }: GestureResponderEvent) => {
      if (!start.current || point.touches.length !== 1) return false
      const axis = gestureAxis(start.current, point)
      if (axis === 'horizontal') start.current = null
      return axis === 'vertical'
    },
    onResponderGrant: move,
    onResponderMove: move,
    onResponderRelease: ({ nativeEvent: point }: GestureResponderEvent) => {
      const direction = start.current ? swipeStep(start.current, point) : 0
      reset()
      if (direction) step(direction)
    },
    onResponderTerminationRequest: () => false,
    onResponderTerminate: reset,
  }
  return { shift, handlers }
}

export default function Heart() {
  const t = useI18n()
  const colors = useMobileColors()
  const active = useNavActiveId() === 'nav_heart'
  const heart = useHeart()
  const { track, current, mode, liked, reason, loading, retry } = heart
  const info = usePlayerMusicInfo()
  const status = useStatusText()
  const [sheet, setSheet] = useState<'mode' | 'queue' | null>(null)
  const [lyrics, setLyrics] = useState(false)
  const [box, setBox] = useState({ width: 375, height: 630 })
  const { shift, handlers } = useSwipe(heart.step)
  const landscape = box.width > box.height * 1.25
  const compact = box.height < 575
  const inlineHint = box.width >= 480
  const size = Math.max(60, Math.min(landscape ? box.width * 0.4 : box.width - 58,
    box.height - (landscape ? 95 : compact ? 305 : 345), 480))
  const modeName = t(mode === 'heart' ? 'heart_mode' : 'heart_discover')
  useEffect(() => { setLyrics(false) }, [track?.id])
  useBackHandler(useCallback(() => {
    if (!active || !lyrics || commonState.componentIds.playDetail) return false
    setLyrics(false)
    return true
  }, [active, lyrics]))

  const detail = () => {
    const screen = commonState.componentIds.home
    if (current && screen) navigations.pushPlayDetailScreen(screen)
    else heart.select(0)
  }
  const controls = track && <>
    <Wave key={track.id} active={active} id={track.id} interval={track.interval} />
    <Controls heart={heart} compact={compact} open={() => { setSheet('queue') }} />
  </>
  const hint = track && <View style={styles.hint}>
    <Icon name="chevron-left" rawSize={11} color={colors.blue} style={styles.down} />
    <Text size={11} numberOfLines={1} color={colors.muted}>{t('heart_swipe')}</Text>
  </View>
  const meta = track && <View style={styles.meta}>
    <Pressable accessibilityRole="button" onPress={detail} style={styles.track}>
      <View style={styles.reason}>
        {[6, 11, 15, 9, 5].map(h => <View key={h} style={{ height: h, width: 1.7, borderRadius: 1, backgroundColor: colors.blue }} />)}
        <Text numberOfLines={1} color={colors.blue} style={{ marginLeft: 5, flex: 1 }} size={12}>{reason}</Text>
      </View>
      <View style={styles.name}>
        <Text style={styles.song} numberOfLines={1} size={compact ? 22 : 26}>{track.name}</Text>
        {!!info.playbackAudio && <View style={{ maxWidth: '45%' }}><PlaybackBadges qualityOnly /></View>}
      </View>
      <Text color={colors.muted} size={14} numberOfLines={1}>
        {(!heart.playing && status) || [track.singer, track.meta.albumName].filter(Boolean).join(' · ')}
      </Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t(liked ? 'heart_remove' : 'collect')}
      accessibilityState={{ selected: liked }} style={styles.icon} onPress={() => { void heart.favorite() }}>
      {liked ? <Text size={30} color={colors.accent} style={{ includeFontPadding: false }}>♥</Text>
        : <Icon name="love" rawSize={26} color={colors.muted} />}
    </Pressable>
  </View>

  return <View style={styles.page} onLayout={e => { const { width, height } = e.nativeEvent.layout; setBox({ width, height }) }}>
    <View style={styles.header}>
      <View style={styles.brand}>
        <Text accessibilityRole="header" size={25} style={styles.title}>{t('nav_heart')}</Text>
        <Icon name="pulse" rawSize={26} color={colors.blue} />
      </View>
      {inlineHint && hint}
      <Pressable accessibilityRole="button" onPress={() => { setSheet('mode') }} hitSlop={6}
        style={[styles.mode, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        <Text size={13} color={colors.blue} style={styles.bold}>{modeName}</Text>
        <Icon name="chevron-right" rawSize={12} color={colors.blue} style={styles.down} />
      </Pressable>
    </View>
    {!inlineHint && hint}
    {track ? <View {...handlers} style={[styles.body, landscape && styles.landscape]}>
      <Animated.View style={[styles.swipe, { transform: [{ translateY: shift }] }]}>
        <Poster key={track.id} song={track} url={info.pic} size={size} ready={!!info.lrc}
          lyrics={lyrics} show={() => { if (current) setLyrics(!lyrics); else heart.select(0) }} />
        {!landscape && meta}
      </Animated.View>
      <View style={[styles.bottom, landscape && styles.side]}>
        {landscape && meta}
        {controls}
      </View>
    </View> : <View style={styles.empty}>
      <Icon name="pulse" rawSize={64} color={colors.blue} />
      <Text size={18} style={styles.bold}>{loading ? t('loading') : t('heart_no_song')}</Text>
      {loading ? <ActivityIndicator color={colors.blue} /> : <>
        <Text color={colors.muted} size={13}>{t(mode === 'heart' && heart.percent === 0 ? 'heart_empty_library' : 'heart_connect')}</Text>
        <MobileButton tone="primary" label={t('download_retry')} onPress={retry} />
      </>}
    </View>}
    {sheet && <Sheets type={sheet} heart={heart} close={() => { setSheet(null) }} />}
  </View>
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { paddingHorizontal: 18, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontWeight: '800' },
  bold: { fontWeight: '600' },
  mode: { flexDirection: 'row', gap: 9, alignItems: 'center', borderWidth: 1, borderRadius: 22, paddingHorizontal: 15, minHeight: 38 },
  down: { transform: [{ rotate: '90deg' }] },
  body: { flex: 1, paddingHorizontal: 26, paddingBottom: 18 },
  landscape: { paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 26 },
  swipe: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly' },
  cover: { borderRadius: 24, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  logo: { width: '50%', height: '50%' },
  lyrics: { ...StyleSheet.absoluteFillObject, backgroundColor: '#07110FCC', justifyContent: 'center', padding: 18, gap: 13 },
  meta: { flexDirection: 'row', alignItems: 'center', width: '100%', gap: 8 },
  track: { flex: 1, gap: 6, paddingVertical: 6 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 1.5 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  song: { fontWeight: '800', flexShrink: 1 },
  bottom: { justifyContent: 'space-evenly', flexShrink: 0, gap: 16 },
  side: { flex: 1, gap: 8 },
  controls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: -7 },
  center: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  icon: { width: 46, height: 46, justifyContent: 'center', alignItems: 'center' },
  minus: { borderRadius: 12, width: 19, height: 19, borderWidth: 1.7, alignItems: 'center', justifyContent: 'center' },
  hint: { minHeight: 20, flexShrink: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
})
