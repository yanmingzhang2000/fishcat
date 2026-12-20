# FishCat 圣诞帽与打字猫待机执行文档

> 执行窗口：窗口 B（桌面运行时）
> 建议分支：`codex/christmas-hat-idle`
> 建议 worktree：`..\fishcat-christmas`
> 文档状态：可直接交给另一个执行窗口
> 关联版本：v0.3.1 之后的 P0 体验版
> 最高约束：不重做猫体、不重绑 Live2D、不碰视觉升级预览目录

---

## 1. 这个窗口要解决什么

本窗口负责两件互相关联的用户体验升级：

1. **圣诞帽 P0**：互动猫和打字猫都能戴上同一顶可开关的圣诞帽；
2. **打字猫偷懒待机 P0**：长时间没有键鼠输入时，打字猫从正常陪伴逐步变困、打哈欠、睡着；一旦用户继续操作，立刻自然醒来。

最终体感应该是：

> 上班忙的时候，它认真陪你敲键盘；你离开一会儿，它会偷偷犯困；你回来敲第一个键，它立刻装作无事发生，继续陪你摸鱼。

本窗口只负责：

- 圣诞帽独立贴图、锚点、开关和存档；
- 互动猫戴帽子的渲染与姿态适配；
- 打字猫四品种戴帽子与缩放/拖动适配；
- 打字猫主动待机、犯困、哈欠、睡眠和唤醒状态机；
- 必要的回归测试和构建产物同步。

本窗口不负责：

- 重画橘猫主体；
- 直接移植窗口 A 的视觉候选；
- 重绑或修改 Live2D 模型网格；
- 新增更多节日装饰；
- 重做键位、鼠标跟随、拖动和缩放主流程；
- 改变现有猫咪成长、亲密度、互动猫自主行为规则。

---

## 2. 已锁定的产品决定

| 项目 | 结论 |
|---|---|
| 圣诞帽范围 | 互动猫 + 打字猫都支持 |
| 帽子实现 | 独立透明贴图叠加，不烘焙进猫体 |
| 互动猫适配 | 首版至少覆盖正坐、探头、被摸、睡觉；其他姿态允许隐藏或退化到正坐锚点 |
| 打字猫适配 | 橘、黑、灰、三花四品种共用同一顶帽子 |
| 开关位置 | 「小猫卡片」中的紧凑「装饰」项，不放到「更多设置」 |
| 默认状态 | 默认开启；用户明确关闭后必须记住 |
| 开关范围 | 一个全局帽子开关，两种模式保持一致 |
| 待机范围 | 先做打字猫；互动猫已有自主行为，不在本窗口重写 |
| 待机结果 | 正常 → 安静 → 犯困 → 哈欠 → 睡着 → 键鼠活动唤醒 |
| 待机持久化 | 不持久化“正在睡”这种瞬时状态；应用重启后必须回到清醒状态 |
| 技术路线 | 复用现有 Live2D 参数，不新增模型绑定 |
| 工期目标 | 帽子 0.5～1 天；待机 0.5～1 天；含回归控制在 2 天内 |

---

## 3. 当前技术基线

### 3.1 互动猫

- 渲染入口：`desktop/src/main.js`
- 静态姿势：`desktop/src/assets/fishcat-a/a-*.webp`
- 当前方案：Canvas + 位图/序列帧
- 帽子应追加在猫体绘制之后，不能改现有猫体资源
- 猫会在 Canvas 中移动、缩放、换姿态，因此不能用固定屏幕坐标的 CSS 图层

### 3.2 打字猫

- 工作区 iframe：`desktop/src/typing-cat/index.html`
- 桌面宿主：`desktop/src/main.js` 中的 `ensureTypingCatFrame()`、`setCatForm()`、`typingStageGeometry()`
- 样机源码：`prototypes/typing-cat/src/main.js`
- 当前 API：`window.FishCatTyping`
  - `setKey`
  - `setPointerNormalized`
  - `setMouseButton`
  - `setActive`
  - `setName`
  - `setModel`
  - `setAction`
  - `clearInput`
  - `getState`
