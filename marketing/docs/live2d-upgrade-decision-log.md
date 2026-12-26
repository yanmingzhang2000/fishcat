
## 2026-12-21 分层母版与 PSD

- 状态：阶段 1 完成 / 8 层切层母版 + PSD v1 已产出 / 待进入 Cubism 绑定。
- 方案定案：放弃「AI 重绘各部件 + 手工摆放」（三次合成验证全部错位），改为「原图直接切层」——8 层（body / tail / head / muzzle / eye_left / eye_right / ear_left / ear_right）全部从身份基准原图切出，位置天然对齐，叠合与原图一致。
- 身份基准图在仓库清理中被删除，已从旧提交（c6617387）git 历史恢复为 prototypes/live2d-upgrade/master/refs/identity_baseline.png。
- 生成式图层（head_noface_v2 / face_v2 / ears / tail / eyes 等 9 张）转为备用，仅用于后续补遮挡区域（眼下皮肤、耳后头皮、尾根）。
- 产出：prototypes/live2d-upgrade/master/{sliced/*.png, fishcat_v1.psd, composed_sliced.png, acceptance-v2.html}。
- PSD 由自研脚本生成（36MB 不入库），结构自检通过；GIMP 批处理在该机器不可用。
- 下一步：Cubism 5.3 导入 PSD，建立网格/变形器/参数，完成呼吸、眨眼、视线、尾巴四个最小动态。
