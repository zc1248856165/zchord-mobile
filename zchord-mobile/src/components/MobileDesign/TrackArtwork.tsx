import { useEffect, useState } from 'react'
import { cachedArtwork, getLocalArtwork } from '@/core/music/localArtwork'
import { Artwork } from './index'

interface Props {
  track: LX.Music.MusicInfo
  size: number
  icon?: string
}

function LocalArtwork({ track, ...props }: Omit<Props, 'track'> & { track: LX.Music.MusicInfoLocal }) {
  const [cover, setCover] = useState(() => cachedArtwork(track))
  useEffect(() => {
    let active = true
    void getLocalArtwork(track).then(url => { if (active) setCover(url) })
    return () => { active = false }
  }, [track])
  return <Artwork {...props} url={cover} />
}

export default function TrackArtwork({ track, ...props }: Props) {
  return track.source === 'local'
    ? <LocalArtwork key={track.id} track={track} {...props} />
    : <Artwork {...props} url={track.meta.picUrl} />
}
