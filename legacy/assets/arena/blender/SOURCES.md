# Blender 战场素材

## 0.5.5 石板道路与城墙

`architecture-library.blend` 包含八个独立可编辑部件。石板来自已经保存在项目中的 Quaternius **Stylized Nature MegaKit Standard**，原包许可为 CC0 1.0；此轮新增使用 `RockPath_Square_Wide.gltf`、`RockPath_Square_Small_3.gltf` 和 `RockPath_Round_Wide.gltf` 三个作者模型。来源链接、原包哈希与许可见下面 0.5.2 的来源记录，原始文件在 `assets/arena/source/quaternius-stylized-nature-standard/glTF/`。

在 Blender 中把作者的石板整理成两种并排路段和一个圆石转角区域，保留原 UV、裂纹与苔藓纹理。城墙墙身和八角墙柱通过 Blender 图形界面的缩放、挤出、内插和倒角制作；墙身带收分、双侧凹槽和压顶，墙柱带分层柱头及玉饰。墙顶铺石从已有作者网格在图形界面复制并贴合。脚本未生成石板或城墙拓扑。

| 游戏资源 | 源部件数 | 三角形 | 导出尺寸 X × Y × Z（Blender） |
| --- | ---: | ---: | --- |
| road-a.glb | 2 | 2,824 | 8.28 × 3.88 × 0.23 |
| road-b.glb | 2 | 2,824 | 8.28 × 3.88 × 0.23 |
| road-junction.glb | 1 | 3,500 | 8.40 × 8.40 × 0.23 |
| wall-module.glb | 2 | 2,868 | 4.40 × 8.00 × 2.38 |
| wall-pillar.glb | 1 | 1,228 | 约 2.772 × 2.772 × 3.34 |

五份 GLB 合计 4,218,232 bytes。三个道路资源各只有一个材质绘制单元，墙体和墙柱各四个；道路及墙顶共用作者贴图，导出嵌入 1024 像素纹理，均采用不透明材质。两个图形界面制作的实体网格通过闭合边检查；作者 glTF 石板保留 UV / 法线分裂顶点，其原始边数量不作为闭合拓扑证明。

`ArenaArchitecture.java` 只摆放及裁剪这些已有模型。三路路径使用 114 个 A 路段、118 个 B 路段和两个转角；城墙为 144 个墙体模块及 80 根墙柱。模块保持既有道路宽度范围。移除了四段不具有 Rust 碰撞的旧装饰墙及其附属摆件，八段野区可见墙体与 Rust 的碰撞矩形逐项一致。验证数据为 `output/arena-paths-055/placement-layout.json` 和 `placement-verification.log`。

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background assets/arena/blender/architecture-library.blend --python-exit-code 1 --python scripts/art/export-arena-architecture.py
/Applications/Blender.app/Contents/MacOS/Blender --background assets/arena/blender/architecture-library.blend --python-exit-code 1 --python scripts/art/verify-arena-architecture.py
```

`import-arena-paths.py` 只用于首次导入，会拒绝覆盖已有素材库。`prepare-arena-architecture.py` 整理已有网格的命名、材质和展示相机并校验；后续几何编辑使用 Blender 源工程。源工程保留全部部件和原尺寸纹理，导出时才移除展示偏移及合并副本。实际导出文件已重新导入 Blender，检查尺寸、嵌入贴图和不透明材质，并渲染 `output/arena-paths-055/architecture-glb-roundtrip.png`；统计在 `source-audit.json`、`export-report.json`、`glb-verification.json`。

旧 `ground.glb` 通过 `ExportArena --terrain-only` 去掉重复的旧道路、墙体和植物，从 7,744,400 降至 4,246,920 bytes，保留地面、河岸和基地广场。旧全量导出器会在写入前保护上述五种模块及 Blender 塔、核心；七种单独资源的覆盖保护和选择性地面导出均已检查，见 `output/arena-paths-055/legacy-export-guard.log`。

## 0.5.4 基地核心

`core-master.blend` 是独立可编辑工程。以已经在 Blender 制作的塔基、护架与玉晶为起点，在图形界面拉宽石座，压低并张开四向护架，收窄水晶下缘并拉长底尖。中央十六边承座通过挤出、内插和倒角形成分层台阶、外翻池沿和内凹玉池；另制作两条倾斜星环，复制摆放四颗悬浮碎晶及池内光环。所有几何编辑均使用 Blender 图形界面，本轮未新增外部模型。

| 游戏资源 | 源部件数 | 三角形 | 用途 |
| --- | ---: | ---: | --- |
| core.glb | 6 | 9,576 | 石座、四向金属玉石护架、中央玉池 |
| core-runes.glb | 2 | 256 | 外侧阵营光环、玉池嵌环 |
| core-crystal.glb | 5 | 2,540 | 主玉晶与四颗悬浮碎晶 |
| core-orbit.glb | 2 | 1,536 | 独立旋转的交叉星环 |

共 15 个源部件、13,908 个三角形，四份资源合计 900,152 bytes。静态石座最大半径约 5.158，位于此前 5.3 的核心石座范围内。玉晶群的导出偏移为 `[0, 0, 2.6]`，星环为 `[0, 0, 5.3]`；游戏分别在高度 2.85 与 5.55 处绘制，包含全体结构的 0.25 地面偏移。主玉晶与碎晶缓慢旋转和上下浮动，交叉星环反向旋转并轻微缩放。核心血条高度为 9.8；碰撞、生命与攻击等规则未改动。

阵营光环和星环采用 `KHR_materials_unlit`；它们与玉晶导出白色，游戏设置蓝红阵营色。石材、金属和玉石护架保持原材质。`prepare-blender-core.py` 只整理命名、材质、相机和制作信息，并只读检查源网格；它不创建网格拓扑。15 个源网格均通过闭合边及体积检查。源文件保留部件，导出副本按上述用途合并，减少游戏渲染调用。

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background assets/arena/blender/core-master.blend --python-exit-code 1 --python scripts/art/export-blender-core.py
/Applications/Blender.app/Contents/MacOS/Blender --background assets/arena/blender/core-master.blend --python-exit-code 1 --python scripts/art/verify-blender-core.py
```

