# 奶龙融耀 · 3D 抖音小游戏 0.6

实际入口为 `game.js → src/game.js`；浏览器入口为 `preview.html`，二者共用战斗、触控、3D 和音效逻辑。

## 代码结构

|文件|职责|
|---|---|
|`src/field.js`|共用河道曲线、三座桥的高度和涉水判定|
|`src/core.js`|5v5 人机模拟；`skillPreview` 和伤害判定共用目标区域；有界战斗事件队列|
|`src/game.js`|HUD、Kontra 30 FPS 循环、多点触控、暂停、存储、伤害数字|
|`src/aim-control.js`|独立指针拥有的技能瞄准，支持释放、取消和多点触控|
|`src/audio-bus.js`|最多 8 个音频实例，24 个音频文件，按距离和优先级混音，静音及生命周期管理|
|`src/scene3d-entry.mjs`|Three.js WebGL1 场景、灯光、模型动作、跟随和瞄准镜头|
|`src/assets3d.mjs`|通过 tt 文件系统和 createImage 加载本地 GLB、纹理|
|`src/terrain3d.mjs`|PBR 地面、石路、河道、桥梁及植被实例合批|
|`src/combat-fx.mjs`|复用的地面标记、240 个粒子上限、弹道、裂纹、落雷、莲花与碎片|
|`preview-audio.js`|仅供浏览器的 Web Audio 适配层，不进入小游戏包|

抖音使用首次 `tt.createCanvas()` 作为上屏 WebGL 画布，HUD 绘制于离屏 Canvas，再作为纹理合成。运行时不依赖 window、document、Audio、fetch 或 Blob。暂停和音效按钮按宿主胶囊高度下移。正式音频使用 `tt.createInnerAudioContext`，MP3 位于本地包。切后台停止循环、清理触控及音效；返回后显示暂停界面。

## 角色与技能

选角时，轻点模型会触发眨眼、捧腹笑、亲子弹跳或转鼓。拖动可以旋转查看。每个角色都有独立的头部、手脚与两组眼部节点，表情和重心变化在游戏内实时计算。

|角色|定位|一技能|二技能|
|---|---|---|---|
|牛来|坦克|沿瞄准方向冲撞，命中沿途敌人|指定地点地面震荡|
|奶蛙|法师|朝瞄准方向施放扇形冲击|指定地点水波与莲花绽放|
|袋鼠|游侠|沿瞄准方向跃进|指定地点轰炸|
|玄霆|战士|朝指定方向施放扇形惊雷掌|指定地点召唤分叉落雷|

一、二技能按住瞄准，松手释放，滑入取消区松手取消；轻点采用自动目标。第三技能恢复生命，另有可打断的三秒回城。取消、触摸中断、窗口变化、死亡和切后台不会误放正在瞄准的技能。

## 资源与性能

角色使用 Blender 导出的关节节点模型。角色殿堂使用完整几何体，对局从同一份 GLB 读取第二套低面数索引，并按关节合并部件。角色实例共用材质和几何体。可编辑源文件、外部素材来源和处理过程见 `../art/SOURCES.md`。素材下载只发生在制作阶段，游戏运行不请求外部素材服务。

像素比例最多 1.5，阴影贴图 1024，树林、石块、草簇及石路按视野和距离裁剪；静态几何合批。特效和声音均有固定上限。性能记录来自桌面浏览器，尚未测得抖音宿主中的真机帧率。

## 验证

根目录运行 `npm test`、`npm run build`。启动 `npm start` 后运行 `npm run test:heroes`、`npm run test:3d`、`npm run test:combat`、`npm run test:mini-runtime`。此目录的 `npm run check` 检查入口和源码语法。

源码只编辑 `src/`，`vendor/scene3d.js` 和 `vendor/kontra.js` 由根目录构建命令生成。打包白名单见 `../tools/build-mini.cjs`；构建包不包含 Blender 源文件、素材原包、浏览器适配层或开发依赖。

正式 AppID、抖音工具导入、抖音内真机验证及发布仍待平台申请完成后处理。

## 官方接口参考

- [抖音小游戏音频](https://partner.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/audio)：本地路径、MP3、实例复用和播放限制。
- [小游戏配置](https://partner.open-douyin.com/docs/resource/zh-CN/mini-game/develop/framework/mini-game-configuration)：横屏配置。
- [Kontra GameLoop](https://straker.github.io/kontra/api/gameLoop)：游戏循环。
- 依赖固定为 Three.js 0.160.1 与 Kontra 10.0.2，MIT 许可随包附带。