- `beforeModelUpdate` 中已有统一参数写入逻辑，并通过 `ParamBreath` 提供基础呼吸
- 当前模式值：
  - `typing` = 上班摸鱼
  - `classic` = 互动贴贴
- 当前持久化：
  - 模式、打字猫品种、尺寸、位置已有 localStorage；
  - `save_stats` 已保存 `form`、`typingModel` 和通用 `companion` 对象。

### 3.3 已知风险

- 打字猫是 iframe；主窗口不能直接控制 Live2D 模型内部节点；
- 帽子若用主页面 CSS 覆盖层，拖动、缩放、DPI 或 iframe 内 contain 留白会导致锚点漂移；
- 待机不能创建第二个全局键鼠监听器；
- 不能通过吞键或拦截输入实现待机；
- 不能把帽子或待机参数放在会被动作、物理或眨眼更新覆盖的时序里；
- 不要手改 `desktop/src/typing-cat/assets/index-*.js`；应先改 `prototypes/typing-cat/src`，构建后同步产物。

---

## 4. 执行前置检查

在开始前运行：

```powershell
git status --short --branch
git status --short -- desktop/src/main.js desktop/src/styles.css desktop/src/index.html desktop/src/typing-cat prototypes/typing-cat desktop/src-tauri/src/lib.rs
```

要求：

- 当前工作区里无关的删除项、截图、历史临时文件不得带入本分支；
- 若 `desktop/src/main.js` 或打字猫目录已有未提交改动，先由主窗口确认归属；
- 禁止使用 `git add -A`、`git add .`、`git reset --hard`、`git clean -fd`；
- 如果无法判断某项改动是否属于本窗口，停止并报告，不要自行清理。

---

## 5. 工作区与启动提示

两份执行文档应先通过一次只包含文档的提交进入 `main`，再创建两个并行 worktree。不要让窗口 B 从带大量未提交改动的工作区直接创建 worktree。

建议：

```powershell
git switch main
git pull --ff-only
git worktree add ..\fishcat-christmas -b codex/christmas-hat-idle
cd ..\fishcat-christmas
```

给执行窗口的启动提示：

```text
请严格按仓库根目录的 CHRISTMAS_HAT_IDLE_EXECUTION.md 执行。
你独占桌面运行时和打字猫行为，可以修改 desktop/src/main.js、desktop/src/styles.css、desktop/src/typing-cat、prototypes/typing-cat。
不要修改 prototypes/visual-upgrade、qa/visual-refresh/visual-upgrade、角色 Brief，也不要重画互动猫主体。
先完成圣诞帽，再做打字猫待机；每完成一项都做实际运行验证。
```

---

## 6. 文件所有权

### 6.1 本窗口可以修改

- `desktop/src/main.js`
- `desktop/src/styles.css`
- `desktop/src/index.html`（仅在确有必要时）
- `desktop/src/typing-cat/**`
- `prototypes/typing-cat/**`
- `desktop/src-tauri/src/lib.rs`（仅在存档字段确实需要扩展时）
- `desktop/src/assets/fishcat-a/hats/christmas-hat.png`（新增独立帽子资源）
- 打字猫专用帽子资源、预览页和 QA 截图

### 6.2 只读参考，不得修改

- `marketing/docs/FishCat角色Brief.md`
- `ROADMAP.md`
- `VISUAL_UPGRADE_EXECUTION.md`
- `prototypes/visual-upgrade/**`
- `qa/visual-refresh/visual-upgrade/**`
- `desktop/src/assets/fishcat-a/a-*.webp`
- 现有 Live2D 的 `.moc3`、贴图、动作和表情文件

### 6.3 明确禁止

