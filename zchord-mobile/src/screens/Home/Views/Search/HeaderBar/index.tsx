import { useRef, forwardRef, useImperativeHandle } from 'react'
import { View } from 'react-native'
import SourcePicker from '@/components/SourcePicker'
import SearchInput, { type SearchInputType, type SearchInputProps } from './SearchInput'
import { createStyle } from '@/utils/tools'
import { useMobileColors } from '@/components/MobileDesign'
import { Icon } from '@/components/common/Icon'
import SearchTypeSelector from '../SearchTypeSelector'

export interface HeaderBarProps {
  available: LX.OnlineSource[]
  selected: LX.OnlineSource[]
  onFilter: (sources: LX.OnlineSource[]) => void
  onTipSearch: SearchInputProps['onChangeText']
  onSearch: SearchInputProps['onSubmit']
  onHideTipList: SearchInputProps['onBlur']
  onShowTipList: SearchInputProps['onTouchStart']
}

export interface HeaderBarType {
  setText: SearchInputType['setText']
  blur: SearchInputType['blur']
}

export default forwardRef<HeaderBarType, HeaderBarProps>(({
  available, selected, onFilter, onTipSearch, onSearch, onHideTipList, onShowTipList,
}, ref) => {
  const searchInputRef = useRef<SearchInputType>(null)
  const colors = useMobileColors()

  useImperativeHandle(ref, () => ({
    setText(text) {
      searchInputRef.current?.setText(text)
    },
    blur() {
      searchInputRef.current?.blur()
    },
  }), [])

  return (
    <View style={styles.container}>
      <View style={[styles.searchBar, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        <Icon name="search-2" size={17} color={colors.muted} />
        <SearchInput ref={searchInputRef}
          onChangeText={onTipSearch} onSubmit={onSearch} onBlur={onHideTipList} onTouchStart={onShowTipList} />
      </View>
      <View style={styles.filters}>
        <SearchTypeSelector />
        <SourcePicker available={available} selection={selected} multiple onApply={onFilter} />
      </View>
    </View>
  )
})

const styles = createStyle({
  container: { paddingHorizontal: 16, paddingTop: 3, paddingBottom: 5, gap: 9, zIndex: 2 },
  searchBar: { flexDirection: 'row', height: 46, alignItems: 'center', paddingHorizontal: 12, gap: 5, borderWidth: 1, borderRadius: 13 },
  filters: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
})
