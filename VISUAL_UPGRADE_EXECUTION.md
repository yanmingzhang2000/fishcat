# FishCat 视觉升级执行文档

> 执行窗口：窗口 A（视觉独立预览）
> 建议分支：`codex/visual-upgrade-preview`
> 建议 worktree：`..\fishcat-visual`
> 文档状态：可直接交给另一个执行窗口
> 关联版本：v0.3.1 之后的视觉候选版
> 最高约束：先做预览页，眼睛验收通过后才能移植生产代码

---

## 1. 这个窗口要解决什么

把当前招牌橘猫从“能看出是猫，但不够精致、第一眼吸引力不足”提升到第一版可对外验证的 9 分招牌形象。

本窗口只负责：

1. 建立独立视觉预览页；
2. 按 `marketing/docs/FishCat角色Brief.md` 的 A 温和圆脸路线，打磨一只招牌橘猫；
3. 做出 4～6 个关键姿态和轻量动态预览；
4. 让用户在同一页面里对比“当前版本 / 候选版本”；
5. 输出候选资产、截图、参数和移植建议。

本窗口不负责：

- 直接覆盖桌面端正式猫图；
- 修改打字猫 Live2D；
- 改圣诞帽、待机、设置或托盘逻辑；
- 一次性重写整套动画管线；
- 同时铺开橘、黑、灰、三花多个品种；
- 在没有眼睛验收前宣布视觉升级完成。

一句话验收目标：用户第一眼先认出“这是一只猫”，第二眼觉得比现在精致，并愿意继续看它的动作。

---

## 2. 已锁定的视觉方向

执行前必须完整阅读：

- `marketing/docs/FishCat角色Brief.md`
- `ROADMAP.md` 第 4.5 节、第 7 节

已锁定，不再重新讨论：

| 项目 | 结论 |
|---|---|
| 角色 | 年轻成年橘猫，圆脸但不幼态 |
| 风格 | A 温和圆脸 + 2D 卡通写实 |
| 比例 | 70% 真实成年猫结构 + 30% 卡通表情 |
| 第一优先级 | 像猫，优先保住三角耳、短口鼻、小鼻子、胡须垫、猫式坐姿 |
| 首版范围 | 先做好一只招牌猫，不做多品种批量铺开 |
| 动态路线 | AI/人工完成关键姿态与分层素材，程序负责位移、缩放、眨眼、尾巴和小幅呼吸 |
| 当前不做 | 照片级毛发、塑料 3D、纯扁平图标、手写 SVG 承担全部复杂动画 |

### 2.1 本轮不是“纯 Canvas 程序化画猫”

本轮允许用程序完成：

- 位移；
- 缩放；
- 眨眼；
- 尾巴摆动；
- 呼吸和小幅待机；
- 姿态层之间的交叉淡化；
- 背景、尺寸、透明边缘和锚点预览。

但主体美术仍以高质量静态图、分层图或序列帧为来源。纯 Canvas 程序化绘制是以后要单独评估的管线升级，不在这次窗口里顺手重写。

### 2.2 不再是“三方向海选”

A/B/C 三方向比较已经完成。本窗口只精修 A，不允许重新花时间生成三个风格方向。

---

## 3. 当前技术基线

当前互动猫是 Canvas + 位图资产：

- 入口：`desktop/src/main.js`
- 静态姿势：`desktop/src/assets/fishcat-a/a-*.webp`
- 序列帧目录：`desktop/src/assets/fishcat-a/walk-seq`、`groom-seq`、`tail-seq`、`turn-seq`、`w2s-seq`
- 当前主要锚点图：`a-sit.webp`
- 当前节奏参考：`a-blink.webp`、`a-yawn.webp`、`a-groom.webp`、`a-sleep.webp`

当前情况的特点：

- 优点：桌面端已经有稳定的位图动画和交互；
- 问题：脸和轮廓不够精致，第一眼识别和“猫味儿”不足；
- 风险：直接逐张重画全部序列成本高，容易在正式迁移时反复返工。

因此本窗口必须先在独立预览环境里把“角色质量”和“动态质感”验证正确，再进行生产移植。

---

## 4. 执行前置检查

在独立窗口开始前，在主窗口执行并确认：

```powershell
git status --short --branch
git status --short -- desktop/src/main.js desktop/src/styles.css desktop/src/index.html desktop/src/typing-cat prototypes/typing-cat
```

要求：

- 当前工作区中与本任务无关的删除项、截图、临时文件不得带入视觉分支；
- `desktop/src/main.js`、`desktop/src/styles.css`、`desktop/src/index.html` 必须由圣诞帽/待机窗口独占；
- 若 `prototypes/typing-cat` 仍有未提交的 P1.5 改动，先由主窗口处理，不要在两个执行窗口中复制或重置它；
- 禁止使用 `git add -A`、`git reset --hard`、`git clean -fd`。