- 把帽子直接画进猫体位图；
- 为了戴帽子而重绑 Live2D；
- 修改 BongoCat 模型贴图来“画上”帽子；
- 在窗口 B 重写窗口 A 的视觉预览；
- 全局监听线程里新增第二套键鼠监听；
- 为待机而读取输入内容、剪贴板或输入法文本；
- 改动用户现有位置、尺寸、品种、模式的存档格式而不做兼容。

---

## 7. 实施顺序

严格按以下顺序做，避免把锚点问题和状态机问题混在一起：

1. 基线截图与锚点测量；
2. 帽子资源与互动猫接入；
3. 帽子接入打字猫四品种；
4. 帽子开关与持久化；
5. 帽子完整回归；
6. 打字猫待机样机；
7. 桌面端输入接线与生命周期；
8. 待机回归；
9. 构建、运行验证和交付说明。

---

## 8. 圣诞帽 P0

### 8.1 视觉与资源规格

只做一顶通用圣诞帽，不按品种分别画。

建议资源：

```text
desktop/src/assets/fishcat-a/hats/christmas-hat.png
prototypes/typing-cat/public/assets/christmas-hat.png
```

规格要求：

- 透明背景 PNG；
- 原始画布建议 `512×512` 或 `1024×1024`；
- 帽子主体轮廓清楚，缩小后仍能一眼识别；
- 红白配色，不使用过细毛绒纹理；
- 帽尖略向左或向右自然下垂，不要完全对称；
- 边缘必须有透明留白，避免缩放时裁切；
- 单文件优先控制在 150 KB 内；
- 首版不做多角度帽子，用轻微倾斜和摆动覆盖不同姿态。

帽子视觉约束：

- 不能遮住猫耳根部的物种识别轮廓；
- 猫在 64～96px 级别时，帽子仍应读成“圣诞帽”，不能变成红色色块；
- 不得带白底、灰边、棋盘格或明显压缩噪点。

### 8.2 互动猫接入方式

在 `desktop/src/main.js` 的互动猫绘制链路中，猫体绘制完成后追加帽子 Sprite/Image。

实现要求：

- 帽子位置基于猫当前 Canvas 坐标、`sizeScale` 和当前姿态锚点计算；
- 不根据窗口绝对坐标定位；
- 为不同姿态建立小型锚点表，而不是写死一个全局偏移；
- 首版锚点表至少覆盖：
  - `sit`
  - `peek`
  - `pet` / 被摸眯眼对应姿态
  - `sleep`
  - `yawn` 可复用 `sit` 或 `sleep` 锚点
- 走路、转身等序列若无法稳定追踪头部，首版可暂时隐藏帽子，优先避免飞天帽；
- 帽子可以叠加极轻的呼吸摆动和 ±1～2° 晃动，但不得导致脱离头顶；
- 帽子不参与点击命中区域，不改变摸头/拖动交互；
- 帽子应随猫的镜像方向正确处理，避免帽子始终偏同一侧而显得穿模。

建议锚点数据结构：

```js
const CHRISTMAS_HAT_ANCHORS = {
  sit:   { x: 0.50, y: 0.17, scale: 0.26, rotation: -0.08 },
  peek:  { x: 0.52, y: 0.20, scale: 0.25, rotation: -0.05 },
  pet:   { x: 0.50, y: 0.17, scale: 0.26, rotation: -0.08 },
  sleep: { x: 0.44, y: 0.24, scale: 0.24, rotation: -0.10 }
};
```

数值只是起点，执行时必须通过实际截图调整，不允许直接照抄后宣布完成。

### 8.3 打字猫接入方式

帽子必须在 iframe 内的 Live2D/Pixi 坐标系中绘制，不能使用主页面固定覆盖层。

建议实现：

