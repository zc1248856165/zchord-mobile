<p align="center">
  <img src="../zchord-mobile/doc/images/icon.png" width="88" alt="知弦音乐图标">
</p>

<h1 align="center">知弦音乐 · ZChord Mobile</h1>

<p align="center">
  <a href="https://zchord.wikicv.cn/">临时官网</a> ·
  <a href="https://github.com/zc1248856165/zchord-mobile/releases/latest">下载 Android 版</a> ·
  <a href="../zchord-mobile/CHANGELOG.md">更新记录</a>
</p>

<p align="center"><sub>知弦音乐基于洛雪音乐移动版（LX Music Mobile）修改而来。此安装包仅供个人测试，请在安装后 24 小时内卸载应用并删除 APK 文件。</sub></p>

> 知弦音乐的正式官网域名为 `www.zchord.cn`。备案期间，请访问临时官网 [zchord.wikicv.cn](https://zchord.wikicv.cn/)。

知弦音乐是一款基于 React Native 的移动端音乐播放器，支持搜索歌曲、浏览歌单和排行榜、播放本地音乐、查看歌词，以及管理收藏和下载。

**[v1.12.0 · 知弦首页与单手切歌](https://github.com/zc1248856165/zchord-mobile/releases/tag/v1.12.0)**　2026-12-19

在「知弦」听相似推荐，或切到「发现新歌」探索热门歌单。点右上角的模式按钮即可调整推荐比例。从屏幕中下部上滑切歌、下滑听上一首，在波形上横向拖动可调整进度。

「搜索」默认展示歌单，点放大镜就能查找歌曲或歌单，两类搜索记录集中显示。导入本地歌曲后，如果文件里没有可用封面，知弦会尝试联网查找。

**[v1.11.0 · 歌单发现与搜索](../zchord-mobile/CHANGELOG.md)**　2026-12-17　源码更新

在「歌单」按语种浏览，点「换一批」获取新的推荐，或在推荐区向下滑动，按风格、场景、情感和主题继续探索。导入其他平台的歌单时，可先预览封面和曲目数。

**[v1.10.0 · 知弦绿意](https://github.com/zc1248856165/zchord-mobile/releases/tag/v1.10.0)**　2026-12-16

新安装默认使用「知弦绿意」。深绿色背景衬托专辑封面，播放键和进度条沿用知弦图标的蓝绿渐变。点按底部播放栏的空白处就能打开播放页。

![知弦绿意原型中的歌单推荐、正在播放和我的列表](images/mobile-overview.png)

## 歌单与多选

打开歌单后，可以逐首勾选，或用区间选择连续选中多首歌曲，再批量下载、添加到歌单或收藏。

![知弦绿意原型中的歌单详情、区间与逐首选择、下载管理](images/mobile-interactions.png)

以上两组为「知弦绿意」交互原型截图，使用示例曲目和下载进度。

## 主题与设置

在「设置 → 外观与界面」预览 19 款内置主题。常用的音乐设置放在首页，其余 9 项收进「更多设置」。下面是 Android 实机上的设置首页、更多设置和播放设置。

![知弦绿意的设置首页、更多设置和播放设置实机画面](images/mobile-settings.png)

## 下载安装

前往 [GitHub Releases](https://github.com/zc1248856165/zchord-mobile/releases/latest) 下载 APK。多数新款安卓手机可以选择 `arm64-v8a`，不确定设备架构时选 `universal` 通用包。下载页提供 SHA-256 校验文件。

## 项目来源与开发

知弦基于 [LX Music Mobile](https://github.com/lyswhut/lx-music-mobile) 开发，沿用其播放、歌单与歌词功能，重新设计了应用图标、主题、播放器和设置界面，并接入知弦的歌单和榜单接口。

源码位于 [zchord-mobile](../zchord-mobile/)。Android 开发需要 Node.js 18 或更高版本、JDK 17 和 Android SDK。仓库包含 iOS 工程，目前仅发布 Android 安装包。

[开发说明](../zchord-mobile/README.md) · [上游说明](../zchord-mobile/UPSTREAM.md) · [Apache 2.0 许可证](../zchord-mobile/LICENSE)
