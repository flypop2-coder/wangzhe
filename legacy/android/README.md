# 云阙 · 逐星之战 — Android

当前原生客户端包含首页、英雄展示、排位入口、选将、5v5 人机战斗和对局结算。排位星数、最近战绩、所选英雄和画质设置保存在本机。首页和排位以《王者荣耀》的界面层次与操作习惯为参考，场景美术和英雄采用自制与许可素材。当前未连接真人匹配服务器。

## 无线真机运行

2026-09-09 起改用无线真机调试。手机与电脑连接同一 Wi-Fi，在手机开发者选项中开启“无线调试”。首次连接使用“使用配对码配对”，执行以下命令并输入手机显示的配对码；地址与端口需要替换为手机当前显示的值：

```sh
adb pair '手机IP:配对端口'
adb connect '手机IP:连接端口'
adb devices -l
```

配对端口来自“使用配对码配对”弹窗，连接端口来自“无线调试”主页面，两者不能混用。已配对设备可通过自动发现连接；若未自动连接，执行 `adb connect`。参考 [Android 官方无线调试说明](https://developer.android.com/tools/adb#wireless)。

```sh
npm run android:run
```

脚本默认选择唯一在线的无线真机，依据设备 ABI 构建 Rust 核心、构建 APK、覆盖安装并打开首页。多台无线设备同时在线时，必须用 `ANDROID_SERIAL` 指定 `adb devices -l` 中的设备标识。该标识可以是 `IP:连接端口`，也可以是自动发现产生的服务名：

```sh
ANDROID_SERIAL='手机IP:连接端口' npm run android:run
```

默认选择不会使用 USB 设备或模拟器；显式指定 `ANDROID_SERIAL` 仍可选择这些设备。仅检查设备与 ABI、暂不构建安装时，运行 `npm run android:run -- --check-device`。

项目通过根目录 `rust-toolchain.toml` 固定 Rust 1.91.0，避免受不完整的系统默认 stable 工具链影响。需要 Android SDK、NDK、Gradle 8.9；脚本会检查对应的 Rust Android 标准库。`ANDROID_HOME`、`GRADLE` 可以指定工具路径。

默认 Gradle APK 仅包含已更新的 arm64-v8a 库。`android:run` 会为所选设备重建对应 ABI 并传入 `-PmobaAbis=<设备 ABI>`，防止打包旧版本 JNI 库。手动构建其他架构时，应先重建该架构的 `.so`。

APK：`android/app/build/outputs/apk/debug/app-debug.apk`

## 操作

- 首页：排位赛、5v5 对战、英雄、备战、战绩、设置。
- 英雄殿堂：拖动模型进行 360 度旋转，可选择凌霄、月璃、赤焰、韩信、刘邦、萧何、项羽或秦始皇，并重播入场动作。
- 排位：开始排位 → 选择英雄 → 确认英雄进入战场。当前为本地 AI 对战。
- 战斗：左侧摇杆移动，长按普攻，点击位移、领域、终结、恢复、回城；左侧购买装备。
- 右上角可查看状态、战绩、目标；大厅按钮可放弃当前对局返回。
- 胜负结算后点击面板返回首页；排位胜利加一星、失利扣一星，每五颗星晋一个小段。
- 设置中的精致 / 流畅切换在下一场对局生效；精致模式启用实时阴影。

## 验证

```sh
cargo test --workspace --locked --offline
python3 scripts/android-visual-smoke.py --serial '无线设备标识' --allow-device
python3 scripts/android-visual-smoke.py --serial '无线设备标识' --allow-device --hero 韩信
```

界面测试会操作指定设备上的游戏，检查首页、排位、选将、英雄属性、移动、装备购买、技能、结算返回和所选英雄持久化，截图保存在 `output/device-visual-qa`。

模拟器入口仍拒绝真机序列号：

```sh
ANDROID_SERIAL=emulator-5554 npm run android:smoke:emulator
```

独立存档与 JNI 测试：

```sh
# 使用相同的 SDK/Gradle 环境构建
/path/to/gradle -p android assembleDebug assembleDebugAndroidTest
adb -s emulator-5554 install -r android/app/build/outputs/apk/debug/app-debug.apk
adb -s emulator-5554 install -r android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb -s emulator-5554 shell am instrument -w com.originalmoba.test/com.originalmoba.ProfileInstrumentation
```

测试使用独立的 `celestial_profile_instrumentation` 存档，不会清除玩家数据。

## 美术与渲染

0.5.5 道路采用在 Blender 中整理的 Quaternius CC0 石板模型，保留不规则轮廓、裂纹和苔藓纹理。城墙墙身、凹槽和八角墙柱通过 Blender 图形界面制作，墙顶铺上授权石板；源文件为 `assets/arena/blender/architecture-library.blend`。地图按原三路路径放置模块，并移除四段没有碰撞的旧装饰墙；八段野区实体墙与 Rust 碰撞矩形一致。地形底图已去掉重复的旧道路、墙体和植物，战场开启重复模型的自动实例合批。

0.5.4 基地核心在 Blender 中改造成更宽的分层石座、四向玉石护架和内凹玉池，上方悬浮一颗主玉晶及四颗碎晶，交叉星环独立反向旋转。源文件为 `assets/arena/blender/core-master.blend`，15 个部件分为静态祭坛、阵营光环、玉晶群和旋转星环四个 GLB。运行时保留蓝红阵营色，血条按新模型高度调整。

0.5.3 防御塔在 Blender 图形界面重新制作，包含多层八角石座、金属包边的玉石护架、菱形阵营徽饰、光环及独立悬浮玉晶。源文件为 `assets/arena/blender/tower-master.blend`；塔体、徽饰与玉晶分为三个 GLB，保留蓝红阵营识别和原有塔的高度范围。来源、编辑与导出流程见 [战场素材说明](../assets/arena/blender/SOURCES.md)。

0.5.2 用 Quaternius 的 CC0 模型替换战场原有树木、岩石和草丛，在 Blender 中统一尺寸与青绿色材质。可编辑素材库为 `assets/arena/blender/nature-library.blend`。八种模型使用嵌入贴图与 OPAQUE / MASK 材质，按视野裁剪并复用实例。地形、河流、基地广场与非英雄单位仍待继续美术精修。

0.5.1 按用户要求收小五位历史英雄的下巴，强化面颊和下颌线条，加宽肩背并加粗手臂，采用更夸张的英雄比例。修改在 Blender 图形界面完成，服饰与骨架重新贴合，运行时模型与头像同步更新。

0.5.0 新增韩信、刘邦、萧何、项羽、秦始皇。`HeroRoster` 保存八位英雄的稳定索引、Blender 资源、属性和入场效果；存档兼容原来的三位英雄。每场仅加载实际出战的三种角色资源，AI 配置、渲染模型与玩家选择使用相同映射。历史英雄的五张肖像来自实际 Blender 模型渲染。

新源文件、制作来源和现阶段美术边界见 `docs/HISTORICAL_HERO_ART_DIRECTION.md`。五个新 GLB 均包含 53 根骨骼及四个动作。以下原型与 0.4.0 记录保留作历史说明。

旧原型的 `SceneGraphics`、`GameEglConfig` 和 `ArenaArt` 保留作历史素材与导出支持；当前战场使用下述 Filament 渲染路径。`ArenaArt` 的底图导出通过 `--terrain-only` 排除已替换的程序化植物。

大厅由 `HeroShowcase` 使用 Filament 加载 Blender 导出的 GLB，包含 UV 贴图、53 根骨骼的蒙皮、入场动作与待机姿态。进入英雄页、切换英雄或点击“重播入场”可播放展示动作及剑光、星环、火焰效果。

当前可编辑源文件位于 `assets/heroes/blender/`，包括 `lingxiao-master.blend`、`yueli-master.blend`、`chiyan-master.blend`、`hanxin-master.blend`、`liubang-master.blend`、`xiaohe-master.blend`、`xiangyu-master.blend` 和 `qinshihuang-master.blend`。在 Blender 中修改后，用以下命令导出，再执行 `npm run android:run`；其他英雄替换文件名与最后的角色名：

```bash
/Applications/Blender.app/Contents/MacOS/Blender --background assets/heroes/blender/lingxiao-master.blend --python-exit-code 1 --python scripts/art/export-blender-character.py -- lingxiao
```

导出的游戏文件位于 `android/app/src/main/assets/heroes`。`scripts/art/verify-blender-export.py` 可将实际 GLB 重新导入 Blender 检查。三位英雄已有分别编辑的抬剑、托掌施法、提枪收势初稿；赤焰长枪的独立源文件是 `assets/heroes/blender/chiyan-spear.blend`。服装、脸部、动作力度和待机呼吸仍需精修。

`VFX_WeaponTip` 空对象随掌骨导出，展示特效由真实骨骼位置投影驱动。HDR 环境反射用于金属材质，源文件与许可位于 `android/app/src/main/assets/environments`。真机专项检查：`python3 scripts/android-showcase-smoke.py --serial '无线设备标识' --allow-device`。

0.4.0 的战场由 `FilamentBattleSurface` 和 `FilamentBattleScene` 加载同一套 Blender GLB，根据移动及攻击状态切换 `Walk` / `Attack` / `Idle`，英雄与地图共用深度场景。攻击动画仍为基于入场姿态的初稿。`assets/heroes` 根目录中的旧 GLB / Blender 文件、`HeroModels` 几何体方法及旧 Java 英雄导出器仅作为此前原型保留，不是当前原生英雄的模型来源。地图、小兵和野怪仍待进一步美术重制。

美术生成提示词、来源和当前质量边界见 `docs/VISUAL_UPGRADE.md`。此次升级以 Android 真机端为主，现有 Web 原型尚未同步首页与新渲染流程。
