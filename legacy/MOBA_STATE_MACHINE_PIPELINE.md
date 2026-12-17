# 原创 3D MOBA 自建状态机与工程管线方案

> 本文档面向原创 3D MOBA 项目，不包含、不复刻任何商业游戏的受版权保护内容、角色、美术、UI、地图、代码或专有实现。文档目标是设计一套可替代 Unity 编辑器工作流的自建状态机、战斗系统、资源管线、客户端架构、Rust 核心模块和移动端部署方案。技术栈以 `Three.js + TypeScript` 为客户端主体，可选 `Rust/WASM` 或 `Rust Native` 作为高性能核心。Android/iOS 平台尽量减少原生代码，仅保留薄壳层和必要系统集成。

## 目录

1. 设计目标
2. 为什么需要自建状态机管线
3. 总体架构
4. 模块边界
5. 数据驱动原则
6. 实体状态机
7. 英雄状态机
8. 小兵状态机
9. 野怪状态机
10. 防御塔状态机
11. 技能状态机
12. Buff 状态机
13. 装备状态机
14. 动画状态机
15. 输入状态机
16. 网络状态机
17. 战斗结算管线
18. 寻路与碰撞管线
19. 资源加载管线
20. 特效管线
21. UI 状态管线
22. Rust 核心模块方案
23. Android/iOS 最小原生依赖方案
24. 调试、回放与测试
25. 渐进式落地计划
26. 风险与取舍
27. 结论

## 1. 设计目标

本项目的目标不是复制任何现有商业游戏，而是构建一个原创的 3D MOBA 技术底座。这个底座需要支持三路兵线、英雄技能、野区、Buff、防御塔、装备、经济、复活、回城、数据面板、移动端操作、3D 模型、粒子特效和多人同步。由于项目选择 `Three.js` 而不是 Unity，需要自己搭建很多 Unity 已经内置的系统，例如状态机、场景组织、资源管线、动画控制、技能编辑、碰撞、寻路、UI 管理和调试工具。

自建管线的核心目标有以下几个：

- 所有玩法规则尽量代码化、配置化，避免依赖不可见编辑器状态。
- 让 AI coding 可以直接阅读、修改、生成和验证代码。
- 用普通 Web 工程方式快速迭代，不依赖 Unity Editor。
- 用 `Three.js` 负责渲染、场景、动画播放和交互。
- 用 `TypeScript` 负责客户端状态编排、UI、资源、实体组织。
- 用 `Rust` 可选承担高性能核心，例如战斗模拟、寻路、碰撞、网络同步、回放和校验。
- Android/iOS 尽量使用 WebView/Capacitor 或最薄原生壳，减少 Kotlin/Swift 业务代码。
- 能从当前原型逐步演进到更复杂的工程，而不是一次性推倒重写。

这个设计的关键不是追求“像 Unity 一样什么都有”，而是建立一套适合本项目的最小完整引擎层。Unity 的强项是编辑器和工业化生态，Three.js 的强项是轻量、透明、可编程、适合 AI 修改。我们要做的是用数据和状态机弥补 Unity 编辑器缺失的部分。

## 2. 为什么需要自建状态机管线

MOBA 游戏不是简单地让模型在地图上移动。它本质上由大量状态和状态转移组成。例如英雄从空闲到移动、从移动到攻击、从攻击到后摇、从后摇到技能、从技能到受控、从受控到死亡、从死亡到复活。小兵也有巡路、索敌、攻击、追击、阻挡、死亡等状态。防御塔有待机、锁敌、攻击、冷却、摧毁状态。技能有预输入、施法、前摇、命中、持续、后摇、冷却。Buff 有添加、叠加、刷新、周期触发、移除。UI 有打开、关闭、选中、购买、冷却、提示。网络有连接、同步、预测、回滚、断线重连。

如果没有统一状态机，逻辑会迅速变成大量 `if` 和临时变量。早期原型可以这样写，但项目复杂后会出现这些问题：

- 英雄死亡后仍能释放技能。
- 小兵绕塔逻辑和攻击逻辑互相覆盖。
- 技能冷却、动画前摇、伤害判定时机不一致。
- Buff 修改属性后无法正确恢复。
- UI 显示和真实战斗状态不同步。
- 回放和网络同步难以复现。
- AI 很难理解散落在各处的状态转移。
- 代码修改容易引入隐藏行为回归。

