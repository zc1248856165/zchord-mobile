#!/bin/bash
# Build the iPhoneOS Release product locally. No upload step and no signing identity.
set -euo pipefail
cd "$(dirname "$0")/.."
export COCOAPODS_DISABLE_STATS=true RCT_NO_LAUNCH_PACKAGER=1
# Use a UTF-8 locale available on macOS, including when launched from Finder.
export LC_ALL=en_US.UTF-8 LANG=en_US.UTF-8
unset SKIP_BUNDLING
fail() { printf '\n%s\n' "$*" >&2; exit 1; }

# Finder does not load nvm. Prefer a configured shell, then local installations.
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! node -e 'if (parseInt(process.versions.node, 10) < 18) process.exit(1)' 2>/dev/null; then
  for executable in "$HOME"/.nvm/versions/node/v{22,20,18,24}*/bin/node; do
    if [[ -x "$executable" ]]; then
      export PATH="$(dirname "$executable"):$PATH"
      break
    fi
  done
fi
node -e 'if (parseInt(process.versions.node, 10) < 18) process.exit(1)' 2>/dev/null ||
  fail "需要 Node.js 18 或更高版本，建议使用 Node.js 22。"

# Use a local Xcode for this process only, without changing xcode-select.
if ! xcrun --sdk iphoneos --show-sdk-path >/dev/null 2>&1; then
  for app in /Applications/Xcode*.app "$HOME"/Applications/Xcode*.app "$HOME"/Downloads/Xcode*.app; do
    [[ -x "$app/Contents/Developer/usr/bin/xcodebuild" ]] || continue
    export DEVELOPER_DIR="$app/Contents/Developer"
    if xcrun --sdk iphoneos --show-sdk-path >/dev/null 2>&1; then break; fi
  done
fi
if [[ -x "${DEVELOPER_DIR:-}/usr/bin/xcodebuild" ]] && ! xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1; then
  fail "Xcode 首次启动尚未完成，请在 Mac 上打开 Xcode，查看许可协议并按提示完成组件安装。"
fi
xcrun --sdk iphoneos --show-sdk-path >/dev/null 2>&1 ||
  fail "未检测到 iPhoneOS SDK。请安装并首次打开完整 Xcode，完成组件安装后重试。"
xcodebuild -version
xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1 ||
  fail "请先打开 Xcode，完成首次启动配置。"

if [[ ! -x node_modules/.bin/react-native ]]; then
  npm ci --no-fund --no-audit
else
  node dependencies-patch.js
fi
build="$PWD/ios/build"
mkdir -p "$build"
if [[ "${ZC_REUSE_PODS:-0}" == 1 ]]; then
  [[ -d ios/ZChordMobile.xcworkspace && -e ios/Pods/Pods.xcodeproj/project.pbxproj ]] &&
    cmp -s ios/Podfile.lock ios/Pods/Manifest.lock || fail "请先完成 CocoaPods 安装。"
elif [[ -f "$build/install-offline.rb" && -x "$build/tooling/bin/ruby" && -d "$build/pod-archives" ]]; then
  (
    export GEM_HOME="$build/tooling" CP_HOME_DIR="$build/cocoapods" CP_CACHE_DIR="$build/cocoapods-cache"
    export PATH="$GEM_HOME/bin:$PATH"
    ruby "$build/install-offline.rb" 2>&1 | tee "$build/pods-install.log"
  )
elif command -v pod >/dev/null && [[ "$(pod --version)" == 1.16.* ]]; then
  pod install --project-directory=ios
else
  if ! ruby -e 'exit RUBY_VERSION.to_i == 3' 2>/dev/null; then
    for directory in /{opt/homebrew,usr/local}/opt/{ruby@3.3,ruby@3.4,ruby}/bin \
      /{opt/homebrew,usr/local}/Library/Homebrew/vendor/portable-ruby/3.3.*/bin \
      /opt/homebrew/Library/Homebrew/vendor/portable-ruby/current/bin \
      /usr/local/Homebrew/Library/Homebrew/vendor/portable-ruby/current/bin; do
      if [[ -x "$directory/bundle" ]]; then
        export PATH="$directory:$PATH"
        break
      fi
    done
  fi
  command -v bundle >/dev/null || fail "本机需要 Bundler 或 CocoaPods 1.16。"
  # Portable Ruby may reference a Cellar CA path which no longer exists.
  if [[ ! -f "$(ruby -ropenssl -e 'print OpenSSL::X509::DEFAULT_CERT_FILE')" && -f /etc/ssl/cert.pem ]]; then
    export SSL_CERT_FILE="${SSL_CERT_FILE:-/etc/ssl/cert.pem}"
  fi
  export BUNDLE_APP_CONFIG="$PWD/ios/build/bundler" BUNDLE_PATH="$PWD/vendor/bundle"
  bundle check >/dev/null 2>&1 || bundle install
  bundle exec pod install --project-directory=ios
fi

derived="$build/DeviceDerivedData"
flags=(COMPILER_INDEX_STORE_ENABLE=NO)
if [[ "${ZC_PNG_ICONS:-0}" == 1 ]]; then
  # This catalog contains only the app icon. Use the iOS 14+ launch dictionary
  # and standalone PNGs when CoreSimulator is unavailable to actool/ibtool.
  flags+=("EXCLUDED_SOURCE_FILE_NAMES=Images.xcassets LaunchScreen.storyboard" ASSETCATALOG_COMPILER_APPICON_NAME=)
