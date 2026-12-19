import { useContext, useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Text from '@/components/common/Text'
import { useMobileColors } from '@/components/MobileDesign'
import { useProgress } from '@/store/player/hook'
import { useI18n } from '@/lang'
import { formatPlayTime2 } from '@/utils/common'
import { gestureAxis, type TouchOrigin } from './gesture'
import { CancelHomeSwipe } from '../../HomeSwipe'

// Decorative bars are stable for each song. The played portion uses the actual
// audio position, including seeks from the system media controls.
function bars(id: string) {
  let seed = 85
  for (const char of id) seed = (seed * 31 + char.charCodeAt(0)) >>> 0
  return Array.from({ length: 72 }, (_, i) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return 3 + Math.round((seed / 4294967296) * (8 + 7 * Math.abs(Math.sin(i / 7))))
  })
}

export default function Wave({ id, interval, active }: { id: string, interval?: string | null, active: boolean }) {
  const colors = useMobileColors()
  const t = useI18n()
  const cancelSwipe = useContext(CancelHomeSwipe)
  const width = useRef(0)
  const start = useRef<TouchOrigin | null>(null)
  const [drag, setDrag] = useState<number>()
  const { maxPlayTime, nowPlayTime } = useProgress(active)
  const seekable = maxPlayTime > 0
  const heights = useMemo(() => bars(id), [id])
  const progress = drag ?? (seekable ? nowPlayTime / maxPlayTime : 0)
  const move = (x: number) => Math.max(0, Math.min(1, x / (width.current || 1)))
  const seek = (fraction: number) => {
    if (seekable) global.app_event.setProgress(fraction * maxPlayTime)
    setDrag(undefined)
  }
  const elapsed = formatPlayTime2(seekable ? progress * maxPlayTime : 0)
  return <View>
    <View style={styles.wave} accessible accessibilityRole="adjustable" accessibilityLabel={t('heart_progress')}
      accessibilityValue={{ text: elapsed }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={e => {
        if (seekable) seek(Math.max(0, Math.min(1, progress + (e.nativeEvent.actionName === 'increment' ? 10 : -10) / maxPlayTime)))
      }}
      onLayout={e => { width.current = e.nativeEvent.layout.width }}
      onTouchStart={({ nativeEvent: point }) => {
        cancelSwipe?.()
        start.current = point.touches.length === 1 ? point : null
      }}
      onMoveShouldSetResponder={({ nativeEvent: point }) => seekable && !!start.current &&
        point.touches.length === 1 && gestureAxis(start.current, point) === 'horizontal'}
      onResponderTerminationRequest={() => false}
      onResponderGrant={e => { setDrag(move(e.nativeEvent.locationX)) }}
      onResponderMove={e => { setDrag(move(e.nativeEvent.locationX)) }}
      onResponderTerminate={() => { setDrag(undefined) }}
      onResponderRelease={e => {
        if (start.current) seek(move(e.nativeEvent.locationX))
        else setDrag(undefined)
      }}>
      {heights.map((height, index) => {
        const done = index / heights.length < progress
        const end = 'accentEnd' in colors ? colors.accentEnd : colors.info
        return <View pointerEvents="none" key={index} style={[styles.bar, {
          height,
          opacity: done ? 1 : 0.35,
          backgroundColor: done ? index < heights.length * progress * 0.7 ? colors.accent : end : colors.weak,
        }]} />
      })}
    </View>
    <View style={styles.row}>
      <Text size={11} color={colors.blue} style={styles.clock}>{elapsed}</Text>
      <Text size={11} color={colors.muted} style={styles.clock}>{seekable ? formatPlayTime2(maxPlayTime) : interval ?? '00:00'}</Text>
    </View>
  </View>
}

const styles = StyleSheet.create({
  wave: { height: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bar: { width: '0.84%', borderRadius: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  clock: { fontVariant: ['tabular-nums'], fontWeight: '500' },
})