Unity 项目通常可以依赖 Animator、MonoBehaviour 生命周期、Prefab 组件、ScriptableObject 和 Inspector 来组织这些状态。但在 Three.js 项目里，我们必须显式设计这些状态机，否则项目会失控。

自建状态机的原则是：

- 每个系统有清晰的状态集合。
- 每个状态有进入、更新、退出逻辑。
- 状态转移由事件、条件或命令驱动。
- 状态机只处理状态，不直接负责所有业务细节。
- 业务细节通过组件、系统和配置完成。
- 所有状态转移可日志化、可调试、可回放。

## 3. 总体架构

推荐架构分为五层：

```text
表现层 Presentation
  Three.js Scene / Mesh / AnimationMixer / Particles / Camera / UI Overlay

客户端玩法层 Client Gameplay
  Entity / StateMachine / Skill / Buff / Item / Combat / MinionAI / TowerAI

数据配置层 Data Config
  heroes.ts / skills.ts / items.ts / map.ts / jungle.ts / towers.ts

高性能核心层 Optional Rust Core
  combat_sim / collision / nav / deterministic_tick / replay / protocol

平台层 Platform
  Browser / Capacitor / WebView / Android Thin Shell / iOS Thin Shell
```

表现层只负责显示和输入，不应该成为玩法规则来源。客户端玩法层负责把配置转换成可运行状态。数据配置层是 AI 最容易修改的部分。Rust 核心层是后期性能和一致性保障，不应该过早介入全部逻辑。平台层尽量薄，只负责启动、全屏、方向、权限、WebView、存储和少量 SDK。

推荐目录结构：

```text
src/
  main.ts
  engine/
    app.ts
    scene.ts
    camera.ts
    input.ts
    time.ts
    assets.ts
    collision.ts
    navigation.ts
    state-machine.ts
    event-bus.ts
    debug.ts
  game/
    match.ts
    entity.ts
    components.ts
    hero.ts
    minion.ts
    jungle.ts
    tower.ts
    combat.ts
    skills.ts
    buffs.ts
    items.ts
    economy.ts
    respawn.ts
    targeting.ts
    projectile.ts
    replay.ts
  data/
    heroes.ts
    skills.ts
    buffs.ts
    items.ts
    map.ts
    towers.ts
    jungle.ts
    minions.ts
  ui/
    hud.ts
    shop.ts
    scoreboard.ts
    minimap.ts
    touch-controls.ts
  render/
    model-factory.ts
    animation-controller.ts
    vfx.ts
    health-bars.ts
    range-indicators.ts
  rust/
    wasm.ts
```

Rust 目录可以独立：

```text
rust-core/
  Cargo.toml
  src/
    lib.rs
    combat.rs
    collision.rs
    nav.rs
    protocol.rs
    replay.rs
```

## 4. 模块边界

模块边界决定项目能否长期维护。最重要的边界是“表现”和“规则”分离。

`Three.js Mesh` 不应该直接保存英雄生命值、技能冷却、装备、Buff。Mesh 只是实体的视觉表现。实体数据应该放在 `EntityState` 或 ECS 组件里。

错误示例：

```ts
heroMesh.userData.hp = 900
heroMesh.userData.attack = 78
```

推荐示例：

```ts
interface EntityState {
  id: EntityId
  type: EntityType
  team: Team
  transform: TransformComponent
  stats: StatsComponent
  combat: CombatComponent
  stateMachine: StateMachine<EntityStateName>
  view?: EntityView
}
```

`EntityView` 才持有 Mesh：

```ts
interface EntityView {
  root: THREE.Group
  model?: THREE.Object3D
  mixer?: THREE.AnimationMixer
  healthBar?: THREE.Object3D
  rangeIndicator?: THREE.Object3D
}
```

战斗逻辑只读写 `EntityState`，渲染系统根据 `EntityState` 同步 `EntityView`。

这样做的好处是：

- 可以无渲染跑战斗测试。
- 可以把战斗迁移到 Rust。
- 可以做回放和快照。
- 可以做服务器校验。
- 可以让 AI 修改数据结构而不破坏场景对象。

## 5. 数据驱动原则

所有可调参数都应该放到配置里，不应该硬编码在状态机内部。英雄、技能、装备、Buff、防御塔、野怪、小兵、地图路线都应该配置化。

