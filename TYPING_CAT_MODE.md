# 打字猫模式（Typing Cat Mode）实施方案

> **2026-12-20 更新（P1.5 体验优化）**：移除左右手区气泡与分组卡片；按键亮起改用 bongo-calico 整画布按键图；舞台支持拖动（位置记忆）与三档大小（卡片内调节）；右键新增打字猫菜单；接入 ParamBreath 呼吸待机；模式命名改为「打字猫：上班摸鱼 / 互动猫：桌面贴贴」；托盘收敛为「躲起来/召唤猫咪、小猫卡片…、退出」。「检查更新」移入小猫卡片规划中，暂未迁移。

> 状态：P0 浏览器样机已验证 · 2026-12-19
> 对应 roadmap：v0.4 核心特性「键鼠同步形态」
> 路线：先用现成 BongoCat Live2D 四色模型跑通键鼠反馈，再接入摸鱼喵桌面端；现有养成猫完全保留。

## 1. 目标与边界

### 1.1 本期目标

- 新增第二模式「打字猫」：猫趴在屏幕底部的小键盘前，键盘输入触发联动爪动作 + 按键图亮起，鼠标移动触发视线跟随。
- 舞台可拖动、大小三档可调（小/中/大），位置与大小持久化。
- 首发内置橘、黑、灰、三花四套模型，并复用现有猫咪改名系统。
- 与现有「互动猫」随时切换，两种模式的输入、动画和状态互不干扰。
- 打字猫右键菜单：动作/表情（雷霆喵、摇摆喵、社会喵、天使喵）、毛色切换、回到互动猫、小猫卡片。

### 1.2 能力边界

现成 BongoCat standard 模型只有一个键盘爪部参数：

```text
CatParamLeftHandDown
```

没有 `CatParamRightHandDown`。因此当前 P0/P1 的真实能力是：

- 按键亮起使用 bongo-calico 自带的整画布按键图（含猫爪按压姿态），已覆盖字母、数字、常用修饰键与空格；
- 没有专属按键图的键（标点、F 键、方向键等）只联动爪子，不叠加按键图；
- 任意键盘区域按下时，都触发同一个联动爪动作；
- 鼠标 `ParamMouseLeftDown` / `ParamMouseRightDown` 是独立参数；
- 真正左右爪逐键独立动作不在现成模型能力内，需要后续重新绑定模型。

### 1.3 明确暂不做

- 左右爪逐键独立绑定；
- 自定义模型导入、模型编辑器；
- 打碟 / 音频分析模式；
- 全身体走路猫的 Live2D 化；
- 手柄输入；
- 生产级模型压缩与多语言键位映射全量覆盖。

## 2. 画面与交互

### 2.1 画面构成（自下而上）

1. 键盘背景层：独立 `background.png`，包含桌面、鼠标垫和键盘；
2. Live2D 猫层：猫位于键盘后方，按键控制联动爪参数；
3. 键位气泡层：显示最近按下的键名与左手区 / 右手区；
4. 桌宠通用层：后续复用现有台词气泡、改名与设置界面。

键盘不属于 Live2D 模型。当前使用 bongo-orange 资源包中的：

```text
.research/typing-cat/bongo-calico/bongo-orange/resources/background.png
```

样机中已复制为：

```text
prototypes/typing-cat/public/models/background.png
```

四色模型共用同一张键盘背景。后续若要键盘随皮肤变化，需要另做背景资产，不阻塞 P0/P1。

### 2.2 输入映射

| 用户输入 | P0/P1 反应 | 实现 |
| --- | --- | --- |
| 键盘按下 | 对应手区高亮、气泡显示键名、联动爪按下 | `KeyDown → CatParamLeftHandDown = max` |
| 键盘释放 | 对应手区恢复；无按键时爪子抬起 | `KeyUp → CatParamLeftHandDown = min` |
| 鼠标移动 | 眼神、头部和眼球跟随 | `ParamMouseX/Y`、`ParamAngleX/Y`、`ParamEyeBallX/Y` |
| 鼠标左键 | 左键参数独立按下 / 抬起 | `ParamMouseLeftDown` |
| 鼠标右键 | 右键参数独立按下 / 抬起 | `ParamMouseRightDown` |
| 猫咪改名 | 舞台标题与后续卡片 / 托盘同步 | 复用现有改名链路 |

### 2.3 参数写入时序

`pixi-live2d-display` 的 Cubism 4 更新顺序是：

```text
动作 / 表情 / 眨眼 / 物理 / Pose
→ beforeModelUpdate
→ model.update()
→ model.loadParameters()
```

