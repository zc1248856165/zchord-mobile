import { useRef, useState, type ReactNode } from 'react'
import { Animated, RefreshControl, ScrollView, StyleSheet, View, type GestureResponderEvent } from 'react-native'
import { useMobileColors } from '@/components/MobileDesign'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'

const OPEN_DISTANCE = 52
const PULL_SPACE = 76

interface Props {
  hero: ReactNode
  children: ReactNode
  visible: boolean
  refreshing: boolean
  onRefresh: () => void
  onMore: () => void
}

export default function DiscoveryScroll({ hero, children, visible, refreshing, onRefresh, onMore }: Props) {
  const t = useI18n()
  const colors = useMobileColors()
  const scroll = useRef<ScrollView>(null)
  const start = useRef<{ x: number, y: number, hero: boolean } | null>(null)
  const progress = useRef(new Animated.Value(0)).current
  const [armed, setArmed] = useState(false)
  const [height, setHeight] = useState(0)
  const [contentHeight, setContentHeight] = useState(0)
  const bottom = Math.max(0, contentHeight - height)
  const scrollable = height > 0 && bottom > 1

  const showPull = (distance: number) => {
    const amount = Math.min(1, Math.max(0, distance / OPEN_DISTANCE))
    progress.setValue(amount)
    setArmed(amount === 1)
  }
  const reset = () => {
    start.current = null
    showPull(0)
  }

  // When the grid fits on screen, there are no native scroll events to track.
  // A pull from the cover refreshes. Swiping the recommendations reveals more.
  const begin = ({ nativeEvent: e }: GestureResponderEvent) => {
    start.current = visible && !refreshing && e.touches.length === 1 ? { x: e.pageX, y: e.pageY, hero: false } : null
    return false
  }
  const distance = ({ nativeEvent: e }: GestureResponderEvent) => {
    if (e.touches.length > 1) start.current = null
    const origin = start.current
    if (!origin) return 0
    const dy = e.pageY - origin.y
    return Math.abs(dy) > Math.abs(e.pageX - origin.x) * 1.5 ? dy : 0
  }
  const move = (event: GestureResponderEvent) => {
    const dy = distance(event)
    showPull(start.current?.hero && dy > 0 ? 0 : Math.abs(dy))
  }
  const release = (event: GestureResponderEvent) => {
    const dy = distance(event)
    const refresh = start.current?.hero && dy > 0
    reset()
    if (visible && !refreshing && Math.abs(dy) >= OPEN_DISTANCE) {
      if (refresh) onRefresh()
      else onMore()
    }
  }
  const swipe = {
    onStartShouldSetResponderCapture: begin,
    onMoveShouldSetResponderCapture: (event: GestureResponderEvent) => Math.abs(distance(event)) > 10,
    onResponderGrant: move,
    onResponderMove: move,
    onResponderRelease: release,
    onResponderTerminate: reset,
  }

  // On smaller screens count only the drag beyond the last card. A fling
  // may reveal the hint, but its momentum must never navigate on its own.
  const settle = (y: number, released: boolean) => {
    if (!scrollable) return
    const extra = y - bottom
    if (extra > 0) scroll.current?.scrollTo({ y: bottom, animated: !released || extra < OPEN_DISTANCE })
    reset()
    if (visible && !refreshing && released && extra >= OPEN_DISTANCE) onMore()
  }

  return <View style={styles.page} {...(!scrollable && swipe)}>
    <ScrollView ref={scroll} style={styles.page} scrollEnabled={scrollable} showsVerticalScrollIndicator={false}
      onLayout={event => { setHeight(event.nativeEvent.layout.height) }}
      refreshControl={<RefreshControl enabled={scrollable} refreshing={refreshing} colors={[colors.blue]} onRefresh={onRefresh} />}
      onScroll={event => { if (scrollable) showPull(event.nativeEvent.contentOffset.y - bottom) }}
      scrollEventThrottle={16}
      onScrollEndDrag={event => { settle(event.nativeEvent.contentOffset.y, true) }}
      onMomentumScrollEnd={event => { settle(event.nativeEvent.contentOffset.y, false) }}>
      <View style={styles.content} onLayout={event => { setContentHeight(event.nativeEvent.layout.height) }}>
        <View onTouchStart={() => { if (start.current) start.current.hero = true }}>{hero}</View>
        {children}
      </View>
      {scrollable && <View style={{ height: PULL_SPACE }} />}
    </ScrollView>
    <View {...(scrollable && swipe)} accessible accessibilityRole="button" accessibilityLabel={t('mobile_more_playlists')}
      accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={event => { if (event.nativeEvent.actionName === 'activate') onMore() }}
      style={styles.hint}>
      <Text size={12} color={armed ? colors.blue : colors.muted}>{t(armed ? 'playlist_release_more' : 'playlist_swipe_more')}</Text>
      <Animated.View style={{ transform: [{ rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['90deg', '270deg'] }) }] }}>
        <Icon name="chevron-right" size={13} color={colors.blue} />
      </Animated.View>
    </View>
  </View>
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 6 },
  hint: { minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 4, paddingBottom: 6 },
})
