import { useRef, forwardRef, useImperativeHandle } from 'react'
import { Pressable, View } from 'react-native'
import SourcePicker from '@/components/SourcePicker'
import SearchInput, { type SearchInputType, type SearchInputProps } from './SearchInput'
import { createStyle } from '@/utils/tools'
import { useMobileColors } from '@/components/MobileDesign'
import { Icon } from '@/components/common/Icon'
import { useI18n } from '@/lang'

export interface HeaderBarProps {
  onBack?: () => void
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
  onBack, available, selected, onFilter, onTipSearch, onSearch, onHideTipList, onShowTipList,
}, ref) => {
  const searchInputRef = useRef<SearchInputType>(null)
  const colors = useMobileColors()
  const t = useI18n()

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
      {onBack && <Pressable accessibilityRole="button" accessibilityLabel={t('back')} onPress={onBack} style={styles.icon}>
        <Icon name="chevron-left" size={18} color={colors.muted} />
      </Pressable>}
      <View style={[styles.searchBar, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        <Icon name="search-2" size={17} color={colors.muted} />
        <SearchInput ref={searchInputRef} playlist={!!onBack}
          onChangeText={onTipSearch} onSubmit={onSearch} onBlur={onHideTipList} onTouchStart={onShowTipList} />
      </View>
      <SourcePicker available={available} selection={selected} multiple onApply={onFilter}
        renderTrigger={open => <Pressable accessibilityRole="button" accessibilityLabel={t('source_picker_title')}
          style={styles.icon} onPress={open}>
          <Icon name="slider" size={22} color={selected.length < available.length ? colors.blue : colors.text} />
        </Pressable>} />
    </View>
  )
})

const styles = createStyle({
  container: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 7, paddingTop: 6, paddingBottom: 8, zIndex: 2 },
  searchBar: { flex: 1, flexDirection: 'row', height: 46, alignItems: 'center', paddingHorizontal: 12, gap: 5, borderWidth: 1, borderRadius: 13 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
})
