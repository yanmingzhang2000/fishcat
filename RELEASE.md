# FishCat 发布记录

> 最后核对：2026-12-14（Asia/Shanghai）
> 本文件是版本号、发布产物、SHA-256 和发布检查清单的唯一事实来源。README、ROADMAP 与营销文档只引用本文件，不再重复维护容易变化的发布元数据。

## 当前状态

| 项目 | 当前值 |
|---|---|
| 最新发布标签 | `v0.2.6` |
| 标签提交时间 | 2026-12-14 10:55 +08:00 |
| 源码/配置版本 | `0.2.6` |
| 发布文件 | `website/FishCat-portable.exe` |
| EXE 内嵌版本 | `0.2.5`（FileVersion / ProductVersion，与标签不一致） |
| 文件大小 | 7,369,216 bytes（约 7.03 MiB） |
| SHA-256 | `96ECD188C68F0A0BA3012E6D4544783B885D0D6E1204E84FDCBE5C3193FE6F9A` |
| 下一个待发布 | `1c4af71` 表现动作与叼物、`f0c88c7` 献宝彩蛋均已提交并推送；以上内容均未进入 `v0.2.6` 发布包 |
| 产品阶段 | P4 动作体系收敛进行中；P5/P6 已规划 |

> 发布状态以当前仓库中的标签和产物为准；线上 GitHub Release / Pages 资产仍需在联网环境中确认下载可用。

## 已知发布偏差

- `v0.2.6` 标签、`package.json`、`tauri.conf.json` 和网页展示均已使用 `0.2.6`，但当前 `website/FishCat-portable.exe` 的 Windows `FileVersion` 与 `ProductVersion` 仍为 `0.2.5`。
- 当前 EXE 的 SHA-256 已与网页和本记录核对一致，说明页面提供的哈希确实对应当前文件；偏差只在 EXE 内嵌版本资源，不代表需要更换当前哈希。
- `v0.2.6` 标签中的 `desktop/src-tauri/Cargo.toml` 与 `Cargo.lock` 仍记录 `0.2.4`；当前工作区已改为 `0.2.6`，待下次构建一起提交并验证。
- 下一次构建应先更新全部版本文件并清理旧构建输出，再核对 EXE 的 `FileVersion` / `ProductVersion`；不能只改网页版本号或直接重命名旧 EXE。

## 发布历史

| 日期 | 版本 | 内容 |
|---|---|---|
| 2026-12-14 | `v0.2.6` | 加固退出路径，修复关闭时可能卡死的问题；便携版内嵌版本仍显示 `0.2.5`，见“已知发布偏差” |
| 2026-12-14 | `v0.2.5` | 猫反应链与自主行为状态机上线 |
| 2026-12-11 | `v0.2.4` | 五个核心动作菜单、触摸五区反馈；修复托盘退出无响应 |
| 2026-12-10 | `v0.2.3` | 六套皮肤、P3 随机性系统与惊喜事件 |
| 2026-12-10 | `v0.2.2` | 修正逗猫棒躺姿的头部朝向 |
| 2026-12-10 | `v0.2.1` | 重新平衡饥饿与亲密度曲线；修复落地页哈希不一致 |
| 2026-12-10 | `v0.2.0` | 核心桌宠体验基线；接入 GitHub Release 镜像下载 |

> 标签现状：当前本地仓库有 `v0.2.0`、`v0.2.2`、`v0.2.4`、`v0.2.5`、`v0.2.6` 标签；`v0.2.1` 与 `v0.2.3` 可从发版提交追溯。若需要完整标签链路，应在下一次发布前补建或明确废弃。

## 发布前检查清单

- [ ] `desktop/package.json`、`desktop/package-lock.json`、`desktop/src-tauri/tauri.conf.json`、`desktop/src-tauri/Cargo.toml`、`desktop/src-tauri/Cargo.lock` 的版本号一致。
- [ ] 清理旧构建输出并执行干净构建，避免版本资源沿用上一次构建。
- [ ] 运行 `npm run test:zones` 与 `npm run build`，确认构建产物可用。
- [ ] 将新构建的 Windows 便携版放入 `website/FishCat-portable.exe`。
- [ ] 用 PowerShell 重新计算 `Get-FileHash -Algorithm SHA256`，不能用旧文件的哈希。
- [ ] 用 PowerShell 检查 EXE 的 `FileVersion` 与 `ProductVersion`，必须等于目标版本。
- [ ] 更新本文件的当前状态、文件大小、SHA-256 与发布历史。
- [ ] 同步 `website/index.html` 中的版本号、文件大小、SHA-256 和 `fishcat-file-version` 埋点字段。
- [ ] 更新 `ROADMAP.md` 的阶段状态与变更记录。
- [ ] 检查 `README.md` 的入口说明和最新发布摘要。
- [ ] 提交代码并创建 `vX.Y.Z` 标签，推送标签后确认 GitHub Actions 成功。
- [ ] 从线上落地页和 GitHub Release 各下载一次，核对文件可运行且 SHA-256 一致。

## 文档职责

| 文件 | 负责内容 |
|---|---|
| `README.md` | 项目入口、目录结构、开发与构建方式 |
| `ROADMAP.md` | 产品方向、阶段状态、功能变更记录 |
| `RELEASE.md` | 当前版本、发布产物、哈希、发布检查清单 |
| `marketing/docs/` | 营销策略与阶段性快照；不承担当前发布元数据 |