键盘、鼠标参数必须在 `beforeModelUpdate` 事件中最后写入。若放在普通 `app.ticker` 回调里，会被前面的动作与物理更新覆盖，表现为爪子偶发只按下约 30% 或鼠标视线不稳定。

P0 样机已采用该事件，并只保留一个 `beforeModelUpdate` 输入处理器；切换模型时显式解绑旧处理器，避免监听器累积。

## 3. 技术方案

### 3.1 渲染层

- `pixi-live2d-display@0.4.0`（MIT）
- `pixi.js@6.5.10`（MIT）
- Live2D Cubism Core `live2dcubismcore.min.js`
- 制作画布按 `612 × 354` 等比 contain，居中显示背景和模型。
- 现有养成猫 Canvas 渲染保留，两种形态使用各自的渲染循环，切换时停止另一形态。

P0 生产构建结果：

```text
JS: 655.80 kB（gzip 179.09 kB）
CSS: 6.46 kB（gzip 2.15 kB）
```

Vite 对大于 500 kB 的单一 JS 包给出警告，但不影响运行。P1 可通过按需加载 Live2D 模块消除首屏负担。

### 3.2 模型资产

| 资产 | 来源 | 授权 |
| --- | --- | --- |
| standard 模型基础 | ayangweb/BongoCat | Apache-2.0 |
| 橘 / 黑 / 灰 / 三花换色 | Pandoraaaaaaaaaaaa/bongo-calico | Apache-2.0 |
| 键盘背景 | bongo-calico / bongo-orange 资源包 | Apache-2.0 |
| 参考实现 | liwenka1/bongo-cat-next | MIT |

实测四套模型目录合计约 `3.34 MB`，此前 15–25 MB 的估算偏高。第三方许可与来源继续记录在 `THIRD_PARTY_NOTICES.md` 和各资源目录中。

### 3.3 桌面端输入管道

当前 `desktop/src-tauri/src/lib.rs` 的 `spawn_input_listener` 只发粗事件：

```text
input-activity { kind: "key" | "click" }
```

P1 保留现有 `input-activity`，避免破坏养成猫行为，同时新增：

```text
key-event      { code: "KeyA", down: true }
mouse-button   { button: "left" | "right", down: true }
```

已有 `mouse-pos { x, y }` 约 50 ms 轮询，可继续复用。

需要在 Rust 端补齐：

1. `rdev::EventType::KeyPress(code)` → `key-event down=true`；
2. `rdev::EventType::KeyRelease(code)` → `key-event down=false`；
3. `ButtonPress(button)` / `ButtonRelease(button)` → `mouse-button`；
4. `rdev::KeyCode` → W3C `KeyboardEvent.code` 映射；
5. 映射不到的键安全忽略，不读取输入法文字、不读取剪贴板、不落盘、不上传。

### 3.4 前端接入点

- 将 P0 的样机逻辑拆成 `typing-cat.js`，由模式开关显式启动 / 停止。
- Rust 事件接入 Tauri `listen`，再调用：

```js
window.FishCatTyping.setKey(code, down)
window.FishCatTyping.setPointerNormalized(x, y)
window.FishCatTyping.setMouseButton(button, down)
```

- 模式切换入口：
  - 小猫卡片「更多设置」；
  - 托盘菜单；
  - 现有配置持久化管道。
- 窗口布局不照搬样机的独立预览页，而是固定在当前屏幕底部中央；键盘、猫和气泡跟随同一缩放比例。
- 切到养成猫时销毁 PIXI 应用和 Live2D 监听；切回时按需重建。

## 4. P0 验收结果

浏览器样机已完成并通过自动回归：

- 橘、黑、灰、三花四套模型逐一加载与切换；
- `A` / `L` 左右手区分别高亮，键位气泡分别标注左手区 / 右手区；
- 任意键盘键按下时联动爪输入为按下，释放后归零；
- 鼠标位置驱动视线，左右键参数独立按下 / 释放；
- 改名同步到舞台标题；
- 连续切换模型后画面仍只有背景和一只模型，输入监听器始终为 1；
- 无请求失败、无 404、无页面脚本异常。

复验命令：

```powershell
cd prototypes/typing-cat
npm run build
```

自动化脚本位于 `.research/typing-cat/validate-p0.cjs`，截图位于 `.research/typing-cat/p0-*.png`。

## 5. 里程碑

### P0 · 浏览器管线验证（已完成）

**工作内容**

- 加载 BongoCat Live2D 模型与独立键盘背景；
- 键鼠 DOM 事件映射到 Live2D 参数；
- 四色切换、改名、动作和表情验证；
- 修正参数更新时序并完成自动回归。

**验收标准**

