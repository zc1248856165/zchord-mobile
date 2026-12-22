import { useState } from 'react'
import { FlatList, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import Modal from '@/components/common/AppModal'
import Slider from '@react-native-community/slider'
import { DEFAULT_DISCOVER_RELATED, DEFAULT_RECOMMEND_PERCENT, DISCOVER_OUTSIDE_PERCENT, RECOMMEND_STEP, recommendPercent } from '@/config/heart'
import { updateSetting } from '@/core/common'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useMobileColors } from '@/components/MobileDesign'
import TrackArtwork from '@/components/MobileDesign/TrackArtwork'
import { useI18n } from '@/lang'
import type useHeart from './useHeart'

function MixRatio({ value, discover }: { value: number, discover: boolean }) {
  const t = useI18n()
  const colors = useMobileColors()
  const [preview, setPreview] = useState<number | null>(null)
  const percent = preview ?? value
  const limit = discover ? DISCOVER_OUTSIDE_PERCENT : 100
  const initial = discover ? DEFAULT_DISCOVER_RELATED : DEFAULT_RECOMMEND_PERCENT
  const left = t(discover ? 'heart_related' : 'heart_recommended')
  const right = t(discover ? 'heart_hot' : 'heart_library')
  const save = (next: number) => {
    setPreview(null)
    if (next === value) return
    updateSetting(discover ? { 'player.discoverRelatedPercent': next } : { 'player.heartRecommendationPercent': next })
  }

  return <View style={[styles.ratio, { borderTopColor: colors.line }]}>
    <View style={styles.row}>
      <Text size={14} style={styles.bold} color={colors.blue}>{left} {percent}%</Text>
      <Text size={14} style={styles.bold} color={colors.info}>{right} {limit - percent}%</Text>
    </View>
    <Slider style={styles.slider} minimumValue={0} maximumValue={limit} step={RECOMMEND_STEP} value={value}
      accessibilityLabel={left + ' / ' + right}
      accessibilityValue={{ min: 0, max: limit, now: percent, text: percent + '% / ' + (limit - percent) + '%' }}
      minimumTrackTintColor={colors.blue} maximumTrackTintColor={colors.info} thumbTintColor={colors.text}
      onValueChange={next => { setPreview(recommendPercent(next)) }}
      onSlidingComplete={next => { save(recommendPercent(next)) }} />
    <View style={styles.row}>
      <Text size={12} color={colors.muted} style={styles.summary}>
        {discover ? t('heart_discover_hint', { related: percent / 10, hot: (limit - percent) / 10 }) : t('heart_mix_hint', { count: percent / 10 })}
      </Text>
      <Pressable accessibilityRole="button" hitSlop={8} disabled={value === initial}
        onPress={() => { save(initial) }}>
        <Text size={12} color={value === initial ? colors.muted : colors.blue}>{t('heart_reset')}</Text>
      </Pressable>
    </View>
  </View>
}

export default function Sheets({ type, heart, close }: {
  type: 'mode' | 'queue'
  heart: ReturnType<typeof useHeart>
  close: () => void
}) {
  const t = useI18n()
  const colors = useMobileColors()
  const { height } = useWindowDimensions()
  const index = heart.songs.findIndex(song => song.id === heart.track?.id)
  const title = type === 'queue' ? t('heart_queue') + ' · ' + heart.songs.length : t('heart_modes')
  return <Modal transparent animationType="slide" onRequestClose={close}>
    <View style={styles.mask}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityLabel={t('back')} onPress={close} />
      <View style={[styles.sheet, { backgroundColor: colors.panel, maxHeight: height * 0.72 }]}>
        <View style={[styles.handle, { backgroundColor: colors.weak }]} />
        <View style={styles.header}>
          <Text size={19} style={styles.bold}>{title}</Text>
          <Pressable hitSlop={12} accessibilityRole="button" accessibilityLabel={t('back')} onPress={close}>
            <Icon name="close" size={17} color={colors.muted} />
          </Pressable>
        </View>
        {type === 'mode' ? <ScrollView style={styles.options} showsVerticalScrollIndicator={false}>
          {(['heart', 'discover'] as const).map(mode => {
            const active = heart.mode === mode
            const tint = active ? colors.blue : colors.text
            return <View key={mode} style={[styles.card, { backgroundColor: active ? colors.selected : colors.elevated }]}>
              <Pressable accessibilityRole="radio" accessibilityState={{ checked: active }} style={styles.mode}
                onPress={() => { heart.choose(mode); close() }}>
                <Icon name={mode === 'heart' ? 'pulse' : 'list-random'} size={24} color={tint} />
                <View style={styles.info}>
                  <Text color={tint} size={16} style={styles.bold}>{t(mode === 'heart' ? 'heart_mode' : 'heart_discover')}</Text>
                  <Text color={colors.muted} size={12}>{t(mode === 'heart' ? 'heart_mode_tip' : 'heart_discover_tip')}</Text>
                </View>
                {active && <Text size={19} color={tint}>✓</Text>}
              </Pressable>
              <MixRatio discover={mode === 'discover'} value={mode === 'discover' ? heart.discovery : heart.percent} />
            </View>
          })}
        </ScrollView> : <FlatList data={heart.songs} keyExtractor={item => item.id}
          initialScrollIndex={Math.max(0, index - 1)}
          getItemLayout={(_, i) => ({ length: 64, offset: 64 * i, index: i })}
          renderItem={({ item, index: position }) => {
            const active = position === index
            return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }}
              style={[styles.song, active && { backgroundColor: colors.selected }]}
              onPress={() => { heart.select(position); close() }}>
              <TrackArtwork track={item} size={42} />
              <View style={styles.info}>
                <Text numberOfLines={1} size={15} color={active ? colors.blue : colors.text} style={styles.bold}>{item.name}</Text>
                <Text numberOfLines={1} size={12} color={colors.muted}>{item.singer}</Text>
              </View>
              {active && <Icon name={heart.playing ? 'pause' : 'play'} color={colors.blue} size={14} />}
            </Pressable>
          }} />}
      </View>
    </View>
  </Modal>
}

const styles = StyleSheet.create({
  mask: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0008' },
  sheet: { paddingHorizontal: 16, paddingBottom: 26, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  handle: { width: 36, borderRadius: 3, height: 4, alignSelf: 'center', marginTop: 10, opacity: 0.6 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, height: 54 },
  options: { flexGrow: 0 },
  card: { borderRadius: 16, marginBottom: 10 },
  mode: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 17 },
  ratio: { marginHorizontal: 17, paddingVertical: 15, borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  slider: { height: 44, marginHorizontal: -12 },
  summary: { flexShrink: 1 },
  info: { flex: 1, gap: 4 },
  song: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, borderRadius: 12, gap: 12 },
  bold: { fontWeight: '700' },
})