1. 在 `prototypes/typing-cat/src/main.js` 中加载帽子纹理；
2. 创建独立 `Container` 或 `Sprite`，放在模型之后的最高显示层；
3. 在 `fitModel()` 后按模型显示边界计算帽子基础位置和缩放；
4. 在 ticker 中根据 `ParamAngleX`、`ParamAngleY` 做极小跟随；
5. 切换模型时帽子节点只复用一份，不平移、不复制、不累积；
6. 模型卸载时显式销毁帽子纹理或确保它由全局资源缓存统一管理。

首版锚点逻辑：

```text
hat.x = model.x + model.width * 0.50 + headSwayX
hat.y = model.y + model.height * 0.13 + headNodY
hat.scale = model.width / 612 * hatBaseScale
```

这里的比例仅作为起点。四个品种应打开同一套参数逐个截图验证，因为黑猫和三花的视觉边缘更容易暴露偏移。

必须验证：

- 拖动舞台时帽子与模型同步移动；
- 三档尺寸下帽子相对头顶比例一致；
- 100% / 125% / 150% DPI 下不漂移；
- 鼠标眼神跟随、动作和表情触发时帽子仍贴在头顶合理范围；
- 四个品种切换多次后只有一个帽子节点；
- 背景透明，没有 iframe 留白区域形成可见边框。

### 8.4 小猫卡片开关

在小猫卡片增加紧凑「装饰 · 圣诞帽」开关。

产品与 UI 要求：

- 互动猫和打字猫都可看到；
- 不放进「更多设置」；
- 不增加独立二级页面；
- 文案尽量短，避免卡片继续膨胀；
- 建议一行：`装饰  圣诞帽 [开关]`；
- 帽子开关点击后立即生效，不要求重启；
- 切换模式后开关状态保持一致；
- 关闭后互动猫和打字猫同时不显示帽子。

建议存档策略：

- 运行时首选值：`companion.christmasHat`；
- 首次没有该字段时默认 `true`；
- 切换开关后调用现有 `saveNow()` 立即写入；
- localStorage 可作为启动早期镜像，但不能成为唯一事实来源；
- 读取旧存档时若字段不存在，迁移为开启，不弹出额外提示；
- 不需要为帽子扩展 Rust 顶层参数，除非 `companion` 方案在实测中不可用。

### 8.5 帽子验收矩阵

| 场景 | 必须验证 |
|---|---|
| 互动猫正坐 | 帽子贴合头顶，随缩放正确 |
| 互动猫探头 | 锚点不飞到屏幕另一侧 |
| 互动猫被摸 | 帽子不遮眼、不遮挡反馈 |
| 互动猫睡觉 | 姿态变化后仍合理 |
| 打字猫橘/黑/灰/三花 | 四品种逐个截图 |
| 打字猫小/中/大 | 比例一致，无时大时小 |
| 拖动 | 帽子不延迟、不抖动漂移 |
| 模式切换 | 开关逻辑一致，猫体不残留 |
| 关闭后重启 | 仍然关闭 |
| 开启后重启 | 仍然开启 |
| 125% / 150% DPI | 锚点和清晰度正常 |

---

## 9. 打字猫偷懒待机 P0

### 9.1 状态定义

在打字猫内部新增一个轻量状态机：

```text
active → calm → drowsy → yawn → sleep → waking → active
```

状态说明：

| 状态 | 用户感受 | 首版表现 |
|---|---|---|
| `active` | 正在陪你工作 | 正常呼吸、正常眼神和按键反馈 |
| `calm` | 安静下来 | 呼吸稍慢，头部动作减少 |
| `drowsy` | 开始犯困 | 眼皮半闭，头部轻微下沉 |
| `yawn` | 困得打哈欠 | 张嘴、闭眼约 0.8～1.4 秒 |
| `sleep` | 偷偷睡着 | 闭眼、慢呼吸、身体放松 |
| `waking` | 被叫醒 | 眨眼、抬头、短促恢复，再回 `active` |

建议时间常量：

```js
const IDLE_CALM_MS = 30_000;
const IDLE_DROWSY_MS = 60_000;
const IDLE_YAWN_MS = 90_000;
const IDLE_SLEEP_MS = 105_000;
const IDLE_WAKE_MS = 550;
```

