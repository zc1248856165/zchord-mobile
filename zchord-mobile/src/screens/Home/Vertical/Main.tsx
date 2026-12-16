import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CancelHomeSwipe } from '../HomeSwipe'
import { Animated, Easing, StyleSheet, View, useWindowDimensions, type GestureResponderEvent } from 'react-native'
import Search from '../Views/Search'
import SongList from '../Views/SongList'
import Mylist from '../Views/Mylist'
import Leaderboard from '../Views/Leaderboard'
import Setting from '../Views/Setting'
import commonState, { type InitState as CommonState } from '@/store/common/state'
import { createStyle } from '@/utils/tools'
import { useNavActiveId } from '@/store/common/hook'
import { setNavActiveId } from '@/core/common'
import settingState from '@/store/setting/state'

const hideKeys = [
  'list.isShowAlbumName',
  'list.isShowInterval',
  'theme.fontShadow',
] as Readonly<Array<keyof LX.AppSetting>>

const SearchPage = ({ preview, active }: { preview: boolean, active: boolean }) => {
  const [visible, setVisible] = useState(commonState.navActiveId == 'nav_search')
  const component = useMemo(() => <Search />, [])
  useEffect(() => {
    let currentId: CommonState['navActiveId'] = commonState.navActiveId
    const handleNavIdUpdate = (id: CommonState['navActiveId']) => {
      currentId = id
      if (id == 'nav_search') {
        requestAnimationFrame(() => {
          setVisible(true)
        })
      }
    }
    const handleHide = () => {
      if (currentId != 'nav_setting') return
      setVisible(false)
    }
    const handleConfigUpdated = (keys: Array<keyof LX.AppSetting>) => {
      if (keys.some(k => hideKeys.includes(k))) handleHide()
    }
    global.state_event.on('navActiveIdUpdated', handleNavIdUpdate)
    global.state_event.on('themeUpdated', handleHide)
    global.state_event.on('languageChanged', handleHide)
    global.state_event.on('configUpdated', handleConfigUpdated)

    return () => {
      global.state_event.off('navActiveIdUpdated', handleNavIdUpdate)
      global.state_event.off('themeUpdated', handleHide)
      global.state_event.off('languageChanged', handleHide)
      global.state_event.off('configUpdated', handleConfigUpdated)
    }
  }, [])

  return visible || active || preview ? component : null
}
const SongListPage = ({ preview, active }: { preview: boolean, active: boolean }) => {
  const [visible, setVisible] = useState(commonState.navActiveId == 'nav_songlist')
  const component = useMemo(() => <SongList />, [])
  useEffect(() => {
    let currentId: CommonState['navActiveId'] = commonState.navActiveId
    const handleNavIdUpdate = (id: CommonState['navActiveId']) => {
      currentId = id
      if (id == 'nav_songlist') {
        requestAnimationFrame(() => {
          setVisible(true)
        })
      }
    }
    const handleHide = () => {
      if (currentId != 'nav_setting') return
      setVisible(false)
    }
    const handleConfigUpdated = (keys: Array<keyof LX.AppSetting>) => {
      if (keys.some(k => hideKeys.includes(k))) handleHide()
    }
    global.state_event.on('navActiveIdUpdated', handleNavIdUpdate)
    global.state_event.on('themeUpdated', handleHide)
    global.state_event.on('languageChanged', handleHide)
    global.state_event.on('configUpdated', handleConfigUpdated)

    return () => {
      global.state_event.off('navActiveIdUpdated', handleNavIdUpdate)
      global.state_event.off('themeUpdated', handleHide)
      global.state_event.off('languageChanged', handleHide)
      global.state_event.on('configUpdated', handleConfigUpdated)
    }
  }, [])

  return visible || active || preview ? component : null
  // return activeId == 1 || activeId == 0  ? SongList : null
}
const LeaderboardPage = ({ preview, active }: { preview: boolean, active: boolean }) => {
  const [visible, setVisible] = useState(commonState.navActiveId == 'nav_top')
  const component = useMemo(() => <Leaderboard />, [])
  useEffect(() => {
    let currentId: CommonState['navActiveId'] = commonState.navActiveId
    const handleNavIdUpdate = (id: CommonState['navActiveId']) => {
      currentId = id
      if (id == 'nav_top') {
        requestAnimationFrame(() => {
          setVisible(true)
        })
      }
    }
    const handleHide = () => {
      if (currentId != 'nav_setting') return
      setVisible(false)
    }
    const handleConfigUpdated = (keys: Array<keyof LX.AppSetting>) => {
      if (keys.some(k => hideKeys.includes(k))) handleHide()
    }
    global.state_event.on('navActiveIdUpdated', handleNavIdUpdate)
    global.state_event.on('themeUpdated', handleHide)
    global.state_event.on('languageChanged', handleHide)
    global.state_event.on('configUpdated', handleConfigUpdated)

    return () => {
      global.state_event.off('navActiveIdUpdated', handleNavIdUpdate)
      global.state_event.off('themeUpdated', handleHide)
      global.state_event.off('languageChanged', handleHide)
      global.state_event.on('configUpdated', handleConfigUpdated)
    }
  }, [])

  return visible || active || preview ? component : null
}
const MylistPage = ({ preview, active }: { preview: boolean, active: boolean }) => {
  const [visible, setVisible] = useState(commonState.navActiveId == 'nav_love')
  const component = useMemo(() => <Mylist />, [])
  useEffect(() => {
    let currentId: CommonState['navActiveId'] = commonState.navActiveId
    const handleNavIdUpdate = (id: CommonState['navActiveId']) => {
      currentId = id
      if (id == 'nav_love') {
        requestAnimationFrame(() => {
          setVisible(true)
        })
      }
    }
    const handleHide = () => {
      if (currentId != 'nav_setting') return
      setVisible(false)
    }
    const handleConfigUpdated = (keys: Array<keyof LX.AppSetting>) => {
      if (keys.some(k => hideKeys.includes(k))) handleHide()
    }
    global.state_event.on('navActiveIdUpdated', handleNavIdUpdate)
    global.state_event.on('themeUpdated', handleHide)
    global.state_event.on('languageChanged', handleHide)
    global.state_event.on('configUpdated', handleConfigUpdated)

    return () => {
      global.state_event.off('navActiveIdUpdated', handleNavIdUpdate)
      global.state_event.off('themeUpdated', handleHide)
      global.state_event.off('languageChanged', handleHide)
      global.state_event.on('configUpdated', handleConfigUpdated)
    }
  }, [])

  return visible || active || preview ? component : null
}
const SettingPage = ({ preview, active }: { preview: boolean, active: boolean }) => {
  const [visible, setVisible] = useState(commonState.navActiveId == 'nav_setting')
  const component = useMemo(() => <Setting />, [])
  useEffect(() => {
    const handleNavIdUpdate = (id: CommonState['navActiveId']) => {
      if (id == 'nav_setting') {
        requestAnimationFrame(() => {
          setVisible(true)
        })
      }
    }
    global.state_event.on('navActiveIdUpdated', handleNavIdUpdate)

    return () => {
      global.state_event.off('navActiveIdUpdated', handleNavIdUpdate)
    }
  }, [])
  return visible || active || preview ? component : null
}

