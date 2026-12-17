# Android 真机运行路线

本文档描述当前 Rust 核心如何接入 Android App。项目不复刻任何商业游戏，目标是原创 3D MOBA 的高性能核心。

## 当前结构

```text
rust-core/game_core
  纯 Rust 玩法核心：实体、队伍、属性、KDA、装备、战斗、碰撞。

rust-core/android_bridge
  Android native bridge，导出 JNI 符号，生成 libmoba_core.so。
```

## 安装 Rust Android target

```bash
rustup target add aarch64-linux-android
rustup target add armv7-linux-androideabi
rustup target add x86_64-linux-android
cargo install cargo-ndk
```

## 构建 Android so

在项目根目录执行：

```bash
cargo ndk -p 21 -t arm64-v8a -o android/app/src/main/jniLibs build --release -p android_bridge
```

产物示例：

```text
android/app/src/main/jniLibs/arm64-v8a/libmoba_core.so
```

## Kotlin 薄壳示例

```kotlin
package com.originalmoba

object NativeGame {
    init {
        System.loadLibrary("moba_core")
    }

    external fun nativeCreate(): Long
    external fun nativeDestroy(handle: Long)
    external fun nativeTick(handle: Long, dt: Float)
    external fun nativeMoveEntity(handle: Long, entityId: Int, dx: Float, dz: Float): Boolean
    external fun nativeBasicAttack(handle: Long, sourceId: Int, targetId: Int): Boolean
    external fun nativeEntityCount(handle: Long): Int
    external fun nativeBuyItem(handle: Long, heroId: Int, itemIndex: Int): Boolean
    external fun nativeRecall(handle: Long, heroId: Int): Boolean
    external fun nativeRecover(handle: Long, heroId: Int): Boolean
    external fun nativeEntityGold(handle: Long, entityId: Int): Int
}
```

## 后续扩展

- 增加 binary snapshot，避免 JNI 高频传对象。
- 增加 Rust 战斗日志 ring buffer。
- 增加 Android 渲染层：可以继续 WebView/Three.js，也可以后续切 wgpu/Bevy。
- 增加服务器复用 `game_core`。
- 增加 deterministic tick，支持回放和同步。
