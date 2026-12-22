import { useMemo } from 'react'
import { Platform, SafeAreaView, StyleSheet, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useBgPic } from '@/store/common/hook'
import ImageBackground from '@/components/common/ImageBackground'
import { useWindowSize } from '@/utils/hooks'
import { scaleSizeAbsHR } from '@/utils/pixelRatio'
import { defaultHeaders } from './common/Image'
import SizeView from './SizeView'

interface Props {
  children: React.ReactNode
}

const BLUR_RADIUS = Math.max(scaleSizeAbsHR(18), 10)
const ios = Platform.OS === 'ios'

export default ({ children }: Props) => {
  const theme = useTheme()
  const windowSize = useWindowSize()
  const pic = useBgPic()
  const source = useMemo(() => pic ? { uri: pic, headers: defaultHeaders } : theme['bg-image'], [pic, theme])

  // Android keeps a fixed background when the keyboard resizes the window.
  // On iOS the measured content excludes the safe area, so fill the parent instead.
  const backgroundSize = ios
    ? styles.fullScreen
    : { width: windowSize.width, height: windowSize.height }

  return (
    <>
      {!ios && <SizeView />}
      <View style={styles.page}>
        <ImageBackground
          style={[styles.background, backgroundSize, { backgroundColor: theme['c-content-background'] }]}
          source={source}
          resizeMode="cover"
          blurRadius={pic ? BLUR_RADIUS : 0}
        >
          {!!pic && <View style={[styles.fill, { backgroundColor: theme['c-content-background'], opacity: 0.76 }]} />}
        </ImageBackground>
        <View style={[styles.fill, !pic && { backgroundColor: theme['c-main-background'] }]}>
          {ios
            ? <SafeAreaView style={styles.fill}>
                <View testID="zchord-screen" style={styles.fill}>
                  <SizeView />
                  {children}
                </View>
              </SafeAreaView>
            : children}
        </View>
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, overflow: 'hidden' },
  background: { position: 'absolute', left: 0, top: 0 },
  fullScreen: { width: '100%', height: '100%' },
})
