// These forks target the Android APIs. iOS provides its own file picker,
// metadata reader and AVPlayer implementation in the app target.
module.exports = {
  dependencies: {
    'react-native-file-system': { platforms: { ios: null } },
    'react-native-local-media-metadata': { platforms: { ios: null } },
    'react-native-track-player': { platforms: { ios: null } },
  },
}
