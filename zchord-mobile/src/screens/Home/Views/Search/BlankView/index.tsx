import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import HistorySearch, { type HistorySearchType } from './HistorySearch'
import HotSearch, { type HotSearchType } from './HotSearch'

interface BlankViewProps {
  onSearch: (keyword: string) => void
}
type Source = LX.OnlineSource | 'all'

export interface BlankViewType {
  show: (source?: Source) => void
}

export default forwardRef<BlankViewType, BlankViewProps>(({ onSearch }, ref) => {
  // const [listType, setListType] = useState<SearchState['searchType']>('music')
  const [visible, setVisible] = useState(false)
  const [activeSource, setActiveSource] = useState<Source>()
  const hotSearchRef = useRef<HotSearchType>(null)
  const historySearchRef = useRef<HistorySearchType>(null)
  const isShowHotSearch = useSettingValue('search.isShowHotSearch')
  const isShowHistorySearch = useSettingValue('search.isShowHistorySearch')
  const t = useI18n()
  const theme = useTheme()

  useEffect(() => {
    if (visible && isShowHotSearch && activeSource) hotSearchRef.current?.show(activeSource)
  }, [visible, isShowHotSearch, activeSource])

  useEffect(() => {
    if (visible && isShowHistorySearch) historySearchRef.current?.show()
  }, [visible, isShowHistorySearch])

  useImperativeHandle(ref, () => ({
    show(source) {
      setVisible(true)
      setActiveSource(source)
    },
  }), [])

  if (!visible) return null
  if (!(isShowHotSearch && activeSource) && !isShowHistorySearch) {
    return <View style={styles.welcome}>
      <Text size={22} color={theme['c-font-label']}>{t('search__welcome')}</Text>
    </View>
  }

  return <ScrollView>
    <View style={styles.content}>
      {isShowHotSearch && activeSource && <HotSearch ref={hotSearchRef} onSearch={onSearch} />}
      {isShowHistorySearch && <HistorySearch ref={historySearchRef} onSearch={onSearch} />}
    </View>
  </ScrollView>
})


const styles = createStyle({
  content: {
    // paddingTop: 15,
    paddingBottom: 15,
    paddingLeft: 15,
    paddingRight: 15,
  },
  welcome: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
