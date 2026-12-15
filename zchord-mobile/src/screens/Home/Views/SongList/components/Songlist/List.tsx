import { useRef, useState, useMemo, forwardRef, useImperativeHandle } from 'react'
import { FlatList, View, RefreshControl, TouchableOpacity, StyleSheet, type FlatListProps } from 'react-native'

import { SectionLabel, useMobileColors } from '@/components/MobileDesign'
import { PlayButtonIcon } from '@/components/common/Icon'
import Image from '@/components/common/Image'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import ListItem from './ListItem'
// import { navigations } from '@/navigation'
import { type ListInfoItem } from '@/store/songlist/state'
import { useLayout } from '@/utils/hooks'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { createStyle, toast } from '@/utils/tools'
import { handlePlay } from '@/screens/SonglistDetail/listAction'
import Text from '@/components/common/Text'

type FlatListType = FlatListProps<ListInfoItem>

export interface ListProps {
  onRefresh: () => void
  onLoadMore: () => void
  onOpenDetail: (item: ListInfoItem, index: number) => void
  featured?: boolean
}
export type Status = 'loading' | 'refreshing' | 'end' | 'error' | 'idle'

export interface ListType {
  setList: (list: ListInfoItem[], showSource?: boolean) => void
  setStatus: (val: Status) => void
}

export default forwardRef<ListType, ListProps>(({ onRefresh, onLoadMore, onOpenDetail, featured }, ref) => {
  const flatListRef = useRef<FlatList>(null)
  const [currentList, setList] = useState<ListInfoItem[]>([])
  const [showSource, setShowSource] = useState(false)
  const [status, setStatus] = useState<Status>('idle')
  const { onLayout, width } = useLayout()
  const theme = useTheme()
  const colors = useMobileColors()
  const t = useI18n()
  const hero = featured ? currentList[0] : undefined
  // console.log('render songlist')

  useImperativeHandle(ref, () => ({
    setList(list, showSource = false) {
      // rawListRef.current = list
      setList(list)
      setShowSource(showSource)
    },
    setStatus(val) {
      setStatus(val)
    },
  }))

  const handleLoadMore = () => {
    if (status != 'idle') return
    onLoadMore()
  }

  const renderItem: FlatListType['renderItem'] = ({ item, index }) => (
    <ListItem
      item={item}
      index={hero ? index + 1 : index}
      width={rowInfo.width}
      showSource={showSource}
      onPress={onOpenDetail}
    />
  )
  const getkey: FlatListType['keyExtractor'] = item => item.id
  // const getItemLayout: FlatListType['getItemLayout'] = (data, index) => {
  //   return { length: ITEM_HEIGHT, offset: ITEM_HEIGHT * index, index }
  // }
  const refreshControl = useMemo(() => (
    <RefreshControl
      colors={[theme['c-primary']]}
      // progressBackgroundColor={theme.primary}
      refreshing={status == 'refreshing'}
      onRefresh={onRefresh} />
  ), [status, onRefresh, theme])
  const footerComponent = useMemo(() => {
    let label: FooterLabel
    switch (status) {
      case 'refreshing': return null
      case 'loading':
        label = 'list_loading'
        break
      case 'end':
        label = 'list_end'
        break
      case 'error':
        label = 'list_error'
        break
      case 'idle':
        label = null
        break
    }
    return (
      <View style={{ width: '100%' }}>
        <Footer label={label} onLoadMore={onLoadMore} />
      </View>
    )
  }, [onLoadMore, status])


  // const itemWidth = useMemo(() => {
  //   let itemWidth = Math.max(Math.trunc(width * 0.125), MAX_WIDTH)
  //   // if (itemWidth < )
  // }, [width])
  // const computedItemWidth = useMemo(() => {
  //   let w = width - GAP
  //   let n = width / (MIN_WIDTH + GAP)
  //   if (n > 10) n = 10
  //   return Math.floor(w / n)
  // }, [width])
  // console.log(Math.trunc(width * 0.125), itemWidth)
  // console.log(itemWidth, MIN_WIDTH, GAP, width)
  const rowInfo = useMemo(() => {
    const num = Math.max(2, Math.min(7, Math.floor(width / 172)))
    return { num, width: Math.max(0, (width - 32) / num) }
  }, [width])
  const list = hero ? currentList.slice(1) : currentList
  const header = hero && <View style={styles.featured}>
    <View style={[styles.hero, { backgroundColor: colors.selected }]}>
      {!!hero.img && <Image
        url={hero.img} style={StyleSheet.absoluteFillObject}
        nativeID={`${NAV_SHEAR_NATIVE_IDS.songlistDetail_pic}_from_${hero.id}`} />}
      <View style={styles.heroShade} />
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={hero.name} activeOpacity={0.85}
        onPress={() => { onOpenDetail(hero, 0) }} style={styles.heroBody}>
        <Text size={11} color="#A4EEDB">{t('mobile_featured_playlist')}</Text>
        <Text size={23} style={styles.heroTitle} color="#FFFFFF" numberOfLines={2}>{hero.name}</Text>
        {!!hero.author && <Text size={11} color="#E0EBFF" numberOfLines={1}>{hero.author}</Text>}
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('play_all')}
        onPress={() => { void handlePlay(hero.id, hero.source).catch(() => { toast(t('list_error')) }) }}
        style={[styles.heroArrow, { backgroundColor: colors.accent }]}>
        <PlayButtonIcon size={17} color={colors.accentInk} />
      </TouchableOpacity>
    </View>
    {!!list.length && <SectionLabel title={t('mobile_more_playlists')} />}
  </View>

  return (
    <View style={styles.container} onLayout={onLayout}>
      {
        width == 0
          ? null
          : (
              <FlatList
                key={String(rowInfo.num)}
                ref={flatListRef}
                style={styles.list}
                columnWrapperStyle={styles.columns}
                numColumns={rowInfo.num}
                data={list}
                maxToRenderPerBatch={4}
                // updateCellsBatchingPeriod={80}
                windowSize={8}
                removeClippedSubviews={true}
                // initialNumToRender={12}
                renderItem={renderItem}
                keyExtractor={getkey}
                // getItemLayout={getItemLayout}
                // onRefresh={onRefresh}
                // refreshing={refreshing}
                onEndReachedThreshold={0.6}
                onEndReached={handleLoadMore}
                refreshControl={refreshControl}
                ListHeaderComponent={header}
                ListFooterComponent={footerComponent}
              />
            )
      }
    </View>
  )
})

type FooterLabel = 'list_loading' | 'list_end' | 'list_error' | null
const Footer = ({ label, onLoadMore }: {
  label: FooterLabel
  onLoadMore: () => void
}) => {
  const theme = useTheme()
  const t = useI18n()
  const handlePress = () => {
    if (label != 'list_error') return
    onLoadMore()
  }
  return (
    label
      ? (
          <View>
            <Text onPress={handlePress} style={styles.footer} color={theme['c-font-label']}>{t(label)}</Text>
          </View>
        )
      : null
  )
}


const styles = createStyle({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  list: {
    flex: 1,
    paddingHorizontal: 11,
  },
  columns: { paddingHorizontal: 5 },
  featured: { paddingHorizontal: 5, gap: 10, marginBottom: 5 },
  hero: { minHeight: 146, borderRadius: 16, overflow: 'hidden', flexDirection: 'row', alignItems: 'flex-end', padding: 14, gap: 8 },
  heroShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(5, 13, 25, 0.49)' },
  heroBody: { flex: 1, gap: 3 },
  heroTitle: { fontWeight: '800' },
  heroArrow: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  footer: {
    textAlign: 'center',
    padding: 10,
  },
})