如果工作区不干净，先报告并停下来，不要自行清理历史改动。

---

## 5. 工作区与分支

建议在文档提交后创建独立 worktree：

```powershell
git switch main
git pull --ff-only
git worktree add ..\fishcat-visual -b codex/visual-upgrade-preview
cd ..\fishcat-visual
```

本窗口只在这个 worktree 中工作。

建议给执行窗口的启动提示：

```text
请严格按仓库根目录的 VISUAL_UPGRADE_EXECUTION.md 执行。
当前只做视觉预览和候选资产，不修改 desktop/src/main.js、desktop/src/styles.css、desktop/src/index.html、desktop/src/assets/fishcat-a、desktop/src/typing-cat。
先完成预览页和候选图，再停下来等待用户眼睛验收，不要擅自移植生产代码。
```

---

## 6. 文件所有权

### 6.1 本窗口允许创建或修改

- `prototypes/visual-upgrade/**`
- `qa/visual-refresh/visual-upgrade/**`
- `marketing/docs/visual-upgrade-decision-log.md`（可选，记录验收结论）
- 视觉预览专用的图片、WebP、PNG、SVG、动作参数文件

### 6.2 只读参考，不得修改

- `marketing/docs/FishCat角色Brief.md`
- `ROADMAP.md`
- `desktop/src/assets/fishcat-a/**`
- `desktop/src/main.js`
- `desktop/src/styles.css`
- `desktop/src/index.html`
- `desktop/src/typing-cat/**`
- `prototypes/typing-cat/**`
- `desktop/src-tauri/**`

### 6.3 明确禁止

- 直接替换正式 `a-sit.webp` 等资源；
- 修改 `main.js` 的 `RASTER_CAT_A` 或动画逻辑；
- 在视觉窗口里顺手改圣诞帽、打字猫、设置、托盘、发版文件；
- 修改 `package-lock.json`，除非确实新增依赖且已在交付说明中写明；
- 把临时生成图、调试截图、AI 原始废稿提交到 `desktop/src`。

---

## 7. 分阶段执行清单

### 阶段 0：盘点现状，建立基线（约 0.5 天）

1. 读取角色 Brief 和当前 `a-*` 资源；
2. 生成当前版本基线截图：
   - 64px；
   - 96px；
   - 128px；
   - 透明背景；
   - 浅色背景；
   - 深色背景；
   - 当前桌面端实际大小；
3. 记录现有问题，必须落到可观察项，例如：
   - 耳朵是否够三角；
   - 脸是否像狗或熊；
   - 口鼻是否过长；
   - 胡须垫是否明显；
   - 身体是否过圆；
   - 轮廓在 64px 是否糊；
   - 颜色是否发灰或脏。

产出：

- `qa/visual-refresh/visual-upgrade/baseline/`
- 一页简短基线说明，不允许只写“感觉不够好看”。

### 阶段 1：搭建独立预览页（约 0.5 天）

创建：

```text
prototypes/visual-upgrade/
  index.html
  app.js
  style.css
  assets/
  notes.md
```

硬性要求：

- 纯 HTML，双击即可打开，不依赖构建；
- 不通过 `fetch` 读取本地 JSON，避免 `file://` 跨域失败；参数直接写在 JS 或 HTML 中；
- 同一页面可切换“当前 / 候选”；
- 可切换浅色、深色、透明棋盘格、接近桌面壁纸的背景；
- 可切换 64 / 96 / 128 / 实际桌面尺寸；
- 每个候选姿态可以单独播放或暂停；
- 页面必须显示当前姿态名、尺寸、画布大小、锚点和资源文件名；
- 提供至少 2 个滑杆，用于验证呼吸幅度和尾巴摆幅，不要只做静态拼图。

建议的预览布局：

```text
左侧：当前版本
中间：候选版本
右侧：控制面板（尺寸、背景、动画、锚点、透明边缘）
```

### 阶段 2：制作角色候选母版（1～2 天）

先只做一张正坐母版，确认脸、耳朵、眼睛、口鼻、身体比例和轮廓。母版通过内部自检后，再派生其他姿态，避免每个姿态各长一张脸。

必须保留的五个猫识别锚点：

1. 清晰三角立耳；
2. 圆脸但有成年猫小下颌；
3. 极短且平的口鼻；
4. 小粉鼻和明显胡须垫；
5. 杏仁眼、长尾巴、四只可读的猫爪、真实猫式坐姿。

建议首版候选姿态：

| 优先级 | 姿态 | 用途 |
|---|---|---|
| P0 | 正坐待机 | 桌面默认、落地页主视觉 |
| P0 | 边缘探头 | 互动和落地页 |
| P0 | 被摸眯眼 | 摸猫反馈 |
| P0 | 睡觉 | 长时间离开、夜间 |
| P1 | 走路序列 | 位移和落地页动态 |
| P1 | 惊讶 | 点击/突发反馈 |

