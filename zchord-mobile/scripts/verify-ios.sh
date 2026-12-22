#!/bin/bash
# Offline verification for a Mac with Command Line Tools and installed JS dependencies.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$PWD/node_modules/.bin:$PATH"
work="$(mktemp -d "${TMPDIR:-/tmp}/zchord-ios.XXXXXXXX")"
trap 'rm -rf "$work"' EXIT
ruby -c ios/Podfile
plutil -lint ios/ZChordMobile/Info.plist ios/ZChordMobile/PrivacyInfo.xcprivacy ios/ZChordMobile.xcodeproj/project.pbxproj
plutil -convert json -o "$work/project.json" ios/ZChordMobile.xcodeproj/project.pbxproj
react-native config > "$work/config.json"

tsc --noEmit
tsc -p tsconfig.ios.json
tsc --skipLibCheck --target es2020 --module commonjs --outDir "$work/tests" \
  scripts/heartGesture.test.ts scripts/heartQueue.test.ts scripts/localArtwork.test.ts \
  src/types/music.d.ts src/types/common.d.ts
node --test "$work"/tests/scripts/*.test.js scripts/ios*.test.cjs

# The core audio routines, cache and protocol implementation use Apple frameworks
# that are also available on macOS. The UIKit bridges are covered by ios:test.
native=ios/ZChordMobile
clang -fobjc-arc -I"$native" -framework Foundation -framework Security \
  "$native/ZCCrypto.m" scripts/iosCrypto.test.m -o "$work/crypto"
"$work/crypto"
clang -fobjc-arc -Wno-deprecated-declarations -I"$native" -framework Foundation -framework AVFoundation \
  -framework AudioToolbox -framework CoreMedia -framework ImageIO \
  "$native/ZCAudioTags.m" scripts/iosAudioTags.test.m -o "$work/tags"
python3 scripts/iosAudioFixtures.py "$work"
afconvert -f AIFF -d BEI16 "$work/test.wav" "$work/test.aiff"
"$work/tags" "$work/test.wav" "$work/test.aiff" "$work/test.flac" "$work/test.m4a"
clang -fobjc-arc -Wno-deprecated-declarations -framework Foundation -framework AVFoundation \
  -framework CoreMedia -framework UniformTypeIdentifiers \
  "$native/ZCPlayerCache.m" scripts/iosPlayerCache.test.m -o "$work/cache"
"$work/cache"
clang -fobjc-arc -I node_modules/react-native-fs -framework Foundation scripts/iosDownload.test.m -o "$work/download"
"$work/download"

react-native bundle --platform ios --dev false --entry-file index.js --max-workers 2 \
  --bundle-output "$work/main.jsbundle" --assets-dest "$work/assets" --sourcemap-output "$work/main.map"
node scripts/check-ios-project.cjs "$work"
node_modules/react-native/sdks/hermesc/osx-bin/hermesc -w -O -emit-binary \
  -out "$work/main.hbc" "$work/main.jsbundle"
echo 'iOS JS, resources and macOS native checks passed. Run npm run ios:test with Xcode to test the app.'
