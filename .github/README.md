# 知弦音乐 · ZChord Mobile

知弦音乐是一个基于 React Native 的移动端音乐播放器。项目从洛雪音乐移动版（LX Music Mobile）改造而来，沿用其播放、歌单和歌词等功能，在此基础上加入知弦的应用标识、蓝绿配色，以及对自有歌单和榜单接口的接入。 [上游源码](https://github.com/lyswhut/lx-music-mobile) · [上游说明](../zchord-mobile/UPSTREAM.md)

## 主要功能

- 播放本地曲目，查看播放队列、播放详情和歌词。
- 搜索曲目和歌单，浏览歌单与排行榜。
- 管理收藏、自建歌单和下载记录。

## 界面预览

以下为已有的移动端改版设计稿。曲目、榜单及下载进度为界面示例，实际界面以运行版本为准。

### 主要页面

搜索结果、歌单、排行榜、我的列表、歌曲多选和下载管理。

![六个移动端主要页面的深色设计稿](images/mobile-overview.png)

### 交互细节

歌曲操作菜单、音源筛选和下载音质选择。

![歌曲操作、音源筛选和下载音质选择的弹层设计稿](images/mobile-interactions.png)

## 本地开发

源码位于 `zchord-mobile/`。Android 调试需要 Node.js 18 或以上版本、JDK 17 和 Android SDK。仓库包含 iOS 工程，构建和运行仍待验证。 [开发说明](../zchord-mobile/README.md) · [Apache 2.0 许可证](../zchord-mobile/LICENSE)
