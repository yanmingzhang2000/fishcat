# FishCat 发布记录

> 最后核对：2026-12-15（Asia/Shanghai）
> 本文件是版本号、发布产物、SHA-256 和发布检查清单的唯一事实来源。README、ROADMAP 与营销文档只引用本文件，不再重复维护容易变化的发布元数据。

## 当前状态

| 项目 | 当前值 |
|---|---|
| 发布版本 | `v0.2.9` |
| 源码/配置版本 | `0.2.9` |
| 发布形态 | Windows 便携版 + NSIS 安装版 |
| 便携版文件 | `website/FishCat-portable.exe` |
| 便携版大小 | 7,394,816 bytes（约 7.05 MiB） |
| 便携版内嵌版本 | `0.2.9`（FileVersion / ProductVersion） |
| 便携版 SHA-256 | `059F3F713C7453D2721A9F5877BACD922CACEEBF56289DD41B729E4D377D2CD3` |
| NSIS 文件 | `website/FishCat-Setup.exe` |
| NSIS 大小 | 4,088,001 bytes（约 3.90 MiB） |
| NSIS 内嵌版本 | `0.2.9`（FileVersion / ProductVersion） |
| NSIS SHA-256 | `7870E0C922EEDAB2EFD4CB189C5ED19A3C33A5A10F6174C0A78CA30176BEB160` |
| 代码签名 | 未签名（`NotSigned`） |
| MSI | 本版不发布 |
| 产品阶段 | P4 动作体系收敛已完成；本版保留冷启动白屏遮罩修复并改善小猫卡片拖动体验；发布包继续使用纯 Canvas 像素猫画风，不包含高清角色母版素材 |

> 本记录随 `v0.2.9` 发布提交更新；实际发布状态以版本标签、GitHub Release 和 GitHub Pages 为准。

## 本版发布策略

- 同时提供 NSIS 安装版和免安装便携版；不从旧构建或其他目录引用安装包。
- `v0.2.9` 保持未签名，不为本版临时购买或接入代码签名。
- 落地页、GitHub Release 和安全说明必须明确提示 SmartScreen，不把未签名提示描述为异常。
- 两个文件的大小与 SHA-256 必须在落地页和 GitHub Release 公布，并与仓库内文件一致。
- 本版不发布 MSI；等正式推广阶段再评估可信代码签名和 MSI 发布。
- 用户只应从官网或本项目 GitHub Release 下载，并在运行前核对 SHA-256。

## 已知约束

- 未签名应用首次运行时可能触发 Windows SmartScreen。正确路径是「更多信息」→「仍要运行」；浏览器拦截时选择「保留」。
- 本机 MSI 构建曾因 Windows Installer ICE 校验失败（`LGHT0217`、`0x643`）中止，因此本版只发布便携版和 NSIS。
- NSIS/Tauri 构建日志中的 `__TAURI_BUNDLE_TYPE variable not found` 警告来自当前无 updater 的打包流程，暂不阻塞本版。
- `v0.2.9` 已从 GitHub Release 和 GitHub Pages 各下载两个资产，版本、大小与 SHA-256 均和本记录一致。
- `v0.2.9` 的标题区拖动、窗口边界限制与位置记忆已通过自动化检查；真实卡片拖动与关机冷启动仍需实机反馈。

## 校验方式

PowerShell：

```powershell
Get-FileHash .\FishCat-Setup.exe -Algorithm SHA256
Get-FileHash .\FishCat-portable.exe -Algorithm SHA256
```

也可以直接查看两个文件的属性 →「详细信息」，确认文件版本和产品版本均为 `0.2.9`。

## 发布历史

| 日期 | 版本 | 内容 |
|---|---|---|
| 2026-12-15 | `v0.2.9` | 小猫卡片标题区支持拖动，移动范围限制在窗口内并记住上次位置；保留冷启动白屏遮罩修复；发布包保持纯 Canvas 像素猫画风，高清角色母版素材不进入安装包 |
| 2026-12-15 | `v0.2.8`（候选） | 修复冷启动时全屏 WebView 可能提前显示成白屏遮罩的问题；前端初始化完成前保持窗口隐藏，初始化失败不覆盖桌面 |
| 2026-12-14 | `v0.2.7` | 表现动作收敛；叼鱼干、老鼠、袜子献宝彩蛋进入发布包；提供便携版与 NSIS 安装版，保持未签名并公布 SHA-256 |
| 2026-12-14 | `v0.2.6` | 加固退出路径，修复关闭时可能卡死的问题；便携版内嵌版本仍显示 `0.2.5` |
| 2026-12-14 | `v0.2.5` | 猫反应链与自主行为状态机上线 |
| 2026-12-11 | `v0.2.4` | 五个核心动作菜单、触摸五区反馈；修复托盘退出无响应 |
| 2026-12-10 | `v0.2.3` | 六套皮肤、P3 随机性系统与惊喜事件 |
| 2026-12-10 | `v0.2.2` | 修正逗猫棒躺姿的头部朝向 |
| 2026-12-10 | `v0.2.1` | 重新平衡饥饿与亲密度曲线；修复落地页哈希不一致 |
| 2026-12-10 | `v0.2.0` | 核心桌宠体验基线；接入 GitHub Release 镜像下载 |

> 标签现状：`v0.2.0`、`v0.2.2`、`v0.2.4`、`v0.2.5`、`v0.2.6`、`v0.2.7` 已存在；`v0.2.8` 保留为候选记录，`v0.2.9` 随本次发布创建。`v0.2.1` 与 `v0.2.3` 可从发版提交追溯。若需要完整标签链路，应在后续发布前补建或明确废弃。

## 发布前检查清单

- [x] `desktop/package.json`、`desktop/package-lock.json`、`desktop/src-tauri/tauri.conf.json`、`desktop/src-tauri/Cargo.toml`、`desktop/src-tauri/Cargo.lock` 的版本号一致为 `0.2.9`。
- [x] 便携版与 NSIS 候选包构建成功。
- [x] Zone、猫状态机、动作核心与 Rust 测试通过。
- [x] 将便携版和 NSIS 放入 `website/`，并使用稳定下载文件名。
- [x] 用 PowerShell 重新计算两个文件的 SHA-256。
- [x] 确认两个文件的 FileVersion / ProductVersion 均为 `0.2.9`。
- [x] 确认两个文件均为 `NotSigned`，落地页与 Release 文案明确提示 SmartScreen。
- [x] 更新本文件、`website/index.html`、`README.md` 和 `ROADMAP.md`。
- [x] 检查最终差异，提交代码并创建、推送 `v0.2.9` 标签。
- [ ] 在完成一次真实关机冷启动后确认白屏遮罩不再出现。
- [x] 确认 GitHub Actions 成功，并从落地页和 GitHub Release 各下载一次，核对 SHA-256 一致。
- [ ] 观察首批用户反馈，正式推广前再评估可信代码签名。

## 文档职责

| 文件 | 负责内容 |
|---|---|
| `README.md` | 项目入口、目录结构、开发与构建方式 |
| `ROADMAP.md` | 产品方向、阶段状态、功能变更记录 |
| `RELEASE.md` | 当前版本、发布产物、哈希、发布检查清单 |
| `marketing/docs/` | 营销策略与阶段性快照；不承担当前发布元数据 |
