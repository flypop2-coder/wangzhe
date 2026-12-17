# 小游戏 0.6 美术和声音来源

更新于 2026 年 12 月 13 日。此目录保存原始音频和参考资料，可编辑模型由下方脚本生成，构建仅复制小游戏内的运行时文件。上一版记录见 [0.5 存档](../legacy/mini-game-0.5/art/SOURCES.md)。

## 角色和画面

| 设计 | 参考和制作 |
| --- | --- |
| 云阙峡谷 | 参考 [Honor of Kings](https://www.honorofkings.com/) 的三路、推塔、河道、俯视跟随镜头和移动端操作。场景、技能图标、音效和关节模型由本项目单独制作。 |
| 牛来 | 查阅[《牛来》的相关画面](https://news.sina.cn/2026-08-15/detail-ininkwem2120195.d.html?vt=4)和[牦牛结构](https://animaldiversity.org/accounts/Bos_grunniens/)。这版是歪嘴叼草的花斑小牛，有垂耳、左右不同的眼皮、分趾蹄与一枚会摆动的牛铃。 |
| 奶蛙 | 查阅[南方网对奶蛙梗的介绍](https://news.southcn.com/node_08203b6b14/5c38574ae9.shtml)和[圣迭戈动物园的蛙类资料](https://animals.sandiegozoo.org/animals/frog-and-toad)。重新设计为翡翠色背纹、奶黄色圆腹、宽吻和短腿的雨蛙。手指与脚趾末端都有圆垫。点按模型会闭眼捧腹大笑。 |
| 袋鼠 | 查阅[肥嘟嘟梗的图文资料](https://www.digitaling.com/articles/1573067.html)和[赤大袋鼠形态资料](https://animaldiversity.org/accounts/Macropus_rufus/)。设计了鼓起的面颊、单侧折耳、粗壮的后腿、平衡尾和育儿袋。幼崽有独立的动作节点。 |
| 玄霆 | 查阅[抖音的夸张表情梗](https://www.douyin.com/video/7713158944696550578)。角色采用独立的雷鼓力士设计，带翘髭、发髻、朱红腰封、青铜雷鼓和抬眉笑脸。 |
| 背景和技能图标 | 用内置 ImageGen 制作 [云海背景](../douyin-mini-game/assets/textures/cloud-court.jpg) 和 [4 × 3 图标集](../douyin-mini-game/assets/textures/ability-atlas.jpg)，完整提示词见 [valley-prompts.txt](references/valley-prompts.txt)。 |

以上网络图片仅用于造型研究。实际加载的是本项目在 Blender 中生成的网格和 Cycles 渲染头像。四个角色都具备独立的睁眼、闭眼节点，眼部随头部转动。动作由 `src/scene3d-entry.mjs` 在游戏内驱动。

## 环境资源

- [Quaternius Stylized Nature MegaKit](https://quaternius.com/packs/stylizednaturemegakit.html) 的树、道路和草簇沿用项目的 CC0 源文件。使用 `tools/prepare-nature.py` 将 GLB 内图片转为外置图片。
- Poly Haven 的 [Leafy Grass](https://polyhaven.com/a/leafy_grass)、[Mossy Rock](https://polyhaven.com/a/mossy_rock) 与 Rob Tuytel 的 [Cobblestone Floor 001](https://polyhaven.com/a/cobblestone_floor_001) 遵循 [CC0](https://polyhaven.com/license)。石板的新纹理来自 1K 基色与 OpenGL 法线图，游戏使用 512 和 256 像素版本，应用于选角平台与基地。原始文件和校验清单位于 `art/references/`。
- 在根目录执行 `Blender --background --python-exit-code 1 --python tools/author-heroes.py` 生成可编辑的 `art/models/*.blend` 和角色 GLB。用同样命令调用 `tools/render-portraits.py` 输出透明头像。两者都可以追加 `-- --hero naiwa` 单独处理一名角色。
- 完成模型或自然资源导出后执行 `node tools/battle-lod.cjs`。离线工具使用 meshoptimizer 向 GLB 添加对局索引，近景和实战共享顶点，运行时无需解压器。石路保留完整网格，避免较小石块在简化时消失。最后运行 `npm run build`。

## 声音

下列素材均来自标注 CC0 的项目。压缩包与截取的河流片段位于 `art/audio-source/`。

| 作者和来源 | 文件和用途 |
| --- | --- |
| artisticdude 的 [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack) | `rpg_sound_pack.zip` 的挥击、布料、金属、气泡、魔法和金币采样。 |
| rubberduck 的 [Breaking / Falling / Hit](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx) | `sfx_breaking_and_falling.zip` 的冲击、甲片、石块、玻璃和木材分层，用于普攻、建筑命中、震地和倒塌。 |
| rubberduck 的 [Water / Splash / Slime](https://opengameart.org/content/40-cc0-water-splash-slime-sfx) | `water-splash-slime-sfx.zip` 中的三段水花用于水波、碧波吐息和涉水脚步。 |
| Thimras 的 [Park Ambiences](https://opengameart.org/content/park-ambiences) | [原始河流录音](https://opengameart.org/sites/default/files/park_ambience_river.wav) 开头约 18.7 秒保存为 `river.wav`。素材取前 17 秒，用 2 秒等功率交叉淡化做成 15 秒循环。 |
| TinyWorlds 的 [Storm & Siren](https://lpc.opengameart.org/content/storm-siren) | `storm_3_siren.ogg` 的 75.04 至 77.89 秒，滤波、调整速度和尾音，用于玄霆落雷。 |

运行 `python3 tools/prepare-audio.py`，需要 FFmpeg。脚本将素材剪去起始静音，做变速、低频和声场混音，输出 24 个 32 kHz 单声道 MP3。逐项采样名、时长及 SHA-256 见 [混音清单](audio-source/mix-manifest.json)。合成与转码在制作阶段完成，游戏内按距离调整音量，浏览器另做左右声像和动态压缩。

抖音使用包内文件和最多八个音频实例。实现参考[小游戏音频说明](https://partner.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/audio)、[代码包说明](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/subpackages/introduction)和[胶囊按钮布局](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/interface/menu/tt-get-menu-button-layout)。设备上的延迟与帧率仍需在宿主内验证。