这些是首版默认值。数值可以微调，但必须满足：

- 30 秒内不能开始表演困倦，避免正常思考时频繁出戏；
- 从犯困到睡着要有渐进过程；
- 睡着后不会自行无限重复哈欠；
- 应用重启后从 `active` 开始，不能一启动就睡。

### 9.2 参数实现

不重绑模型，优先使用现有 Live2D 参数：

- `ParamEyeLOpen`
- `ParamEyeROpen`
- `ParamMouthOpenY`
- `ParamMouthForm`
- `ParamAngleX`
- `ParamAngleY`
- `ParamAngleZ`
- `ParamBodyAngleX`
- `ParamBodyAngleY`
- `ParamBodyAngleZ`
- `ParamBreath`
- `ParamEyeBallX`
- `ParamEyeBallY`

建议各状态目标值：

| 状态 | 眼睛 | 嘴 | 身体/头 | 呼吸 |
|---|---|---|---|---|
| `active` | 正常 | 正常 | 维持现有鼠标跟随 | 保持当前 1.7 秒周期 |
| `calm` | 正常 | 放松 | 跟随幅度降低 | 周期放慢到约 2.2 秒，幅度略降 |
| `drowsy` | 0.35～0.55 | 轻微放松 | 头略低、轻微侧倾 | 约 2.8 秒 |
| `yawn` | 0～0.15 | 0.65～0.85 | 头略后仰再回落 | 一次深呼吸 |
| `sleep` | 0～0.08 | 0～0.1 | 头低、身体放松 | 约 3.5～4.5 秒，幅度降低 |
| `waking` | 先从 0 到 1 | 小张口后闭合 | 抬头回正 | 500ms 内恢复 |

实现原则：

- 所有参数必须继续在现有唯一 `beforeModelUpdate` 路径中最后写入；
- 不要把待机值写到普通 ticker 后又被物理或眨眼覆盖；
- `ParamBreath` 当前公式必须改为由状态控制的动态周期和幅度；
- 动作触发期间，动作优先级高于待机；
- 玩家操作后可先取消待机，再执行动作；
- 不能每帧创建对象、监听器或计时器；
- 鼠标位置平滑逻辑可以保留，但睡着时要明显降低跟随幅度。

### 9.3 状态机结构

建议在 `prototypes/typing-cat/src/main.js` 内部维护：

```js
const idleState = {
  enabled: false,
  state: 'active',
  enteredAt: 0,
  lastActivityAt: 0,
  wakeStartedAt: 0,
  activeKeysAtWake: 0
};
```

状态转移要求：

1. `setActive(true)` 时：
   - 重置 `lastActivityAt = performance.now()`；
   - 状态设为 `active`；
   - 启动待机判定；
2. `setActive(false)` 时：
   - 状态立即回 `active`；
   - 停止待机判定；
   - 不保留“切回来还在睡”的观感；
3. `setKey(..., true)`、鼠标点击和真实鼠标移动时：
   - 调用统一的 `notifyUserActivity()`；
   - 若正在 `drowsy/yawn/sleep`，进入 `waking`；
   - 键盘按键的视觉反馈不能因为唤醒来丢失；
4. `waking` 完成后：
   - 回 `active`；
   - 没有新输入时重新从当前时间开始计时；
5. 页面切换、iframe 隐藏或应用失焦：
   - 不继续累积到睡着；
   - 恢复可见时以 `active` 重启计时，避免用户回来看到莫名睡眠。

禁止：

- 一个状态一个 `setInterval`；
- `setTimeout` 和 ticker 同时推进状态；
- 多个 `beforeModelUpdate` 监听器写同一批参数；
- 在 Rust 全局监听线程里维护视觉状态；
- 为了判断活跃而读取用户实际输入字符。

推荐使用现有 Pixi ticker 或统一的 100ms 逻辑 tick，根据 `performance.now()` 推进状态。

