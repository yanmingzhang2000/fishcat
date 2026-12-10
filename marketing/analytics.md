# FishCat P0 埋点与回传

## 当前状态

- 前端 P0 事件已经接入：`website/analytics.js` + `website/index.html`。
- 所有事件会立即写入 `window.dataLayer`，便于本地 QA 和未来接 GTM。
- GoatCounter 回传已经启用，生产页面会把普通访问和 P0 自定义事件发送到 `fishcat-moyumiao.goatcounter.com`。
- 中文运营看板位于 `website/dashboard/`，线上地址为 <https://yanmingzhang2000.github.io/fishcat/dashboard/>。
- P0 不创建 Cookie、不采集输入内容、不生成跨设备用户 ID。

## GoatCounter 回传与中文运营看板

前端配置位于 `website/index.html`：

```html
<meta name="fishcat-analytics-provider" content="goatcounter">
<meta name="fishcat-goatcounter-url" content="https://fishcat-moyumiao.goatcounter.com/count">
<meta name="fishcat-goatcounter-script" content="./goatcounter-count.js">
```

### 实时看板与两处 Token

看板优先采用**实时模式**：浏览器直接调用 GoatCounter API，每 60 秒刷新一次，不再依赖定时部署。相关配置：

- `website/dashboard/dashboard-config.js` 中的 `apiToken`：在 GoatCounter 用户菜单 → API → Add new API Token 中创建。Permissions 只勾选 `Read statistics`，Sites 只选择 `fishcat-moyumiao.goatcounter.com`。该 Token 会随网页公开，因此绝不能授予 Record pageviews、Export 或站点管理权限。
- GitHub Actions Secret `GOATCOUNTER_API_TOKEN`：仅供小时快照构建脚本 `scripts/build-goatcounter-dashboard.mjs` 使用，作为实时接口不可用时的兜底。

两份 Token 可以使用同一个只读 Token，也可以分别创建。**不要把具备写权限的 Token 放进 `dashboard-config.js`。**

### 看板数据与刷新

- 实时模式：页面直接请求 GoatCounter `/api/v0/stats/hits`（GoatCounter 接口已允许跨域访问），默认每 60 秒刷新；单次刷新失败会保留上次实时数据并自动重试。
- 兜底快照：`.github/workflows/deploy.yml` 每小时构建 `website/dashboard/analytics-data.json`；实时接口不可用时，看板自动回退到最近快照并明确标注“显示离线快照”。
- 未填写 `apiToken` 时，看板仅使用小时快照模式。
- 时间范围：今日、最近 7 天、最近 30 天
- 时区：`Asia/Shanghai`
- 页面公开可访问，但已设置 `noindex,nofollow`，不会主动进入搜索引擎索引
- 仅兜底快照超过 3 小时未更新时，看板会显示“数据可能已过期”

GoatCounter 的普通页面访问由 `count.js` 自动记录；自定义事件通过 `goatcounter.count({ event: true })` 回传。GoatCounter 要求事件名不能以 `/` 开头，且自定义事件没有任意字段，因此事件名会同时编码 CTA、结果和来源上下文。事件名示例：

```text
fishcat-event-trial_start-src-xiaohongshu-med-social-cmp-p0_analytics
fishcat-event-trial_complete_30s-30-src-xiaohongshu-med-social-cmp-p0_analytics
fishcat-event-download_click-hero-file-src-xiaohongshu-med-social-cmp-p0_analytics
fishcat-event-download_complete-hero-file-src-xiaohongshu-med-social-cmp-p0_analytics
fishcat-event-copy_download_link-hero-success-src-xiaohongshu-med-social-cmp-p0_analytics-cnt-mobile_copy
```

其中 `src`、`med`、`cmp`、`cnt` 分别对应 `entry_source`、`utm_medium`、`utm_campaign`、`utm_content`。没有的维度会省略，最长保留 48 个字符。这样即使后台不能给自定义事件附加任意字段，导出原始事件名后仍能追到来源、活动和 CTA。GoatCounter 自己也会从页面 URL 识别 `utm_campaign`、`utm_source` 等标准活动参数。

## P0 事件字典

