# 原生真机画面升级记录

本轮目标：提升游戏画质和英雄 3D 建模，加入首页与排位选项，参考《王者荣耀》的视觉和交互。整体复刻目标仍在推进；目前已完成一轮可运行的原生端升级。

## 2026-09-09 后续：0.5.5 石板道路、城墙与场景合批

三路道路已换为在 Blender 中整理的 Quaternius CC0 石板模型，保留作者制作的不规则轮廓、裂纹和苔藓纹理，包含两种直线路段与两个圆石转角。墙身的收分、双侧凹槽、压顶及八角墙柱在 Blender 图形界面制作，墙顶铺上作者石板。独立源文件为 `assets/arena/blender/architecture-library.blend`，包含八个可编辑部件；来源和逐项尺寸见 [Blender 战场素材](../assets/arena/blender/SOURCES.md)。

五份新 GLB 合计 4,218,232 bytes，已逐一重新导入 Blender，检查模型范围、不透明材质和嵌入纹理，并完成渲染复查。旧地形底图去掉重复道路、城墙和植物后，从 7,744,400 降至 4,246,920 bytes。新增 `ArenaArchitecture` 只放置和裁剪既有模型：114 个 A 路段、118 个 B 路段、两个转角、144 个墙体模块及 80 根墙柱。三种道路资源各用一个材质绘制单元。

同时移除了四段没有对应碰撞的旧装饰墙及其附属植被。当前八段野区实体墙与 Rust 中的八个碰撞矩形逐项一致，墙体模块保持在这些矩形范围内，道路中心未进入实体墙。数据和检查为 `output/arena-paths-055/placement-layout.json`、`placement-verification.log`。旧全量导出器保护新道路、城墙、塔和基地资源；七种单独资源的保护、选择性地面导出，以及空目录中的旧全量转换均已验证，日志为 `legacy-export-guard.log`。

