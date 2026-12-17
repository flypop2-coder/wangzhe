# 奶龙融耀 · 3D 峡谷整活局

这是一款基于 Three.js 0.160.1 和 Kontra 10.0.2 的横屏 3D 小游戏。选择四位英雄之一，和 AI 队友一起沿三路推进，摧毁敌方水晶。浏览器预览和抖音小游戏共用 [0.6 源码](douyin-mini-game/)。

![玄霆从己方水晶出发，画面展示小地图、三路兵线和技能轮盘](docs/battle.png)

## 本地试玩

安装 Node.js（建议 22 或更高版本）、npm 和 Python 3。仓库已包含预览所需的引擎和素材。

```sh
git clone https://github.com/flypop2-coder/wangzhe.git
cd wangzhe
npm start
```

打开 <http://localhost:2510/preview.html>。

- 左侧摇杆移动，长按普攻。
- 按住一、二技能，拖动轮盘瞄准，松手施放；拖到红色取消区松手则取消，不消耗冷却。轻点技能自动朝附近敌人施放。
- 恢复和回城直接点击。回城需要连续三秒，移动、攻击或受伤会打断。
- 右上角可关闭音效；切到后台或暂停会停止声音。
- 电脑可用 WASD 移动、空格普攻、Q/E/R 技能、B 回城；Esc 取消正在瞄准的技能。

当前是三路 5v5 本地人机对战，包含兵线、防御塔、水晶、复活、装备强化和胜负结算。尚无联网对战、匹配或完整的商业 MOBA 成长系统。

## 0.6 版本

牛来、奶蛙、袋鼠与雷甲战士玄霆均有可编辑的 Blender 模型。在角色殿堂拖动可以旋转模型，轻点角色可以看专属动作，点击技能可以查看说明。牛来叼草眨眼，奶蛙闭眼捧腹，袋鼠带着幼崽弹跳，玄霆转动背后的雷鼓。游戏使用独立美术，三路兵线、推塔目标和轮盘操作借鉴移动端 MOBA 的常见做法。

选角和对局共享同一份 GLB，对局按关节合批并读取精简网格。三座石桥与道路、河床、涉水音效共享坐标。普攻发出后，弹道抵达时触发扣血、命中声和粒子。技能有冲锋轨迹、地裂、莲花水波、包裹轰炸与分叉落雷。

包内 24 个 MP3 包括打击拟音、技能、脚步、河流、恢复、回城和结算。音频使用最多 8 个声部，按距离及事件类型调整音量。浏览器预览支持立体声声像。素材出处和复现步骤见 [art/SOURCES.md](art/SOURCES.md)。

## 构建与验证

在仓库根目录安装依赖、运行测试并构建导入包。

```sh
npm ci --prefix douyin-mini-game
npm test
npm run build
```

|命令|用途|
|---|---|
|`npm test`|战斗规则、瞄准范围、多点触控、取消施法和音频实例池测试|
|`npm run build`|生成 `dist/douyin/` 导入包及清单|
|`npm run test:heroes`|验证模型点按和拖动，导出正面、侧面、背面和表情合照。追加 `-- --video` 可生成九秒旋转演示，需要 FFmpeg。|
|`npm run test:3d`|真实 Chrome WebGL 验证四角色、操作、重开、上下文恢复|
|`npm run test:combat`|真实浏览器验证技能瞄准、取消、命中、音频播放及 24 个文件解码|
|`npm run test:mini-runtime`|从构建目录启动正式入口，模拟 tt 文件、图片、音频和安全区域接口|
|`npm run demo`|使用 Chrome 和 FFmpeg 生成带声演示 `output/3d-qa/valley-demo.mp4`，固定时间步、预置遭遇，不用于衡量设备性能|

浏览器检查和演示录制前，请在另一个终端运行 `npm start`。浏览器检查默认使用 macOS Google Chrome，可通过 `CHROME_PATH` 指定 Chromium。验证报告和截图位于 `output/3d-qa/`。

## 抖音导入

在抖音开发者工具中选择“小游戏”，导入 `dist/douyin/`，填写自己的 AppID。可使用 `DOUYIN_APP_ID=你的AppID npm run build` 将 AppID 写入生成包；再次构建会保留已填写的 AppID。

当前版本尚未在抖音宿主中完成真机验证。发布前请用自己的 AppID 在抖音开发者工具和手机上检查性能、触控和音频。

## 旧版本

[legacy/](legacy/) 保留 Android、Web、Rust 原型及小游戏 0.5 存档。旧 Web 版先运行 `npm ci --prefix legacy`，再运行 `npm run legacy:web`。Android 版见[运行说明](legacy/android/README.md)，Rust 命令在 `legacy/` 下运行。

公开仓库省略了含第三方角色的小游戏 0.2、0.4 存档、Blender 工程和部分旧版原始素材包。当前版本包含可直接使用的 GLB 和[生成 Blender 工程的脚本](tools/author-heroes.py)。

## 许可与素材

本项目原创代码使用 [MIT 许可证](LICENSE)。[Three.js](douyin-mini-game/vendor/THREE-LICENSE.txt) 和 [Kontra](douyin-mini-game/vendor/KONTRA-LICENSE.txt) 保留各自的许可证。

模型、贴图、插画和音频不在上述代码许可范围内。第三方素材按各自的许可使用，来源和制作步骤见[美术与声音说明](art/SOURCES.md)及[运行时素材清单](douyin-mini-game/assets/LICENSES.txt)。旧版资源说明见[角色](legacy/assets/heroes/blender/SOURCES.md)和[战场](legacy/assets/arena/blender/SOURCES.md)。
