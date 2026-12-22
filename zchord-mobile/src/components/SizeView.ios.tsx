import { StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { windowSizeTools } from '@/utils/windowSizeTools'

// Measure the actual content rectangle after UIKit applies safe-area insets.
// This also covers rotation and iPad multitasking without double-counting the status bar.
function measure({ nativeEvent: { layout } }: LayoutChangeEvent) {
  const { width, height } = layout
  const current = windowSizeTools.getSize()
  if (width > 0 && height > 0 && (current.width !== Math.round(width) || current.height !== Math.round(height))) {
    windowSizeTools.setWindowSize(width, height)
  }
}

export default function SizeView() {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={measure} />
}