实际 GLB 已重新导入 Blender，检查尺寸、不透明材质和两套阵营色；证据为 `output/arena-core-054/source-audit.json`、`export-report.json`、`glb-verification.json` 及 `core-glb-blue.png`、`core-glb-red.png`。最初图形界面编辑结果备份为 `before/core-ui.blend`，旧核心 GLB 也在同一 `before/` 目录。

旧 `ExportArena` 全量导出器会在写入前拒绝覆盖包含 Blender 防御塔或核心的目录。只更新旧底图使用 `--terrain-only`；即使目录只有新的核心、没有防御塔，也会触发保护。两种资源的覆盖保护和选择性地面导出均已实际检查，日志为 `output/arena-core-054/legacy-export-guard.log`。

## 0.5.3 防御塔

`tower-master.blend` 是防御塔的独立可编辑工程。石座的台阶与倒角、收分塔身、四向弯折护架、菱形饰框、发光镶嵌、八角光环和多面玉晶，均于 2026-09-09 在 Blender 图形界面通过挤出、内插、缩放、倒角及复制完成。共 16 个独立网格部件，此次没有使用新的外部模型。`prepare-blender-tower.py` 只整理材质、灯光、制作信息与校验，不生成几何拓扑。

| 游戏资源 | 源部件数 | 三角形 | 用途 |
| --- | ---: | ---: | --- |
| tower.glb | 10 | 8,664 | 石座、塔身、金属与玉石护架、饰框 |
| tower-runes.glb | 5 | 880 | 四面阵营徽饰与底座光环 |
| tower-crystal.glb | 1 | 508 | 独立旋转、悬浮的塔顶玉晶 |

