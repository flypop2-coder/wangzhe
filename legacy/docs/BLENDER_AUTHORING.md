# 角色制作流程

2026-09-05 用户明确要求：使用 Blender 或更专业的建模方式，不再用纯代码拼接英雄；英雄要有特效和进场展示动作。

## 制作原则

- `assets/heroes/blender/*-master.blend` 是角色的可编辑源文件。
- 人体、服装、头发使用已有拓扑和 UV 的人物资产，在 Blender 中精修；不再扩展 `HeroModels.java` 的几何体拼接方案。
- 在 Blender 中制作骨骼关键帧。已通过界面给凌霄记录第 1、30、90 帧的待机、抬臂和转体姿态。
- 导入、导出、资产检查和动画烘焙可用辅助脚本；仅把旧网格转存为 `.blend` 不算完成精修。
- 原生展示层采用 Filament 加载 GLB，保留贴图、材质、蒙皮权重和动作。大厅特效按入场动作时间触发。
- 预定表现：凌霄剑光、月璃星环施法、赤焰火焰长枪；入场后衔接待机，支持重播。

## 当前状态

- 已安装 Blender 4.5.3 的官方 MPFB 2.0.17 扩展，压缩包 SHA256 已核对。
- 三个完整人体源工程已建立，各有 53 根骨骼。造型和服装目前仍是待精修的基础素材，不是最终英雄设计。
- 凌霄已有通过 Blender 界面记录的抬剑动作。右手四指和拇指在 Pose Mode 调整握持，并复制到第 1、30、90 帧；相同握持姿态已移植到另外两位角色。武器采用掌骨绑定，避免手指弯曲时剑身变形。
- 月璃已在 Blender 界面制作托掌施法的独立姿态，第 30 到 54 帧短暂停留后收势，右手法杖保持在身体一侧。
- 赤焰已在 Blender 界面制作转体提枪、第 54 帧落枪收势。新武器源文件 `chiyan-spear.blend` 使用 Edit Mode 挤出枪刃、护套、枪杆分段和护箍，再通过资产辅助工具绑定掌骨；已替换大厅中的持剑占位素材。
- 三位英雄的动作目前仍是初稿；人体、脸部、服装、握持接触和动作力度仍需继续精修。待机目前是保持最终姿态，尚无完整呼吸和布料动画。
- `HeroShowcase.java` 已在 USB 真机运行，三位英雄加载、切换、入场重播和返回首页已通过专项测试。当前版本 0.4.0。
- 每个 GLB 包含绑定在右掌骨下的 `VFX_WeaponTip`，剑光和枪焰跟随武器尖端；月璃星光从左手骨骼投影到展示层。当前效果使用与 3D 骨骼同步的画面特效，还不是完整的 3D 粒子系统。
- 增加 Poly Haven Studio Small 09 HDR 环境反射，配合方向光显示金属材质；运行时由 Filament 预过滤。来源和校验值保存在 `android/app/src/main/assets/environments/SOURCE.md`。
- 修复了动画对象创建顺序、展示窗口被测量为 1×1、人体形态未烘焙，以及全部材质误导出为 BLEND 的问题。皮肤、衣服和武器使用 OPAQUE；头发、眉毛、睫毛和眼部采用 MASK。
- 10 项 Rust 测试通过。完整首页到对战流程通过，记录在 `output/hero-refinement/blender-smoke.log`；展示专项脚本为 `scripts/android-showcase-smoke.py`，为三个英雄各录制入场视频并检查回到首页。
- 0.3.1 加入 HDR 环境反射后再次通过完整大厅 → 排位 → 月璃 → 对战 → 结算 → 首页 → 重启验证，日志为 `output/hero-refinement/entrance-lifecycle-smoke.log`。三位英雄展示专项再次通过，日志为 `showcase-031-smoke.log`；合并真机视频为 `output/blender-device-qa/hero-entrances.mp4`（1600×720、30 fps、约 18 秒）。
- 凌霄与赤焰改用 CC0 的 Helios / Jupiter7 片甲和 SkinSuit 内衬，在独立 Blender 工程检查第 30、90 帧后采用；原服装工程保留在 `output/hero-refinement/before-armor`。详细资产字段见 `assets/heroes/blender/SOURCES.md`。
- 行走动作在 Blender Pose Mode 编辑第 1、8、16、24、31 帧，包括前后迈腿、弯膝、重心起伏与手臂反向摆动，再移植到另外两位英雄。`Attack` 暂时复用各自入场姿态并压缩时长，尚未完成独立的战斗动作设计。
- 每个运行时 GLB 包含 `Entrance`、`Idle`、`Walk`、`Attack`，保留 53 根骨骼。检查实际 GLB 的行走首尾关键帧完全一致，武器特效挂点处于右掌骨下。记录为 `output/hero-refinement/mobile-hero-validation.json`。
- 0.4.0 的战场改用 `FilamentBattleSurface` / `FilamentBattleScene`。展示和战场加载同一套 Blender 英雄；根据移动和攻击状态切换动画，英雄与地图共用深度缓冲和灯光。旧地图网格仅转换成 glTF，小兵和环境尚未重新制作。
- Android 导出将内衬贴图缩为 1024，其余贴图上限 2048，原 `.blend` 保持原始分辨率。三套 GLB 约为 17.7 / 14.9 / 13.0 MB；不在运行时生成英雄几何体。
- 0.4.0 在 USB 真机 cad380b2 完成首页 → 排位 → 选将 → Blender 战场 → 摇杆 → 装备 → 技能 → 结算 → 首页 → 重启验证，记录为 `output/hero-refinement/filament-battle-smoke.log`。三位英雄入场重播专项通过，记录为 `showcase-040-smoke.log`；新录像位于 `output/blender-040-device-qa/hero-entrances.mp4`。
- 补充检查了战斗后台暂停、同进程恢复和确认返回大厅；结果为 `output/filament-battle-device-qa/combat-lifecycle-check.txt`，移动与技能录像为 `blender-combat.mp4`。
- 两档画质均完成真机渲染检查，并恢复原来的精致画质设置；记录为 `output/filament-battle-device-qa/quality-check.txt`。
- 当前完整画质目标仍未完成：脸部、英雄轮廓、服装层次、动作力度与场景美术还需要精修；不能把渲染接入通过等同于最终美术完成。

## 素材与工具来源

- [MPFB 官方扩展](https://extensions.blender.org/add-ons/mpfb/)
- [MakeHuman 系统资产](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html)
- [Suits 02](https://static.makehumancommunity.org/assets/assetpacks/suits02.html)
- [Dress 01](https://static.makehumancommunity.org/assets/assetpacks/dress01.html)
- [Equipment 01](https://static.makehumancommunity.org/assets/assetpacks/equipment01.html)

上述选择的网格与贴图为 CC0 资产。MPFB 工具本身使用 GPL 许可证，不作为游戏运行时代码打包。保留下载包中的作者与许可资料。