其中 P0 四张必须先完成；P1 如时间不够，可先做静态姿态和简单位移，不阻塞四张核心图验收。

### 阶段 3：资产清理与导出（0.5～1 天）

每张候选图必须：

- 统一画布大小和像素锚点；
- 透明背景，无白边、无灰边、无棋盘格残留；
- 不裁掉耳朵、胡须、尾巴和爪子；
- 脸部身份与母版一致；
- 颜色只使用 Brief 色板或明确记录新增色；
- 检查 64px 下仍能识别物种；
- 检查缩放时 alpha 边缘不出现锯齿和光晕。

建议产出两种格式：

- 高保真原始 PNG：用于继续修图和归档；
- 预览用 WebP：用于桌面端/网页加载对比。

每张图旁边记录：

- 原始尺寸；
- 导出尺寸；
- 锚点 x/y；
- 头部锚点；
- 尾巴根锚点；
- 文件大小；
- 是否允许缩放；
- 是否允许镜面翻转。

建议新增一个简单 manifest，但不要依赖 fetch：

```js
const MANIFEST = {
  canvas: { width: 1024, height: 1024 },
  poses: {
    sit: { file: './assets/sit.webp', pivot: [0.5, 0.82], head: [0.5, 0.28] },
    peek: { file: './assets/peek.webp', pivot: [0.5, 0.9], head: [0.5, 0.34] },
    pet: { file: './assets/pet.webp', pivot: [0.5, 0.84], head: [0.5, 0.3] },
    sleep: { file: './assets/sleep.webp', pivot: [0.5, 0.84], head: [0.42, 0.38] }
  }
};
```

### 阶段 4：程序轻动画预览（0.5～1 天）

至少在预览页中演示：

- 呼吸：整体约 1～3px 的纵向位移或轻微缩放；
- 眨眼：独立眼层或眨眼图短时叠加；
- 尾巴：左右轻摆，不依赖整体图片摇摆；
- 待机时头部微动；
- 被摸时眯眼；
- 睡觉时慢呼吸和轻微起伏；
- 走路时至少有一个可运行的循环或明确说明仍是静态候选。

重点不是做完整动画系统，而是证明“新角色在动起来后仍然像猫，而且质感不掉”。

### 阶段 5：自检与对比（0.5 天）

在发给用户前自行完成：

- 64px、96px、128px 三档截图；
- 当前版本与候选版本并排截图；
- 透明背景和深色背景截图；
- 所有四张 P0 姿态同屏；
- 记录候选资产总大小；
- 记录未解决项，不要只报“已完成”。

内部淘汰规则：

- 如果正面仍像狗、熊或儿童卡通，返回修脸，不进入动态阶段；
- 如果四张姿态不是同一只猫，返回统一母版；
- 如果 64px 眼睛、耳朵和胡须糊成一团，降低细节优先级，先修轮廓；
- 如果动态需要靠整体旋转掩盖结构问题，停止，先修静态图。

### 阶段 6：用户眼睛验收门（必须停）

本阶段是硬门，不允许跳过。

提供给用户：

1. 预览页路径；
2. 浏览器打开方式；
3. 4 张 P0 姿态截图；
4. 当前/候选并排图；
5. 一句话说明“哪一版更接近目标、还有哪 2～3 个点需要继续修”。

用户明确回复“通过/可以移植”后，才能进入生产移植；用户没有明确通过前，不修改正式资源。

### 阶段 7：可选的生产移植（另开后续任务）

只有眼睛验收通过后，才可以做：

- 把候选图清理后放入 `desktop/src/assets/fishcat-a/`；
- 更新 `desktop/src/main.js` 的 `RASTER_CAT_A` 或新增资源版本；
- 更新缓存版本号；
- 做桌面端实际窗口尺寸验证；
- 更新落地页和主视觉截图。

由于生产移植会修改 `desktop/src/main.js`，必须等圣诞帽/待机窗口合并后进行，不能两个窗口同时改。

---

## 8. 验收标准

### 8.1 角色识别

- 第一眼必须认出是猫，而不是狗、熊、兔子或泛卡通动物；
- 三角耳、短口鼻、小鼻子、胡须垫和猫式坐姿全部保留；
- 脸圆但不幼态，有成年猫的小下颌和脖子的存在感；
- 头部、身体、四肢、尾巴能读成同一只猫。

### 8.2 精致度

- 轮廓干净，内部细节有层次但不脏；
- 眼睛不是两个没有结构的圆点；
- 胡须、耳朵内侧、鼻子和爪子在小尺寸下仍可读；
- 浅色和深色背景都有清楚边缘；
- 透明边缘没有白边、灰边、锯齿和压缩脏边。