英雄配置：

```ts
export const heroConfigs = {
  armorVanguard: {
    id: 'armorVanguard',
    name: '玄甲先锋',
    role: 'fighter',
    baseStats: {
      hp: 900,
      energy: 100,
      attack: 78,
      armor: 20,
      speed: 12.2,
      attackRange: 8.4,
      attackCooldown: 0.26
    },
    skills: ['dash', 'guardField', 'skyStrike'],
    model: '/models/heroes/armor-vanguard.glb',
    animations: {
      idle: 'Idle',
      run: 'Run',
      attack: 'Attack',
      skill1: 'Dash',
      skill2: 'GuardField',
      skill3: 'SkyStrike',
      death: 'Death'
    }
  }
}
```

技能配置：

```ts
export const skillConfigs = {
  dash: {
    id: 'dash',
    name: '突进',
    type: 'movement',
    cost: 24,
    cooldown: 5.6,
    castTime: 0.05,
    recoveryTime: 0.15,
    distance: 9.2,
    canPassWall: false,
    target: 'direction'
  },
  skyStrike: {
    id: 'skyStrike',
    name: '天击',
    type: 'areaDamage',
    cost: 62,
    cooldown: 18,
    castTime: 0.3,
    recoveryTime: 0.4,
    range: 14,
    radius: 4.6,
    damage: { base: 260, levelScale: 34 },
    target: 'enemyOrPoint'
  }
}
```

防御塔配置：

```ts
export const towerConfigs = {
  outer: { hp: 1200, attack: 82, range: 28, cooldown: 1.15 },
  second: { hp: 1450, attack: 88, range: 30, cooldown: 1.15 },
  high: { hp: 1700, attack: 96, range: 32, cooldown: 1.15 },
  core: { hp: 2600, attack: 110, range: 34, cooldown: 1.15 }
}
```

配置化以后，AI 可以直接改数据，不需要在复杂逻辑中找数字。

## 6. 实体状态机

所有可交互对象都应该是实体。实体包括英雄、小兵、野怪、防御塔、核心、投射物、区域效果、召唤物、草丛、墙体等。

基础实体状态可以定义为：

```ts
type EntityLifecycleState =
  | 'spawning'
  | 'alive'
  | 'dying'
  | 'dead'
  | 'respawning'
  | 'removed'
```

生命周期状态和行为状态要分开。英雄可以处于 `alive` 生命周期，同时行为状态是 `moving` 或 `casting`。小兵可以处于 `alive`，行为状态是 `laning`、`attacking` 或 `blocked`。

通用状态机接口：

```ts
export interface State<TContext> {
  name: string
  enter?(ctx: TContext): void
  update?(ctx: TContext, dt: number): void
  exit?(ctx: TContext): void
  canTransitionTo?(next: string, ctx: TContext): boolean
}

export class StateMachine<TContext> {
  private current: State<TContext>
  private states = new Map<string, State<TContext>>()

  constructor(private ctx: TContext, initial: State<TContext>) {
    this.current = initial
    this.current.enter?.(ctx)
  }

  add(state: State<TContext>) {
    this.states.set(state.name, state)
  }

  transition(name: string) {
    const next = this.states.get(name)
    if (!next) return false
    if (this.current.canTransitionTo && !this.current.canTransitionTo(name, this.ctx)) return false
    this.current.exit?.(this.ctx)
    this.current = next
    this.current.enter?.(this.ctx)
    return true
  }

  update(dt: number) {
    this.current.update?.(this.ctx, dt)
  }

  get state() {
    return this.current.name
  }
}
```

生产项目中还需要事件、日志和调试：

```ts
interface StateTransitionLog {
  time: number
  entityId: string
  from: string
  to: string
  reason: string
}
```

所有状态转移都应可记录。后期做回放和问题定位非常重要。

## 7. 英雄状态机

英雄状态最复杂。建议拆成多个并行状态机，而不是一个巨大状态机。

英雄至少需要：

```text
生命周期状态机：spawn / alive / dying / dead / respawn
移动状态机：idle / moving / dashing / rooted / knocked
战斗状态机：ready / basicAttack / casting / recovery / silenced
控制状态机：normal / stunned / airborne / suppressed
交互状态机：normal / recalling / shopping / recovering
动画状态机：idle / run / attack / skill / hit / death
```

