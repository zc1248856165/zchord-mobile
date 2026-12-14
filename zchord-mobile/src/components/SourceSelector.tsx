import { forwardRef, type Ref, useEffect, useImperativeHandle, useMemo, useState } from 'react'
import SourcePicker from './SourcePicker'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { enabledSources, readSourcePreferences } from '@/core/sourcePreferences'

type Sources = readonly LX.OnlineSource[]

export interface SourceSelectorProps<S extends Sources> {
  onSourceChange: (source: S[number]) => void
}

export interface SourceSelectorType<S extends Sources> {
  setSourceList: (list: S, activeSource: S[number]) => void
}

export const useSourceListI18n = (list: ReadonlyArray<LX.OnlineSource | 'all'>) => {
  const nameType = useSettingValue('common.sourceNameType')
  const t = useI18n()
  return useMemo(() => list.map(id => ({ label: t(`source_${nameType}_${id}`), action: id })), [list, nameType, t])
}

const Component = <S extends Sources>({ onSourceChange }: SourceSelectorProps<S>, ref: Ref<SourceSelectorType<S>>) => {
  const raw = useSettingValue('common.sourcePreferences')
  const [options, setOptions] = useState<S>()
  const [source, setSource] = useState<S[number]>()
  const active = useMemo(() => enabledSources(readSourcePreferences(raw), options ?? []), [raw, options])

  useImperativeHandle(ref, () => ({
    setSourceList(list, selected) {
      setOptions(list)
      setSource(selected)
    },
  }), [])

  useEffect(() => {
    const first = active[0]
    if (first && source && !active.includes(source)) {
      setSource(first)
      onSourceChange(first)
    }
  }, [active, source, onSourceChange])

  return options ? (
    <SourcePicker available={options} selection={source && active.includes(source) ? [source] : []}
      onApply={([id]) => {
        if (!id || id === source) return
        setSource(id)
        onSourceChange(id)
      }} />
  ) : null
}

export default forwardRef(Component) as <S extends Sources>(props: SourceSelectorProps<S> & {
  ref?: Ref<SourceSelectorType<S>>
}) => JSX.Element | null
