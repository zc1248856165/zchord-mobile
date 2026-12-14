import { useState } from 'react'
import { useI18n } from '@/lang'
import { downloadQualities, qualityLabel } from '@/core/downloadQuality'
import { downloadTracks } from '@/core/trackDownload'
import { isTrackDownloaded } from '@/core/trackDownloadRecords'
import { toast } from '@/utils/tools'
import TrackActionSheet from './ActionSheet'

export function useDownloadChoice() {
  const [track, setTrack] = useState<LX.Music.MusicInfo>()
  const t = useI18n()
  const open = (music: LX.Music.MusicInfo) => {
    if (isTrackDownloaded(music)) {
      toast(t('track_download_already'))
      return
    }
    setTrack(music)
  }
  const qualities = track ? downloadQualities(track) : []
  const options = qualities.length ? qualities : [undefined]
  const dialog = <TrackActionSheet visible={track != null}
    title={t('download_quality_choose')}
    menus={options.map(quality => ({ action: quality ?? 'original', label: qualityLabel(quality, t) }))}
    onClose={() => { setTrack(undefined) }}
    onPress={({ action }) => {
      if (track) void downloadTracks([track], { quality: options.find(quality => quality === action) })
    }} />
  return { chooseDownload: open, qualityDialog: dialog }
}
