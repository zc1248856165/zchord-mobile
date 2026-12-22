import { AppState, Dimensions, NativeModules, Share, type ScaledSize } from 'react-native'
import RNFS from 'react-native-fs'

const { UtilsModule } = NativeModules

// Only used by the initialization failure dialog on iOS.
export const retryStartup = () => { UtilsModule.reload() }

export const screenkeepAwake = () => {
  if (global.lx.isScreenKeepAwake) return
  global.lx.isScreenKeepAwake = true
  UtilsModule.screenkeepAwake()
}

export const screenUnkeepAwake = () => {
  if (!global.lx.isScreenKeepAwake) return
  global.lx.isScreenKeepAwake = false
  UtilsModule.screenUnkeepAwake()
}

export const getWIFIIPV4Address = UtilsModule.getWIFIIPV4Address as () => Promise<string>
export const getDeviceName = UtilsModule.getDeviceName as () => Promise<string>
export const getSystemLocales = UtilsModule.getSystemLocales as () => Promise<string>

export const shareText = async(shareTitle: string, title: string, text: string) => {
  await Share.share({ message: text, title }, { subject: shareTitle })
}

export const deleteStorageFile = async(path: string): Promise<boolean> => {
  try {
    // Never apply RNFS's recursive directory removal to a download record.
    if (!(await RNFS.stat(path)).isFile()) return false
    await RNFS.unlink(path)
    return true
  } catch { return false }
}

export const onScreenStateChange = (handler: (state: 'ON' | 'OFF') => void) => {
  const subscription = AppState.addEventListener('change', state => {
    handler(state === 'active' ? 'ON' : 'OFF')
  })
  return () => { subscription.remove() }
}

// windowSizeTools uses physical pixels at the native boundary.
const pixels = ({ width, height, scale }: ScaledSize) => ({ width: width * scale, height: height * scale })
export const getWindowSize = async() => pixels(Dimensions.get('window'))
export const onWindowSizeChange = (handler: (size: ReturnType<typeof pixels>) => void) => {
  const subscription = Dimensions.addEventListener('change', ({ window }) => { handler(pixels(window)) })
  return () => { subscription.remove() }
}