不要把所有状态塞进一个枚举。例如：

```text
idle
moving
attacking
castingSkill1
castingSkill2
castingSkill3
stunned
dead
recalling
recovering
```

这种写法会导致组合爆炸。英雄可能同时处于 `moving + slowed + redBuff + attackCooldown`。并行状态机更清晰。

英雄主状态示例：

```ts
type HeroActionState =
  | 'idle'
  | 'moving'
  | 'basicAttack'
  | 'castingSkill'
  | 'recovery'
  | 'dead'
```

英雄控制状态：

```ts
type ControlState =
  | 'normal'
  | 'stunned'
  | 'rooted'
  | 'silenced'
  | 'airborne'
```

英雄更新流程：

```text
1. 更新控制状态
2. 更新 Buff
3. 更新技能冷却
4. 读取输入命令
5. 判断命令是否合法
6. 更新移动或施法状态
7. 进行目标选择
8. 进行攻击或技能判定
9. 同步动画状态
10. 同步渲染位置和 UI
```

命令系统建议这样做：

```ts
type HeroCommand =
  | { type: 'move', dir: Vec2 }
  | { type: 'basicAttack', targetId?: EntityId }
  | { type: 'castSkill', skillId: string, target?: SkillTarget }
  | { type: 'recall' }
  | { type: 'recover' }
  | { type: 'buyItem', itemId: string }
```

所有输入先转成命令，再由状态机处理。这样可以把触屏、键盘、AI、网络指令统一起来。

英雄死亡流程：

```text
hp <= 0
-> lifecycle: alive -> dying
-> action: any -> dead
-> cancel current skill
-> remove target lock
-> play death animation
-> hide health bar after death animation or immediately
-> start respawn timer
-> lifecycle: dead -> respawning
-> move to fountain
-> restore hp/energy
-> lifecycle: respawning -> alive
-> action: dead -> idle
```

## 8. 小兵状态机

小兵不是简单沿线移动。小兵需要处理路线推进、索敌、攻击、防御塔避障、墙体避障、目标切换和死亡。

推荐状态：

```ts
type MinionState =
  | 'spawn'
  | 'laning'
  | 'seekingTarget'
  | 'attacking'
  | 'blocked'
  | 'dead'
```

小兵更新流程：

```text
1. 如果死亡，退出
2. 查找附近敌人
3. 如果敌人在攻击范围内，进入 attacking
4. 如果有敌人但不在范围，向敌人移动
5. 如果无敌人，沿兵线路径移动
6. 移动时执行障碍避让
7. 如果被塔或墙阻挡，进入 blocked
8. blocked 状态下尝试侧向绕行
9. 到达路径点后推进 waypoint
```

小兵路线算法不能只做“撞了再绕”。更好的做法是 steering：

```text
最终方向 = 路线目标方向 + 障碍排斥向量 + 单位分离向量
```

伪代码：

```ts
function computeMinionDirection(minion: Minion, goal: Vec3): Vec3 {
  const desired = normalize(goal - minion.pos)
  const obstacleAvoidance = computeObstacleAvoidance(minion)
  const separation = computeUnitSeparation(minion)
  return normalize(desired + obstacleAvoidance * 1.8 + separation * 0.8)
}
```

障碍排斥：

```ts
function computeObstacleAvoidance(unit: Entity): Vec3 {
  let result = vec3(0, 0, 0)
  for (const obstacle of obstacles) {
    const closest = closestPointOnObstacle(unit.pos, obstacle)
    const away = unit.pos - closest
    const d = length(away)
    if (d < obstacleAvoidRadius) {
      result += normalize(away) * (1 - d / obstacleAvoidRadius)
    }
  }
  return result
}
```

小兵碰到塔后卡住，通常是因为塔位于路径线上，而且小兵只知道目标点，不知道障碍体。解决方式有三层：

- 第一层：塔本身加入碰撞体。
- 第二层：小兵移动前提前感知塔，并生成避让向量。
- 第三层：如果依然卡住，临时插入绕行点。

临时绕行点可以这样计算：

```ts
function insertDetourAroundTower(minion, tower, laneDir) {
  const side = normalize(crossY(laneDir))
  const sideA = tower.pos + side * (tower.radius + 4)
  const sideB = tower.pos - side * (tower.radius + 4)
  const chosen = distance(minion.pos, sideA) < distance(minion.pos, sideB) ? sideA : sideB
  minion.tempWaypoint = chosen
}
```