### 9.4 桌面端接线

主窗口只负责把“真实用户活动”和生命周期传给打字猫，不重复实现视觉状态机。

需要接入的事件：

- 键盘按下：`key-event down=true`
- 鼠标左键/右键按下：`mouse-button down=true`
- 全局鼠标移动：`mouse-move`
- 模式切换：`setCatForm()`
- iframe load 完成：初始化活动时间

建议在打字猫 API 增加：

```js
notifyActivity(kind)
```

或在现有输入函数内部自动唤醒：

- `setKey(code, true)` 内部唤醒；
- `setPointerNormalized(x, y)` 内部唤醒；
- `setMouseButton(button, true)` 内部唤醒；
- 再加一个统一入口方便后续扩展。

不要改变现有 `setKey` 的按键高亮和 `ParamLeftHandDown` 行为。

### 9.5 调试与验证入口

在样机预览页增加一个仅开发环境可见的 `待机调试` 区域：

- 按钮：立即进入 `calm`
- 按钮：立即进入 `drowsy`
- 按钮：立即触发一次 `yawn`
- 按钮：立即进入 `sleep`
- 按钮：模拟一次键盘唤醒
- 按钮：重置到 `active`

要求：

- 生产 iframe 嵌入模式下不显示调试面板；
- 调试按钮只改状态，不绕过真实参数写入路径；
- `getState()` 增加只读字段：
  - `idleState`
  - `idleSince`
  - `idleEnabled`
  - `parameterOwnerCount`（如能安全获取）

这样自动回归和用户排查都不需要猜测当前处于哪个状态。

### 9.6 待机验收矩阵

| 场景 | 必须验证 |
|---|---|
| 连续 20 秒无输入 | 仍保持正常或刚开始安静，不突然睡 |
| 30 秒无输入 | 进入 calm，动作自然 |
| 60 秒无输入 | 进入 drowsy，眼睛半闭但不惊悚 |
| 约 90 秒无输入 | 只触发一次哈欠 |
| 约 105 秒无输入 | 进入 sleep，呼吸变慢 |
| 睡眠中第一次按键 | 立即 waking，按键高亮仍正常 |
| 睡眠中鼠标移动 | 自然醒来，不挡拖动 |
| 快速连续输入 | 不重复哈欠、不反复闪烁 |
| 模式切到互动猫再切回 | 打字猫不继承睡眠状态 |
| iframe 重载 | 只有一个状态机和一套监听器 |
| 连续切换四品种 | 每个品种都能待机和唤醒 |
| 打字猫三档大小 | 所有状态动作比例一致 |
| 拖动 | 待机过程中仍可拖动，拖动本身能唤醒 |
| 右键菜单 | 待机时右键正常，不出现菜单与新状态冲突 |
| 重启应用 | 从清醒状态开始，不持久化睡眠 |

---

## 10. 与现有功能的兼容要求

### 10.1 不能回归的现有能力

- 上班摸鱼 / 互动贴贴模式切换；
- 打字猫拖动和位置记忆；
- 打字猫小/中/大尺寸；
- 橘、黑、灰、三花品种；
- 字母键和数字键亮起；
- 鼠标眼神跟随；
- 右键打字猫菜单；
- 小猫卡片模式、大小、品种、动作入口；
- 互动猫摸头、喂食、逗猫棒、睡觉；
- 托盘行为；
- 重启后模式、品种、尺寸和位置保持。

### 10.2 输入生命周期要求

- 全局监听只保留现有 `rdev` 一套；
- 主窗口收到事件后仅转发，不在窗口 B 新建全局钩子；
- 打字猫未激活时不处理输入，也不累积 idle；
- 切到互动猫时停止打字猫 ticker/状态推进；
- 切回时重置为清醒；
- 页面失焦时清理临时的按键高亮，避免回来后按键卡住。

### 10.3 存档要求

