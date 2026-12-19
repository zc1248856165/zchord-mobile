import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DISCOVER_OUTSIDE_PERCENT, discoverRelatedPercent, recommendPercent } from '@/config/heart'
import { LIST_IDS } from '@/config/constant'
import { addListMusics, removeListMusics } from '@/core/list'
import { allowed, getLibrary, getChartPicks, radioId, startQueue } from '@/core/player/heart'
import { getPopularPicks, getSimilarPicks } from '@/core/player/heartSuggestions'
import { useHeartHistory } from '@/core/player/heartHistory'
import { buildQueue, libraryIndex, sameArtist, songKey, type Listen, type Candidate, type HeartMode, type Song } from '@/core/player/heartQueue'
import { playNext, playPrev, togglePlay } from '@/core/player/player'
import { readSourcePreferences } from '@/core/sourcePreferences'
import { useI18n } from '@/lang'
import { usePlayMusicInfo, useIsPlay } from '@/store/player/hook'
import { event as dislikeEvents } from '@/store/dislikeList/event'
import { useSettingValue } from '@/store/setting/hook'
import { getListMusicSync } from '@/utils/listManage'
import { toast } from '@/utils/tools'

let activeMode: HeartMode = 'heart'
const skipped = new Set<string>()

export default function useHeart() {
  const t = useI18n()
  const [mode, setMode] = useState(activeMode)
  const [library, setLibrary] = useState<Awaited<ReturnType<typeof getLibrary>>>({ favorites: [], entries: [] })
  const [loaded, setLoaded] = useState(false)
  const [picks, setPicks] = useState<Candidate[]>([])
  const [similar, setSimilar] = useState<Candidate[]>([])
  const [popular, setPopular] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)
  const raw = useSettingValue('common.sourcePreferences')
  const percent = recommendPercent(useSettingValue('player.heartRecommendationPercent'))
  const discovery = discoverRelatedPercent(useSettingValue('player.discoverRelatedPercent'))
  const activePercent = mode === 'heart' ? percent : discovery
  const needsOnline = mode === 'discover' || percent > 0
  const needsSimilar = activePercent > 0
  const needsPopular = mode === 'discover' && discovery < DISCOVER_OUTSIDE_PERCENT
  const location = useSettingValue('list.addMusicLocationType')
  const { musicInfo, listId } = usePlayMusicInfo()
  const current = musicInfo && ('progress' in musicInfo ? musicInfo.metadata.musicInfo : musicInfo)
  const history = useHeartHistory()
  // Only use the previously restored track for the first run, never each quick skip.
  const initial = useRef<Listen[]>(current ? [{ name: current.name, singer: current.singer, source: current.source }] : [])
  const seeds = history.length ? history : initial.current
  const playing = useIsPlay()
  const live = listId === radioId && !!current
  const collecting = useRef(false)

  useEffect(() => {
    let revision = 0
    const refresh = () => {
      const job = ++revision
      void getLibrary().then(data => {
        if (job !== revision) return
        setLibrary(data)
        setLoaded(true)
      })
    }
    const changed = (ids: string[]) => {
      if (ids.some(id => id !== radioId && id !== LIST_IDS.TEMP)) refresh()
    }
    refresh()
    global.app_event.on('myListMusicUpdate', changed)
    global.state_event.on('mylistUpdated', refresh)
    dislikeEvents.on('dislike_changed', refresh)
    return () => {
      revision++
      global.app_event.off('myListMusicUpdate', changed)
      global.state_event.off('mylistUpdated', refresh)
      dislikeEvents.off('dislike_changed', refresh)
    }
  }, [])

  useEffect(() => {
    if (!needsOnline) {
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    const timer = setTimeout(() => { if (active) setLoading(false) }, 8500)
    void getChartPicks(raw).then(items => {
      if (active) {
        setPicks(items)
        setLoading(false)
      }
    })
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [raw, reload, needsOnline])

  useEffect(() => {
    if (!needsSimilar) return
    let active = true
    void getSimilarPicks(raw, seeds, skipped).then(items => {
      if (active) setSimilar(items)
    })
    return () => { active = false }
  }, [raw, seeds, reload, needsSimilar])

  useEffect(() => {
    if (!needsPopular) return
    let active = true
    void getPopularPicks(raw).then(items => {
      if (active) setPopular(items)
    })
    return () => { active = false }
  }, [raw, reload, needsPopular])

  const inLibrary = useMemo(() => libraryIndex(library.favorites, library.entries), [library])
  const pool = useMemo(() => {
    const { disabled } = readSourcePreferences(raw)
    // Membership is checked even for disabled providers: an alternate source
    // for a song in a user's playlist is still a familiar recording.
    const favorites = library.favorites.filter(song => allowed(song, disabled))
    const entries = library.entries.filter(({ song }) => allowed(song, disabled))
    const related = similar.filter(item => item.seed && !skipped.has(songKey(item.seed)) && allowed(item.song, disabled))
    const charts = picks.filter(({ song }) => allowed(song, disabled))
    const hot = popular.filter(({ song }) => allowed(song, disabled))
    const origins = new Map([...charts, ...(mode === 'discover' ? hot : []), ...related, ...entries].map(item => [item.song.id, item]))
    return { favorites, entries, related, hot, charts, origins, inLibrary, disabled }
  }, [raw, library, picks, similar, popular, inLibrary, mode])

  const makeQueue = useCallback((nextMode: HeartMode, anchor: Song | null, previous: Song[] = []) => {
    const candidates = nextMode === 'heart'
      ? [...pool.entries, ...pool.related, ...pool.charts]
      : [...pool.entries, ...pool.related, ...pool.hot, ...pool.charts]
    return buildQueue(nextMode, pool.favorites, candidates, anchor, skipped, {
      history: seeds,
      recommendationPercent: percent,
      discoverRelated: discovery,
      previous,
      inLibrary: pool.inLibrary,
    })
  }, [pool, seeds, percent, discovery])

  const upcoming = useMemo(() => live || !loaded ? [] : makeQueue(mode, current), [mode, current, makeQueue, live, loaded])
  const track = current ?? upcoming[0]
  const songs = live ? getListMusicSync(radioId) : current ? [current, ...upcoming] : upcoming
  const lastPool = useRef<typeof pool>()
  const lastPercent = useRef(activePercent)
  useEffect(() => {
    const ratioChanged = lastPercent.current !== activePercent
    if (!loaded || (loading && needsOnline && !ratioChanged)) return
    const changed = lastPool.current !== pool || ratioChanged
    lastPercent.current = activePercent
    lastPool.current = pool
    if (!live || !current) return
    const activeQueue = getListMusicSync(radioId)
    const index = activeQueue.findIndex(item => item.id === current.id)
    if (index < 0 || (!changed && index !== activeQueue.length - 1)) return
    const recent = activeQueue.slice(Math.max(0, index - 8), index)
    const next = makeQueue(mode, current, recent)
    if (next.length) startQueue([...recent, current, ...next], recent.length, true)
    else if (activeQueue.length > 1 && (changed || activePercent === 0 || activePercent === 100)) {
      // Re-mix cached songs offline. At either endpoint, never loop back into the other category.
      const cached = activeQueue.filter(song => !pool.inLibrary(song) && allowed(song, pool.disabled))
      const fallback = buildQueue(mode, pool.favorites, [...pool.entries, ...cached.map(song => ({ song, origin: '', chart: true }))],
        current, skipped, { inLibrary: pool.inLibrary, history: seeds, recommendationPercent: percent, discoverRelated: discovery })
      startQueue([current, ...fallback], 0, true)
    }
  }, [current, live, loaded, loading, makeQueue, mode, pool, seeds, percent, discovery, activePercent, needsOnline])
  const liked = library.favorites.some(song => song.id === track?.id)
  const entry = track && pool.origins.get(track.id)
  const related = track && !pool.inLibrary(track) && history.length
    ? entry?.seed ?? seeds.find(song => songKey(song) !== songKey(track) && sameArtist(song, track))
    : undefined
  const reason = liked ? t('heart_favorite') : related ? t('heart_heard', { name: related.name })
    : entry?.popular ? t('heart_hot_from', { name: entry.origin }) : entry?.origin ? t('heart_from', { name: entry.origin }) : current && !live ? t('heart_current') : t('heart_pick')

  const retry = () => { skipped.clear(); setReload(n => n + 1) }
  const select = (index: number) => {
    if (index < 0 || !songs[index]) return
    if (current?.id === songs[index].id) {
      if (!live && !playing && (songs.length > 1 || mode === 'heart')) startQueue(songs, index, true)
      togglePlay()
    } else startQueue(songs, index)
  }
  const step = (direction: number) => {
    if (live && songs.length > 1) {
      if (direction > 0) void playNext()
      else void playPrev()
      return
    }
    if (!songs.length) {
      retry()
      return
    }
    if (songs.length < 2 && current && !upcoming.length) {
      toast(t('heart_no_more'))
      retry()
      return
    }
    startQueue(songs, direction > 0 ? Math.min(1, songs.length - 1) : songs.length - 1)
  }

  const choose = (value: HeartMode) => {
    skipped.clear()
    activeMode = value
    setMode(value)
    if (!current) return
    const next = makeQueue(value, current)
    if (next.length) startQueue([current, ...next], 0, true)
    else {
      startQueue([current], 0, true)
      if (!loading && value === mode) toast(t('heart_no_more'))
    }
  }
  const less = () => {
    if (!track) return
    skipped.add(songKey(track))
    const index = songs.findIndex(song => song.id === track.id)
    const previous = index > 0 ? songs.slice(Math.max(0, index - 8), index) : []
    const next = makeQueue(mode, null, previous)
    if (!next.length) {
      skipped.delete(songKey(track))
      toast(t('heart_no_more'))
      return
    }
    startQueue([...previous, ...next], previous.length)
    toast(t('heart_skipped'))
  }
  const favorite = async() => {
    if (!track || collecting.current) return
    collecting.current = true
    try {
      if (liked) await removeListMusics(LIST_IDS.LOVE, [track.id])
      else await addListMusics(LIST_IDS.LOVE, [track], location)
    } catch { toast(t('heart_save_failed')) } finally { collecting.current = false }
  }
  return { mode, percent, discovery, songs, track, live, current, liked, playing, loading, reason, choose, favorite, retry, less, select, step }
}