当前项目可以先用 steering，后期再加入临时绕行点。

## 9. 野怪状态机

野怪状态比小兵简单，但有营地归属、刷新、仇恨、回营地等逻辑。

推荐状态：

```ts
type JungleState =
  | 'idle'
  | 'aggro'
  | 'attacking'
  | 'returning'
  | 'dead'
  | 'respawning'
```

野怪更新：

```text
idle: 等待敌方英雄进入仇恨范围
aggro: 锁定攻击者或最近敌人
attacking: 在攻击范围内攻击
returning: 目标离开营地过远，返回出生点并回血
dead: 隐藏模型，等待刷新
respawning: 计时结束后重新显示
```

野怪配置：

```ts
interface JungleCampConfig {
  id: string
  type: 'small' | 'buff' | 'boss'
  name: string
  position: Vec3
  leashRadius: number
  aggroRadius: number
  respawnTime: number
  rewards: RewardConfig[]
}
```

## 10. 防御塔状态机

防御塔是 MOBA 的核心规则对象。它不是普通炮台，需要锁敌、优先级、攻击冷却、范围显示、碰撞、摧毁状态。

推荐状态：

```ts
type TowerState =
  | 'idle'
  | 'targeting'
  | 'attacking'
  | 'cooldown'
  | 'destroyed'
```

防御塔更新流程：

```text
1. 如果 destroyed，退出
2. 更新范围显示
3. 如果当前目标死亡或离开范围，清空目标
4. 如果没有目标，按优先级寻找目标
5. 如果有目标且冷却完成，发射投射物
6. 进入 cooldown
```

目标优先级可配置：

```text
1. 正在攻击我方英雄的敌方英雄
2. 范围内敌方小兵
3. 范围内敌方英雄
4. 召唤物
```

原型阶段可以先用最近敌人，后期再加入仇恨规则。

防御塔范围显示：

```ts
rangeMesh.visible = distance(player.pos, tower.pos) < tower.range + visiblePadding
```

防御塔碰撞：

```ts
if (distance(unit.pos, tower.pos) < unit.radius + tower.radius) {
  blockMovement()
}
```

注意：塔是碰撞体后，兵线路径不能穿过塔中心。否则小兵必须绕塔。真实项目中应当把路径点放在塔旁边，而不是塔中心。

## 11. 技能状态机

技能系统不能只写三个函数。完整技能至少包含：

```text
输入检查
目标检查
资源检查
冷却检查
前摇
施法
命中
持续
后摇
冷却
打断
特效
音效
动画
网络同步
```

推荐技能状态：

```ts
type SkillState =
  | 'ready'
  | 'queued'
  | 'precast'
  | 'casting'
  | 'active'
  | 'recovery'
  | 'cooldown'
  | 'interrupted'
```

技能执行管线：

```text
Command castSkill
-> validate caster state
-> validate cost/cooldown
-> validate target
-> lock skill slot
-> enter precast
-> play animation/VFX warning
-> after castTime apply effect
-> enter active or recovery
-> start cooldown
-> unlock action when recovery ends
```

技能效果应该用 Effect 描述：

```ts
type SkillEffect =
  | { type: 'damage', formula: DamageFormula }
  | { type: 'heal', formula: HealFormula }
  | { type: 'dash', distance: number, canPassWall: boolean }
  | { type: 'addBuff', buffId: string, duration: number }
  | { type: 'spawnProjectile', projectileId: string }
  | { type: 'area', radius: number, childEffects: SkillEffect[] }
```

技能不应该直接写死“扣血”。应该由战斗系统处理效果，方便做日志、回放和服务器校验。

## 12. Buff 状态机

Buff 是 MOBA 复杂度的来源之一。Buff 可能改变属性、周期伤害、控制、减速、护盾、免疫、标记、叠层。

Buff 生命周期：

```ts
type BuffState =
  | 'created'
  | 'active'
  | 'ticking'
  | 'expired'
  | 'removed'
```

Buff 配置：

```ts
interface BuffConfig {
  id: string
  name: string
  duration: number
  maxStacks: number
  stackPolicy: 'refresh' | 'stack' | 'ignore' | 'replace'
  modifiers?: StatModifier[]
  periodicEffects?: PeriodicEffect[]
  tags?: string[]
}
```

