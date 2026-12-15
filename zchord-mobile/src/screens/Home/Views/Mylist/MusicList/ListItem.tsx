import { memo } from 'react'
import TrackRow from '@/components/MobileDesign/TrackRow'
import { LIST_ITEM_HEIGHT } from '@/config/constant'
import { type RowInfo } from '@/utils/tools'
import { useAssertApiSupport } from '@/store/common/hook'
import { scaleSizeH } from '@/utils/pixelRatio'
import { useI18n } from '@/lang'

export const ITEM_HEIGHT = scaleSizeH(LIST_ITEM_HEIGHT)

export default memo(({ item, index, activeIndex, onPress, onShowMenu, selecting, checked, rowInfo, showSource, isShowAlbumName, isShowInterval }: {
  item: LX.Music.MusicInfo
  index: number
  activeIndex: number
  onPress: (item: LX.Music.MusicInfo, index: number) => void
  onShowMenu: (item: LX.Music.MusicInfo, index: number) => void
  selecting: boolean
  checked: boolean
  rowInfo: RowInfo
  showSource: boolean
  isShowAlbumName: boolean
  isShowInterval: boolean
}) => {
  const t = useI18n()
  const supported = useAssertApiSupport(item.source)
  const source = item.source === 'catalog' ? item.meta.catalogName ?? t('source_catalog_published') : item.source.toUpperCase()
  return <TrackRow track={item} width={rowInfo.rowWidth} height={ITEM_HEIGHT}
    detail={[item.singer, isShowAlbumName && item.meta.albumName, showSource && source].filter(Boolean).join(' · ')}
    interval={isShowInterval ? item.interval : null} selecting={selecting} checked={checked} active={activeIndex === index}
    dimmed={!supported} onPress={() => { onPress(item, index) }}
    onMore={() => { if (global.lx.homePagerIdle) onShowMenu(item, index) }} />
})
