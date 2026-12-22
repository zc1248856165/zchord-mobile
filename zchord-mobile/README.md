# 知弦音乐移动端 · zchord-mobile

知弦音乐的正式官网域名为 `www.zchord.cn`。备案期间，请访问临时官网 [zchord.wikicv.cn](https://zchord.wikicv.cn/)。

[下载 Android 版](https://github.com/zc1248856165/zchord-mobile/releases/latest) · [更新记录](CHANGELOG.md)

<sub>知弦音乐基于洛雪音乐移动版（LX Music Mobile）修改而来。此安装包仅供个人测试，请在安装后 24 小时内卸载应用并删除 APK 文件。</sub>

Android applicationId 和 Java namespace 为 `cn.zichord.music`，iOS 主应用 Bundle ID 为 `cn.zichord.music`。应用使用 `zchord://` 作为链接协议。

## 本地开发

在 `zchord-mobile/` 目录使用 Node.js 18 或更新版本运行 `npm ci`。运行 `npm start` 可单独启动 Metro，端口为 8082。

- Android 使用 JDK 17、SDK Platform 36、Build Tools 35.0.0 和 NDK 26.1.10909125。通过 `ANDROID_HOME` 或 `android/local.properties` 指定 SDK 路径。运行 `npm run dev` 启动调试，或在 IDEA 中导入 `android/`。
- iOS 目标系统为 iOS / iPadOS 14.0 及以上。安装完整 Xcode、模拟器和 Bundler 后，在当前目录依次运行 `bundle install`、`npm run ios:pods` 和 `npm run ios`。详见 [iOS 构建与验收说明](ios/README.md)。

## 应用图标

「蓝弧」原图位于 [doc/images/icon.png](doc/images/icon.png)。需要重新导出图标时，在 `zchord-mobile/` 下用 JDK 17 运行 `java scripts/GenerateAppIcons.java`。脚本从原图生成 Android、iOS、横屏侧栏和通知栏资源，正常构建无需执行。

## 主题与版本

内置主题配色保存在 [palettes.json](src/theme/themes/palettes.json)。修改配色后运行 `npm run build:theme`，并一并提交生成的 `themes.ts`。新安装默认使用「知弦绿意」。

Android 从 `package.json` 读取版本号与构建号。v1.12.0 的构建号为 84，通用包版本码为 84000，四个分架构包依次为 84001 至 84004。后续版本需同步更新锁文件、iOS 工程、[更新记录](CHANGELOG.md) 和 `publish/` 下的版本信息。

在 `android/` 运行 `./gradlew :app:assembleRelease`。发布前使用同一份正式签名签署并验证各架构 APK，私钥和签名配置保存在仓库外。GitHub Release 标签采用 `v<版本号>`，附件包括 `zchord-mobile-v<版本号>-<架构>.apk`、`publish/version.json` 和 `SHA256SUMS.txt`。应用从最新正式 Release 读取版本信息。

[LX Music Mobile 上游说明](UPSTREAM.md) · [Apache 2.0 许可证](LICENSE)
