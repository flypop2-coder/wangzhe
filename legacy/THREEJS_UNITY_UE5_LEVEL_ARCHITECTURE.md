# Three.js 追赶 Unity/UE5 工程能力的架构方案

> 本文档讨论的是如何让 `Three.js` 项目在工程能力、视觉表现、工具链和运行时架构上尽量接近 Unity/UE5，而不是承诺 Three.js 能完整复制 Unity 或 UE5。Unity 和 UE5 是完整商业引擎，包含编辑器、渲染管线、资源系统、动画、物理、蓝图/脚本、Profiler、平台打包和大量工具。Three.js 是 Web 3D 渲染库。要接近 Unity/UE5，需要在 Three.js 之上自建一整套轻量游戏引擎层。

## 1. 结论先行

如果目标是“最终玩家肉眼看到的画面和玩法体验接近 Unity/UE5 项目”，Three.js 可以在部分场景接近，尤其是 Web 端、卡通风、低中复杂度 3D、MOBA 沙盘、编辑器型产品、交互展示和中型游戏。

如果目标是“完整替代 Unity/UE5 的工业化能力”，Three.js 本身不够。你需要额外构建：

- 渲染管线。
- 资源管线。
- 场景系统。
- 实体组件系统。
- 状态机系统。
- 动画状态机。
- 粒子和特效系统。
- 物理和碰撞系统。
- 寻路系统。
- UI 系统。
- 网络同步系统。
- 编辑器和调试器。
- Profiler。
- 移动端适配和打包管线。
- 热更新/资源版本管理。
- 可选 Rust/WASM 高性能核心。

推荐总架构：

```text
Three.js 渲染核心
+ TypeScript 游戏引擎层
+ 数据驱动配置系统
+ Web 编辑器工具链
+ Rust/WASM 高性能核心
+ Web/PWA/Capacitor 移动端部署
```

也就是说，不应该把 Three.js 当 Unity 用，而应该把 Three.js 当“渲染后端”，在它上面构建自己的原创 Web 游戏引擎。

## 2. 总体分层架构

建议分成七层：

```text
平台层 Platform
  Browser / PWA / Capacitor / Android WebView / iOS WebView

渲染层 Rendering
  Three.js / WebGL2 / WebGPU Renderer / Post Processing / Shader / VFX

引擎层 Engine
  Scene / Entity / Component / StateMachine / Time / Input / EventBus

玩法层 Gameplay
  Hero / Minion / Tower / Skill / Buff / Item / Combat / Economy / AI

数据层 Data
  JSON / TypeScript Config / GLB Manifest / Map Data / Balance Tables

工具层 Tools
  Map Editor / Skill Editor / VFX Editor / Inspector / Profiler / Replay

高性能核心 Optional Core
  Rust/WASM / Rust Server / Collision / Nav / Combat Simulation
```

Unity/UE5 的优势是这些层已经高度集成。Three.js 的优势是轻量、透明、Web 原生、AI coding 友好。要追赶 Unity/UE5，不是单纯多写几个函数，而是要系统性补齐这些层。

## 3. 渲染架构

Unity 有 URP/HDRP，UE5 有 Nanite、Lumen、材质编辑器和强大的后处理。Three.js 默认没有这些完整能力，但可以建立自己的渲染管线。

推荐渲染模块：

```text
render/
  renderer.ts
  scene-manager.ts
  camera-system.ts
  lighting-system.ts
  material-library.ts
  postprocess.ts
  shadow-system.ts
  lod-system.ts
  instancing-system.ts
  vfx-system.ts
```

关键能力：

- 使用 `WebGLRenderer`，后期评估 `WebGPURenderer`。
- 支持 PBR 材质和 GLB 模型。
- 支持 KTX2 压缩纹理。
- 支持 Draco/Meshopt 模型压缩。
- 支持 Bloom、Color Grading、FXAA/SMAA。
- 支持 LOD。
- 支持 InstancedMesh 批量渲染小兵、草丛、石墙、装饰物。
- 支持对象池，避免频繁创建销毁 Mesh。
- 支持渲染质量分级：低/中/高/极高。
- 支持移动端关闭昂贵后处理和阴影。

