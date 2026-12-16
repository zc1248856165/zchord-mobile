import { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { getSortList, getTags } from '@/core/songlist'
import { enabledSources, readSourcePreferences } from '@/core/sourcePreferences'
import { useI18n } from '@/lang'
import commonState from '@/store/common/state'
import { useSettingValue } from '@/store/setting/hook'
import songlistState, { type Source, type TagInfo } from '@/store/songlist/state'
import { getSongListSetting, saveSongListSetting } from '@/utils/data'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import HeaderBar, { TagTabs } from './HeaderBar'
import List from './List'
import { categoryGroups, languageTags } from './recommendations'
import Search from '../Search'

export default function SongList() {
  const preferences = useSettingValue('common.sourcePreferences')
  const sources = useMemo(() => enabledSources(readSourcePreferences(preferences), songlistState.sources), [preferences])
  const [preferred, setPreferred] = useState<Source>()
  const source = preferred && (sources.includes(preferred) ? preferred : sources[0])
  const [more, setMore] = useState(false)
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    let active = true
    void getSongListSetting().then(info => {
      if (active) setPreferred(info.source)
    }).catch(() => { if (active) setPreferred(songlistState.sources[0]) })
    return () => { active = false }
  }, [])

  useBackHandler(useCallback(() => {
    if (commonState.navActiveId !== 'nav_songlist' || Object.keys(commonState.componentIds).length !== 1) return false
    if (searching) setSearching(false)
    else if (more) setMore(false)
    else return false
    return true
  }, [searching, more]))

  if (!source) return null
  const changeSource = (next: Source) => {
    if (next === source) return
    setPreferred(next)
    void saveSongListSetting({ source: next, sortId: getSortList(next)[0].id, tagId: '', tagName: '' })
  }

  return <View style={styles.page}>
    <View style={searching ? styles.hidden : styles.page}>
      <HeaderBar source={source} sources={sources} onChoose={changeSource}
        onSearch={() => { setSearching(true) }} back={more ? () => { setMore(false) } : undefined} />
      <Browse key={source} source={source} more={more} onMore={() => { setMore(true) }} />
    </View>
    {searching && <Search playlist={{ source, onBack: () => { setSearching(false) } }} />}
  </View>
}

function Browse({ source, more, onMore }: { source: Source, more: boolean, onMore: () => void }) {
  const t = useI18n()
  const [tags, setTags] = useState<TagInfo['tags']>([])
  const [tagId, setTagId] = useState('')
  const [retry, setRetry] = useState(0)
  const [failed, setFailed] = useState(false)
  const languages = useMemo(() => languageTags(tags), [tags])
  const groups = useMemo(() => categoryGroups(tags), [tags])
  const [category, setCategory] = useState('')
  const [filterId, setFilterId] = useState('')
  const group = groups.find(item => item.key === category) ?? groups[0]
  const filter = group?.tags.find(tag => tag.id === filterId) ?? group?.tags[0]

  useEffect(() => {
    let active = true
    setFailed(false)
    void getTags(source, retry > 0).then(info => {
      if (!active) return
      setTags(info.tags)
      setFailed(!categoryGroups(info.tags).length || !languageTags(info.tags).length)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [source, retry])

  const reload = failed ? () => { setRetry(n => n + 1) } : undefined
  return <>
    <View style={more ? styles.hidden : styles.page}>
      <TagTabs tags={[{ id: '', name: t('songlist_recommend') }, ...languages]} selected={tagId} onTag={setTagId} retry={reload} />
      <List key={tagId} source={source} tagId={tagId} onMore={onMore} visible={!more} />
    </View>
    {more && <>
      <TagTabs tags={groups.map(item => ({ id: item.key, name: t(item.key) }))} selected={group?.key} retry={reload}
        onTag={key => {
          if (key === group?.key) return
          setCategory(key)
          setFilterId('')
        }} />
      {!filter && !failed && <ActivityIndicator />}
      {filter && <List key={group.key} source={source} tagId={filter.id}
        title={t('playlist_filtered', { name: filter.name })}>
        <TagTabs wrap tags={group.tags} selected={filter.id} onTag={setFilterId} />
      </List>}
    </>}
  </>
}

const styles = StyleSheet.create({ page: { flex: 1 }, hidden: { display: 'none' } })