属性修改建议使用 Modifier 系统：

```ts
interface StatModifier {
  stat: 'attack' | 'speed' | 'armor' | 'hpRegen'
  mode: 'flat' | 'percent'
  value: number
}
```

属性计算顺序：

```text
基础属性
+ 装备 flat
+ Buff flat
* 装备 percent
* Buff percent
限制最小最大值
```

## 13. 装备状态机

装备系统包括购买、出售、持有、唯一被动、主动装备、属性重算。原型阶段可以简单做购买增加属性，但架构上要预留完整能力。

装备状态：

```ts
type ItemState =
  | 'available'
  | 'purchased'
  | 'equipped'
  | 'cooldown'
  | 'sold'
```

购买流程：

```text
open shop
select item
check gold
check inventory slot
deduct gold
add item
apply modifiers
refresh stats
update UI
log economy event
```

装备配置：

```ts
interface ItemConfig {
  id: string
  name: string
  cost: number
  modifiers: StatModifier[]
  activeSkillId?: string
  uniquePassive?: string
  buildFrom?: string[]
}
```

统计面板的经济应该包括当前金币与已购买装备总价值。建议定义：

```ts
economy = currentGold + inventoryTotalValue
```

## 14. 动画状态机

Three.js 支持 `AnimationMixer`，但没有 Unity Animator Controller。需要自己实现动画状态机。

动画状态：

```ts
type AnimationState =
  | 'idle'
  | 'run'
  | 'attack'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'hit'
  | 'death'
```

动画控制器：

```ts
class AnimationController {
  private actions = new Map<string, THREE.AnimationAction>()
  private current?: THREE.AnimationAction

  play(name: string, fade = 0.15, loop = true) {
    const next = this.actions.get(name)
    if (!next || next === this.current) return
    this.current?.fadeOut(fade)
    next.reset().fadeIn(fade).play()
    next.loop = loop ? THREE.LoopRepeat : THREE.LoopOnce
    this.current = next
  }
}
```

玩法状态驱动动画，而不是动画驱动玩法。伤害判定可以绑定到技能时间轴，但权威逻辑仍应由技能状态机触发。

## 15. 输入状态机

移动端输入包括摇杆、技能按钮、普攻、回城、恢复、商店。输入应该转换成命令，不直接操作实体。

输入状态：

```ts
type InputState =
  | 'normal'
  | 'aimingSkill'
  | 'draggingCamera'
  | 'shopping'
  | 'disabled'
```

技能瞄准流程：

```text
press skill button
-> enter aimingSkill
-> show range indicator
-> drag changes target
-> release casts skill
-> cancel if dragged to cancel zone
```

当前项目可以先保持按钮点击释放，后期再加入拖拽瞄准。

## 16. 网络状态机

多人 MOBA 需要网络同步。早期可以单机，后期要设计同步模型。

两种主要方式：

```text
帧同步：所有客户端发送输入，服务器广播输入，客户端本地模拟。
状态同步：服务器权威模拟，客户端接收状态并插值表现。
```

Web 端原型更适合先做状态同步，简单可靠。严肃竞技项目可能需要帧同步或混合方案。

网络状态：

```ts
type NetState =
  | 'offline'
  | 'connecting'
  | 'connected'
  | 'syncing'
  | 'playing'
  | 'reconnecting'
  | 'disconnected'
```

消息类型：

```ts
type NetMessage =
  | { type: 'join', playerId: string }
  | { type: 'input', tick: number, command: HeroCommand }
  | { type: 'snapshot', tick: number, entities: EntitySnapshot[] }
  | { type: 'event', tick: number, event: GameEvent }
```

## 17. 战斗结算管线

战斗结算必须统一，否则普攻、技能、防御塔、野怪都会各算各的。

推荐管线：

```text
DamageRequest
-> validate source/target alive
-> collect source modifiers
-> collect target modifiers
-> calculate raw damage
-> apply armor/resistance
-> apply shields
-> apply final damage
-> trigger onDamage events
-> check death
-> trigger reward/economy/KDA
-> emit combat log
```

数据结构：

```ts
interface DamageRequest {
  sourceId: EntityId
  targetId: EntityId
  amount: number
  damageType: 'physical' | 'magic' | 'true'
  tags: string[]
  skillId?: string
}
```

战斗日志：

