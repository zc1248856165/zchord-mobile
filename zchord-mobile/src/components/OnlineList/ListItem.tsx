import { memo } from 'react'
import TrackRow from '@/components/MobileDesign/TrackRow'
import { scaleSizeH } from '@/utils/pixelRatio'
import { LIST_ITEM_HEIGHT } from '@/config/constant'
import { type RowInfo } from '@/utils/tools'

export const ITEM_HEIGHT = scaleSizeH(LIST_ITEM_HEIGHT)

export default memo(({ item, index, showSource, onPress, onShowMenu, selecting, checked, ranked, rowInfo, isShowAlbumName, isShowInterval }: {
  item: LX.Music.MusicInfoOnline
  index: number
  showSource?: boolean
  ranked?: boolean
  onPress: (item: LX.Music.MusicInfoOnline, index: number) => void
  onShowMenu: (item: LX.Music.MusicInfoOnline, index: number) => void
  selecting: boolean
  checked: boolean
  rowInfo: RowInfo
  isShowAlbumName: boolean
  isShowInterval: boolean
}) => (
  <TrackRow track={item} width={rowInfo.rowWidth} height={ITEM_HEIGHT}
    detail={[item.singer, isShowAlbumName && item.meta.albumName, showSource && item.source.toUpperCase()].filter(Boolean).join(' · ')}
    interval={isShowInterval ? item.interval : null} rank={ranked ? index + 1 : undefined}
    selecting={selecting} checked={checked}
    onPress={() => { onPress(item, index) }} onMore={() => { onShowMenu(item, index) }} />
))
