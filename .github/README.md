<p align="center">
  <img src="../zchord-mobile/doc/images/icon.png" width="88" alt="知弦音乐图标">
</p>

<h1 align="center">知弦音乐 · ZChord Mobile</h1>

<p align="center">
  <a href="https://zchord.wikicv.cn/">临时官网</a> ·
  <a href="https://github.com/zc1248856165/zchord-mobile/releases/latest">下载 Android 版</a> ·
  <a href="https://github.com/zc1248856165/zchord-mobile/releases">iOS 测试包</a> ·
  <a href="../zchord-mobile/CHANGELOG.md">更新记录</a>
</p>

<p align="center"><sub>知弦音乐基于洛雪音乐移动版（LX Music Mobile）修改而来。此安装包仅供个人测试，请在安装后 24 小时内卸载应用并删除 APK 文件。</sub></p>

> 知弦音乐的正式官网域名为 `www.zchord.cn`。备案期间，请访问临时官网 [zchord.wikicv.cn](https://zchord.wikicv.cn/)。

知弦音乐是一款基于 React Native 的移动端音乐播放器，支持搜索歌曲、浏览歌单和排行榜、播放本地音乐、查看歌词，以及管理收藏和下载。

**[v1.12.0 · 知弦首页与单手切歌](https://github.com/zc1248856165/zchord-mobile/releases/tag/v1.12.0)**　2026-12-19

<sub>下方是「知弦绿意」主题的界面效果图，使用示例曲目、歌单和搜索记录。</sub>

在「知弦」上下滑动切歌，横向拖动波形调整进度。点右上角的模式按钮，就能在「心动模式」和「发现新歌」之间切换，分别调整推荐比例。

![知弦首页、心动模式与发现新歌的推荐比例、播放队列](images/v1.12.0/heart.png)

## 歌单与搜索

打开「搜索」先看推荐歌单。按语种切换，点「换一批」刷新推荐，或向下滑动按风格、场景、情感和主题筛选。进入搜索框可以查歌曲或歌单，点历史记录可按原类型再次搜索。

![推荐歌单、按风格筛选更多歌单、歌曲与歌单的综合搜索](images/v1.12.0/search.png)

## 本地歌曲与歌单

导入歌曲后，知弦优先显示文件里的封面，缺少可用图片时会尝试联网匹配。纯本地歌单也能显示封面。打开歌单后，可以逐首或按区间选择，再批量下载、添加到歌单、收藏或移除。

![我的列表、本地歌单封面和曲目、逐首与区间选择](images/v1.12.0/library.png)

## 主题与设置

在「设置 → 外观与界面」预览 19 款内置主题。常用的音乐设置放在首页，其余 9 项收进「更多设置」。下面是 Android 实机上的设置首页、更多设置和播放设置。

![知弦绿意的设置首页、更多设置和播放设置实机画面](images/mobile-settings.png)

<details>
<summary>查看 v1.11.0 和 v1.10.0 的更新及早期设计稿</summary>

**[v1.11.0 · 歌单发现与搜索](../zchord-mobile/CHANGELOG.md)**　2026-12-17　源码更新

在「歌单」按语种浏览，点「换一批」获取新的推荐，或在推荐区向下滑动，按风格、场景、情感和主题继续探索。导入其他平台的歌单时，可先预览封面和曲目数。

**[v1.10.0 · 知弦绿意](https://github.com/zc1248856165/zchord-mobile/releases/tag/v1.10.0)**　2026-12-16

新安装默认使用「知弦绿意」。深绿色背景衬托专辑封面，播放键和进度条沿用知弦图标的蓝绿渐变。点按底部播放栏的空白处就能打开播放页。

![知弦绿意原型中的歌单推荐、正在播放和我的列表](images/mobile-overview.png)

### 歌单与多选

打开歌单后，可以逐首勾选，或用区间选择连续选中多首歌曲，再批量下载、添加到歌单或收藏。

![知弦绿意原型中的歌单详情、区间与逐首选择、下载管理](images/mobile-interactions.png)

以上两组为早期「知弦绿意」原型，使用示例曲目和下载进度。

</details>

## 下载安装

前往 [GitHub Releases](https://github.com/zc1248856165/zchord-mobile/releases/latest) 下载 APK。多数新款安卓手机可以选择 `arm64-v8a`，不确定设备架构时选 `universal` 通用包。下载页提供 SHA-256 校验文件。

iOS 测试包可在[全部发布版本](https://github.com/zc1248856165/zchord-mobile/releases)中找到，支持 iOS 14 及以上的 arm64 真机。文件名带有 `unsigned` 的 IPA 尚未签名，普通 iPhone 直接下载后无法安装。

## 项目来源与开发

知弦基于 [LX Music Mobile](https://github.com/lyswhut/lx-music-mobile) 开发，沿用其播放、歌单与歌词功能，重新设计了应用图标、主题、播放器和设置界面，并接入知弦的歌单和榜单接口。

源码位于 [zchord-mobile](../zchord-mobile/)。Android 开发需要 Node.js 18 或更高版本、JDK 17 和 Android SDK。iOS 开发请参阅 [iOS 构建与验收说明](../zchord-mobile/ios/README.md)。

[开发说明](../zchord-mobile/README.md) · [上游说明](../zchord-mobile/UPSTREAM.md) · [Apache 2.0 许可证](../zchord-mobile/LICENSE)
