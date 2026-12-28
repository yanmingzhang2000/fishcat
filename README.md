# 摸鱼喵 FishCat

> ⚠️ 开始任何开发前，先读 [CONTRIBUTING.md](CONTRIBUTING.md)：构建产物不进 git、不用副本管理版本、调试截图不入库。

FishCat 是一个 Windows 桌面电子宠物项目，包含 Tauri 桌面应用源码、网页落地页、发布文件、运营文档和 QA 材料。

## 项目结构

```text
fishcat/
├─ desktop/       Tauri 桌面应用源码
├─ website/       网页落地页、中文运营看板、素材和 Windows 下载文件

├─ scripts/       看板数据生成与开发辅助脚本
├─ qa/            桌面应用交互测试、落地页审计与视觉证据
├─ archive/       历史版本、重复构建和开发补丁
├─ .github/       GitHub Pages 自动部署
├─ README.md      项目入口与开发说明
├─ CONTRIBUTING.md 开发规范与发版检查清单（开发前必读）
└─ RELEASE.md     当前发布状态、哈希与发版清单
```

## 主要入口

| 用途 | 位置 |
|---|---|
| 桌面应用源码 | [`desktop/`](desktop/) |
| **开发规范（开发前必读）** | [CONTRIBUTING.md](CONTRIBUTING.md) |
| 桌面应用使用与构建说明 | [`desktop/README.md`](desktop/README.md) |
| 网页体验页 | [`website/index.html`](website/index.html) |
| 中文运营看板 | [`website/dashboard/index.html`](website/dashboard/index.html) |
| FishCat 发布记录 | [RELEASE.md](RELEASE.md) |
| Windows 下载 | [GitHub Releases](https://github.com/yanmingzhang2000/fishcat/releases) |
| 宣发资料总目录 | 已迁移至 [Fx-Matrix 仓库](https://github.com/yanmingzhang2000/Fx-Matrix)（marketing/README.md） |
| 落地页与小红书营销方案 | [https://github.com/yanmingzhang2000/Fx-Matrix/blob/main/marketing/docs/落地页改造与小红书营销.md](https://github.com/yanmingzhang2000/Fx-Matrix/blob/main/marketing/docs/落地页改造与小红书营销.md) |
| P0 埋点、漏斗与回传说明 | [https://github.com/yanmingzhang2000/Fx-Matrix/blob/main/marketing/docs/analytics.md](https://github.com/yanmingzhang2000/Fx-Matrix/blob/main/marketing/docs/analytics.md) |
| 桌面交互验收 | [`qa/desktop-app/`](qa/desktop-app/) |
| 历史归档 | [`archive/`](archive/) |

## 桌面应用

- **技术栈**：Tauri 2 + Rust + 原生 HTML/CSS/JavaScript
- **发布状态**：当前版本、下载文件、文件大小与 SHA-256 见 [RELEASE.md](RELEASE.md)
- **核心体验**：透明全屏桌宠、高清橘猫形象（走路/转身/摆尾/舔毛动作序列与坐立行走过渡）、键鼠感知、摸摸/投喂/逗猫棒/跳舞/睡觉互动、自主行为状态机与随机小睡、叼物与献宝彩蛋、状态与亲密度、三档尺寸、托盘、开机自启和本地存档
- **发布文件**：只通过 GitHub Releases 分发（便携版与 NSIS 安装版），仓库与落地页不再存放安装包
- **本版要点**：新增「上班摸鱼（打字猫）」与「互动贴贴」双模式；打字猫支持四品种、键盘按键光点、拖动与尺寸调节、右键动作；托盘菜单按模式、大小、品种和动作分层；互动贴贴保留高清橘猫与原有动作体验；v0.4.0 起可在猫卡片里开启橘猫 Live2D 新形象试用（默认关闭）；v0.3.6 起全新安装默认进入打字猫（已保存形态偏好的用户保持原选择）
- **发布提示**：当前版本保持未签名，首次运行可能出现 SmartScreen 提示；下载前请核对 [RELEASE.md](RELEASE.md) 中的 SHA-256

### 本地开发

```powershell
cd desktop
npm install
npm run dev
```

### 测试与构建

```powershell
cd desktop
npm run test:zones
npm run build
```

构建产物默认位于：

```text
desktop/src-tauri/target/release/
desktop/src-tauri/target/release/bundle/
```

## 网页与部署

网页文件集中在 `website/`。GitHub Pages 工作流配置为发布该目录；下载链接直接指向 GitHub Releases 附件，安装包不进入仓库。

- 线上落地页：<https://yanmingzhang2000.github.io/fishcat/>
- 中文运营看板：<https://yanmingzhang2000.github.io/fishcat/dashboard/>
- 看板优先实时读取 GoatCounter：浏览器每分钟直接调用一次 API，数据始终接近最新。
- 实时读取失败时自动回退到最近一次小时快照；快照由 GitHub Actions 每小时生成并随 Pages 发布。兜底用的 API Token 存放在 GitHub Actions Secret `GOATCOUNTER_API_TOKEN`。
- 实时模式使用 `website/dashboard/dashboard-config.js` 中的只读 Token（页面公开，需使用只读权限）。未填写时看板自动退化为仅快照模式。

本地预览可使用任意静态文件服务器，例如：

```powershell
python -m http.server 8080 --directory website
node qa/audits/dashboard-audit.cjs
node qa/audits/p0-analytics-audit.cjs
node qa/audits/p0-audit.cjs
```

## 整理说明

- 桌面应用源码从原工作目录整理至 `desktop/`。
- 桌面源码、配置、测试和视觉证据共 44 个内容文件已逐项核对；除明确重写的说明、测试与 package 配置外，其余文件 SHA-256 与原目录一致。
- `node_modules` 与约 11 GB 的 Rust `target` 编译缓存未纳入项目目录，可按需重新生成。
- 原始补丁脚本保存在 `archive/dev-scripts/`，原始发布包和历史快照保存在 `archive/`。
- 桌面应用与网页材料的原始发布包均保留在 `website/`。

## 许可

- 程序免费使用，源码公开可查：[PolyForm Strict 1.0.0](LICENSE)（禁止商用与修改后再分发）。
- 应用本体可从 [GitHub Releases](https://github.com/yanmingzhang2000/fishcat/releases/latest) 免费下载。
