import { useCallback, useEffect, useRef } from 'react'
import OnlineList, { type OnlineListType } from '@/components/OnlineList'
import { search } from '@/core/search/music'
import state from '@/store/search/music/state'

export interface SearchResultsProps {
  text: string
  sources: LX.OnlineSource[]
  visibleSources: LX.OnlineSource[]
  submission: number
}

export default function MusicList({ text, sources, visibleSources, submission }: SearchResultsProps) {
  const list = useRef<OnlineListType>(null)
  const revision = useRef(0)
  const lastPage = useRef(0)
  const results = useRef<LX.Music.MusicInfoOnline[]>([])
  const visibleRef = useRef(visibleSources)
  visibleRef.current = visibleSources
  const invalidate = useCallback(() => { revision.current++ }, [])
  const source = sources.length === 1 ? sources[0] : 'all'

  const applyResults = useCallback((items: LX.Music.MusicInfoOnline[], append = false) => {
    list.current?.setList(items.filter(item => visibleRef.current.includes(item.source)), append, source === 'all')
  }, [source])

  useEffect(() => { applyResults(results.current) }, [applyResults, visibleSources])

  const load = useCallback((page: number, status: 'loading' | 'refreshing') => {
    const request = ++revision.current
    if (page === 1) lastPage.current = 0
    list.current?.setStatus(status)
    void search(text, page, sources).then(items => {
      if (request !== revision.current) return
      lastPage.current = page
      results.current = items
      applyResults(items, page > 1)
      list.current?.setStatus((state.listInfos[source]?.maxPage ?? 0) <= page ? 'end' : 'idle')
    }).catch(() => {
      if (request === revision.current) list.current?.setStatus('error')
    })
  }, [text, sources, source, applyResults])

  useEffect(() => {
    results.current = []
    list.current?.setList([], false, source === 'all')
    load(1, 'loading')
    return invalidate
  }, [invalidate, load, source, submission])

  return <OnlineList ref={list} selectionPage="nav_search" checkHomePagerIdle
    onRefresh={() => { load(1, 'refreshing') }}
    onLoadMore={() => { load(lastPage.current + 1, 'loading') }} />
}
