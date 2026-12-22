# 知弦音乐 iOS 端

最低系统为 iOS / iPadOS 14.0，应用标识为 `cn.zichord.music`。项目与 Android 共享心动首页、手势、歌曲搜索、排行榜、歌单、播放队列、下载任务、主题和同步协议。Metro 通过 `.ios.ts` 和 `.ios.tsx` 选择平台实现。原生导航使用 React Native 旧架构。

## 本地启动

在 Mac 上安装完整 Xcode 和 iOS 模拟器运行时，首次启动 Xcode 时完成组件安装。使用 Node.js 22、Ruby 3.3 和 Bundler 即可按下面的步骤准备工程。所有命令都在 `zchord-mobile/` 目录执行。

```sh
xcodebuild -version
xcrun --sdk iphonesimulator --show-sdk-path
npm ci
bundle install
npm run ios:pods
npm run ios
```

如果系统当前选中 Command Line Tools，可以在 Xcode 的 Settings → Locations → Command Line Tools 中选中完整 Xcode。使用 nvm 时，在已启用 Node 的终端中安装 Pods。若 Xcode 脚本仍找不到 Node，可执行 `printf 'export NODE_BINARY="%s"\n' "$(command -v node)" > ios/.xcode.env.local` 更新本机路径。

调试服务端口为 8082，可用 `npm start` 单独启动。依赖安装时的 `postinstall` 会修正中文工作目录下的 Metro 检测和 iOS 下载取消回调，请保留该步骤。更换原生依赖后重新执行 `npm run ios:pods`。

真机调试请用 `open ios/ZChordMobile.xcworkspace` 打开工作区，选择 ZChordMobile 的 Signing & Capabilities，设置能使用该 Bundle ID 的开发团队，再选择设备运行。发布归档使用 Release 配置，需要相应的签名和描述文件。仓库中不保存证书或私钥。

## 验证

| 命令 | 环境和检查内容 |
| --- | --- |
| `npm run ios:verify` | 安装 JS 依赖后，在有 Command Line Tools、Python 3 和 Ruby 的 Mac 上执行。检查两套 TypeScript 配置、播放队列和手势、存储及歌词、原生音频标签、缓存、下载回调、同步加密、工程资源、Metro 和 Hermes。 |
| `npm run ios:test` | 使用 Xcode 在 iPhone 模拟器中编译 Release 并运行 XCTest。检查首页挂载、原生模块、字体、音源预加载脚本和脚本请求回调。优先选择已启动的 iPhone。 |
| `IOS_SIMULATOR_ID=<设备的 UDID> npm run ios:test` | 指定一个已安装的模拟器，可通过 `xcrun simctl list devices available` 查找 UDID，也可选择 iPad。 |

GitHub Actions 中的「iOS 模拟器验证」支持手动执行上述两组检查。它不会签名、归档或发布应用。仅通过本地代码与 macOS 框架检查，仍需在 Xcode 和真机上完成下列验收。

## 平台行为与真机验收

1. 首次启动时阅读并接受协议。检查心动首页上下切歌、搜索、歌单、榜单、主题切换、键盘遮挡、连续弹窗、横竖屏与 iPad 分屏。重新启动后核对语言、队列和播放进度。
2. 在「文件」中选取本地或 iCloud 音乐目录。检查中文、空格和特殊字符文件名，编辑封面、标签及歌词，重启后再次播放。应用依靠系统书签重新打开已授权的目录。跨设备恢复备份后，需重新授权或导入本地目录，Android 路径无法直接复用。
3. 从「文件」打开音频、`.lxmc` 备份和可信的 `.js` 音源。外部直接打开的音频会复制到应用的 `Documents/Music`。试用自定义音源时，检查初始化、切换、取消、搜索和播放。音源请求建议使用 HTTPS，普通 HTTP 受系统网络策略和工程中限定的域名例外约束。
4. 连续播放本地和网络歌曲，测试断网恢复、缓存、快进、倍速、锁屏切歌、控制中心封面、蓝牙按键、来电中断和耳机断开。播放器使用 AVFoundation，部分 OGG、APE 等编码可能无法解码。标签读写测试覆盖 MP3、FLAC、M4A、WAV 和 AIFF。
5. 检查应用内浮动歌词的拖动、锁定、翻译和罗马音。iOS 无法让歌词悬浮在其他应用上方。后台可将当前歌词行显示在系统播放信息中。定时结束会停止播放，应用保持打开。
6. 选择下载目录，验证排队、取消、重试、清理缓存和已下载文件回放。iOS 可能挂起后台任务，应检查回到前台后的状态。将歌单导出为 `.lxmc` 后用 Android 导入，再反向操作。连接局域网同步服务时按需允许本地网络访问。
7. 通过 `zchord://` 唤起应用，检查冷启动和运行中两种情况。版本更新只跳转至项目发布页，iOS 不执行 APK 安装。