首次录屏后段出现帧率下降，因此开启了 [Filament 1.75.1 的自动实例合批](https://github.com/google/filament/blob/v1.75.1/android/filament-android/src/main/java/com/google/android/filament/Engine.java)，允许引擎合并共享几何与材质的重复场景部件。使用本地实际依赖接口确认 API 存在，最终真机日志确认 `Automatic instancing=true`。没有降低模型细节或移除纹理；录屏场景仍有帧率波动，尚不能作为稳定 60 FPS 的验收。

Android 0.5.5 / versionCode 11 已通过 Rust ARM64、Gradle 构建并安装到无线真机。最终构建安装日志为 `output/arena-paths-055/final-build-install.log`。APK 中的五份模型与新地形底图均和最终文件逐字节一致，设备版本已读取确认，证据为 `apk-assets-verification.json`。

秦始皇通过首页、排位、选将、原生属性、移动、购买装备、技能、结算、返回首页及重启后选择持久化检查，见 `battle-smoke.log` 和 `device-qa/`。增加合批后，重新通过正常摇杆沿边路移动到野区墙边：角色停在约 `(-81.4, -24.4)`，继续向墙内输入时位置不再改变。随后沿墙移动、施放技能、录像并正常返回首页。同一进程日志确认五份建筑资源加载和合批开启，未发现应用崩溃、内存溢出或实例容量错误。最终证据为 `final-paths-inspection.log`、`final-device-qa/wall-collision-check.json` 及同目录截图、运行日志和 `battle-paths-055.mp4`；合批前的记录单独保存在 `before-instancing-device-qa/` 与 `before-instancing-inspection.log`。

当前实走验证覆盖了一处野区墙边，并对八段野区墙做了数据比对；外围世界边界尚需单独检查角色与墙内侧的接触。地形、河流、基地广场及非英雄单位仍保留旧素材，英雄美术、动作和长局性能仍需继续完善，完整目标继续推进。

## 2026-09-09 后续：0.5.4 Blender 基地核心

基地核心已从旧的细支架与锥形水晶改为独立 Blender 工程 `assets/arena/blender/core-master.blend`。从上一轮图形界面制作的塔基、护架和玉晶出发，在 Blender 中加宽石座、张开并压低护架、收窄水晶下缘和拉长底尖。新制作的十六边承座带分层台阶、外翻池沿和内凹玉池；上方增加交叉星环及四颗悬浮碎晶。全部几何编辑通过 Blender 图形界面完成，脚本只整理材质、命名、导出和校验。

源文件保留 15 个闭合网格，导出为静态祭坛、阵营光环、玉晶群和旋转星环四份 GLB，共 13,908 个三角形、900,152 bytes。静态模型最大半径约 5.158，仍位于原有 5.3 的核心石座范围内。实际导出 GLB 已重新导入 Blender，验证不透明材质、阵营色、尺寸和运行时偏移，并渲染蓝红两套颜色。来源、制作流程、逐项尺寸与导出命令见 [Blender 战场素材](../assets/arena/blender/SOURCES.md)。

原生战场中，主玉晶与四颗碎晶缓慢旋转并上下浮动，交叉星环反向旋转和轻微缩放；阵营光环采用不受阴影干扰的材质。核心血条根据新模型调至 9.8 的高度。未改动生命、攻击、碰撞和胜负规则。旧全量几何导出器现在同时保护 Blender 防御塔和基地核心，选择性地面导出仍可使用；检查日志为 `output/arena-core-054/legacy-export-guard.log`。

Android 0.5.4 / versionCode 10 已构建并覆盖安装到无线真机。Rust ARM64 构建、Gradle 和安装日志为 `output/arena-core-054/build-install.log`。APK 中四份新资源与经过校验的导出文件逐字节一致，设备安装版本已读取确认，证据为 `apk-assets-verification.json`。

项羽通过了首页 → 排位 → 选将 → 原生属性 → 移动 → 装备扣款 → 技能 → 结算 → 返回首页及重启后选择持久化检查，日志为 `battle-smoke.log`，截图在 `device-qa/`。随后另开不保存战绩的调试对局，录制基地附近移动、玉晶和星环展示；同一战斗进程的日志确认四份核心模型均已加载，未发现崩溃、内存溢出或实例容量错误，最后正常返回首页。证据为 `final-core-inspection.log` 与 `final-device-qa/`。所取场景截图显示约 55–60 FPS，只代表这些采样场景；真机演示录像为 `final-device-qa/battle-core-054.mp4`。

道路、城墙、地形和非英雄单位仍保留旧素材，英雄服装、脸部和动作也仍需精修，完整游戏画质目标继续推进。

## 2026-09-09 后续：0.5.3 Blender 防御塔

防御塔的石座、塔身、四向护架、徽饰、光环与塔顶玉晶在 Blender 图形界面重新制作，使用多层八角结构、金属包边和玉石分区。可编辑源文件为 `assets/arena/blender/tower-master.blend`，保留 16 个独立部件。此次新几何没有由脚本生成，辅助脚本只用于材质、导出、校验和渲染。详细来源与命令见 [战场素材说明](../assets/arena/blender/SOURCES.md)。

游戏使用塔体、阵营徽饰、悬浮玉晶三个 GLB，共 10,052 个三角形，合计约 0.70 MB。塔基半径未扩大，塔身高度仍为 7.5，数值、碰撞和血条布局未改动。蓝红阵营分别设置徽饰、光环与玉晶颜色；检查中修正了纯 Emission 节点导出为白色自发光材质的问题，改为 Blender 导出器识别的 `KHR_materials_unlit` 节点配置。

16 个源网格闭合边检查通过。三个实际 GLB 已重新导入 Blender，检查尺寸、材质、蓝红两套阵营色并渲染，证据位于 `output/arena-tower-053/` 的 `source-audit.json`、`export-report.json`、`glb-verification.json` 和 `tower-glb-*.png`。旧底图转换器增加覆盖保护，并验证完整旧导出不会先改动文件、`--terrain-only` 仍可更新底图而保留 Blender 塔，日志为 `legacy-export-guard.log`。

Android 0.5.3 / versionCode 9 已通过无线连接覆盖安装；最终构建安装日志为 `final-build-install.log`，APK 内三个模型与最终导出逐字节一致，见 `apk-assets-verification.json`。项羽通过真机选将、属性、移动、装备购买、技能、结算返回和选择持久化检查，日志为 `battle-smoke.log`，截图在 `device-qa/`。随后单独检查靠近防御塔时的渲染与悬浮玉晶：三个新资源均有实际加载日志，没有崩溃、内存或实例容量错误，并正常返回首页；日志为 `final-tower-inspection.log`，原始记录在 `final-device-qa/`。截图显示约 58–60 FPS，仅代表此次所取场景。真机演示录像为 `final-device-qa/battle-tower-053.mp4`。

基地核心、道路、城墙、小兵和野怪仍是旧素材，完整游戏画质目标继续推进。

## 2026-09-09 后续：0.5.2 Blender 自然环境

战场原来的球形树冠、锥形草丛和简单岩石已替换为八种 Quaternius 艺术家制作的 CC0 自然模型。在 Blender 中整理尺寸、树皮与岩石纹理、青绿色树叶和草叶材质，保留原叶片遮罩，导出为独立 GLB。源工程为 `assets/arena/blender/nature-library.blend`；原包、逐项来源和导出流程见 [自然环境素材说明](../assets/arena/blender/SOURCES.md)。没有使用脚本生成新的自然模型拓扑。

`ArenaNature` 负责摆放和复用现有模型，按相机距离裁剪。树石放置在障碍物与边界外，草丛对应既有地图矩形；未修改碰撞或隐蔽规则。旧底图通过选择性导出移除重复植物，地面、道路、城墙和塔仍保留。八种新资源共约 10.9 MB，底图从约 20.9 MB 降至 7.7 MB。

实际导出的八个 GLB 已重新导入 Blender，检查尺寸、嵌入贴图和 OPAQUE / MASK 材质，并渲染复查。证据为 `output/arena-nature-052/glb-verification.json`、`nature-glb-roundtrip.png` 和 `export-report.json`。Android 0.5.2 / versionCode 8 已在无线真机覆盖安装；首轮选将、移动、装备、技能、结算和选择持久化检查通过，日志为 `battle-smoke.log`，截图在 `device-qa/`。后续针对草丛宽度做了小幅调整，最终构建安装日志为 `final-build-install.log`。

最终草丛布局已再次通过真机加载、沿路移动和镜头移动检查，八种自然 GLB 均有加载日志，未发现应用崩溃或实例容量错误；所取战斗截图显示 60 FPS，仅代表这些场景下的观察值。截图与约 26 秒录像位于 `final-device-qa/`，便于播放的录像为 `battle-nature-052.mp4`。检查脚本首次返回大厅时漏处理确认窗口，已补充处理并实际完成返回；保留原始 `final-route.log` 和恢复验证 `final-return.log`，不能将最初的脚本退出记为成功。源码和 APK 最后安装版本均为 0.5.2，手机停留在首页。

## 2026-09-09 后续：0.5.1 小下巴、宽肩与粗臂

按用户追加要求，五位历史英雄在 Blender MPFB 图形界面分别收小并收尖下巴，减少面颊的圆钝感，同时加宽肩背、增加上臂与前臂体积，形成更夸张的游戏人物比例。项羽保留最强壮的轮廓，其余四人使用不同的脸型和体格幅度。服装、护甲与骨架重新贴合，游戏头像由修改后的实际模型重新渲染。

源文件修改前的备份、修改后的只读参数审计、脸部和全身渲染保存在 `output/hero-refinement/2026-09-09/sharp-face/`。五人均确认有独立的新几何、收尖下巴、加宽肩部及左右对称的手臂修改。五个 GLB 仍包含 53 根骨骼和四个动作，材质使用 OPAQUE / MASK；项羽旧发型的 BLEND 设置已修正。秦始皇与项羽的实际导出 GLB 已重新导入 Blender 并完成渲染复查，图片为该目录的 `*-glb-roundtrip.png`。

Android 0.5.1 / versionCode 7 已构建成功，并通过无线连接覆盖安装到 Android 15 真机。八位英雄的加载、切换、入场重播、录像及返回首页检查通过。构建和安装日志为 `sharp-face/android-build.log`、`android-install.log`，展示日志为 `showcase-smoke.log`；真机截图和进场录像保存在 `output/historical-051-device-qa/`。

项羽还通过了完整真机对局流程：选将、原生属性确认、移动、购买装备、技能、结算返回和重启后选择持久化，未发现应用崩溃特征。日志为 `sharp-face/battle-smoke.log`，截图与运行日志位于 `output/historical-051-battle-qa/`。五位新英雄最新进场合辑为 `output/historical-051-device-qa/historical-entrances.mp4`，1600×720、30 FPS、约 30 秒，已完成解码检查。

## 2026-09-09：五位历史英雄与无线真机 0.5.0

韩信、刘邦、萧何、项羽、秦始皇首版已加入，原有三位英雄保留。五人分别在 Blender MPFB 图形界面调整脸型、下颌、鼻形、眉眼、肩胸和体格，并使用不同的发型与服饰配置。长剑、披风、秦始皇的冠冕珠旒、萧何的卷轴通过 Blender 编辑模式制作。每个新 GLB 包含 53 根骨骼及 Entrance、Idle、Walk、Attack 四个动作。来源、独立源文件和现阶段美术边界见 [历史英雄制作记录](HISTORICAL_HERO_ART_DIRECTION.md)。

英雄殿堂扩展为八个选项，并使用五个实际模型的 Blender 渲染肖像。大厅与战场共用 GLB，入场动作配有随骨骼移动的剑光、星阵或冲击环。战场只加载本场使用的三种人物资源；玩家选择、AI 属性与模型映射保持一致。真机复查中修正了长袍透明排序、靴子穿插和高个角色的展示镜头，并修复 JNI 接口仍只接受原有三个英雄编号、导致新英雄使用默认属性的问题。

本次设备为无线连接的 Android 15 / arm64-v8a。当前安装版本为 0.5.0 / versionCode 6。连接标识随手机无线调试端口变化；`npm run android:run -- --check-device` 已实际确认能自动选中这台无线真机。

已完成的验证：

- `cargo test --workspace --locked`：11 项核心规则测试及 1 项 JNI 接口回归测试通过。JNI 测试直接验证八种英雄属性，并拒绝负数、越界和整数截断后可能误指向已有英雄的编号。日志：`output/hero-refinement/2026-09-09/final-rust-tests.log`。
- Rust ARM64 release、Android `assembleDebug` 均构建成功，APK 已覆盖安装到上述无线真机。日志：同目录 `final-rust-android-build.log`、`final-build.log`、`final-install.log`。
- 八位英雄的原生展示、切换、重播入场及录像检查通过，未发现应用崩溃特征。日志：同目录 `final-showcase-smoke.log`；截图、原始录像和日志：`output/historical-050-final-device-qa/`。
- 韩信、项羽两次真机流程均通过：首页 → 排位 → 选将 → 正确原生属性 → 摇杆移动 → 装备扣款 → 技能响应 → 结算 → 首页 → 重启后保留选择。两场使用的模型集合分别为韩信 / 刘邦 / 萧何和项羽 / 秦始皇 / 凌霄，覆盖五位新英雄的战场资源加载。日志：同目录 `hanxin-battle-smoke.log`、`xiangyu-battle-smoke.log`；截图：`output/historical-050-hanxin-battle-qa/`、`output/historical-050-xiangyu-battle-qa/`。
- 五位新英雄的进场录像合辑：`output/historical-050-final-device-qa/historical-entrances-smooth.mp4`，1600×720、30 FPS、约 30 秒，已检查视频完整解码。

独立 Android instrumentation 测试包构建成功，但手机系统拒绝安装该测试包，因此此次未在真机执行 instrumentation；不能将构建成功记为测试通过。上面的真机验证来自对实际游戏界面的操作。五位英雄仍是可编辑的第一版，专属动作、头发、服饰细节和脸部表现还需精修；整体画质与完整游戏目标尚未完成。

## 2026-09-05 后续：切换 Blender 制作流程

用户明确要求英雄不再使用纯代码拼接建模，并增加入场动作与特效。当前大厅已使用 Blender 的完整人体、服装、贴图和 53 根骨骼，通过 Filament 原生加载 GLB。可编辑工程位于 `assets/heroes/blender/*-master.blend`，详细流程见 `docs/BLENDER_AUTHORING.md`。

已通过 Blender 界面分别编辑抬剑、托掌施法、提枪收势动作，并为三位英雄调整右手握持。赤焰的长枪在 Blender Edit Mode 中完成挤出、收尖、枪杆分段和护箍，源文件为 `chiyan-spear.blend`。游戏的剑光、星环和枪焰随骨骼位置移动，支持“重播入场”。三个 GLB 均包含 `Entrance`、`Idle`、`Walk`、`Attack` 动作、53 根骨骼及掌骨下的武器特效挂点。原生版本为 0.4.0，新版真机展示专项测试与录像位于 `output/blender-040-device-qa`。

当前模型属于完整人物制作底稿，服装、脸部、动作力度、握持接触和最终英雄美术仍需精修；待机暂时保持收势姿态。增加了 HDR 环境反射以显示金属质感，当前特效仍是同步骨骼投影的画面特效。战场已切换为 Filament，并同步新的 Blender 模型、行走及攻击动作切换。凌霄与赤焰采用在 Blender 中适配的 CC0 片甲；攻击动作仍是基于入场姿态压缩时长的初稿。地图、小兵和野怪保留旧几何体，通过 glTF 接入同一深度场景；环境美术和动态水面后续仍需改进。0.4.0 真机流程验证记录为 `output/hero-refinement/filament-battle-smoke.log`。下面关于统一程序化网格和六部件 GLB 的记录描述的是上一轮原型，不能作为当前大厅模型或完整画质目标已经完成的证明。

## 上一轮程序化原型：历史记录

- 原生首页、排位页、三位英雄选择、英雄旋转展示、对战入口、战绩与画质设置。
- 凌霄（剑）、月璃（法杖）、赤焰（长枪）的实际三角网格，包含面部、发型、盔甲、披风、手部和武器；大厅与战斗共用。已导出带动画的 GLB 和 Blender 文件。
- 4x MSAA、24 位深度、方向光、环境补光、金属高光、实时投影、距离雾、草地纹理、道路、河流、塔楼、水晶及植被。
- 精致 / 流畅设置影响下一局是否绘制实时阴影。
- 本地 AI 排位的胜负升降星、段位晋级、结果去重、战绩保存、所选英雄持久化。
- 真机触控：移动摇杆、长按普攻、技能冷却、购买装备、状态面板、结算后返回首页。
- 修复旧核心中部分英雄和兵线单位出生于障碍物内的问题，增加 AI 绕障移动。
- 项目固定 Rust 1.91.0；`npm run android:run` 可针对 USB 设备 ABI 重建、安装并启动。

## 上一轮验证证据

2026-09-05，USB 真机 cad380b2 / 2206123SC / Android 15 / arm64-v8a。

- Rust 工作区 10 项测试通过，包括英雄属性配置与全部三路小兵离开基地。
- `scripts/android-visual-smoke.py --serial cad380b2 --allow-device` 通过：首页 → 排位 → 选将 → 原生属性确认 → 摇杆移动 → 装备扣款 → 技能响应 → 结算 → 首页 → 选择持久化。
- `ProfileInstrumentation` 在 ARM64 Android 模拟器通过：升星、扣星、晋级、最低段位保护、重复结算、普通对战不影响星数、存档重新读取、JNI 快照和模型数值有效性。测试存档独立于玩家存档。手机拒绝安装独立测试包，测试未在手机中运行。
- 三个 GLB 已用 Blender 4.5.3 实际导入并保存为 .blend；每个包含 6 个部件和 1 个行走动画。顶点数分别为 38,973 / 42,456 / 39,036。
- 最后一轮抗锯齿与阴影修正后再次在真机验证渲染，无启动崩溃，所见战斗画面约 120 FPS；这不是所有场景的性能保证。
- 截图与日志目录：`output/device-visual-qa`。

## 尚未达成的完整目标

当前大厅和战场使用相同的 Blender 人物底稿，防御塔、基地核心和城墙通过 Blender 图形界面制作，道路、树木、岩石和植物使用在 Blender 中整理的专业素材。地形、河流、基地广场与非英雄单位仍是此前的几何体素材。相对《王者荣耀》商业成品，面部雕刻、人体结构、服装层次、贴图细节、地图丰富度与技能演出仍有明显差距，需要继续精修。外围世界边界与角色接触、长局性能也还需继续验证和优化。排位目前是明确标注的本地 5v5 AI 模式，未接入真人匹配服务器。Web 原型尚未同步此次原生端大厅与渲染改造。不能将本轮功能通过视为完整复刻目标已经完成。

## 界面参考

[王者荣耀 S36 大厅截图](https://www.taptap.cn/moment/556266333780575489)用于参考顶部信息、中央英雄、模式入口与底部导航的层次。
[王者荣耀 S25 大厅截图](https://www.biubiu001.com/wzry/41086.html)用于参考蓝金色框架和排位入口权重。
参考图没有作为项目内美术素材打包。

## 原创位图资产

使用内置 image_gen 工具生成，已保存至项目而非只引用外部生成目录。

### 大厅背景

文件：`android/app/src/main/assets/art/celestial-citadel.png`

完整提示词：

Create a premium landscape background illustration for a Chinese fantasy mobile MOBA game's main lobby, aspect ratio 21:9, 2560x1152. Stylized AAA 3D game environment concept painting, exquisite cinematic quality like a high-end competitive hero game lobby. A magnificent ancient Chinese celestial citadel built on floating cliffs, ornate ivory stone terraces with gilded engraved edges and jade architectural motifs in the foreground, a circular empty presentation dais slightly left of center, vast layered blue mountains, waterfalls dissolving into cloud seas, distant gold-roofed pavilions and bridges, a gigantic luminous blue energy ring floating in the sky behind the dais, elegant white silk banners. Dawn sunlight from the top left, gorgeous pale champagne gold and powder blue highlights, atmospheric light shafts, deep navy teal shadows, tiny floating golden fireflies. Lower foreground is dark blue paved stone for UI contrast; rightmost 30 percent is calm dark atmospheric mountain scenery with generous negative space for interface buttons. The central dais is empty to place a real-time 3D hero on top. Detailed painterly materials, intricate architecture, polished crafted art direction, strong composition with sweeping curves. No characters, no people, no text, no words, no logos, no UI, no watermarks. It will be used as a real game environment backdrop, not a mockup.

### 草地纹理

文件：`android/app/src/main/assets/art/meadow-ground.png`

完整提示词：

Create a seamless square tileable hand-painted ground texture for a premium stylized 3D fantasy MOBA battlefield, directly overhead orthographic albedo texture, 1024x1024. A dense natural carpet of short sage green meadow grass and soft moss, tiny blades and scattered weathered pebbles, faint pale ochre earth showing between irregular organic patches. Rich intricate fine-scale hand-painted detail and gentle large-scale variation, muted elegant jade, olive and forest greens, restrained saturation. Consistent neutral ambient lighting across the entire tile, no cast shadows, no perspective, no horizon, no objects standing above the ground, no flowers, no leaves larger than a small grass blade, no text, no border. Fully seamless edges in every direction. It will be sampled repeatedly on a real-time 3D game ground mesh. Professional fantasy game texture art.

纹理加载时转换为 1024×1024 并生成 mipmaps，以便 OpenGL ES 2 使用重复采样。

## 第 070 轮：单位骨骼动画与渲染管线升级

本轮目标是把"动画"与"建模"的精度从几何体静态摆放到真正的骨骼动画与电影级渲染管线。

### 骨骼化的小兵与野怪

之前小兵与野怪是静态几何体，只靠整体位移和缩放模拟动态。现在改为在 Blender 中程序化建模并绑定骨骼，导出 glTF 蒙皮网格。

脚本：`scripts/art/author-unit-library.py`
主文件：`assets/arena/blender/unit-minion.blend`、`assets/arena/blender/unit-beast.blend`
运行时资产：`android/app/src/main/assets/arena/minion.glb`、`beast.glb`

小兵：20 根骨骼、4720 三角面，狼牙盔、皮革护甲、长矛与披风分件建模。
野怪：21 根骨骼、4152 三角面，狼形躯体、背脊鬃毛、獠牙、尾巴与四肢分件建模。

每个单位三段动作，全部程序化关键帧：
- `Idle`：呼吸起伏、颈部与头部微摆、尾部摆动、下颌开合
- `Walk`：四足交替步态，含髋部摆动、脊背起伏与抬脚跟随
- `Attack`：蓄力下蹲、前扑扑击、咬合张口、复位

Blender 4.5 的 Action 使用独立的 bone slot，两个单位共用文件时动作名会被重命名为 `Idle.001` 并在运行时丢失查找，因此每个单位保存为独立的主文件。

### 运行时骨骼动画驱动

`FilamentBattleScene` 新增 `Unit` 类，按稳定槽位持有每单位的 `Animator`，根据移动距离与攻击状态在 Idle/Walk/Attack 之间切换，并用 `applyCrossFade` 做 0.1 秒交叉淡入。

单位不再复用静态对象池的顺序游标，而是按实体槽位寻址，池内另设 `unitDrawn` 标记来控制可见性。

### 阵营染色

单位模型按部件拆分材质。阵营色只作用于 `Unit.Cloth`，金属、皮革、皮肤与眼睛自发光保留本色；野怪没有阵营布甲，因此整体染色。

### 渲染管线

- ACES 色调映射：修复发光晶体与技能特效高光被削平成死白的问题
- Bloom：strength 0.09、threshold 1.05、6 级、ADD 混合，高画质开启 starburst 与色散
- AO 增强：radius 1.8、intensity 0.85、power 1.4
- 阴影贴图高画质提升至 2048，阴影距离 170

### 技能特效

冲击波由单层圆环升级为多层演出：主冲击波环 + 反向旋转的余波环 + 地面旋转符文带 + 9 颗上升火花 + 起手中心的白色爆闪。特效生命周期从 0.45 秒延长到 0.85 秒。

`core-runes` 池被基地核心独占，特效改用独立的 `effect-runes` 池，避免技能爆发时抢占核心资源导致池溢出崩溃。

### 受击反馈

记录每个实体的血量变化，受伤瞬间在模型周围迸发 4 颗火花粒子。

### 验证

真机（小米，arm64-v8a）运行无崩溃，帧时间 25ms，GPU 10ms。