| 事件 | 触发时机 | 专属字段 | 用途 |
|---|---|---|---|
| `page_view` | 页面脚本加载完成 | 无 | 访问量、来源和版本分布 |
| `trial_start` | 点击“先玩 30 秒” | 无 | 评估试玩吸引力 |
| `trial_complete_30s` | 试玩倒计时到 0 | `duration_seconds` | 试玩完成率 |
| `download_click` | 点击三个下载入口之一 | `cta_position`、`download_mode` | 判断哪个 CTA 有效 |
| `download_complete` | 浏览器已完整取回文件并触发保存 | `cta_position`、`download_mode`、`file_bytes` | 下载完成率与文件体积校验 |
| `download_failed` | 预取下载失败并启动浏览器直连回退 | `cta_position`、`download_mode`、`error_code`、`fallback_started` | 发现下载失败与网络问题 |
| `copy_download_link` | 手机端复制下载链接结束 | `cta_position`、`copy_result` | 手机到电脑的跨端转化 |
| `page_error` | 未捕获脚本错误、Promise 错误或资源错误 | `error_type`、`error_source`、`error_line` | 页面稳定性 |

### 公共字段

每个事件都带有以下上下文：

- `schema_version`
- `build`
- `app_version`
- `file_version`
- `page_path`
- `page_title`
- `device_class`：`desktop` 或 `mobile`，按 640px 视口划分
- `environment`：`local` 或 `production`
- `entry_source`、`referrer_host`、`referrer_type`
- `utm_source`、`utm_medium`、`utm_campaign`、`utm_content`、`utm_term`

`entry_source` 优先使用 `utm_source`；没有 UTM 时使用外部来源域名；两者都没有时为 `direct`。事件不记录完整 Referrer URL。手机端复制下载链接时会保留当前 UTM，并在 `utm_content` 追加 `mobile_copy`，确保电脑端打开后仍可追溯来源。

### 下载位置

- `hero`：首屏主按钮
- `trial`：试玩中的下载按钮
- `dialog`：下载与安全说明弹窗

## 核心漏斗

```text
访问 page_view
  → 试玩 trial_start
  → 完成 30 秒 trial_complete_30s
  → 点击下载 download_click
  → 文件完整取回 download_complete
```

建议先看四个比率：

1. 试玩率 = `trial_start / page_view`
2. 试玩完成率 = `trial_complete_30s / trial_start`
3. 下载点击率 = `download_click / page_view`
4. 下载完成率 = `download_complete / download_click`

手机端另看：

- 复制率 = `copy_download_link / download_click`，限定 `download_mode=copy`
- 复制结果分布 = `copy_result` 的 `success`、`fallback_success`、`failed`
- 来源对比 = 按 `utm_source` 拆分上述比率

## 口径与限制

- `download_click` 只是意图，不能当作下载人数。
- `download_complete` 表示浏览器已拿到完整文件并触发保存，**不等于用户已运行程序**。桌面应用没有联网业务请求，因此无法确认首次启动、安装或留存。
- 预取下载会先把 EXE 完整取到浏览器，再触发保存；若失败，会记录 `download_failed` 并使用浏览器原生下载回退。回退后是否成功无法精确回传。
- 手机端设计为复制链接，不直接下载 EXE，因此手机只应看 `copy_download_link`，不能把点击算成 Windows 下载。
- 同一用户刷新页面会再次产生 `page_view`；事件目前按发生次数统计，不做跨会话去重。
- `page_error` 做页面内同签名去重，每页最多上报 10 种错误；不采集用户输入或错误文本。
- 广告拦截、隐私模式、断网和无脚本环境会造成不同程度少计。
- GoatCounter 后台及托管服务本身可能处理常规访问元数据；上线前应以其隐私政策为准，并由项目方定期导出原始数据留档。

## 隐私边界

允许采集：事件名、版本、页面路径、设备类别、来源参数、CTA 位置、下载结果和错误位置。

禁止采集：按键值、输入内容、鼠标内容、剪贴板内容、完整 Referrer、自由文本错误消息、姓名、邮箱、账号或任何跨站身份标识。

## 本地验证

先启动静态站点：

```powershell
python -m http.server 8080 --directory website
```

再运行：

```powershell
node qa/audits/p0-analytics-audit.cjs
node qa/audits/p0-audit.cjs
```

第一项验证埋点事件、下载成功/失败、手机复制和页面错误；第二项验证现有落地页布局与交互没有回归。

## 发布后检查

1. 配好 `GOATCOUNTER_API_TOKEN` 后，手动运行一次 `Deploy FishCat Web`，确认看板从“等待首次同步”变为“数据已同步”。
2. 用带 UTM 的测试链接访问一次生产页。
3. 后台和中文看板分别确认出现一次页面访问和对应的自定义事件。
4. 分别点击首屏、试玩、弹窗下载入口，确认 `cta_position` 可区分。
5. 桌面端确认 `download_click` 与 `download_complete` 成对出现。
6. 手机端确认出现 `copy_download_link`，且没有误记 Windows 下载完成。
7. 上线 24 小时后导出一次数据，记录来源、试玩率、下载完成率和错误数作为基线。