移动端 MOBA 推荐渲染预算：

```text
Draw Call: 50 - 150
屏幕内骨骼角色: 10 - 30
英雄模型: 5k - 15k 三角面
小兵模型: 500 - 3k 三角面
贴图: 512 或 1024
实时阴影: 尽量少
透明粒子: 严格控制
```

要接近 Unity/UE5，重点不是盲目加高画质，而是构建“可控画质等级”和“资源预算规则”。

## 4. 资源管线

Unity/UE5 的资源导入非常强。Three.js 项目必须自建资源管线。

推荐格式：

```text
模型: GLB/glTF
纹理: KTX2/Basis
音频: OGG/MP3/AAC
配置: JSON/TS
动画: GLB Animation Clips
特效: JSON + Texture Atlas
地图: JSON + GLB Static Mesh
```

资源目录：

```text
assets/
  heroes/
  minions/
  monsters/
  towers/
  maps/
  vfx/
  textures/
  audio/
  ui/
```

资源清单：

```ts
export const assets = {
  heroes: {
    armorVanguard: {
      model: '/assets/heroes/armor-vanguard.glb',
      textureQuality: ['512', '1024'],
      preload: true
    }
  },
  vfx: {
    skyStrike: {
      atlas: '/assets/vfx/sky-strike.ktx2',
      config: '/assets/vfx/sky-strike.json'
    }
  }
}
```

资源构建流程：

```text
Blender/Maya 导出 GLB
-> gltf-transform 优化
-> Meshopt/Draco 压缩
-> KTX2 纹理压缩
-> 生成 manifest
-> Vite 构建
-> CDN/PWA 缓存
```

需要建立自动检查：

- 模型面数是否超标。
- 贴图尺寸是否超标。
- 材质数量是否过多。
- 动画骨骼数量是否过多。
- GLB 是否包含无用节点。
- 是否缺失压缩纹理。

这部分是追赶 Unity/UE5 的关键。没有资源管线，Three.js 项目很容易因为资源失控而性能崩溃。

## 5. ECS 与状态机

Unity 的 GameObject + Component 模式，本质上是一种对象组件架构。UE5 也有 Actor/Component。Three.js 项目应该建立自己的 ECS 或轻量组件系统。

推荐实体结构：

```ts
interface Entity {
  id: string
  type: EntityType
  team: Team
  transform: TransformComponent
  stats?: StatsComponent
  combat?: CombatComponent
  movement?: MovementComponent
  render?: RenderComponent
  stateMachine?: StateMachine
}
```

系统按职责更新：

```text
InputSystem
MovementSystem
CollisionSystem
CombatSystem
SkillSystem
BuffSystem
AISystem
AnimationSystem
RenderSyncSystem
UISystem
```

状态机用于管理复杂行为：

- 英雄状态机。
- 小兵状态机。
- 野怪状态机。
- 防御塔状态机。
- 技能状态机。
- Buff 状态机。
- UI 状态机。
- 网络状态机。

状态机示例：

```ts
type HeroState = 'idle' | 'moving' | 'attacking' | 'casting' | 'dead' | 'respawning'

interface State {
  enter?(): void
  update(dt: number): void
  exit?(): void
}
```

要接近 Unity/UE5，状态机必须可调试：

- 显示当前状态。
- 记录状态转移日志。
- 支持回放。
- 支持暂停单步。
- 支持 Inspector 查看实体组件。

## 6. 动画系统

Three.js 支持 `AnimationMixer`，但没有 Unity Animator Controller 或 UE Animation Blueprint。需要自建动画状态机。

动画模块：

```text
animation/
  animation-controller.ts
  animation-state-machine.ts
  animation-events.ts
  blend-tree.ts
```

