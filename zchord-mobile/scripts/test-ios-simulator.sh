#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

if ! xcrun --sdk iphonesimulator --show-sdk-path > /dev/null 2>&1; then
  echo '需要安装完整 Xcode 及 iOS 模拟器运行时，并选择 Xcode 开发目录。' >&2
  exit 1
fi
if [ ! -f ios/Pods/Manifest.lock ] || ! cmp -s ios/Podfile.lock ios/Pods/Manifest.lock; then
  npm run ios:pods
fi
device="${IOS_SIMULATOR_ID:-$(xcrun simctl list devices available --json | node -e '
const runtimes = JSON.parse(require("fs").readFileSync(0, "utf8")).devices;
const phones = Object.keys(runtimes).filter(k => k.includes(".iOS-")).reverse()
  .flatMap(k => runtimes[k]).filter(d => d.name.startsWith("iPhone"));
const device = phones.find(d => d.state === "Booted") || phones[0];
if (!device) throw Error("请在 Xcode 中安装 iOS 模拟器运行时");
process.stdout.write(device.udid);
')}"
# Release uses the packaged JS and assets. No Metro server or signing is needed.
xcodebuild -workspace ios/ZChordMobile.xcworkspace -scheme ZChordMobile \
  -configuration Release -destination "platform=iOS Simulator,id=$device" \
  -derivedDataPath "$PWD/ios/build/DerivedData" CODE_SIGNING_ALLOWED=NO test