const viewMap = {
  nav_search: 0,
  nav_songlist: 1,
  nav_top: 2,
  nav_love: 3,
  nav_setting: 4,
}
const indexMap = [
  'nav_search',
  'nav_songlist',
  'nav_top',
  'nav_love',
  'nav_setting',
] as const
const pages = [SearchPage, SongListPage, LeaderboardPage, MylistPage, SettingPage]

const SWIPE_CAPTURE_DISTANCE = 16
const SWIPE_EDGE_INSET = 24
const SWIPE_VERTICAL_LIMIT = 24
const SWIPE_DIRECTION_RATIO = 2

const Main = () => {
  const { width } = useWindowDimensions()
  const activePage = useNavActiveId()
  const pageIndex = viewMap[activePage]
  const position = useRef(new Animated.Value(pageIndex)).current
  const animation = useRef<Animated.CompositeAnimation | null>(null)
  const [preview, setPreview] = useState<number | null>(null)
  const swipeStart = useRef<{ x: number, y: number, page: CommonState['navActiveId'] } | null>(null)
  const cancelSwipe = useCallback(() => { swipeStart.current = null }, [])

  useLayoutEffect(() => {
    animation.current?.stop()
    position.setValue(pageIndex)
    setPreview(null)
    global.lx.homePagerIdle = true
  }, [pageIndex, position, width])

  useEffect(() => () => {
    animation.current?.stop()
    global.lx.homePagerIdle = true
  }, [])

  const handleTouchStart = ({ nativeEvent }: GestureResponderEvent) => {
    const { pageX, pageY, touches } = nativeEvent
    const canSwipe = global.lx.homePagerIdle && settingState.setting['common.homePageScroll'] && touches.length === 1 &&
      pageX >= SWIPE_EDGE_INSET && pageX <= width - SWIPE_EDGE_INSET
    swipeStart.current = canSwipe ? { x: pageX, y: pageY, page: commonState.navActiveId } : null
    return false
  }

  const shouldCaptureSwipe = ({ nativeEvent }: GestureResponderEvent) => {
    const start = swipeStart.current
    if (!start) return false
    const dx = Math.abs(nativeEvent.pageX - start.x)
    const dy = Math.abs(nativeEvent.pageY - start.y)
    if (nativeEvent.touches.length !== 1 || dy > SWIPE_VERTICAL_LIMIT) {
      swipeStart.current = null
      return false
    }
    return dx >= SWIPE_CAPTURE_DISTANCE && dx >= dy * SWIPE_DIRECTION_RATIO
  }

  const moveSwipe = ({ nativeEvent }: GestureResponderEvent) => {
    const start = swipeStart.current
    if (!start) return
    const origin = viewMap[start.page]
    const delta = (start.x - nativeEvent.pageX) / width
    const next = origin + Math.sign(delta)
    setPreview(indexMap[next] ? next : null)
    position.setValue(Math.max(0, Math.min(indexMap.length - 1, origin + delta)))
  }

  const settleSwipe = (event?: GestureResponderEvent) => {
    const start = swipeStart.current
    swipeStart.current = null
    if (!start || start.page !== commonState.navActiveId) {
      global.lx.homePagerIdle = true
      return
    }
    const origin = viewMap[start.page]
    const dx = event ? event.nativeEvent.pageX - start.x : 0
    const dy = event ? event.nativeEvent.pageY - start.y : 0
    const commit = settingState.setting['common.homePageScroll'] && Math.abs(dx) >= Math.max(96, width / 4) &&
      Math.abs(dx) >= Math.abs(dy) * SWIPE_DIRECTION_RATIO
    const candidate = origin + (dx < 0 ? 1 : -1)
    const next = commit && indexMap[candidate] ? candidate : origin
    animation.current = Animated.timing(position, {
      toValue: next,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    })
    animation.current.start(({ finished }) => {
      animation.current = null
      if (!finished) return
      if (origin !== next) setNavActiveId(indexMap[next])
      setPreview(null)
      global.lx.homePagerIdle = true
    })
  }

  return (
    <View
      collapsable={false}
      style={styles.pagerView}
      onStartShouldSetResponderCapture={handleTouchStart}
      onMoveShouldSetResponderCapture={shouldCaptureSwipe}
      onResponderGrant={event => {
        global.lx.homePagerIdle = false
        moveSwipe(event)
      }}
      onResponderMove={moveSwipe}
      onResponderRelease={settleSwipe}
      onResponderTerminationRequest={() => true}
      onResponderTerminate={() => { settleSwipe() }}
    >
      {pages.map((Page, index) => {
        const active = indexMap[index] === activePage
        return (
          <Animated.View key={indexMap[index]} style={[StyleSheet.absoluteFill, {
            transform: [{ translateX: Animated.add(index * width, Animated.multiply(position, -width)) }],
          }]}
            pointerEvents={active ? 'auto' : 'none'}
            importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
            accessibilityElementsHidden={!active}>
            <CancelHomeSwipe.Provider value={cancelSwipe}>
              <Page active={active} preview={preview === index} />
            </CancelHomeSwipe.Provider>
          </Animated.View>
        )
      })}
    </View>
  )
}

const styles = createStyle({
  pagerView: { flex: 1, overflow: 'hidden' },
})

export default Main