```ts
interface CombatLog {
  tick: number
  sourceId: string
  targetId: string
  finalDamage: number
  targetHpAfter: number
  killed: boolean
}
```

日志对调试、回放、服务器校验都非常重要。

## 18. 寻路与碰撞管线

当前项目使用轻量碰撞：圆形单位、矩形墙体、圆形塔。后期可以升级成 navmesh。

阶段一：轻量 steering

```text
单位沿目标方向移动
靠近墙、塔、单位时产生排斥向量
撞上后尝试侧向绕行
```

阶段二：路径图

```text
每条路线有 waypoint
野区有 navigation nodes
单位可临时插入 detour waypoint
```

阶段三：NavMesh

```text
地图导出可行走多边形
A* 查找路径
局部 steering 避让动态单位
```

Rust 很适合做寻路和碰撞，因为这些计算可能频繁且需要确定性。

## 19. 资源加载管线

Three.js 推荐资源格式为 `glTF/GLB`。

资源加载流程：

```text
读取 manifest
加载 GLB
加载贴图 KTX2
加载动画
缓存资源
实例化模型
绑定 EntityView
```

推荐资源 manifest：

```ts
export const assetManifest = {
  heroes: {
    armorVanguard: {
      model: '/assets/heroes/armor-vanguard.glb',
      preload: true
    }
  },
  effects: {
    skyStrike: {
      texture: '/assets/effects/sky-strike.ktx2'
    }
  }
}
```

移动端资源原则：

- 模型用 GLB。
- 纹理用 KTX2/Basis。
- 几何用 Draco 或 Meshopt 压缩。
- 角色动画控制骨骼数量。
- 小兵和野怪尽量复用材质。
- 特效用贴片和 GPU 粒子，避免大量真实网格。
- 远处单位使用 LOD。

## 20. 特效管线

技能特效不要散落在技能函数里。建议用 VFX 配置。

```ts
interface VfxConfig {
  id: string
  type: 'ring' | 'projectile' | 'particle' | 'beam' | 'trail'
  duration: number
  color?: number
  radius?: number
  texture?: string
  attachTo?: 'caster' | 'target' | 'world'
}
```

技能触发 VFX：

```ts
vfxSystem.spawn('skyStrikeWarning', { position: target.pos })
vfxSystem.spawn('skyStrikeImpact', { position: target.pos })
```

后期可以接入 `three.quarks` 或自研 GPU 粒子。

## 21. UI 状态管线

UI 包括 HUD、商店、数据面板、小地图、技能按钮、回城、恢复、死亡倒计时。UI 不应该直接修改游戏状态，而是发命令。

UI 状态：

```ts
type UiState =
  | 'hud'
  | 'shopOpen'
  | 'scoreboardOpen'
  | 'deadOverlay'
  | 'aimingSkill'
```

商店购买：

```text
UI click buy
-> emit command buyItem
-> economy system validate
-> item system apply
-> UI observes hero equipment and gold
```

数据面板：

```text
每帧或每 0.2 秒读取 player stats
显示英雄、K/D/A、经济、装备
不要在 UI 中计算权威经济
```

## 22. Rust 核心模块方案

Rust 不建议一开始接管所有客户端逻辑。推荐分阶段。

阶段一：纯 TypeScript

```text
所有逻辑 TS 实现，快速验证玩法。
```

阶段二：Rust/WASM 做纯计算

```text
combat_sim
collision_query
pathfinding
deterministic_random
replay_verify
```

WASM 接口应尽量批量：

```ts
rustCore.updateWorld(tick, inputBuffer, stateBuffer)
```

不要每个单位每帧单独调用 Rust。跨 JS/WASM 边界有成本。要用结构化 Buffer 或数字数组。

阶段三：Rust 服务端

```text
match server
room server
combat verification
replay storage
anti-cheat checks
```

Rust crate 划分：

```text
game_core
  shared data structures

combat_core
  damage, buffs, skills

nav_core
  pathfinding, collision

net_core
  protocol, snapshots

replay_core
  event log, deterministic replay
```

## 23. Android/iOS 最小原生依赖方案

如果坚持尽量少用 Android 原生，推荐三种路线。

路线 A：PWA

```text
浏览器直接运行
无原生壳
更新最快
性能受浏览器限制
```

路线 B：Capacitor/WebView