功能：

- idle/run/attack/skill/death 动画切换。
- 动画淡入淡出。
- 攻击命中帧事件。
- 技能前摇/后摇事件。
- 移动速度驱动跑步动画。
- 控制状态驱动受击/眩晕动画。

动画事件示例：

```ts
interface AnimationEvent {
  clip: string
  time: number
  event: 'hitFrame' | 'spawnVfx' | 'playSound'
}
```

Unity/UE5 很强的一点是动画和状态机可视化。Three.js 要接近它们，后期需要做一个简单的 Web 动画调试面板。

## 7. 物理、碰撞与寻路

Unity/UE5 内置物理系统。Three.js 没有完整物理。对于 MOBA，不一定需要重型物理，但需要稳定碰撞和寻路。

推荐阶段：

```text
阶段 1: 自研圆形/矩形轻量碰撞
阶段 2: Spatial Hash 空间分区
阶段 3: Steering + 临时绕行点
阶段 4: NavMesh + A*
阶段 5: Rust/WASM 加速碰撞和寻路
```

碰撞对象：

- 英雄圆形碰撞。
- 小兵圆形碰撞。
- 野怪圆形碰撞。
- 防御塔圆形碰撞。
- 墙体 AABB 碰撞。
- 技能区域圆形/扇形/矩形碰撞。

寻路系统：

```text
lane waypoints
+ obstacle avoidance
+ dynamic avoidance
+ tower detour
+ nav nodes in jungle
```

如果以后单位数量增加，需要空间分区：

```ts
class SpatialHash {
  insert(entity: Entity) {}
  queryCircle(x: number, z: number, radius: number): Entity[] {}
}
```

这能避免所有单位两两检测。

## 8. 技能、Buff 和战斗系统

Unity/UE5 不会自动给你 MOBA 战斗系统，商业项目通常也自研。Three.js 项目也必须自研。

推荐战斗管线：

```text
Command
-> Skill Validation
-> Cast State
-> Target Query
-> Effect Resolve
-> Damage Pipeline
-> Buff Pipeline
-> Death Check
-> Reward/Economy/KDA
-> Combat Log
```

技能配置化：

```ts
interface SkillConfig {
  id: string
  cost: number
  cooldown: number
  castTime: number
  range: number
  effects: SkillEffect[]
}
```

Buff 配置化：

```ts
interface BuffConfig {
  id: string
  duration: number
  stackPolicy: 'refresh' | 'stack' | 'replace'
  modifiers: StatModifier[]
}
```

战斗日志必须保留：

```ts
interface CombatLog {
  tick: number
  source: string
  target: string
  damage: number
  killed: boolean
}
```

后期如果要多人同步，战斗日志和确定性模拟非常关键。

## 9. 特效系统

UE5 的 Niagara 和 Unity 的 Particle System 很强。Three.js 要接近，需要自建 VFX 系统。

推荐 VFX 类型：

- 环形范围圈。
- 投射物。
- 拖尾。
- 爆点。
- 光柱。
- 贴片粒子。
- GPU 粒子。
- 屏幕震动。
- 后处理闪白。

VFX 配置：

```ts
interface VfxConfig {
  id: string
  type: 'ring' | 'projectile' | 'particle' | 'beam' | 'trail'
  duration: number
  color: number
  texture?: string
  attachTo?: 'world' | 'caster' | 'target'
}
```

性能原则：

- 粒子对象池。
- 尽量用 Instancing。
- 移动端限制透明粒子数量。
- 后处理按画质等级启用。

## 10. UI 与编辑器工具

Unity/UE5 最大优势之一是编辑器。Three.js 要追赶，至少需要几个 Web 工具：

```text
地图编辑器
技能编辑器
Buff/装备编辑器
VFX 预览器
实体 Inspector
性能面板
回放查看器
```

这些工具可以全部用 Web 技术做，反而比 Unity 更适合 AI coding。

推荐先做 Inspector：

