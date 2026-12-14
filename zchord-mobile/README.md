# 知弦音乐移动端 · zchord-mobile

Android applicationId 和 Java namespace 为 `cn.zichord.music`，iOS 主应用 Bundle ID 为 `cn.zichord.music`。应用使用 `zchord://` 作为链接协议。

## 本地开发

在 `zchord-mobile/` 目录使用 Node.js 18 或更新版本运行 `npm ci`。运行 `npm start` 可单独启动 Metro，端口为 8082。

- Android 使用 JDK 17、SDK Platform 36、Build Tools 35.0.0 和 NDK 26.1.10909125。通过 `ANDROID_HOME` 或 `android/local.properties` 指定 SDK 路径。运行 `npm run dev` 启动调试，或在 IDEA 中导入 `android/`。
- iOS 在 macOS 上安装 Xcode 和 CocoaPods，在 `ios/` 目录运行 `pod install`，再回到 `zchord-mobile/` 运行 `npm run ios`。iOS 构建和运行仍需验证。

[LX Music Mobile 上游说明](UPSTREAM.md) · [Apache 2.0 许可证](LICENSE)