```text
Three.js Web 项目
Capacitor 打包 Android/iOS
Kotlin/Swift 只做薄壳
```

需要原生的地方：

- 横屏锁定
- 全屏沉浸
- 文件缓存
- 震动
- 支付/登录/推送，如果需要

路线 C：Rust Native Core + WebView

```text
WebView 显示 Three.js
Rust native library 做核心计算
JS 通过桥调用原生
```

这条路线复杂，不建议早期使用。

对于当前项目，建议：

```text
先 Web/Vite
再 PWA
再 Capacitor 打包
最后按性能瓶颈决定是否引入 Rust/WASM 或 Rust Native
```

## 24. 调试、回放与测试

自建状态机必须有调试能力，否则后期排错会很困难。

建议实现：

- 状态机当前状态面板。
- 实体数量统计。
- 塔目标显示。
- 技能冷却显示。
- 碰撞体可视化。
- 路径点可视化。
- 小兵当前 waypoint 显示。
- 战斗日志。
- KDA 和经济日志。
- 状态转移日志。

测试分层：

```text
单元测试：伤害公式、Buff 叠加、装备属性
集成测试：英雄释放技能、小兵推线、防御塔攻击
回放测试：固定输入产生固定结果
性能测试：单位数量、粒子数量、DrawCall
```

如果用 Rust 做核心，必须保持 TS 和 Rust 的测试用例一致。

## 25. 渐进式落地计划

第一阶段：整理现有原型

- 把 `game.js` 拆成 TypeScript 模块。
- 定义 Entity、Component、StateMachine。
- 把英雄、小兵、塔、野怪配置化。
- 把 UI 事件改为命令。

第二阶段：状态机改造

- 英雄状态机。
- 小兵状态机。
- 防御塔状态机。
- 技能状态机。
- Buff 状态机。
- 装备状态机。

第三阶段：资源管线

- 接入 GLB 模型。
- 接入 AnimationMixer。
- 建立模型资源 manifest。
- 建立 VFX 配置。

第四阶段：地图与寻路

- 墙体、塔、草丛、野区配置化。
- 小兵 steering 完善。
- 加入临时绕行点。
- 后期考虑 navmesh。

第五阶段：移动端打包

- PWA。
- Capacitor。
- 横屏、全屏、输入适配。
- 性能压测。

第六阶段：Rust 加速

- 先做 Rust/WASM 战斗公式或碰撞查询。
- 再做寻路。
- 再做回放校验。
- 最后考虑服务端。

## 26. 风险与取舍

Three.js 自建管线的最大风险是造轮子。Unity 已经提供大量工具，而 Three.js 需要自己设计。但好处是所有东西都透明、可控、适合 AI 修改。

Rust 的风险是过早引入会降低迭代速度。Rust 很适合稳定核心，但不适合频繁改动的 UI 和表现逻辑。建议先用 TypeScript 把玩法跑通，再把稳定模块迁移到 Rust。

Android 原生依赖越少，开发越快，但性能和平台能力会受 WebView 限制。如果项目最终要商业手游级表现，可能仍要考虑 Unity、原生渲染或更深的 Rust/wgpu 方案。但早期不应该为了最终形态牺牲迭代速度。

状态机也不是越复杂越好。早期应该做最小可用状态机，避免抽象过度。每个状态机都要服务于真实问题，例如死亡不能施法、小兵不能卡塔、技能前摇后摇一致、Buff 可叠加和移除。

## 27. 结论

本方案建议继续以 `Three.js + TypeScript` 作为原创 3D MOBA 客户端主体，用自建状态机和配置化数据替代 Unity 的 Animator、Prefab、Inspector 和 ScriptableObject 工作流。Rust 作为可选高性能核心，不应在早期接管全部客户端。Android/iOS 采用 PWA 或 Capacitor/WebView 薄壳，尽量减少原生业务代码。

核心原则是：

```text
表现与规则分离。
输入转命令。
技能走状态机。
Buff 走生命周期。
装备走配置和属性修改器。
小兵走路线和避障。
防御塔走锁敌和射程状态。
UI 只显示和发命令。
Rust 只负责稳定、高性能、可批量计算的核心。
```

如果严格执行这套管线，本项目可以从当前原型逐步升级为更完整的原创 3D MOBA 技术底座，同时保持 AI coding 友好、迭代快速、代码透明和跨平台可控。
