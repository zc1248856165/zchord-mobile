import { createIconSetFromIcoMoon } from 'react-native-vector-icons'
import icoMoonConfig from '@/resources/fonts/selection.json'
import { scaleSizeW } from '@/utils/pixelRatio'
import { memo, type ComponentProps } from 'react'
import { useTextShadow, useTheme } from '@/store/theme/hook'
import { View, StyleSheet, type StyleProp, type TextStyle } from 'react-native'

// import IconAntDesign from 'react-native-vector-icons/AntDesign'
// import IconEntypo from 'react-native-vector-icons/Entypo'
// import IconEvilIcons from 'react-native-vector-icons/EvilIcons'
// import IconFeather from 'react-native-vector-icons/Feather'
// import IconFontAwesome from 'react-native-vector-icons/FontAwesome'
// import IconFontAwesome5 from 'react-native-vector-icons/FontAwesome5'
// import IconFontisto from 'react-native-vector-icons/Fontisto'
// import IconFoundation from 'react-native-vector-icons/Foundation'
// import IconIonicons from 'react-native-vector-icons/Ionicons'
// import IconMaterialIcons from 'react-native-vector-icons/MaterialIcons'
// import IconMaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons'
// import IconOcticons from 'react-native-vector-icons/Octicons'
// import IconZocial from 'react-native-vector-icons/Zocial'
// import IconSimpleLineIcons from 'react-native-vector-icons/SimpleLineIcons'


const IcoMoon = createIconSetFromIcoMoon(icoMoonConfig)


// https://oblador.github.io/react-native-vector-icons/

type IconType = ReturnType<typeof createIconSetFromIcoMoon>

interface IconProps extends Omit<ComponentProps<IconType>, 'style'> {
  style?: StyleProp<TextStyle>
  rawSize?: number
}

export const Icon = memo(({ size = 15, rawSize, color, style, ...props }: IconProps) => {
  const theme = useTheme()
  const textShadow = useTextShadow()
  const newStyle = textShadow ? StyleSheet.compose({
    textShadowColor: theme['c-primary-dark-300-alpha-800'],
    textShadowOffset: { width: 0.2, height: 0.2 },
    textShadowRadius: 2,
  }, style) : style
  if (props.name === 'track-list' || props.name === 'track-note') {
    return <TrackIcon size={rawSize ?? scaleSizeW(size)} color={color} list={props.name === 'track-list'} />
  }
  if (props.name === 'pulse') return <Pulse size={rawSize ?? scaleSizeW(size)} color={color} />
  return (
    <IcoMoon
      size={rawSize ?? scaleSizeW(size)}
      color={color ?? theme['c-font']}
      // @ts-expect-error
      style={newStyle}
      {...props}
    />
  )
})


type PlayButtonIconProps = Pick<IconProps, 'size' | 'rawSize' | 'color'> & { playing?: boolean }

export function PlayButtonIcon({ playing = false, size = 15, rawSize, color }: PlayButtonIconProps) {
  const glyphSize = rawSize ?? scaleSizeW(size)
  // The rounded triangle's visual center sits about 0.12 em left of its bounds.
  const offset = playing ? undefined : { transform: [{ translateX: glyphSize * 0.12 }] }
  return <Icon name={playing ? 'pause' : 'play'} rawSize={glyphSize} color={color} style={offset} />
}

export {
  // IconAntDesign,
  // IconEntypo,
  // IconEvilIcons,
  // IconFeather,
  // IconFontAwesome,
  // IconFontAwesome5,
  // IconFontisto,
  // IconFoundation,
  // IconIonicons,
  // IconMaterialIcons,
  // IconMaterialCommunityIcons,
  // IconOcticons,
  // IconZocial,
  // IconSimpleLineIcons,
}

// The pulse crosses the heart's outline and extends beyond both sides.
function Pulse({ size, color }: Pick<IconProps, 'color'> & { size: number }) {
  const segments = [[-0.04, 0.52, 0.31, 0.52], [0.31, 0.52, 0.41, 0.32], [0.41, 0.32, 0.55, 0.66],
    [0.55, 0.66, 0.65, 0.46], [0.65, 0.46, 1.04, 0.46]]
  return <View pointerEvents="none" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name="love" rawSize={size * 0.9} color={color} />
    {segments.map(([x, y, endX, endY], index) => {
      const width = size * Math.hypot(endX - x, endY - y) + 1
      const height = size * 0.07
      return <View key={index} style={{
        position: 'absolute',
        backgroundColor: typeof color === 'number' ? undefined : color,
        width,
        height,
        borderRadius: height,
        left: (x + endX) * size / 2 - width / 2,
        top: (y + endY) * size / 2 - height / 2,
        transform: [{ rotate: Math.atan2(endY - y, endX - x) + 'rad' }],
      }} />
    })}
  </View>
}

function TrackIcon({ size, color, list }: Pick<IconProps, 'color'> & { size: number, list: boolean }) {
  const backgroundColor = typeof color === 'number' ? undefined : color
  const stroke = { backgroundColor, borderRadius: size * 0.08 }
  const note = list ? size * 0.65 : size
  return <View pointerEvents="none" style={{ width: size, height: size }}>
    {list && [0.14, 0.42, 0.7].map((top, i) => <View key={top}
      style={[stroke, { position: 'absolute', top: size * top, width: size * (i === 0 ? 0.84 : 0.45 - 0.1 * i), height: size * 0.09 }]} />)}
    <View style={{ position: 'absolute', bottom: 0, right: 0, width: note, height: note }}>
      <View style={[stroke, { position: 'absolute', top: '13%', left: '38%', height: '65%', width: '13%' }]} />
      <View style={[stroke, { position: 'absolute', left: '38%', top: '8%', height: '16%', width: '48%', transform: [{ rotate: '-12deg' }] }]} />
      <View style={{ backgroundColor, position: 'absolute', left: '4%', bottom: '6%', width: '47%', height: '35%', borderRadius: note * 0.21, transform: [{ rotate: '-18deg' }] }} />
    </View>
  </View>
}
