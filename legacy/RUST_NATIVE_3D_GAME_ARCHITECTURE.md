# 不使用 Three.js 的 Rust 原生 3D 游戏架构方案

> 本文档讨论一种不依赖 Three.js 的 Rust 主体 3D 游戏方案。目标是用 Rust 构建原创 3D MOBA 或类似实时对战游戏的客户端、核心逻辑和跨平台运行时。该路线更接近自研引擎或 Rust 游戏引擎路线，适合追求原生性能、跨平台核心统一、可控渲染管线和长期工程化的项目，但开发难度明显高于 Three.js Web 原型。

## 1. 总体结论

如果不用 Three.js，选择 Rust 作为主技术栈，主要有三条路线：

```text
路线 A：Rust + Bevy
路线 B：Rust + wgpu + 自研引擎层
路线 C：Rust 核心 + 原生 Android/iOS 壳 + 自研渲染/第三方渲染
```

最推荐的严肃路线是：

```text
Rust + wgpu + 自研轻量游戏引擎层
```

最适合快速试验 Rust 3D 的路线是：

```text
Rust + Bevy
```

最适合商业移动端但保守的路线是：

```text
Kotlin/Swift 薄壳 + Rust 核心 + wgpu/平台渲染
```

Rust 可以跑 Android，也可以跑 iOS。Rust 可以编译成 Android `.so`，也可以编译成 iOS static library/framework。Rust 也可以直接通过 `android-activity`、`winit`、`wgpu` 或游戏框架创建原生窗口和渲染上下文。但这不代表全 Rust 移动端开发会很简单。真正难点在平台生命周期、输入、资源、音频、UI、调试、打包、SDK 集成和移动端适配。

## 2. Rust 原生路线的优点

Rust 主体 3D 架构的优势：

- 性能上限高。
- 内存安全。
- 适合写确定性战斗模拟。
- 适合写高性能碰撞、寻路、AI。
- 适合 Android/iOS/桌面/服务器共享核心逻辑。
- 适合做帧同步、回放、反作弊校验。
- 可以使用 `wgpu` 跨 Vulkan、Metal、DX12、WebGPU。
- 可以用同一套 Rust 核心跑客户端和服务器。
- 不依赖浏览器和 WebView 性能限制。
- 更接近原生 App 和商业游戏运行时。

对于 MOBA，Rust 的强项尤其体现在：

- 多单位模拟。
- 碰撞查询。
- 寻路。
- 技能命中判定。
- Buff 叠加。
- 战斗日志。
- 回放复现。
- 网络协议。
- 服务端房间。

如果你想把核心玩法做得非常稳定、可复现、可校验，Rust 是很强的。

## 3. Rust 原生路线的缺点

Rust 原生 3D 的主要问题不是“能不能做”，而是“要自己做太多”。

你需要补齐：

- 场景系统。
- 资源加载。
- 材质系统。
- 动画系统。
- 粒子系统。
- UI 系统。
- 输入系统。
- 音频系统。
- 编辑器工具。
- 移动端打包。
- Android/iOS 生命周期。
- 第三方 SDK 接入。
- 性能调试工具。

Unity/UE5 已经提供很多。Three.js 至少提供 Web 3D 场景和模型加载。Rust 原生路线更底层，意味着工程自由度更高，但初期效率更低。

如果项目还在频繁改地图、UI、按钮、商店、数据面板、技能图标、草丛、野区布局，Rust 原生会比 Three.js 慢很多。Rust 更适合规则相对稳定后深化。

## 4. 推荐总体架构

```text
app/
  platform/        Android/iOS/desktop platform glue
  renderer/        wgpu renderer, materials, lights, shadows
  engine/          ECS, scene, state machine, events, time
  gameplay/        hero, minion, tower, jungle, skill, buff, item
  physics/         collision, spatial hash, navmesh, steering
  net/             protocol, snapshots, rollback, sync
  assets/          glTF, textures, audio, manifests
  ui/              egui/slint/custom UI
  tools/           editor, profiler, replay viewer
  server/          optional Rust authoritative server
```

核心原则：

```text
渲染和玩法分离。
平台和核心分离。
数据和逻辑分离。
客户端和服务器共享核心规则。
输入转命令。
状态变化可日志化。
战斗结果可回放。
```

## 5. 技术选型一：Bevy

Bevy 是 Rust 生态最知名的游戏引擎之一。

优点：

- Rust 原生。
- ECS 很强。
- 插件系统清晰。
- 使用 wgpu。
- 支持 2D/3D。
- 社区活跃。
- 适合快速搭 Rust 游戏原型。

缺点：

- 移动端商业成熟度不如 Unity。
- 编辑器能力有限。
- 资源管线还需要自己补。
- UI 和复杂动画工作流不如 Unity。
- 大型 3D 手游仍然需要大量自研。

适合：

- Rust 游戏原型。
- ECS 架构项目。
- 桌面优先项目。
- 愿意跟随 Bevy 生态演进的项目。

