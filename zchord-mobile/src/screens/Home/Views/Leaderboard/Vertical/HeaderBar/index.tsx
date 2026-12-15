import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import SourceSelector, { type SourceSelectorType } from './SourceSelector'
import Text from '@/components/common/Text'
import { PlayButtonIcon } from '@/components/common/Icon'
import { Artwork, MobileButton, useMobileColors } from '@/components/MobileDesign'
import { useI18n } from '@/lang'
import { type BoardItem } from '@/store/leaderboard/state'
import { useSettingValue } from '@/store/setting/hook'

// eslint-disable-next-line @typescript-eslint/no-var-requires
const chartCover: number = require('@/resources/images/mobile/chart-cover.jpg')

export interface HeaderBarProps {
  onShowBound: () => void
  onSourceChange: (source: LX.OnlineSource) => void
  onSelectBound: (id: string) => void
  onPlayBound: (id: string) => void
}

export interface HeaderBarType {
  setBound: (source: LX.OnlineSource, id: string, name: string, boards?: BoardItem[]) => void
}

export default forwardRef<HeaderBarType, HeaderBarProps>(({ onShowBound, onSourceChange, onSelectBound, onPlayBound }, ref) => {
  const sourceSelectorRef = useRef<SourceSelectorType>(null)
  const [active, setActive] = useState<{ source: LX.OnlineSource, id: string, name: string }>()
  const [choices, setChoices] = useState<BoardItem[]>([])
  const colors = useMobileColors()
  const t = useI18n()
  const nameType = useSettingValue('common.sourceNameType')

  useImperativeHandle(ref, () => ({
    setBound(source, id, name, boards) {
      sourceSelectorRef.current?.setSource(source)
      setActive({ source, id, name })
      if (boards) setChoices(boards.slice(0, 3))
    },
  }), [])

  return <View style={styles.header}>
    <View style={styles.filters}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.flex}>
        {choices.map(board => <MobileButton key={board.id} label={board.name} selected={board.id === active?.id}
          onPress={() => { onSelectBound(board.id) }} />)}
      </ScrollView>
      <SourceSelector ref={sourceSelectorRef} onSourceChange={onSourceChange} />
    </View>
    {active?.id && <View style={[styles.hero, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      <TouchableOpacity style={styles.heroMain} accessibilityRole="button" accessibilityLabel={t('mobile_all_charts')}
        onPress={onShowBound} activeOpacity={0.75}>
        <Artwork url={chartCover} size={62} />
        <View style={styles.flex}>
          <Text size={11} color={colors.muted}>{t(`source_${nameType}_${active.source}`)}</Text>
          <Text size={18} style={styles.title} numberOfLines={1} color={colors.text}>{active.name}</Text>
          <Text size={11} color={colors.blue}>{t('mobile_all_charts')}</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.play, { backgroundColor: colors.accent }]} accessibilityRole="button"
        accessibilityLabel={t('mobile_play_chart')} onPress={() => { onPlayBound(active.id) }}>
        <PlayButtonIcon size={17} color={colors.accentInk} />
      </TouchableOpacity>
    </View>}
  </View>
})

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, gap: 8, marginTop: 4, marginBottom: 4 },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chips: { gap: 5, paddingRight: 3, alignItems: 'center' },
  flex: { flex: 1, minWidth: 0 },
  hero: { borderRadius: 15, borderWidth: StyleSheet.hairlineWidth, padding: 10, gap: 8, flexDirection: 'row', alignItems: 'center' },
  heroMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontWeight: '800', marginVertical: 3 },
  play: { width: 42, height: 42, borderRadius: 21, justifyContent: 'center', alignItems: 'center' },
})