### 8.3 一致性

- 四张 P0 姿态的脸型、眼睛、耳朵角度、花纹和色板属于同一只猫；
- 不同姿态的头身比不漂移；
- 走路/切换时锚点不导致猫突然跳动。

### 8.4 动态

- 呼吸不把整个猫拉成橡皮；
- 眨眼不是整张图闪一下；
- 尾巴摆动不带动身体整体晃动；
- 被摸、睡觉和待机动作的节奏符合“懒散但会回应”；
- 64px 下动起来不会变成一团抖动的色块。

### 8.5 工程量

- 预览页无需安装依赖即可打开；
- 候选资产总大小有记录，不把安装包无意识翻倍；
- 预览页和资源清单可以交给另一个执行窗口继续移植；
- 不产生任何对正式桌面资源的修改。

---

## 9. 建议的 PowerShell 检查命令

```powershell
# 查看当前资源和大小
Get-ChildItem desktop\src\assets\fishcat-a -File |
  Sort-Object Name |
  Select-Object Name, Length

# 确认候选目录存在
Test-Path prototypes\visual-upgrade\index.html
Test-Path prototypes\visual-upgrade\assets

# 列出候选资源大小
Get-ChildItem prototypes\visual-upgrade\assets -File |
  Sort-Object Name |
  Select-Object Name, Length

# 检查预览页关键文件
Get-Content prototypes\visual-upgrade\index.html -TotalCount 80

# 查看工作区只包含本窗口应提交的文件
git status --short -- prototypes/visual-upgrade qa/visual-refresh/visual-upgrade marketing/docs/visual-upgrade-decision-log.md
```

如果机器上可用 Python，可启动本地静态预览：

```powershell
python -m http.server 8080 --directory prototypes\visual-upgrade
```

如果不可用，直接双击 `prototypes/visual-upgrade/index.html`，预览页必须仍然能工作。

---

## 10. 交付物

本窗口至少交付：

1. `prototypes/visual-upgrade/index.html`；
2. 预览页所需 JS/CSS；
3. 4 张 P0 姿态候选资产；
4. 当前/候选对比截图；
5. 64/96/128px 截图；
6. 资源尺寸和总大小清单；
7. `marketing/docs/visual-upgrade-decision-log.md`（可选但推荐）；
8. 一段给主窗口的移植说明，包含：
   - 推荐资源；
   - 锚点；
   - 动画参数；
   - 已知问题；
   - 是否建议进入生产移植。

交付时不要把“预览已做”说成“视觉已升级完成”。必须明确当前状态是“等待用户眼睛验收”。

---

## 11. 提交规则

验收前可以提交预览分支，但只能精确暂存本窗口文件：

```powershell
git add prototypes/visual-upgrade
git add qa/visual-refresh/visual-upgrade
git add marketing/docs/visual-upgrade-decision-log.md
git diff --cached --check
git diff --cached --stat
git commit -m "feat: add visual upgrade preview"
git push -u origin codex/visual-upgrade-preview
```

禁止：

```text
git add -A
git add .
git reset --hard
git clean -fd
```

提交前必须检查：

```powershell
git status --short
git diff --cached --name-only
```

如果暂存列表里出现 `desktop/src/main.js`、`desktop/src/styles.css`、`desktop/src/typing-cat` 或其他无关文件，停止提交并报告。

---

## 12. 与窗口 B 的并行边界

窗口 A：

- 独占 `prototypes/visual-upgrade/**`；
- 可以生成视觉候选和预览；
- 不修改桌面端运行时。

窗口 B：

- 独占 `desktop/src/main.js`、`desktop/src/styles.css`、`desktop/src/index.html`；
- 独占圣诞帽和打字猫待机；
- 不重画招牌猫主体。

合并顺序：

1. 窗口 B 先完成并验证圣诞帽/待机交互；
2. 窗口 A 完成视觉预览并等待用户眼睛验收；
3. 视觉验收通过后，再由主窗口按 B 的运行时结构移植 A 的最终资源；
4. 最后统一做版本、安装包和落地页更新。

如果窗口 A 的候选资源需要最早进入正式桌面端，先只替换资源文件，不修改 `main.js`；所有运行时锚点和动画改动交由主窗口统一处理。

---

## 13. 完成报告模板

```text
【视觉升级窗口】
状态：预览完成 / 等待用户眼睛验收
分支：codex/visual-upgrade-preview
预览路径：
候选资源：
P0 姿态：
当前体感问题（最多 3 条）：
资源总大小：
是否会与窗口 B 冲突：否 / 是（说明）
下一步建议：
```

只有用户明确说“通过”，才可把状态改为“可进入生产移植”。
