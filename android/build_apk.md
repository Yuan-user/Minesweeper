# 构建说明

本机(aarch64)构建需要 qemu 包装 x86_64 版 aapt2：

```bash
export ANDROID_HOME=/opt/android-sdk ANDROID_SDK_ROOT=/opt/android-sdk
cd android
gradle assembleRelease -Pandroid.aapt2FromMavenOverride=/root/bin/aapt2/aapt2 --offline
```

产物：`android/app/build/outputs/apk/release/app-release.apk`
