# FishCat Desktop

FishCat 桌面端源码，基于 Tauri 2、Rust 和原生 HTML/CSS/JavaScript。

> 当前发布版本、安装包、文件校验与 SmartScreen 说明见 [../RELEASE.md](../RELEASE.md)。

## 目录

```text
desktop/
├─ src/                 桌面宠物前端
│  ├─ index.html
│  ├─ main.js           Canvas、互动、动画和状态逻辑
│  ├─ styles.css        菜单、卡片和引导界面
│  └─ assets/
├─ src-tauri/           Tauri / Rust 后端
│  ├─ src/lib.rs        窗口、托盘、输入感知、存档、皮肤和自启
│  ├─ src/main.rs
│  ├─ capabilities/
│  ├─ icons/
│  ├─ Cargo.toml
│  └─ tauri.conf.json
├─ scripts/
│  └─ test-zones.mjs    猫身分区命中测试
├─ package.json
└─ package-lock.json
```

## 功能

- 透明、置顶、无边框的全屏桌面宠物窗口
- 鼠标移动、键盘输入和前台应用类型感知
- 五个核心互动：摸摸（按头、下巴、背部、肚皮、爪爪分区反馈）、投喂、逗猫棒、跳舞、睡觉
- 击掌、伸懒腰、转圈保留为后续等级解锁动作，暂不进入日常菜单
- 饱食度、心情、亲密度和关系动作
- 皮肤系统当前下线（v0.3.0 起仅高清橘猫，六套皮肤与像素猫回落计划随解锁系统回归）
- 小、标准、大三档尺寸
- 托盘菜单、单实例、开机自启和本地存档
- 点击穿透与可交互区域动态切换
- 表现动作与叼物献宝彩蛋：小鱼干、小老鼠、袜子会垂落并钟摆式摆动

## 开发环境

需要：

- Node.js 与 npm
- Rust 工具链
- Tauri 2 的 Windows 构建依赖
- Microsoft Edge WebView2

安装依赖：

```powershell
npm install
```

启动开发模式：

```powershell
npm run dev
```

## 测试

```powershell
npm run test:zones
```

该测试覆盖猫头、耳朵、下巴、背部、尾巴、肚皮、前爪和区域外命中，并同时验证左右朝向。

## 构建

```powershell
npm run build
```

主要输出：

- `src-tauri/target/release/fishcat.exe`
- `src-tauri/target/release/bundle/` 下的安装包

## 说明

- `/src` 作为 Tauri 的 `frontendDist`，无需单独的 Vite 构建步骤。
- 存档写入 Tauri 应用数据目录中的 `save.json`。
- `node_modules/`、`src-tauri/target/` 和生成的 schema 不纳入版本整理。