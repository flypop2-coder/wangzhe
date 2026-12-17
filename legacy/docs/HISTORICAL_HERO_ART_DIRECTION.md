# 历史英雄制作要求

用户要求新增韩信、刘邦、萧何、项羽、秦始皇。五人须有不同的脸部几何、五官、发型、体格和服饰。男性整体英俊、健壮，避免只更换名字或肤色。采用历史题材的原创幻想设计，不宣称还原历史人物真实容貌。

| 人物 | 面部与体格方向 | 服饰与展示方向 | 当前状态 |
| --- | --- | --- | --- |
| 韩信 | 锐利眉眼、清晰颧骨、小而收尖的下巴；宽肩粗臂、倒三角上身 | 银甲、青蓝织锦披风、玉饰长剑；剑光 | 首版已接入，比例已继续调整 |
| 刘邦 | 成熟脸型、短小下巴、厚实鼻梁；宽胸厚背、粗壮手臂 | 朱红披风与金甲；举剑 | 首版已接入，比例已继续调整 |
| 萧何 | 长而清俊的脸、细致鼻形、小下巴；高挑、宽肩、结实手臂 | 青绿长衣、卷轴与星阵；冠饰仍待精修 | 首版已接入，比例已继续调整 |
| 项羽 | 相对宽的眉颧、浓眉、收紧下颌；最高大、最夸张的肩臂 | 暗甲、长兵器、冲击光环 | 首版已接入，比例已继续调整 |
| 秦始皇 | 冷峻长方脸、挺直鼻梁、收小下巴；挺拔、宽肩厚臂 | 玄黑长衣、玉饰冠冕、前后珠旒；金色星阵 | 首版已接入，比例已继续调整 |

五人的独立源文件为 `assets/heroes/blender/{hanxin,liubang,xiaohe,xiangyu,qinshihuang}-master.blend`，人物体格与脸部通过 Blender MPFB 图形界面分别调整。五人均保留不同的脸型、下颌、鼻形、眉形与身体参数，读取审计见 `output/hero-refinement/2026-09-09/historical-masters-audit.json`。现有三位原创英雄保留，原生英雄列表扩展为八人。

2026-09-09 后续按用户要求加强游戏化比例：五人下巴缩小、收尖，面颊收紧；肩背加宽，上臂、前臂与三角肌加粗。所有造型仍通过 Blender 图形界面调整，之后使用 MPFB 重新贴合头发、服装与骨架。此次修改前的五个源文件保存在 `output/hero-refinement/2026-09-09/sharp-face/before/`，修改后的参数与独立几何读取记录为同目录上层 `historical-masters-audit.json`，近景与全身渲染也保存在 `sharp-face/` 中。没有更改英雄战斗属性。

每个运行时 GLB 包含 53 根骨骼和 Entrance、Idle、Walk、Attack 四个动作。动作沿用并移植此前在 Blender 制作的动作初稿；待机仍为保持姿态，攻击仍为早期动作，不宣称五套独立完成的战斗动作。入场特效按角色配置剑光、星阵、冲击环与颜色。

本版本仍是可继续编辑的首版：服装基底含幻想片甲和通用长袍，不能称为完整的秦汉服饰考据或商业成品美术。头发细节、衣料层次、专属动作与三维粒子还需精修。手机测试结果另记，不以这张制作表代替实测。

2026-09-09，0.5.0 已安装到无线真机，八位英雄展示检查及韩信、项羽的完整对局界面流程通过。详细验证见 [画面升级记录](VISUAL_UPGRADE.md)。五位新英雄的实机进场合辑为 `output/historical-050-final-device-qa/historical-entrances-smooth.mp4`；最终真机英雄页为同目录 `final-roster.png`。

后续 0.5.1 的小下巴、宽肩与粗臂版本也已安装到无线真机，八位英雄展示检查和项羽完整对局流程通过。最新进场合辑为 `output/historical-051-device-qa/historical-entrances.mp4`，真机英雄页为同目录 `final-roster.png`。此前 0.5.0 的录像保留用于对比。

## 制作来源

- 人体拓扑、基础骨架与服装基底：Blender / MPFB 导入的 MakeHuman CC0 素材；在 Blender 中分别调整造型。
- 长剑、披风：2026-09-09 通过 Blender 图形界面的编辑模式建模。
- 秦始皇的冠体、冕板、玉饰与珠旒，以及萧何的卷轴、卷轴端盖和束带，均在对应 Blender 源文件中通过图形界面建模，再完成材质整理和骨骼挂接。
- 材质整理、骨骼绑定辅助和 glTF 导出可使用脚本；不得用脚本生成英雄人体或替代造型制作。
- 织锦贴图：`assets/heroes/textures/celestial-cloth-v1.png`，内置 image_gen 生成；作为实际三维布料的颜色纹理。

### 织锦纹理生成提示词

Use case: stylized-concept. Asset type: square 2048x2048 albedo texture for a Blender-authored fantasy swordsman's cloth mantle and tabard. Create one flat rectangular textile texture that fills the entire square edge to edge, viewed perfectly straight on. It will be mapped onto actual 3D cloth, not used as a character portrait. Elegant Chinese celestial martial-fantasy style, fitting blue-silver armor and a champagne-gold jade sword. Warm ivory silk central panel about 55 percent of the width, muted deep peacock blue side panels, refined fine gold embroidery running vertically along both edges of the ivory center. A restrained symmetrical curling cloud-and-crane-feather emblem in thin gold thread in the lower half; small repeating cloud scroll motifs in the blue borders; narrow gold piping at the very edges and along the lower hem. Fine woven textile detail. Clean balanced design, sophisticated spacing, readable at game scale. Neutral uniform albedo lighting; flat material swatch with no baked folds, no cast shadows, no perspective, no model, no body, no mannequins, no room, no background border, no letters, no logos, no watermark. Do not draw a shaped garment or separate pieces: the image itself must be a continuous full rectangular fabric panel.
