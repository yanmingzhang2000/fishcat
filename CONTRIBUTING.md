# 开发规范（必须遵守）

> 本文件是 FishCat 仓库的开发红线。任何新会话、新协作者、AI Agent 在开始开发前必须先读本文件。
> 违反任何一条"禁止"规则的改动，不应被提交。

## 1. 构建产物永远不进 git

**禁止提交**以下任何文件（重新生成的产物不是源码）：

- 安装包/可执行文件：`*.exe`、`*.msi`、`*.appx`、`*-setup.exe`
- 前端构建输出目录：`dist/`（原型自身的 `dist/` 已在忽略列表）
- 打包器生成的带 hash 的 bundle（如 `assets/index-*.js` 的新旧混存）

**正确做法**：发版时把安装包上传到 GitHub Releases 附件。Releases 不计入仓库体积；git 仓库里只放源码与静态资源。

**已发生教训**：仓库内已累积 29 个安装包 exe 共约 282 MB，导致仓库膨胀到 554 MB。

## 2. 不用"复制副本"管理版本

**禁止**以下做法：

- 把整个仓库复制成 `archive/xxx.zip` / 解压目录存进仓库
- 保留 `index.new.html`、`main-v2.js` 这类"新版本副本"文件

**正确做法**：旧版本打 git tag（如 `v0.3.2`），进行中的工作开分支（如 `codex/typing-cat-fx`）。git 本身就是版本管理，物理副本只会产生双份漂移。

**已发生教训**：`archive/` 内有整仓旧拷贝（zip + 解压目录）；`index.new.html` 与正式页脱节 25 行后无人发现。

## 3. 同一资源多处使用时，用脚本同步，不手动复制

打字猫 bundle 需要从 `prototypes/typing-cat/dist/` 分发到 `website/typing-cat/assets/` 和 `desktop/src/typing-cat/assets/`。

- **禁止**手动复制粘贴 + 手动改 index.html 里的 hash 文件名
- **必须**写一个 sync 脚本一次完成：构建 → 复制新 bundle → 删除旧 hash 文件 → 更新两处 index.html 引用

## 4. 调试与过程资产不入库

**禁止提交**：调试截图、GIF 逐帧预览、营销视频成片、PSD 级源图、日志文件。

- 截图统一放 `output/`（已在忽略列表），用完即弃或留本地
- 大源图（`*-source.png` >2MB）放对象存储/网盘，仓库只放优化后的成品图
- 仓库的判断标准：**别人克隆下来能跑起来所需的最小集合**

## 5. main 分支保持可发布，进行中的工作开分支

- 长任务（超过一次对话的工作量）先建分支再动手，命名前缀 `codex/`
- main 上的工作区不应该长期挂着"改到一半"的未提交改动
- 每个 commit 做一件事，message 说清楚改了什么

## 6. 版本号由配置与构建管理

- 桌面端版本唯一来源：`desktop/package.json` / `desktop/src-tauri/tauri.conf.json` / `Cargo.toml`，三处同步改
- 网页端不手写版本号进 HTML；页面版本标记如需保留，由发布脚本写入
- 发版流程：升版本号 → 打安装包 → 上传 Releases → 更新 RELEASE.md → commit + tag

## 7. 发版检查清单（每次发版前过一遍）

- [ ] `git status` 干净，没有意外文件混入
- [ ] 没有任何 `*.exe` / `*.msi` / 新构建产物被暂存
- [ ] 版本号三处已同步
- [ ] 安装包只存在于本地构建目录，发布时上传到 GitHub Releases
- [ ] RELEASE.md 的版本、大小、SHA-256 已更新
- [ ] 打了版本 tag 并随 main 一起推送
