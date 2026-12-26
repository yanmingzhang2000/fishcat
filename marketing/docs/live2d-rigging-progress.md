# Live2D 主猫建模进度（2026-12-22 交接文档）

> 用途：新对话的上下文恢复。配合 marketing/docs/live2d-upgrade-decision-log.md、VISUAL_UPGRADE_EXECUTION.md 阅读。

## 当前状态一句话
fish_v2 PSD 已成功导入 Cubism Editor 5.3 FREE，8 部件网格已生成，呼吸 / 眨眼 / 眼球XY / 头部左右转 已绑完，待做尾巴摆动等。工程文件为 fish_v3.cmo3（实际保存名以 Cubism 内标题为准）。

## 环境与关键文件
- 仓库 worktree：C:\Users\yanmingzhang\Desktop\Code\fishcat-live2d，分支 codex/live2d-main-cat-preview
- Cubism 工程：fish_v3.cmo3（建议确认位置，应收在 prototypes/live2d-upgrade/ 下；.cmo3/.psd 均不入 git）
- PSD：prototypes/live2d-upgrade/ 下 fish_v2.psd（ag-psd 生成，Cubism 可正常导入；手写 PSD 会报 error signature 0x26，勿再走老路）
- 8 部件 z 序：body → tail → head → muzzle → eye_left → eye_right → ear_left → ear_right
- 图层脚本工具：C:\Users\yanmingzhang\.codex\visualizations\2026\12\21\01a298ac-29c5-7df1-88f8-ae665ff1102b（slice.js / png_tool.js / psd_agpsd.js 等）

## Cubism FREE 版限制（踩过的坑）
1. “变形感知自动生成网格”是 Pro 功能；普通“建模→网格→自动生成网格”就够用
2. 每个对象最多绑 2 个参数 → 解法：把参数绑在变形器（容器）上，或套娃变形器
3. Cubism 窗口自动化不可靠，以指导用户手动操作为主

## 已完成建模（全部在 fish_v3.cmo3）
1. ✅ 全部件自动生成网格（默认参数）
2. ✅ 呼吸：全体部件包进 RootPart变形 容器，绑“呼吸”参数（0=记录原状，1=角上三角手柄整体放大2%）
3. ✅ 眨眼：eye_left/eye_right 分别绑“左/右眼 开闭”（1=记录原状，0=Ctrl+T 纵向压扁到约10%，宽度不变）
4. ✅ 眼球XY：两眼外套“眼球移动”容器，绑 眼球X/Y，各方向平移2~3像素（整眼平移模拟转眼珠）
5. ✅ 头部左右转：head+muzzle+双耳+“眼球移动”共5项包成“头部摆动”容器，绑 角度X：
   - 用“上紧下松”剪切法代替平移（平移会让脖子断开穿帮）：格点离脖子越远移动越多，最下一排不动
   - 角度Y 用户决定暂不做（扭曲明显），歪头 角度Z 留待后续套娃容器

## 关键操作手法（以后继续建模都用得上）
- 记忆点按钮：参数面板工具栏“带一个+的绿色珠子”；红色划线图标是删除记忆点，勿点
- 每个参数先在默认值记录原状，再去其他滑块位置做变形
- 测试技巧：先做110%夸张版验证绑定是否生效，确认后 Ctrl+Z 撤回，再做2%正式版
- 新建容器时所选对象必须是同一父级下的兄弟，否则报“请在选中具有相同父级变形器的对象的状态下创建”

## 待办（按优先级）
1. 尾巴摆动：tail 单独建自定义参数“尾巴摆动”(-1~1)，“根静尖动”格点法；若FREE禁止新建参数则借用现成参数
2. 歪头（角度Z）：在“头部摆动”里再套一层容器绑角度Z（摸猫歪头互动要用）
3. 表情：嘴开闭、脸颊泛红、眯眼笑（现成参数已存在）
4. 清理 Cubism 里可能残留的模板部件（中文名 草图/腿 等）
5. 导出 model3.json + 贴图 → 阶段4 本地Web预览（pixi-live2d-display@0.4.0 + pixi.js@6.5.10）
6. 用户眼睛验收 → 提交规则：只暂存 prototypes/live2d-upgrade/**、qa/ 里 live2d 相关、决策日志；禁止 git add -A

## Git 注意
- 远端旧分支已被用户删除并清理历史；本分支基于 origin/main(598a4d80)+本地提交
- 推送/重建远端分支前先询问用户