- 帽子开关：持久化，默认开启，关闭后重启仍关闭；
- 待机状态：不持久化，重启回 `active`；
- 旧存档：没有帽子字段时视为开启；
- 现有 `form`、`typingModel`、尺寸、位置不得被覆盖；
- 如果扩展 `save_stats`，必须同时处理：
  - Rust 参数；
  - JSON 字段；
  - 前端 load；
  - 旧存档缺字段；
  - 写回时不丢失 `companion` 原有字段。

---

## 11. 实施阶段与时间盒

### 阶段 0：基线（0.5 小时）

- 打开互动猫和打字猫，截图当前头顶位置；
- 记录四个品种、三档尺寸和两种模式；
- 确认现有拖动、右键、键盘亮起均正常；
- 建立改动前截图目录：`qa/christmas-idle/before/`。

### 阶段 1：互动猫帽子（2～3 小时）

- 制作/导入透明帽子；
- 增加正坐锚点；
- 调整缩放、镜像、呼吸轻摆；
- 补探头、被摸、睡觉锚点；
- 截图验证 64/96/128px。

### 阶段 2：打字猫帽子（2～3 小时）

- 在样机源码中加入 Pixi 帽子层；
- 四品种逐一对齐；
- 验证拖动、缩放、DPI；
- 构建并同步到桌面端；
- 检查 iframe 无额外边框或背景。

### 阶段 3：帽子开关与存档（1～2 小时）

- 小猫卡片增加开关；
- 接入 `companion.christmasHat`；
- 完成开启/关闭/重启/切换模式验证。

### 阶段 4：待机样机（3～5 小时）

- 实现状态机和统一参数写入；
- 做 15 秒加速调试；
- 验证状态链、参数变化和唤醒；
- 补预览页调试按钮。

### 阶段 5：桌面接入与回归（2～3 小时）

- 接入真实键鼠活动；
- 处理模式切换和 iframe 生命周期；
- 完成 QA 矩阵；
- 构建安装包前的桌面开发版验证。

如果时间超时，优先保证：

1. 互动猫正坐帽子正确；
2. 打字猫四品种帽子正确；
3. 待机不打断输入、能立即唤醒；
4. 所有原功能不回归。

可以延期：

- 更多互动猫姿态的独立锚点；
- 帽子轻微摆动；
- 睡眠时额外 `Z` 气泡；
- 更多动作级苏醒表演。

---

## 12. 验收标准

### 12.1 圣诞帽

- 用户不需要重启就能看到开关效果；
- 两种模式共享同一开关；
- 帽子明确是独立装饰，不像直接画进猫脸；
- 四个品种都戴得上；
- 拖动、缩放、模式切换、DPI 变化后不漂移；
- 关闭后不残留、重启后不偷偷恢复；
- 帽子不改变猫的点击、拖动和菜单行为；
- 资源体积和加载时间没有明显增加。

### 12.2 待机

- 长时间无输入后出现渐进式犯困，不是突然闭眼；
- 哈欠只出现一次，睡着后保持安静；
- 任意真实键盘输入立即唤醒；
- 任意真实鼠标移动/点击立即唤醒；
- 唤醒不丢失按键高亮和眼神跟随；
- 打字猫尺寸、位置、品种切换不影响待机比例；
- 切换模式或重启后从清醒开始；
- 没有重复计时器、重复监听器或持续内存增长；
- 待机期间 CPU 占用不持续升高。

### 12.3 工程质量

- 修改集中在窗口 B 的文件边界内；
- 不修改视觉升级预览目录；
- 不重画猫体、不重绑模型；
- 不读取或上传键盘输入内容；
- `prototypes/typing-cat` 构建成功；
- 桌面端开发版可运行；
- 交付时写明已测项和未测项。

---

## 13. 建议的检查命令

