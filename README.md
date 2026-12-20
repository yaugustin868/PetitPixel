# 谷地绘铺 · PetitPixel

**把喜欢的图片铺进《星布谷地》。** 导入图片，填入可用的格数，勾选已经解锁的路面和印花。谷地绘铺会生成分层图纸，告诉你每格铺什么、印花朝哪边，以及每种材料一共要用多少格。

**[下载 Windows x64 版](https://github.com/yaugustin868/PetitPixel/releases/download/v1.0.0/PetitPixel-v1.0.0-windows-x64.zip)**　·　[查看最新版](https://github.com/yaugustin868/PetitPixel/releases/latest)　·　[示例图纸](#图纸怎么看)　·　[反馈问题](https://github.com/yaugustin868/PetitPixel/issues)

Windows 10 / 11 · 本地处理 · 无需账号 · 非官方玩家工具

## 头像试铺 · 64 × 65

| 原图 | 丰富配色 · 雪地材质预览 |
| :---: | :---: |
| [![红白头像原图，保留原图署名](https://raw.githubusercontent.com/yaugustin868/PetitPixel/main/docs/showcase/portrait/input.png)](https://raw.githubusercontent.com/yaugustin868/PetitPixel/main/docs/showcase/portrait/input.png) | [![丰富配色生成的 64 列、65 行雪地材质预览](https://raw.githubusercontent.com/yaugustin868/PetitPixel/main/docs/showcase/portrait/snow.png)](https://raw.githubusercontent.com/yaugustin868/PetitPixel/main/docs/showcase/portrait/material.png) |

[放大雪地材质图](https://raw.githubusercontent.com/yaugustin868/PetitPixel/main/docs/showcase/portrait/material.png)　·　[对照草坪效果](https://raw.githubusercontent.com/yaugustin868/PetitPixel/main/docs/showcase/portrait/grass.png)

这张头像用 **丰富配色** 生成，宽 **64** 格、高 **65** 格。选用「搭配印花」，开启自动旋转，抑制杂纹 85%，合并相近色 0%，模拟缝宽 14%。两种地表使用同一份摆放方案。原图保留 ©miHoYo 标识，预览为软件模拟。

### 图纸怎么看

下图截取了眼睛附近的组合图，覆盖第 23–34 行、第 25–47 列。格子里的大号数字对应图例中的材料组合，下方小字是印花顺时针角度。

[![眼部组合图局部，含行列坐标、材料编号和印花角度](https://raw.githubusercontent.com/yaugustin868/PetitPixel/main/docs/showcase/portrait/detail.png)](https://raw.githubusercontent.com/yaugustin868/PetitPixel/main/docs/showcase/portrait/combined.png)

例如第 **25 行、第 38 列** 的蓝色格子写着 **97 / 90°**。查组合图图例可知，直接盖飞跃格印花 1 号，顺时针转 90°，底下留空。实际施工可以分两步，先铺路面，再对照印花图盖印花。三张图各自编号。

**[完整组合图与图例](https://raw.githubusercontent.com/yaugustin868/PetitPixel/main/docs/showcase/portrait/combined.png)**　·　[第一步 · 铺路面](https://raw.githubusercontent.com/yaugustin868/PetitPixel/main/docs/showcase/portrait/ground.png)　·　[第二步 · 盖印花](https://raw.githubusercontent.com/yaugustin868/PetitPixel/main/docs/showcase/portrait/prints.png)

## 海湾小屋 · 两种铺法

| 40 × 32 原图 | 草坪 · 搭配印花 | 雪地 · 合并近色 |
| :---: | :---: | :---: |
| ![海湾小屋原图](docs/examples/cottage-input.png) | ![海湾小屋草坪预览](docs/examples/cottage-preview.png) | ![海湾小屋雪地预览](docs/examples/winter-preview.png) |
| 内置示例「海湾小屋」 | 1,280 格路面，另盖 96 格印花 | 1,280 格路面，这次没有选用印花 |

以上是软件生成的材质模拟图。右图同时调整了选材模式、合色强度和接缝设置。只切换季节，摆放方案会保持不变。

## 第一次使用

1. 下载上方 **Windows x64 ZIP**，解压后双击 `PetitPixel.exe`。不需要安装 Node.js。GitHub 自动生成的 Source code 压缩包供开发者使用。
2. 打开软件就能看到「海湾小屋」。也可以拖入 PNG、JPG、WebP 或 BMP，或用 Ctrl + V 粘贴图片。画布宽高分别支持 1–128 格。
3. 在「材料库」勾选已解锁的材料。先看「轮廓平衡」的效果，再点「算法对比」选一张喜欢的。
4. 点击「材质预览」中的格子查看位置和用料。先照「铺路面」铺底，再照「盖印花」施工。两层独立编号，左上角为第 1 行第 1 列，每 5 格有一道粗线。
5. 按 Ctrl + S 保存可继续修改的项目，或按 Ctrl + E 导出组合图、路面图、印花图、材质图及逐格 CSV。

![桌面工作区，左侧设置，中间预览，右侧为可搜索的摆放清单](docs/preview.png)

## 照着试铺

Windows 压缩包的 `docs/examples` 里有四份可打开的 `.ppix` 项目。也可以直接点下表中的图纸，在手机上放大对照。

| 12 × 12 海风风车 | 16 × 16 山间小路 |
| :---: | :---: |
| ![海风风车四个朝向](docs/examples/windmill-preview.png) | ![山间小路纯路面](docs/examples/trail-preview.png) |
| 28 格路面 + 20 格飞跃，留空 96 格 | 244 格纯路面，留空 12 格 |

**试铺风车的第一格。** 第 1 行整行留空。到第 2 行第 4 列，直接盖飞跃格印花 1 号，从默认朝向顺时针旋转 270°。第 2 行第 5 列铺度假海浪路，第 6 列重复第 4 列。整幅风车只用两种路面和两种飞跃格，四个朝向各 5 格。

| 项目 | 适合练习 | 施工资料 |
| --- | --- | --- |
| [海风风车](docs/examples/windmill.ppix) | 飞跃格无需底板，双色三角拼斜线 | [铺路面](docs/examples/windmill-ground.png) · [盖印花](docs/examples/windmill-prints.png) · [逐格 CSV](docs/examples/windmill.csv) |
| [山间小路](docs/examples/trail.ppix) | 纯路面与透明背景 | [铺路面](docs/examples/trail-ground.png) · [逐格 CSV](docs/examples/trail.csv) |
| [海湾小屋](docs/examples/cottage.ppix) | 普通印花叠加在路面上 | [铺路面](docs/examples/cottage-ground.png) · [盖印花](docs/examples/cottage-prints.png) · [逐格 CSV](docs/examples/cottage.csv) |
| [冬日小屋](docs/examples/winter.ppix) | 无印花模式、合并相近色 30%、减少接缝 | [铺路面](docs/examples/winter-ground.png) · [逐格 CSV](docs/examples/winter.csv) |

## 按图片选效果

- **先挑算法。** 轮廓平衡适合先看全图，色相优先侧重冷暖，平整色块减少格内反差，丰富配色保留细小色差，经典均色按远观颜色匹配。[看同一张图的五种结果](docs/examples/cottage-compare.png)
- **再处理颜色。** 可以水平或垂直翻转、旋转、反相，调整亮度、对比度、饱和度和色相。「推荐调色」会在允许的偏色范围内按可用材料试铺，选择后再应用。
- **保留渐变，减少碎纹。** 先打开「纯色区整铺 → 查看范围」。如果头发阴影也被覆盖，降低识别宽容度。脸颊仍有碎点，可提高「抑制杂纹」或从 30% 开始试调「合并相近色」。
- **区分底板和印花。** 内置 29 种路面与 29 种印花。「纯路面」只铺地板，「无印花」额外允许全覆盖飞跃格 1–6 号，「搭配印花」还允许普通印花。自动旋转会比较 0°、90°、180° 和 270°。
- **先预览，再动工。** 模拟同款路面连铺、异种地板接缝、草坪与雪地。14% 是初始模拟缝宽。「减少接缝」会重新选材。点击清单可高亮同种材料，按方向键可逐格检查。

> 图鉴估色和程序纹理不能完全复现游戏光照、随机纹样或边角修整。建议先试铺一小片。如有偏色，可在「截图校色」框选真实格子，按相邻方向和印花角度保存样本。

## 运行环境

支持 Windows 10/11 x64，需 .NET Framework 4.8 和 [微软 WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。如启动时提示缺少运行时，请从微软安装 Evergreen x64。当前构建未做代码签名。可在发布页下载 `SHA256SUMS.txt` 核对文件。

## 项目、导出和隐私

- `.ppix` 保存原图像素、翻转、调色、材料选择、算法和预览设置。打开项目时会使用当前版本和本机校色重新计算。分享项目也会分享原图。切换图片和退出前请主动保存。
- 需要固定施工结果时请导出 PNG 图纸、材质图或逐格 CSV。角度从默认方向顺时针计算。
- 材料选择和校色数据保存在 `%LOCALAPPDATA%\PetitPixel` 下。旧网页版用户可在「截图校色 → 备份校色」导出 JSON，进入桌面版后选「合并备份」。相同条目以导入值为准。请先备份再清理本地数据。
- 单张原图最多 3200 万像素，单边不超过 16384 像素。项目文件上限为 96 MB。应用使用内嵌资源运行，不需要账号或本地服务器。资料链接由用户点击后通过系统浏览器打开。

## 快捷键

| 按键 | 功能 |
| --- | --- |
| Ctrl + I / Ctrl + O / Ctrl + S | 导入图片、打开项目、另存项目 |
| Ctrl + E | 导出图纸 |
| Ctrl + 滚轮 / Ctrl + 0 | 缩放、适应窗口 |
| F / G | 专注预览、网格 |
| 方向键 | 逐格查看 |
| F1 | 使用说明与资料来源 |

## 从源码构建

在 Windows x64 上准备 Node.js 22 或更高版本、PowerShell 7 和 .NET Framework 4.8。项目无 npm 第三方依赖。首次构建会从 NuGet 获取固定版本的微软 WebView2 SDK，校验 SHA-256 后使用。

```powershell
npm test
npm run build
npm run smoke
npm run release
```

- `npm test` 运行算法、项目格式和资源入口测试。
- `npm run build` 编译单文件 `dist/PetitPixel.exe`。首次运行会在本机用户目录准备原生加载器。
- `npm run smoke` 在独立 WebView2 配置中使用内置示例验证项目往返、连续导出、算法对比与窗口布局。需要可运行桌面窗口的 Windows 会话。测试模式自动选择输出路径。
- `npm run release` 测试、编译并按白名单打包，生成 Windows ZIP、源码 ZIP 和 `SHA256SUMS.txt`。可选的 `npm run build:web` 仅用于离线兼容测试。

`src/` 包含配色引擎、材质绘制、图像编辑和工作区交互。桌面窗口、资源访问与保存对话框在 `desktop/`。构建工具在 `tools/`，测试在 `tests/`。

## 发布

推送到 main、master 或提交拉取请求时，Windows 工作流会测试并生成构建产物。也可在 Actions 中手动运行。

发布前同步 `package.json`、`desktop/Program.cs`、`desktop/app.manifest` 和变更记录的版本。推送匹配的版本标签（如 `v1.0.0`）后，工作流会创建 Release 草稿。检查附件和说明后再发布。

材料参考与第三方组件说明见 [NOTICE.md](NOTICE.md)。