源文件保留各个部件，导出副本按用途合并为三个网格，以控制渲染调用。塔身最高 7.5，水平最大半径约 3.439，未扩大此前 3.5 的塔基范围；未改动游戏碰撞与数值。徽饰使用 `KHR_materials_unlit`，徽饰和玉晶导出白色材质，由游戏分别设置蓝红阵营色。石材、金属和玉石护架保留原材质。源文件中的玉晶位于展示高度，导出时通过记录的 `export_offset` 移回原点。

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background assets/arena/blender/tower-master.blend --python-exit-code 1 --python scripts/art/export-blender-tower.py
/Applications/Blender.app/Contents/MacOS/Blender --background assets/arena/blender/tower-master.blend --python-exit-code 1 --python scripts/art/verify-blender-tower.py
```

实际 GLB 已重新导入 Blender，检查包围范围和不透明材质，并按游戏参数渲染蓝、红两套阵营色。16 个源网格均通过闭合边检查。证据位于 `output/arena-tower-053/`：`source-audit.json`、`export-report.json`、`glb-verification.json`、`tower-glb-blue.png`、`tower-glb-red.png`。原始图形界面网格备份为 `before/tower-ui.blend`；旧游戏塔资源也保存在 `before/`。

旧 `ExportArena` 批量转换器会拒绝覆盖包含 Blender 防御塔的文件夹。只更新旧底图时使用 `--terrain-only`；防御塔使用上述 Blender 导出命令。两个路径已验证不会误覆盖另一类资源。

## 0.5.2 自然素材

`nature-library.blend` 是 0.5.2 自然环境的可编辑素材库。模型网格由 Quaternius 制作，导入 Blender 后统一尺寸、重新整理青绿色植被材质和透明遮罩，再导出至原生游戏。脚本负责导入、材质、尺寸、导出和验证；没有用脚本生成树、岩石或植物的拓扑。

## 来源

- 作者：[Quaternius](https://quaternius.com/packs/stylizednaturemegakit.html)
- 素材包：[Stylized Nature MegaKit — Standard](https://quaternius.itch.io/stylized-nature-megakit)，2026-09-09 从作者发布页取得免费版本。
- 原始许可：[License_Standard.txt](../source/quaternius-stylized-nature-standard/License_Standard.txt)，CC0 1.0。原包说明免费版含 68 个模型；本项目采用其中八个。未使用付费版本或其专用引擎着色器。
- 原始 ZIP：`assets/arena/source/quaternius-stylized-nature-standard.zip`，104,088,529 bytes。
- SHA-256：`298f6732b872e4cf7b30e6e7abf9641c7f6dc6b326df37ac089533ed7e3d58c9`。

| 原模型 | 游戏 GLB | Blender 中的高度 | 三角形 |
| --- | --- | ---: | ---: |
| CommonTree_1 | tree-canopy | 8.8 | 6,265 |
| Pine_2 | tree-pine | 10.0 | 3,648 |
| Rock_Medium_1 | rock-ridge | 2.6 | 342 |
| Rock_Medium_3 | rock-moss | 2.4 | 522 |
| Bush_Common | bush-leafy | 1.7 | 900 |
| Grass_Wispy_Tall | grass-tall | 2.0 | 622 |
| Fern_1 | fern | 0.95 | 288 |
| Flower_3_Group | flowers | 1.1 | 755 |

## 编辑与导出

模型在素材库中分开展示。修改各命名网格后，使用 `scripts/art/export-arena-nature.py` 导出；导出时移除展示用位置，保留尺寸、UV、法线和材质。贴图在导出副本中限制为 1024 像素，完整素材仍保存在源工程内。草叶、灌木和树冠采用不同绿色；叶片保留原作者透明遮罩，使用 MASK，避免半透明排序。树皮和岩石保留原纹理。

`scripts/art/import-arena-nature.py` 只用于首次导入，已有源工程时会拒绝覆盖。`shade-arena-nature.py` 记录本次材质调整。日常美术编辑直接使用 Blender 源工程，勿重复执行首次导入。

`ArenaNature.java` 只摆放现有模型：树林位于边界外及障碍物范围，草丛对应 `ArenaArt.BUSHES`；随镜头距离裁剪并复用 Filament 实例。它不创建新模型拓扑，也不改变地图碰撞或隐蔽规则。旧 `ground.glb` 中的程序化植物已移除。防御塔、基地核心、道路和城墙已在 0.5.3 至 0.5.5 换成上面的 Blender 素材；地形、河流、基地广场与非英雄单位仍属于旧素材。

从项目根目录执行：

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background assets/arena/blender/nature-library.blend --python-exit-code 1 --python scripts/art/export-arena-nature.py
/Applications/Blender.app/Contents/MacOS/Blender --background assets/arena/blender/nature-library.blend --python-exit-code 1 --python scripts/art/verify-arena-nature.py
```

八个实际 GLB 已重新导入 Blender 并检查高度、嵌入贴图、透明模式。素材库与导出回读的渲染、模型统计在 `output/arena-nature-052/`。这些是静态自然模型，尚未加入风动动画。
