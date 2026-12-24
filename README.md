# 扫雷 · Minesweeper

一个最经典的单文件扫雷网页游戏，纯 HTML + CSS + JavaScript，无任何依赖。

## 玩法

- 用底部按钮切换三种模式：**⛏ 排雷** / **🚩 插旗** / **✋ 拖动**
- 排雷模式点格子翻开，插旗模式点格子插旗
- 双指捏合缩放棋盘（100%–300%），放大后用「拖动」模式单指平移
- 在数字格上双击，可快速翻开周围格子（需已插满对应数量的旗子）
- 首次点击永远安全

## 在手机上玩

- 网页版：直接用浏览器打开 `index.html`
- Android：安装 `android/out/Minesweeper-1.2.1.apk`（WebView 版，离线可玩）
- 右下角「切换到悬浮窗」可在桌面上移动窗口玩（首次会请求悬浮窗权限）

## 难度

- 初级：9×9，10 颗雷
- 中级：16×16，40 颗雷
- 高级：16×30，99 颗雷
- 自定义：自己填行数、列数和雷数
- 极速模式：长按中间笑脸，随机生成棋盘与雷数

## 关于与免责声明

右下角「关于」可以查看免责声明、star 引导与作者主页；首次启动时会强制显示免责声明 5 秒。
关于弹窗右上角的「后门」按钮可切换无敌模式（开启期间踩雷也不会失败）。
后门来路：玩游戏时实在打不过，于是加了个后门。

## 本地运行

直接用浏览器打开 `index.html` 即可。

## 在线试玩

开启 GitHub Pages 后可通过网页访问（在仓库 Settings → Pages 中选择 `main` 分支根目录）。

## License

MIT

## Android APK

`android/out/Minesweeper-1.2.1.apk` 是 WebView 打包版，安装后离线可玩（与网页版本一致）。

## 构建 APK

工程在 `android/`，Release 版用本机 debug 证书签名（可直接安装），产物：
`android/out/Minesweeper-1.2.1.apk`。

本机（aarch64 手机 Ubuntu）构建时 aapt2 需要 qemu 包装，详见 `android/build_apk.md`：

```bash
export ANDROID_HOME=/opt/android-sdk
cd android
gradle assembleRelease -Pandroid.aapt2FromMavenOverride=/root/bin/aapt2/aapt2 --offline
```