不适合：

- 立即做商业移动端大项目。
- 强依赖成熟编辑器的美术团队。
- 需要大量现成移动端 SDK 插件的项目。

## 6. 技术选型二：wgpu 自研引擎

`wgpu` 是 Rust 跨平台图形抽象层，可以跑 Vulkan、Metal、DX12、WebGPU。

优点：

- 渲染管线完全可控。
- 跨平台能力强。
- 性能潜力高。
- 可面向 Android/iOS/桌面/Web。
- 适合长期自研引擎。

缺点：

- 开发成本高。
- 需要自己写场景、材质、模型加载、动画、后处理。
- 调试复杂。
- 对图形工程能力要求高。

wgpu 适合你想要真正摆脱 WebView 和 Three.js 限制，并愿意投入自研引擎成本的情况。

推荐渲染模块：

```text
renderer/
  device.rs
  swapchain.rs
  pipeline.rs
  mesh.rs
  material.rs
  texture.rs
  camera.rs
  light.rs
  shadow.rs
  postprocess.rs
  render_graph.rs
  gpu_particles.rs
```

## 7. 技术选型三：macroquad / Fyrox / 其他框架

`macroquad` 简单，适合快速做轻量游戏，但复杂 3D MOBA 不够理想。

`Fyrox` 是 Rust 游戏引擎，提供更多传统引擎功能，但生态和成熟度仍需评估。

如果目标是严肃 3D MOBA，最终还是要在 Bevy 或 wgpu 自研之间选。

## 8. Android 方案

Rust 可以直接跑 Android，但通常仍然需要 Android 工程壳。

最少原生方案：

```text
Gradle + AndroidManifest + MainActivity 极薄壳
Rust 负责主循环、渲染、游戏逻辑
```

可用组件：

- `cargo-ndk`
- `android-activity`
- `winit`
- `wgpu`
- `ndk` crate

构建目标：

```bash
rustup target add aarch64-linux-android
rustup target add armv7-linux-androideabi
rustup target add x86_64-linux-android
```

构建：

```bash
cargo install cargo-ndk
cargo ndk -t arm64-v8a -o app/src/main/jniLibs build --release
```

如果你全 Rust，仍然绕不开：

- Gradle。
- AndroidManifest。
- 签名。
- AAB/APK。
- 权限。
- 生命周期。
- 输入法。
- 横竖屏。
- 刘海屏。
- SDK 接入。

所以比较稳的方式是 Kotlin 极薄壳，Rust 主逻辑。

## 9. iOS 方案

Rust 可以接 iOS。

目标：

```bash
rustup target add aarch64-apple-ios
rustup target add aarch64-apple-ios-sim
```

常见形式：

```text
Rust static library
Swift/Objective-C thin shell
Metal/wgpu rendering
```

iOS 上全 Rust 比 Android 更麻烦，因为 Xcode、签名、权限、生命周期、App Store 要求都绕不开。最稳还是 Swift 极薄壳 + Rust 核心。

## 10. 资源管线

不用 Three.js 后，资源管线更重要。

推荐：

```text
模型: glTF/GLB
纹理: KTX2/Basis 或平台压缩纹理
动画: glTF animation clips
音频: OGG/AAC
配置: RON/JSON/TOML
地图: 自定义 JSON + GLB
```

Rust 可用库：

- `gltf`
- `image`
- `ktx2`
- `rodio`
- `serde`
- `ron`
- `assets_manager`

资源导入工具链：

```text
Blender/Maya
-> GLB
-> gltf-transform optimize
-> meshopt/draco
-> texture compression
-> asset manifest
-> Rust asset loader
```

## 11. ECS 架构

Rust 很适合 ECS。

可选：

- Bevy ECS。
- `hecs`。
- `legion`。
- 自研轻量 ECS。

组件：

```rust
struct Transform { position: Vec3, rotation: Quat }
struct Health { hp: f32, max_hp: f32 }
struct Team { value: TeamId }
struct Movement { speed: f32, radius: f32 }
struct Combat { attack: f32, range: f32, cooldown: f32 }
struct Hero { hero_id: String }
struct Minion { lane_id: usize, waypoint: usize }
struct Tower { range: f32, tier: TowerTier }
```

系统：

```text
input_system
movement_system
collision_system
combat_system
skill_system
buff_system
minion_ai_system
tower_ai_system
render_sync_system
```

## 12. 状态机系统

需要统一状态机：

- 英雄状态机。
- 小兵状态机。
- 防御塔状态机。
- 野怪状态机。
- 技能状态机。
- Buff 状态机。

Rust 状态机可以用 enum：

```rust
enum HeroState {
    Idle,
    Moving,
    Attacking { timer: f32 },
    Casting { skill_id: SkillId, timer: f32 },
    Dead { respawn_timer: f32 },
}
```

