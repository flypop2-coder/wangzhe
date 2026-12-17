# game.js 规则迁移到 Rust game_core 的执行计划

本项目采用渐进式迁移：Three.js 继续负责可视化、相机、输入、HUD、模型和特效；Rust `game_core` 成为战斗、装备、KDA、碰撞和状态更新的权威规则层。

## 当前已完成

- `rust-core/game_core`: 平台无关规则核心。
- `rust-core/android_bridge`: Android JNI/native bridge。
- `rust-core/wasm_bridge`: Browser WASM bridge。
- `src/rustCoreAdapter.js`: Web 侧可选 WASM 初始化适配器。
- `src/game.js`: 已在 WASM 可用时优先调用 Rust core 处理购买、普攻、回城、恢复、移动和 tick；WASM 不可用时自动回退 JS 逻辑。当前 10 名 Web 英雄已按顺序映射到 Rust core 的 10 个英雄实体。
- WASM 初始化成功后，Web 侧的防御塔、核心、小兵、野怪会注册到 Rust core 并获得 `coreId`。
- 右上角统计面板在 WASM 可用时读取 `core.snapshot_summary()`，KDA/经济优先展示 Rust 权威数据。
- 技能伤害、防御塔自动攻击和数值数组快照已接入 Rust core。统计面板优先读取 `core.snapshot_numbers()`，减少字符串解析和 WASM 边界开销。
- Rust numeric snapshot 已扩展 HP、位置、状态、红蓝 Buff 计时。Web 侧会按 `coreId` 同步 HP、死亡/复活显示和 Buff 状态。
- 映射实体的 `dealDamage` 已降级为命中特效表现，不再修改权威血量、KDA 或经济。
- 野怪奖励与红/蓝 Buff 计时已进入 Rust core 的伤害结算管线。
- Rust `tick` 已接管映射小兵 AI、野怪 AI、防御塔攻击和实体位置推进。
- Web 侧已按 Rust numeric snapshot 同步映射实体的位置、HP、状态和 Buff，`updateUnits`/`updateStructures` 对映射实体降级为表现同步。

## Web 调用方式

先构建 WASM：

```bash
npm run wasm:build
```

然后在 Web 侧逐步接入：

```js
import { initRustCore } from './rustCoreAdapter.js'

const core = await initRustCore()
core.tick(0.016)
core.basic_attack(1, 2)
core.buy_item(1, 0)
console.log(core.snapshot_summary())
```

## 迁移顺序

1. 已完成：装备购买 `buyItem` 在 WASM 可用时调用 `core.buy_item(heroId, itemIndex)`。
2. 已完成：普攻 `useAttack` 在双方存在 coreId 时调用 `core.basic_attack(sourceId, targetId)`。
3. 已完成：回城/恢复按钮调用 `core.recall(heroId)` 和 `core.recover(heroId)`。
4. 已完成：移动 `moveEntity` 在实体存在 coreId 时调用 `core.move_entity(entityId, dx, dz)`。
5. 已完成：每帧调用 `core.tick(dt)` 推进 Rust 状态。
6. 已完成：Web 侧 5v5 英雄与 Rust core 英雄 ID 稳定映射，蓝方为 `1-5`，红方为 `6-10`。
7. 已完成：JS 防御塔、核心、小兵、野怪在 WASM 可用时映射到 Rust core。
8. 已完成：右上角统计数据在 WASM 可用时读取 `core.snapshot_summary()`。
9. 已完成：技能伤害和防御塔攻击优先调用 Rust core。
10. 已完成：Rust numeric snapshot `snapshot_numbers()` 用于右上角统计。
11. 已完成：野怪奖励、红/蓝 Buff、实体 HP、死亡/复活显示由 Rust snapshot 驱动。
12. 已完成：小兵 AI、野怪 AI、防御塔攻击和实体位置由 Rust tick 输出。
13. 下一步：增加 Rust 事件队列，让 Web 根据 Rust combat events 播放投射物、命中特效、击杀提示，而不是推测表现。

## Android 调用方式

构建 `.so`：

```bash
cargo ndk -p 21 -t arm64-v8a -o android/app/src/main/jniLibs build --release -p android_bridge
```

Kotlin 薄壳调用：

```kotlin
external fun nativeCreate(): Long
external fun nativeTick(handle: Long, dt: Float)
external fun nativeBasicAttack(handle: Long, sourceId: Int, targetId: Int): Boolean
external fun nativeBuyItem(handle: Long, heroId: Int, itemIndex: Int): Boolean
external fun nativeRecall(handle: Long, heroId: Int): Boolean
external fun nativeRecover(handle: Long, heroId: Int): Boolean
external fun nativeEntityGold(handle: Long, entityId: Int): Int
```

## 原则

- Rust core 不依赖 Three.js，不依赖 Android UI。
- Web 和 Android 调同一套规则。
- 表现层只同步 Rust state，不自己决定权威战斗结果。
- 跨 WASM/JNI 边界要批量调用，后续用 binary snapshot 替代字符串快照。
