# 打字猫模式 P0 样机（已验证）

这是摸鱼喵「打字猫模式」的浏览器样机，用于在接入 Tauri 桌面端之前验证：

- BongoCat / bongo-calico 四色 Live2D 模型加载；
- 左右手按键分组、区域高亮与键位气泡；
- 联动爪、鼠标视线跟随、左右键独立参数；
- 动作与表情；
- 四色切换、连续切换资源检查与猫咪改名联动。

## 启动

```powershell
npm install
npm run dev
```

浏览器打开 Vite 输出的本地地址。构建检查：

```powershell
npm run build
```

## 外部事件桥

桌面端后续可以通过 `window.FishCatTyping` 注入全局输入事件：

```js
window.FishCatTyping.setKey('KeyA', true);
window.FishCatTyping.setKey('KeyA', false);
window.FishCatTyping.setPointerNormalized(0.5, 0.5);
window.FishCatTyping.setMouseButton('left', true);
window.FishCatTyping.setMouseButton('left', false);
```

`getState()` 可读取模型就绪状态、当前按键、平滑后的鼠标位置与关键参数。

## 自动验证

构建后启动预览服务，再运行仓库中的验证脚本：

```powershell
npm run build
npm run preview
```

```powershell
$env:NODE_PATH='C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1130-87-0_26.1130.87.0_x64__3k8sg7r9htsxt\dependencies\node\node_modules'
node ..\..\.research\typing-cat\validate-p0.cjs
```

脚本会检查四色模型、左右手区反馈、鼠标参数、改名、404、脚本异常、模型节点和监听器泄漏，并输出截图到 `.research/typing-cat/p0-*.png`。

## 已确认的模型能力边界

现成 BongoCat standard 模型只有一个键盘爪部参数：

```text
CatParamLeftHandDown
```

因此 P0/P1 可以实现「左右手按键分组 + 任一手按下时双爪联动 + 独立键位气泡」，但不能实现真正的左右爪逐键独立动作。若需要独立双爪，需要重新绑定模型，属于后续模型制作任务。

参数写入固定在 `pixi-live2d-display` 的 `beforeModelUpdate` 事件内，确保输入不会被动作、眨眼或物理更新覆盖。

## 资产与许可

- 模型：BongoCat standard 与 bongo-calico 换色资源，Apache-2.0。
- 参考实现：liwenka1/bongo-cat-next，MIT；本样机的技术栈与输入映射参考其公开实现。
- 渲染：pixi-live2d-display 0.4.0（MIT）与 PIXI.js 6.5.10（MIT）。
- Live2D Cubism Core：Live2D 官方运行时，遵循其单独许可；正式发布前必须再次核对适用条款、署名与版本要求。
- 本项目其他代码遵循仓库根目录 PolyForm Strict 1.0.0；本项目源码公开但不是 OSI 开源项目。第三方文件和模型继续遵循各自许可。

详细来源见 `THIRD_PARTY_NOTICES.md`。
