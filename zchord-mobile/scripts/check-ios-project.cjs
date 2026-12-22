// Checks the actual Metro graph and the target phases, not just files on disk.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const load = file => JSON.parse(fs.readFileSync(path.join(process.argv[2], file), 'utf8'))
const { sources } = load('main.map')
const includes = suffix => sources.some(file => file.endsWith('/' + suffix))
for (const file of ['utils/fs.ios.ts', 'utils/nativeModules/utils.ios.ts', 'components/SizeView.ios.tsx',
  'plugins/player/index.ios.ts', 'plugins/player/utils.ios.ts', 'plugins/player/playList.ios.ts',
  'plugins/player/service.ios.ts', 'screens/Home/Views/Heart/index.tsx']) {
  assert.ok(includes('src/' + file), 'Missing iOS bundle input ' + file)
}
const { dependencies } = load('config.json')
for (const name of ['react-native-file-system', 'react-native-track-player', 'react-native-local-media-metadata']) {
  assert.ok(dependencies[name].platforms.android, 'Missing Android dependency ' + name)
  assert.equal(dependencies[name].platforms.ios, null, 'Unexpected iOS pod ' + name)
  // The shared metadata JS wrapper calls our LocalMediaMetadata module.
  if (name !== 'react-native-local-media-metadata') {
    assert.ok(!sources.some(file => file.includes('/node_modules/' + name + '/')), 'Bundled Android code from ' + name)
  }
}
const { objects } = load('project.json')
const app = Object.values(objects).find(item => item.isa === 'PBXNativeTarget' && item.name === 'ZChordMobile')
const files = phase => {
  const entry = app.buildPhases.map(key => objects[key]).find(item => item.isa === phase)
  return entry.files.map(key => objects[objects[key].fileRef].path)
}
const compiled = files('PBXSourcesBuildPhase')
for (const file of fs.readdirSync('ios/ZChordMobile').filter(name => /\.mm?$/.test(name))) {
  assert.ok(compiled.includes('ZChordMobile/' + file), 'Missing from Compile Sources ' + file)
}
const resources = files('PBXResourcesBuildPhase')
for (const name of ['user-api-preload.js', 'icomoon.ttf', 'PrivacyInfo.xcprivacy', 'Images.xcassets', 'LaunchScreen.storyboard']) {
  assert.ok(resources.some(file => path.basename(file) === name && fs.existsSync(path.join('ios', file))), 'Missing resource ' + name)
}
const pkg = require('../package.json')
for (const key of objects[app.buildConfigurationList].buildConfigurations) {
  const config = objects[key].buildSettings
  assert.equal(config.MARKETING_VERSION, pkg.version)
  assert.equal(Number(config.CURRENT_PROJECT_VERSION), pkg.versionCode)
  assert.equal(config.PRODUCT_BUNDLE_IDENTIFIER, 'cn.zichord.music')
}
console.log('iOS module selection, target sources, resources and version match.')