优点是类型安全，状态数据可以绑定在 enum variant 上。

## 13. 战斗系统

Rust 很适合战斗结算。

```rust
struct DamageRequest {
    source: EntityId,
    target: EntityId,
    amount: f32,
    damage_type: DamageType,
}
```

结算流程：

```text
validate
collect modifiers
calculate damage
apply shield
apply hp change
emit combat log
check death
reward economy
update KDA
```

如果以后有服务器，客户端和服务器可以共享同一套 Rust 战斗核心。

## 14. 寻路与碰撞

Rust 适合高性能寻路。

阶段一：

```text
圆形单位
矩形墙体
圆形塔
steering avoidance
spatial hash
```

阶段二：

```text
A*
导航节点图
临时绕行点
```

阶段三：

```text
NavMesh
动态避障
局部 steering
```

可选库：

- `parry3d`
- `rapier3d`
- `pathfinding`
- 自研 spatial hash

## 15. UI 方案

Rust 原生 UI 是难点。

可选：

- `egui`：适合工具、调试面板、简单 UI。
- `slint`：适合跨平台 UI。
- 自研游戏 UI。
- Android/iOS 原生 UI 薄层。

如果做 MOBA，游戏内 UI 通常需要自绘或使用 egui/slint 混合。复杂商业 UI 用纯 Rust 会比 HTML/CSS 或 Android Compose 更慢。

## 16. 网络方案

Rust 网络很强。

可选：

- `tokio`
- `quinn` QUIC
- `tungstenite` WebSocket
- `serde`
- `bincode`
- `prost` protobuf

MOBA 推荐：

```text
原型：WebSocket 状态同步
进阶：UDP/QUIC 输入同步
严肃竞技：帧同步或服务器权威状态同步
```

## 17. 工具链

Rust 原生路线必须补工具。

需要：

- 地图编辑器。
- 技能编辑器。
- Buff 编辑器。
- 装备编辑器。
- VFX 编辑器。
- Profiler。
- Replay Viewer。
- Entity Inspector。

工具可以用桌面 Rust egui 做，也可以用 Web 工具生成 JSON/RON 配置。

比较现实的方式是：

```text
运行时 Rust
编辑器 Web/TypeScript
导出 JSON/RON 给 Rust 使用
```

这样仍然可以利用 Web 做工具，不必所有东西都 Rust。

## 18. 项目结构建议

```text
rust-moba/
  crates/
    game_core/
    render_wgpu/
    platform_android/
    platform_ios/
    client_app/
    server_app/
    editor_shared/
  assets/
    models/
    textures/
    audio/
    maps/
    configs/
  tools/
    asset_pipeline/
    map_editor/
    balance_checker/
```

核心 crate：

```text
game_core: 纯规则，无渲染，无平台依赖
render_wgpu: 渲染
client_app: 客户端主循环
server_app: 服务端
platform_android: Android glue
platform_ios: iOS glue
```

## 19. 和 Three.js 路线对比

Rust 原生优势：

- 性能潜力更高。
- 原生移动端更强。
- 核心逻辑更稳定。
- 客户端/服务器共享规则更自然。
- 更适合长期自研引擎。

Rust 原生劣势：

- 迭代慢。
- UI 难。
- 工具少。
- 资源管线要自建。
- 移动端集成复杂。
- AI coding 修改体验不如 Web 项目直接。

Three.js 优势：

- 快速迭代。
- Web UI 简单。
- 模型加载容易。
- AI coding 友好。
- 浏览器调试方便。

Three.js 劣势：

- 移动端性能上限低于原生。
- 复杂引擎能力要补。
- WebView 限制。

## 20. 推荐路线

如果你当前仍在频繁改玩法、地图、野区、UI，不建议立刻全 Rust。

如果你确认要摆脱 WebView、追求原生性能，并愿意投入更长周期，可以这样走：

```text
阶段 1：Rust game_core，把战斗、状态机、技能、Buff、装备写成纯 Rust crate
阶段 2：继续用当前 Web/Three.js 或简单可视化工具验证 game_core
阶段 3：使用 Bevy 或 wgpu 做 Rust 原生 3D 客户端原型
阶段 4：Android/iOS 薄壳接入
阶段 5：替换资源管线、动画、VFX、UI
阶段 6：服务端复用 game_core
```

这样比直接重写全客户端更稳。

## 21. 最终判断

不用 Three.js、全走 Rust 是可行的，但它是更重、更底层、更长期的路线。它适合你想做真正自研原生引擎或跨平台核心，而不是快速迭代 UI 和玩法。

如果目标是当前项目快速完善，Three.js 更快。如果目标是长期做高性能原生 3D MOBA，Rust 可以作为核心甚至主体，但要接受自研引擎成本。

最稳的长期折中：

```text
Rust game_core 先独立出来
Three.js 继续做可视化和快速迭代
等规则稳定后，再用 Bevy/wgpu 做 Rust 原生客户端
```
