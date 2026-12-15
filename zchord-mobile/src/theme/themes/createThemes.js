// Run npm run build:theme after changing a built-in palette or Chinese name.
const fs = require('fs')
const path = require('path')
const { createThemeColors } = require('./utils')
const palettes = require('./palettes.json')
const names = require('../../lang/zh-cn.json')

const channels = hex => hex.slice(1).match(/../g).map(value => parseInt(value, 16)).join(', ')
const rgb = hex => `rgb(${channels(hex)})`

const themes = Object.entries(palettes).map(([id, palette]) => {
  const name = names[`theme_${id}`]
  if (!name) throw new Error(`Missing theme name: ${id}`)
  const { isDark, image, background, text, blue, info, positive, accent } = palette
  const colors = createThemeColors(rgb(id === 'zchord_green' ? accent : blue), rgb(text), isDark)
  colors['c-theme'] = rgb(blue)

  // Keep illustrated backgrounds subdued under text. Cards stay opaque.
  const opacity = image ? (isDark ? 0.92 : 0.94) : 1
  return {
    id,
    name,
    isDark,
    isCustom: false,
    config: {
      themeColors: colors,
      extInfo: {
        'c-app-background': background,
        'c-main-background': `rgba(${channels(background)}, ${opacity})`,
        'bg-image': image,
        'bg-image-position': 'center',
        'bg-image-size': 'cover',
        'c-badge-primary': blue,
        'c-badge-secondary': info,
        'c-badge-tertiary': positive,
      },
    },
  }
})

fs.writeFileSync(path.join(__dirname, 'themes.ts'), `/* eslint-disable */\n//! 此文件由 createThemes.js 生成\n\nexport default ${JSON.stringify(themes, null, 2)} as const`)