- 猫、鼠标垫、键盘完整出现在同一画布；
- 左右键位分组反馈、联动爪、鼠标视线与左右键参数均生效；
- 四色切换、连续切换无节点 / 监听器泄漏；
- 无 404、失败请求和页面异常。

**风险**

- 当前只有联动爪，不能演出左右爪逐键独立动作；
- Live2D 参数需依赖 `beforeModelUpdate` 的最后写入时序；
- P0 只验证浏览器 DOM 事件，尚未验证全局输入钩子。

### P1 · 桌面端日用手感（下一阶段）

**工作内容**

- 扩展 `desktop/src-tauri/src/lib.rs` 全局键鼠事件；
- 将 P0 迁入桌面端并拆成可启停模块；
- 新增模式切换、配置持久化、托盘菜单与底部中央布局；
- 处理现有 `input-activity` 与养成猫的反应链兼容；
- 验证切换形态时的渲染、内存和输入监听生命周期。

**验收标准**

- 在应用外敲键盘、移动鼠标、点击左右键，打字猫都能实时响应；
- 养成猫原有抚摸、投喂、自主行为和托盘功能不回归；
- 模式切换后无重复监听、无双渲染循环、无明显持续内存增长；
- 退出应用后全局监听线程随进程释放。

**风险**

- `rdev` 跨键盘布局映射需要以物理键位为准；
- 全局钩子的性能与隐私说明必须在界面和文档中写清；
- WebView2 / 显卡差异可能导致 Live2D 首帧和透明度问题。

### P2 · 产品化与发布质量

**工作内容**

- 模型选择与四色皮肤持久化；
- 改名同步到卡片、托盘气泡和打字猫标题；
- 入场 / 离场动画与 idle 细节；
- 产品优先级 P0：圣诞帽子独立贴图叠加，覆盖打字猫四品种；验证缩放、拖动、模型切换和重启后锚点不漂移；
- Live2D、Apache-2.0、MIT 第三方声明落到「关于」页；
- 按需加载 Live2D 模块，降低养成猫模式首屏成本；
- Windows 10 / 11 与常见 DPI 缩放回归。

**验收标准**

- 四色和改名重启后保持；
- 所有第三方署名与许可要求可查；
- 两种形态在 100% / 125% / 150% DPI 下位置与清晰度正常；
- 发布包体积与启动时间达到可接受范围。

**风险**

- Cubism Core 有单独许可，发布前必须重新核对当前版本、收入门槛、署名和再分发条款；
- 模型作者授权变化会影响再分发；
- 自定义模型导入的安全校验不在本期范围。

## 6. 授权与发布门禁

- [ ] 保留 BongoCat / bongo-calico 的 Apache-2.0 许可与署名；
- [ ] 保留 bongo-cat-next 的 MIT 许可文本；
- [ ] 在「关于」页展示 Live2D Cubism SDK 所需版权声明；
- [ ] 发布前重新核对 Cubism Core 当前许可，不沿用旧版结论；
- [ ] 本项目为 PolyForm Strict 1.0.0、源码公开但非 OSI 开源；第三方许可仍须逐项履行；
- [ ] 即使当前无捐赠渠道，也不以“非商用”代替许可核对；
- [ ] 不直接扒取游戏或来源不明的 Live2D 模型。

## 7. 关键风险与回退

| 风险 | 应对 |
| --- | --- |
| 现成模型只有联动爪 | P0/P1 按真实能力交付；独立双爪另立模型重绑定任务 |
| 参数被动作 / 物理覆盖 | 固定走 `beforeModelUpdate` 最后写入，纳入视觉回归 |
| rdev 键码映射不完整 | 先覆盖字母、数字、常用修饰键；未知键仍可触发联动爪，但不显示错误键名 |
| 全局钩子性能 / 隐私顾虑 | 只处理键位编码和鼠标位置，不保存内容，不上传；监听常驻但渲染可停 |
| 模型切换资源泄漏 | 显式解绑事件、移除节点、`destroy()` 旧模型；自动检查节点数与监听器数 |
| WebView2 版本差异 | Win10 / Win11 与目标 DPI 做真实窗口验收，失败时回退养成猫 |
| Live2D 包体较大 | P1 按需动态加载，不让养成猫模式承担首屏成本 |

## 8. 下一步执行顺序

1. P1-A：在 Rust 端新增全局 `key-event` / `mouse-button`，先用日志或调试面板核对映射；
2. P1-B：把 P0 迁入桌面端并接入 Tauri 事件，验证真实键鼠；
3. P1-C：补模式切换、持久化、托盘入口和底部布局；
4. P1-D：做养成猫回归、资源生命周期和 DPI 验收；
5. P2：模型选择、改名全链路、许可页面与按需加载。