```powershell
# 打字猫样机构建
cd prototypes\typing-cat
npm run build

# 查看构建产物
Get-ChildItem dist -Recurse -File |
  Sort-Object FullName |
  Select-Object FullName, Length

# 检查打包目录中没有旧哈希残留
Get-ChildItem ..\..\desktop\src\typing-cat\assets -File |
  Select-Object Name, Length

# 桌面端开发运行
cd ..\..\desktop
npm run dev

# 查看本窗口相关改动
git status --short -- desktop/src/main.js desktop/src/styles.css desktop/src/index.html desktop/src/typing-cat prototypes/typing-cat desktop/src-tauri/src/lib.rs

# 检查是否误碰视觉预览
git status --short -- prototypes/visual-upgrade qa/visual-refresh/visual-upgrade marketing/docs/FishCat角色Brief.md
```

构建后必须实际启动桌面端，不允许只凭静态代码判断完成。

---

## 14. 交付物

窗口 B 至少交付：

1. 圣诞帽透明资源；
2. 互动猫帽子渲染和姿态锚点；
3. 打字猫四品种帽子渲染；
4. 小猫卡片帽子开关；
5. 帽子存档与旧存档迁移；
6. 打字猫待机状态机；
7. 全局键鼠活动唤醒接线；
8. `prototypes/typing-cat` 的可重复构建源码；
9. `desktop/src/typing-cat` 的同步构建产物；
10. QA 截图或录屏：
    - 互动猫正坐戴帽；
    - 打字猫四品种戴帽；
    - 帽子开关前后；
    - 待机 calm/drowsy/sleep；
    - 键盘唤醒；
11. 完成报告，至少说明：
    - 改动文件；
    - 测试矩阵；
    - 已知问题；
    - 构建结果；
    - 是否建议进入发版。

---

## 15. 提交规则

只精确暂存本窗口文件：

```powershell
git add desktop/src/main.js
git add desktop/src/styles.css
git add desktop/src/assets/fishcat-a/hats/christmas-hat.png
git add desktop/src/typing-cat
git add prototypes/typing-cat
git add desktop/src-tauri/src/lib.rs
git diff --cached --check
git diff --cached --stat
git status --short
```

如果 `desktop/src/index.html` 没有实际修改，不要为了“可能有用”而暂存。

禁止：

```text
git add -A
git add .
git reset --hard
git clean -fd
```

暂存后如果出现以下路径，立即停止并报告：

- `prototypes/visual-upgrade`
- `qa/visual-refresh/visual-upgrade`
- `marketing/docs/FishCat角色Brief.md`
- 其他与本任务无关的历史删除或临时文件

---

## 16. 与窗口 A 的并行边界

窗口 A：

- 只做独立视觉预览和候选资产；
- 不修改桌面运行时；
- 不修改帽子、待机、设置或托盘。

窗口 B：

- 独占 `desktop/src/main.js`、`desktop/src/styles.css`、`desktop/src/index.html`；
- 独占打字猫源码、运行时、帽子贴图和待机状态机；
- 不重画互动猫主体；
- 不修改窗口 A 的预览目录。

合并顺序：

1. 窗口 B 先完成并验证运行时结构；
2. 窗口 A 完成视觉预览，等待用户眼睛验收；
3. 视觉验收通过后，由主窗口按窗口 B 的最终运行时结构移植资源；
4. 不在两个窗口中同时修改 `desktop/src/main.js`；
5. 最后再统一做版本号、安装包、Release 和落地页更新。

---

## 17. 完成报告模板

```text
【圣诞帽 / 待机窗口】
状态：开发中 / 可验收 / 已完成
分支：codex/christmas-hat-idle
圣诞帽：
- 互动猫：
- 打字猫四品种：
- 开关与存档：
待机：
- 状态链：
- 键盘唤醒：
- 鼠标唤醒：
- 生命周期：
已测矩阵：
构建：
已知问题：
是否建议进入发版：
```

“代码写完”不等于完成。必须包含桌面端实际运行验证和用户可复现的验收步骤。
