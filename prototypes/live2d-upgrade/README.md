# FishCat Live2D 主猫预览项目

## 概述
这是 FishCat 主猫 Live2D 视觉升级的独立预览项目，用于验证新设计的 Live2D 模型在 Web 环境下的表现。

## 项目结构
```
prototypes/live2d-upgrade/
├── index.html                 # 主预览页面
├── src/
│   └── main.js               # 预览应用程序逻辑
├── public/                   # 模型文件（从Cubism导出）
│   ├── fishcat_v3.model3.json
│   ├── fishcat_v3.moc3
│   ├── fishcat_v3.cdi3.json
│   └── fishcat_v3.1024/
│       └── texture_00.png
├── master/                   # 开发素材和参考文件
│   ├── *.psd                # Photoshop源文件
│   ├── *.cmo3               # Cubism工程文件
│   ├── acceptance-v1.html   # 验收页面v1
│   ├── acceptance-v2.html   # 验收页面v2
│   ├── composed_*.png       # 合成预览图
│   ├── refs/                # 参考图像
│   ├── sliced/              # 原分层素材
│   └── sliced_fixed/        # 修复后的图层；重做 PSD 时用这一套，否则导出会覆盖贴图修复
└── README.md                # 本文件
```

## 模型信息
- **模型名称**: fishcat_v3
- **Live2D 版本**: 3
- **纹理尺寸**: 1024×1024
- **部件数量**: 8 (body, tail, head, muzzle, eye_left, eye_right, ear_left, ear_right)
- **参数数量**: 28（多数是模板参数，没有关键帧）

### 关键参数
1. **头部控制**:
   - `ParamAngleX`: 头部左右转 (-30° 到 30°)
   - `ParamAngleZ`: 头部歪头（未绑定）
   - `ParamTailSwing`: 尾巴摆动 (0 到 1)

2. **眼睛控制**:
   - `ParamEyeLOpen`, `ParamEyeROpen`: 左/右眼开闭 (0-1)
   - `ParamEyeBallX`, `ParamEyeBallY`: 眼珠位置 (-1 到 1)
   - `ParamEyeLSmile`, `ParamEyeRSmile`: 左/右眼微笑（未绑定）

3. **表情控制**:
   - `ParamMouthOpenY`: 嘴巴开闭（未绑定）
   - `ParamCheek`: 脸颊泛红（未绑定）
   - `ParamBreath`: 呼吸强度

## 预览功能
### 基本控制
- 滑块控制各个参数
- 按钮触发预设动作（眨眼、打哈欠、睡觉等）
- 重置所有参数功能

### 交互功能
- 鼠标拖动：移动模型位置
- 鼠标滚轮：缩放模型
- 视线跟随：鼠标移动控制眼珠
- 截图功能：保存当前预览为PNG

### 测试模式
- 待机测试：模拟正常待机状态
- 摸猫测试：模拟被摸时的反应
- 视线跟随测试：测试眼珠跟随效果

## 使用方法
1. 在本目录运行 `npm run dev`，再打开 http://localhost:3000（直接双击 `index.html` 无法加载模型）
2. 模型会自动加载并显示在画布中
3. 使用左侧的控制面板调整参数
4. 使用右侧的信息面板查看模型状态

## 技术要求
- 现代浏览器（支持WebGL）
- 需要网络连接加载外部CDN库
- 鼠标和键盘支持

## 依赖库
- **Pixi.js 6.5.10**: 2D渲染引擎
- **pixi-live2d-display 0.4.0**: Live2D显示库
- **Live2D Cubism Core**: 运行时库（本地 `public/vendor/`）

## 开发说明
### 模型更新流程
1. 在 Cubism Editor 中更新模型
2. 导出为 `.model3.json` 格式
3. 将导出的文件复制到 `public/` 目录
4. 更新预览页面的模型路径
5. 根据需要更新控制参数范围

### 预览页面自定义
- 修改 `src/main.js` 调整控制逻辑
- 修改 `index.html` 调整UI布局
- 添加新的测试模式和预设动作

## 验收标准
### 视觉验收
- [ ] 64/96/128px尺寸下的清晰度
- [ ] 浅色/深色/透明背景的适应性
- [ ] 所有P0动作的自然流畅性
- [ ] 与当前位图猫的视觉对比

### 功能验收
- [ ] 所有参数正常工作
- [ ] 交互响应及时
- [ ] 性能良好（FPS > 30）
- [ ] 无内存泄漏

## 注意事项
1. 预览页面为开发工具，不包含在产品安装包中
2. 模型文件较大，首次加载可能需要时间
3. 建议在桌面环境中测试
4. 验收通过后才能进行生产移植

## 许可证
与主项目保持一致，采用 PolyForm Strict 1.0.0 许可证。