fi
device=(-configuration Release -sdk iphoneos -destination 'generic/platform=iOS'
  -derivedDataPath "$derived" ARCHS=arm64 ONLY_ACTIVE_ARCH=NO
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO ENABLE_USER_SCRIPT_SANDBOXING=NO)
if [[ "${ZC_SPLIT_BUILD:-0}" == 1 ]]; then
  # Resolve both projects against the same products directory when the
  # system file-type service cannot open the workspace.
  xcodebuild -project ios/Pods/Pods.xcodeproj -scheme Pods-ZChordMobile \
    "${device[@]}" COMPILER_INDEX_STORE_ENABLE=NO build 2>&1 | tee "$build/build-pods.log"
  project=(-project ios/ZChordMobile.xcodeproj "SYMROOT=$build")
  products="$build"
else
  project=(-workspace ios/ZChordMobile.xcworkspace)
  products="$derived/Build/Products"
fi
xcodebuild "${project[@]}" -scheme ZChordMobile "${device[@]}" \
  "${flags[@]}" build 2>&1 | tee "$build/iphoneos.log"

app="$products/Release-iphoneos/ZChordMobile.app"
plist="$app/Info.plist"
property() { /usr/libexec/PlistBuddy -c "Print :$1" "$plist"; }
[[ "$(property DTPlatformName)" == iphoneos && "$(property CFBundleSupportedPlatforms:0)" == iPhoneOS ]] ||
  fail "产物不是 iPhone 真机应用。"
[[ "$(property CFBundleIdentifier)" == cn.zichord.music ]] || fail "应用标识不匹配。"
version="$(node -p 'require("./package.json").version')"
number="$(node -p 'require("./package.json").versionCode')"
[[ "$(property CFBundleShortVersionString)" == "$version" && "$(property CFBundleVersion)" == "$number" ]] ||
  fail "工程版本与 package.json 不符。"
binary="$app/$(property CFBundleExecutable)"
[[ -x "$binary" ]] || fail "缺少应用主程序。"
xcrun lipo "$binary" -verify_arch arm64
xcrun vtool -show-build "$binary" | grep -E 'platform[[:space:]]+IOS[[:space:]]*$' >/dev/null ||
  fail "主程序未针对 iOS 真机编译。"
for resource in main.jsbundle user-api-preload.js icomoon.ttf PrivacyInfo.xcprivacy; do
  [[ -s "$app/$resource" ]] || fail "缺少资源 $resource"
done
for framework in "$app"/Frameworks/*.framework; do
  [[ -d "$framework" ]] || continue
  xcrun lipo "$framework/$(basename "$framework" .framework)" -verify_arch arm64
done

stage="$(mktemp -d "$build/ipa.XXXXXXXX")"
trap 'rm -rf "$stage"' EXIT
mkdir "$stage/Payload"
ditto --norsrc --noextattr "$app" "$stage/Payload/ZChordMobile.app"
if [[ "${ZC_PNG_ICONS:-0}" == 1 ]]; then
  python3 - "$stage/Payload/ZChordMobile.app" <<'PY'
import json, pathlib, plistlib, shutil, sys
app = pathlib.Path(sys.argv[1])
icons = pathlib.Path("ios/ZChordMobile/Images.xcassets/AppIcon.appiconset")
info_path = app / "Info.plist"
info = plistlib.loads(info_path.read_bytes())
variants = {"iphone": [], "ipad": []}
for image in json.loads((icons / "Contents.json").read_text())["images"]:
    device = image["idiom"]
    if device not in variants:
        continue
    base = "AppIcon" + image["size"]
    scale = "@" + image["scale"] if image["scale"] != "1x" else ""
    suffix = "~ipad" if device == "ipad" else ""
    dest = app / (base + scale + suffix + ".png")
    shutil.copyfile(icons / image["filename"], dest)
    if base not in variants[device]:
        variants[device].append(base)
for device, key in (("iphone", "CFBundleIcons"), ("ipad", "CFBundleIcons~ipad")):
    info[key] = {"CFBundlePrimaryIcon": {"CFBundleIconFiles": variants[device]}}
for name in ("AppIcon60x60@2x.png", "AppIcon60x60@3x.png", "AppIcon76x76@2x~ipad.png"):
    if not (app / name).is_file():
        raise SystemExit("Missing icon " + name)
info.pop("UILaunchStoryboardName", None)
info["UILaunchScreen"] = {"UIImageName": "AppIcon60x60"}
info_path.write_bytes(plistlib.dumps(info, fmt=plistlib.FMT_BINARY))
PY
else
  [[ -s "$app/Assets.car" && -d "$app/LaunchScreen.storyboardc" ]] || fail "图标或启动页面编译失败。"
fi
output="ZChordMobile-v$version-$number-arm64-unsigned.ipa"
( cd "$stage" && /usr/bin/zip -qry "$output" Payload )
/usr/bin/unzip -tq "$stage/$output"
mv "$stage/$output" "$build/$output"
printf '\n未签名 iPhone 真机包已生成\n%s\n' "$build/$output"
/usr/bin/shasum -a 256 "$build/$output"
