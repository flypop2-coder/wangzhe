# Blender 角色源工程与素材

## 0.5.1 比例调整

2026-09-09，根据用户追加的“小下巴、更锋利、宽肩、粗胳膊、夸张游戏画风”要求，在 Blender MPFB 图形界面分别调整五位历史英雄的面颊、下颌、下巴、肩宽、胸背、上臂和前臂，重新贴合服饰与骨架。此次没有加入新的外部素材。修改前源文件保存在 `output/hero-refinement/2026-09-09/sharp-face/before/`，修改后只读审计与渲染在同一 `sharp-face/` 目录。

## 0.5.0 历史英雄首版

新增韩信、刘邦、萧何、项羽、秦始皇的独立 `*-master.blend`。在 Blender MPFB 图形界面分别编辑体格、脸型、下颌、鼻形、眉骨等参数，使用相同的 CC0 人体拓扑基础，但保留不同的几何形状。

韩信、刘邦长剑源为 `lingxiao-jian.blend`；披风、秦始皇冠冕（支座、上板、玉饰、垂线和珠旒）、萧何卷轴（卷纸、木轴、端饰、束带和玉扣）均于 2026-09-09 通过 Blender 图形界面编辑模式制作。脚本仅整理材质、绑定和导出。

发型与眉毛来自 MakeHuman 系统 CC0 资产：韩信 ponytail01 / eyebrow002；刘邦 short04 / eyebrow008；萧何 braid01 / eyebrow005；项羽 long01 / eyebrow012；秦始皇 short04 / eyebrow004。长袍基底为 Donitz 的 `donitz_monk_robe`（本地文件标注 CC0），并非考据的秦汉服饰。两位长袍角色改用系统 `shoes04` 低帮鞋，避免原长靴穿插下摆。

披风纹理 `assets/heroes/textures/celestial-cloth-v1.png` 由内置 image_gen 生成并保存到项目；完整提示词、制作方向和首版边界见 [历史英雄制作记录](../../../docs/HISTORICAL_HERO_ART_DIRECTION.md)。

## 0.4.0 原创英雄来源

`lingxiao-master.blend`、`yueli-master.blend`、`chiyan-master.blend` 是当前可编辑源文件。人体、头发、基础服装及凌霄的剑、月璃的法杖来自 MakeHuman 的 CC0 资产包，在 Blender 中适配、调整材质并制作姿态。人体并非从零雕刻；最终英雄造型仍待精修。

赤焰长枪的独立源文件为 `chiyan-spear.blend`，在 Blender Edit Mode 中通过挤出、收尖、分段和护箍制作。进场姿态和行走接触、经过姿态在 Blender Pose Mode 中编辑。辅助脚本用于导入、骨骼移植、动作烘焙、贴图导出和校验。

## 0.4.0 护甲

来源为 MakeHuman 官方 [Suits 02 资产包](https://static.makehumancommunity.org/assets/assetpacks/suits02.html)，使用下载包中的 CC0 版本。以下字段已对照本地 `.mhclo` 文件：

| 用途 | 资产名 | 包内作者字段 | 许可 |
| --- | --- | --- | --- |
| 凌霄片甲 | MC-SciFi-Armor_Helios | unknown | CC0 |
| 赤焰片甲 | MC-SciFi-Armor_Jupiter7 | MatCreator | CC0 |
| 两位英雄内衬 | MC-SkinSuit_2022 | MatCreator | CC0 |

对应目录为 `matcreator_mc-scifi-armor_helios`、`matcreator_mc-scifi-armor_jupiter7`、`matcreator_mc-skinsuit_2022`。Helios 的目录名含作者标识，但原文件作者字段为 unknown，因此不作更强的作者归属声明。

`*-armor-study.blend` 是采用前的试装工程。原衣服版本备份位于 `output/hero-refinement/before-armor`。运行时导出缩小贴图以控制 Android 内存，保留 `.blend` 中的原图。

完整工具、其他资产包来源和当前限制见 [制作流程](../../../docs/BLENDER_AUTHORING.md)。