- 当前实体 ID。
- 位置。
- HP/MP。
- 当前状态。
- 当前目标。
- Buff 列表。
- 技能冷却。
- 碰撞半径。
- 路径点。

然后做地图编辑器：

- 放置塔。
- 放置墙。
- 放置野怪。
- 编辑兵线路径点。
- 编辑草丛。
- 导出 `map.json`。

## 11. Rust/WASM 位置

Rust 不应该替代全部 TypeScript。最合理位置是高性能纯计算模块。

适合 Rust：

- 碰撞查询。
- 寻路。
- 战斗模拟。
- 帧同步。
- 回放校验。
- 网络协议。
- 服务器房间逻辑。

不适合 Rust：

- Three.js 场景对象操作。
- HTML/CSS UI。
- 频繁 DOM 事件。
- 快速改动的表现逻辑。

推荐架构：

```text
TypeScript: 渲染、UI、输入、表现、资源加载
Rust/WASM: 碰撞、寻路、战斗批量计算
Rust Server: 多人房间、同步、校验
```

WASM 调用要批量，不要每个单位单独跨语言调用。

## 12. 移动端部署

如果尽量少用 Android 原生，路线如下：

```text
阶段 1: 浏览器运行
阶段 2: PWA
阶段 3: Capacitor 打包 Android/iOS
阶段 4: Rust/WASM 优化核心计算
阶段 5: 必要时接 Rust Native 或原生 SDK
```

Capacitor 只做薄壳：

- 横屏。
- 全屏。
- 安全区。
- 震动。
- 本地存储。
- 可能的登录支付。

尽量不把业务写进 Kotlin/Swift。

## 13. Profiler 与调试

Unity/UE5 有强大 Profiler。Three.js 必须自己补调试面板。

需要监控：

- FPS。
- Draw Calls。
- Triangles。
- Texture memory。
- Entity count。
- Projectile count。
- Particle count。
- AI update cost。
- Collision query cost。
- Render cost。
- JS heap。

可以集成：

- `stats.js`
- `three.js renderer.info`
- Chrome Performance
- 自研 Debug HUD

示例：

```ts
console.log(renderer.info.render.calls)
console.log(renderer.info.render.triangles)
```

## 14. 推荐落地路线

第一阶段：工程拆分

- 从单文件拆成模块。
- 引入 TypeScript。
- 数据配置化。
- 建立 Entity/Component。

第二阶段：核心系统

- 状态机。
- 战斗系统。
- 技能系统。
- Buff 系统。
- 装备系统。
- 小兵 AI。

第三阶段：表现升级

- GLB 模型。
- 动画状态机。
- VFX 配置。
- 后处理。
- LOD/Instancing。

第四阶段：工具链

- Inspector。
- 地图编辑器。
- 技能编辑器。
- Profiler。

第五阶段：性能核心

- Spatial Hash。
- Rust/WASM 碰撞。
- Rust/WASM 寻路。
- Rust 服务端。

第六阶段：移动端

- PWA。
- Capacitor。
- 画质分级。
- 真机压测。

## 15. 最终判断

Three.js 想接近 Unity/UE5，关键不是只换框架，而是自建“引擎层 + 工具链”。如果没有编辑器、资源管线、状态机、物理、寻路、动画、特效、Profiler 和移动端策略，就不可能达到商业引擎级工程能力。

最现实的目标是：

```text
用 Three.js 达到中型 Web 3D 游戏引擎能力。
用 TypeScript 保持 AI coding 友好。
用 Rust/WASM 补高性能核心。
用 Web 工具补 Unity/UE5 编辑器能力。
用 PWA/Capacitor 降低移动端原生依赖。
```

如果要追求最终画质接近 Unity/UE5，必须同时控制资源规格和渲染预算。Three.js 可以做得很强，但它不会自动变成 Unity/UE5。你需要把它当作渲染内核，然后围绕它建设自己的原创游戏引擎。
