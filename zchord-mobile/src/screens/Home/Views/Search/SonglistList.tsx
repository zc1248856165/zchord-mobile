import { useCallback, useEffect, useRef } from 'react'
import { search } from '@/core/search/songlist'
import Songlist, { type SonglistType } from '@/screens/Home/Views/SongList/components/Songlist'
import state, { type ListInfoItem } from '@/store/search/songlist/state'
import type { SearchResultsProps } from './MusicList'

export default function SonglistList({ text, sources, visibleSources, submission }: SearchResultsProps) {
  const list = useRef<SonglistType>(null)
  const revision = useRef(0)
  const lastPage = useRef(0)
  const results = useRef<ListInfoItem[]>([])
  const visibleRef = useRef(visibleSources)
  visibleRef.current = visibleSources
  const invalidate = useCallback(() => { revision.current++ }, [])
  const source = sources.length === 1 ? sources[0] : 'all'

  const applyResults = useCallback((items: ListInfoItem[]) => {
    list.current?.setList(items.filter(item => visibleRef.current.includes(item.source)), source === 'all')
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
      applyResults(items)
      list.current?.setStatus((state.maxPages[source] ?? 0) <= page ? 'end' : 'idle')
    }).catch(() => {
      if (request === revision.current) list.current?.setStatus('error')
    })
  }, [text, sources, source, applyResults])

  useEffect(() => {
    results.current = []
    list.current?.setList([], source === 'all')
    load(1, 'loading')
    return invalidate
  }, [invalidate, load, source, submission])

  return <Songlist ref={list}
    onRefresh={() => { load(1, 'refreshing') }}
    onLoadMore={() => { load(lastPage.current + 1, 'loading') }} />
}
