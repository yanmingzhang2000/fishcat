import { fetchLiveDashboardData } from './goatcounter-live.mjs';

(() => {
  'use strict';

  const DATA_URL = './analytics-data.json';
  const STALE_AFTER_MS = 3 * 60 * 60 * 1000;
  const CONFIG = window.FISHCAT_DASHBOARD_CONFIG || {};
  const LIVE_TOKEN = String(CONFIG.apiToken || '').trim();
  const LIVE_REFRESH_MS = Math.max(30000, Number(CONFIG.refreshMs) || 60000);
  const SNAPSHOT_REFRESH_MS = 5 * 60 * 1000;
  const RANGE_LABELS = {
    today: '今日',
    '7d': '最近 7 天',
    '30d': '最近 30 天',
  };
  const EVENT_ORDER = [
    'trial_start',
    'trial_complete_30s',
    'download_click',
    'download_complete',
    'download_failed',
    'copy_download_link',
    'page_error',
  ];
  const EVENT_LABELS = {
    trial_start: '开始试玩',
    trial_complete_30s: '完成 30 秒试玩',
    download_click: '点击下载',
    download_complete: '完整取回文件',
    download_failed: '下载失败',
    copy_download_link: '复制下载链接',
    page_error: '页面错误',
  };
  const SOURCE_LABELS = {
    direct: '直接访问',
    xiaohongshu: '小红书',
    wechat: '微信',
    douyin: '抖音',
    github: 'GitHub',
    google: 'Google',
    bing: 'Bing',
  };

  const state = {
    data: null,
    activeRange: 'today',
    refreshing: false,
  };

  const numberFormatter = new Intl.NumberFormat('zh-CN');
  const dateTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const byId = (id) => document.getElementById(id);

  function setText(id, value) {
    const element = byId(id);
    if (element) element.textContent = value;
  }

  function toCount(value) {
    const count = Number(value);
    return Number.isFinite(count) && count > 0 ? count : 0;
  }

  function formatCount(value) {
    return numberFormatter.format(toCount(value));
  }

  function getEventCount(range, eventName) {
    const direct = range?.events?.[eventName];
    if (direct !== undefined && Number.isFinite(Number(direct))) return toCount(direct);

    const breakdown = Array.isArray(range?.event_breakdown) ? range.event_breakdown : [];
    const row = breakdown.find((item) => item?.event === eventName);
    if (row && Number.isFinite(Number(row.count))) return toCount(row.count);

    return toCount(range?.funnel?.[eventName]);
  }

  function getFunnelCount(range, key) {
    const funnelValue = range?.funnel?.[key];
    if (funnelValue !== undefined && Number.isFinite(Number(funnelValue))) {
      return toCount(funnelValue);
    }
    return getEventCount(range, key);
  }

  function rate(numerator, denominator) {
    if (!(denominator > 0)) return null;
    return (Math.max(0, numerator) / denominator) * 100;
  }

  function formatRate(value) {
    return value === null ? '—' : `${value.toFixed(1)}%`;
  }

  function setBar(id, percent) {
    const bar = byId(id);
    if (!bar) return;
    const safePercent = percent === null ? 0 : Math.min(100, Math.max(0, percent));
    const visiblePercent = safePercent > 0 ? Math.max(1.5, safePercent) : 0;
    bar.style.width = `${visiblePercent}%`;
    bar.setAttribute('aria-hidden', 'true');
    if (bar.parentElement) {
      bar.parentElement.title = percent === null ? '暂无可计算数据' : `${percent.toFixed(1)}%`;
    }
  }

  function setAll(ids, value) {
    ids.forEach((id) => setText(id, value));
  }

  function resetContent() {
    setAll([
      'kpiPageviews',
      'kpiTrialStart',
      'kpiTrialComplete',
      'kpiDownloadClick',
      'kpiDownloadComplete',
      'kpiDownloadFailed',
      'funnelPageviews',
      'funnelTrialStart',
      'funnelTrialComplete',
      'funnelDownloadClick',
      'funnelDownloadComplete',
      'ratePageviews',
      'rateTrialStart',
      'rateTrialComplete',
      'rateDownloadClick',
      'rateDownloadComplete',
      'trialRate',
      'trialCompleteRate',
      'downloadClickRate',
      'downloadCompleteRate',
      'healthPageErrors',
      'healthCopyLinks',
    ], '—');


    ['barPageviews', 'barTrialStart', 'barTrialComplete', 'barDownloadClick', 'barDownloadComplete'].forEach((id) => {
      const bar = byId(id);
      if (bar) bar.style.width = '0%';
    });

    byId('eventRows')?.replaceChildren();
    byId('sourceRows')?.replaceChildren();
    byId('pageRows')?.replaceChildren();
    if (byId('sourceEmpty')) byId('sourceEmpty').hidden = false;
    if (byId('pageEmpty')) byId('pageEmpty').hidden = false;
  }

  function setSyncState(kind, status, time) {
    const dot = byId('syncDot');
    if (dot) {
      dot.classList.toggle('is-ready', kind === 'ready');
      dot.classList.toggle('is-error', kind === 'error');
    }
    setText('syncStatus', status);
    setText('syncTime', time);
  }

  function showNotice(title, message) {
    setText('noticeTitle', title);
    setText('noticeText', message);
    const notice = byId('dataNotice');
    if (notice) notice.hidden = false;
  }

  function hideNotice() {
    const notice = byId('dataNotice');
    if (notice) notice.hidden = true;
  }

  function formatGeneratedAt(value, prefix = '同步于') {
    if (!value) return '更新时间未知';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '更新时间未知';
    return `${prefix} ${dateTimeFormatter.format(date)}`;
  }

  function makeCell(text, className) {
    const cell = document.createElement('td');
    if (className) cell.className = className;
    cell.textContent = text;
    return cell;
  }

  function makeRow(cells) {
    const row = document.createElement('tr');
    cells.forEach((cell) => row.appendChild(cell));
    return row;
  }

  function renderEvents(range) {
    const body = byId('eventRows');
    if (!body) return;
    const rows = [];
    const known = new Set();

    for (const eventName of EVENT_ORDER) {
      known.add(eventName);
      rows.push({
        event: eventName,
        label: EVENT_LABELS[eventName] || eventName,
        count: getEventCount(range, eventName),
      });
    }

    if (Array.isArray(range?.event_breakdown)) {
      for (const item of range.event_breakdown) {
        const eventName = String(item?.event || '').trim();
        if (!eventName || known.has(eventName)) continue;
        known.add(eventName);
        rows.push({
          event: eventName,
          label: String(item?.label || EVENT_LABELS[eventName] || eventName),
          count: toCount(item?.count),
        });
      }
    }

    body.replaceChildren(...rows.map((item) => {
      const nameCell = document.createElement('td');
      const name = document.createElement('strong');
      name.textContent = item.label;
      name.title = item.event;
      nameCell.appendChild(name);
      return makeRow([nameCell, makeCell(formatCount(item.count), 'number')]);
    }));
  }

  function sourceLabel(source) {
    const raw = String(source || 'direct').trim();
    const normalized = raw.toLowerCase();
    return SOURCE_LABELS[normalized] || raw || '直接访问';
  }

  function renderSources(range) {
    const body = byId('sourceRows');
    const empty = byId('sourceEmpty');
    if (!body) return;
    const sources = Array.isArray(range?.sources)
      ? range.sources.filter((item) => item && String(item.source || '').trim())
      : [];

    body.replaceChildren(...sources.map((item) => {
      const sourceCell = document.createElement('td');
      const wrap = document.createElement('span');
      wrap.className = 'source-name';
      const dot = document.createElement('i');
      dot.className = 'source-dot';
      dot.setAttribute('aria-hidden', 'true');
      const label = document.createElement('strong');
      label.textContent = sourceLabel(item.source);
      label.title = String(item.source);
      wrap.append(dot, label);
      sourceCell.appendChild(wrap);
      return makeRow([sourceCell, makeCell(formatCount(item.count), 'number')]);
    }));

    if (empty) empty.hidden = sources.length > 0;
  }

  function renderPages(range) {
    const body = byId('pageRows');
    const empty = byId('pageEmpty');
    if (!body) return;
    const pages = Array.isArray(range?.top_pages) ? range.top_pages.slice(0, 8) : [];

    body.replaceChildren(...pages.map((item) => {
      const pathCell = document.createElement('td');
      const path = document.createElement('span');
      path.className = 'path-cell';
      path.textContent = String(item?.path || '/');
      path.title = String(item?.path || '/');
      pathCell.appendChild(path);

      const title = String(item?.title || '未记录标题');
      return makeRow([
        pathCell,
        makeCell(title),
        makeCell(formatCount(item?.count), 'number'),
      ]);
    }));

    if (empty) empty.hidden = pages.length > 0;
  }

  function renderRange(rangeKey) {
    state.activeRange = RANGE_LABELS[rangeKey] ? rangeKey : 'today';
    const buttons = document.querySelectorAll('.range-button[data-range]');
    buttons.forEach((button) => {
      const active = button.dataset.range === state.activeRange;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });

    if (!state.data?.ranges) {
      setText('rangeBadge', RANGE_LABELS[state.activeRange]);
      resetContent();
      return;
    }

    const range = state.data.ranges[state.activeRange];
    if (!range) {
      setText('rangeBadge', RANGE_LABELS[state.activeRange]);
      resetContent();
      showNotice('这个时间范围暂无数据', '请稍后刷新，或检查 GoatCounter 连接与统计同步状态。');
      return;
    }

    setText('rangeBadge', String(range.label || RANGE_LABELS[state.activeRange]));

    const pageviews = getFunnelCount(range, 'pageviews');
    const trialStart = getFunnelCount(range, 'trial_start');
    const trialComplete = getFunnelCount(range, 'trial_complete_30s');
    const downloadClick = getFunnelCount(range, 'download_click');
    const downloadComplete = getFunnelCount(range, 'download_complete');
    const downloadFailed = getEventCount(range, 'download_failed');
    const pageErrors = getEventCount(range, 'page_error');
    const copyLinks = getEventCount(range, 'copy_download_link');

    setText('kpiPageviews', formatCount(pageviews));
    setText('kpiTrialStart', formatCount(trialStart));
    setText('kpiTrialComplete', formatCount(trialComplete));
    setText('kpiDownloadClick', formatCount(downloadClick));
    setText('kpiDownloadComplete', formatCount(downloadComplete));
    setText('kpiDownloadFailed', formatCount(downloadFailed));

    setText('funnelPageviews', formatCount(pageviews));
    setText('funnelTrialStart', formatCount(trialStart));
    setText('funnelTrialComplete', formatCount(trialComplete));
    setText('funnelDownloadClick', formatCount(downloadClick));
    setText('funnelDownloadComplete', formatCount(downloadComplete));

    const pageviewsRate = pageviews > 0 ? 100 : null;
    const trialRate = rate(trialStart, pageviews);
    const trialCompleteRate = rate(trialComplete, trialStart);
    const downloadClickRate = rate(downloadClick, pageviews);
    const downloadCompleteRate = rate(downloadComplete, downloadClick);

    setText('ratePageviews', formatRate(pageviewsRate));
    setText('rateTrialStart', formatRate(trialRate));
    setText('rateTrialComplete', formatRate(trialCompleteRate));
    setText('rateDownloadClick', formatRate(downloadClickRate));
    setText('rateDownloadComplete', formatRate(downloadCompleteRate));

    setBar('barPageviews', pageviewsRate);
    setBar('barTrialStart', trialRate);
    setBar('barTrialComplete', rate(trialComplete, pageviews));
    setBar('barDownloadClick', downloadClickRate);
    setBar('barDownloadComplete', rate(downloadComplete, pageviews));

    setText('trialRate', formatRate(trialRate));
    setText('trialCompleteRate', formatRate(trialCompleteRate));
    setText('downloadClickRate', formatRate(downloadClickRate));
    setText('downloadCompleteRate', formatRate(downloadCompleteRate));
    setText('healthPageErrors', formatCount(pageErrors));
    setText('healthCopyLinks', formatCount(copyLinks));

    renderSources(range);
    renderEvents(range);
    renderPages(range);
  }

  function setWaiting(data) {
    state.data = null;
    resetContent();
    setSyncState('waiting', '等待首次同步', '正在等待数据');
    showNotice(
      '统计数据尚未连接',
      data?.message || '看板已部署，等待首次统计同步。配置实时 Token 或等待快照生成后会自动出现数据。',
    );
    const generated = data?.generated_at ? formatGeneratedAt(data.generated_at) : '';
    if (generated) setText('syncTime', generated);
  }

  function setLoadError(error) {
    state.data = null;
    resetContent();
    setSyncState('error', '数据读取失败', '请稍后刷新');
    showNotice(
      '暂时无法读取统计',
      '看板页面本身正常，但暂时没有拿到统计快照。请稍后刷新，或检查 GitHub Actions 的部署结果。',
    );
    console.warn('[FishCat Dashboard] Unable to load analytics snapshot:', error);
  }

  function isStale(generatedAt) {
    if (!generatedAt) return false;
    const timestamp = new Date(generatedAt).getTime();
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp > STALE_AFTER_MS;
  }

  async function loadSnapshot({ viaFallback = false, fallbackReason = '' } = {}) {
    try {
      const response = await fetch(DATA_URL, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      if (data?.status !== 'ready' || !data?.ranges) {
        setWaiting(data);
        return;
      }

      state.data = data;
      const stale = isStale(data.generated_at);

      if (viaFallback) {
        setSyncState('waiting', '显示离线快照', formatGeneratedAt(data.generated_at));
        showNotice(
          '实时读取失败，已切换到快照',
          `${fallbackReason ? `${fallbackReason}。` : ''}当前显示的是 ${formatGeneratedAt(data.generated_at).replace(/^同步于 /, '')} 的快照，页面会自动重试实时读取。`,
        );
      } else if (stale) {
        setSyncState('waiting', '数据可能已过期', formatGeneratedAt(data.generated_at));
        showNotice(
          '统计快照可能已过期',
          `最近一次快照为 ${formatGeneratedAt(data.generated_at).replace(/^同步于 /, '')}。GitHub Actions 可能延迟，当前数字仍可作为最近一次结果参考。`,
        );
      } else {
        setSyncState('ready', '数据已同步', formatGeneratedAt(data.generated_at));
        hideNotice();
      }

      renderRange(state.activeRange);
    } catch (error) {
      setLoadError(error);
    }
  }

  async function loadLive() {
    const data = await fetchLiveDashboardData({
      siteUrl: CONFIG.siteUrl,
      apiToken: LIVE_TOKEN,
    });
    state.data = data;
    setSyncState('ready', '实时同步', formatGeneratedAt(data.generated_at, '更新于'));
    hideNotice();
    renderRange(state.activeRange);
  }

  async function refreshLive() {
    if (state.refreshing || document.hidden) return;
    state.refreshing = true;
    try {
      await loadLive();
    } catch (error) {
      console.warn('[FishCat Dashboard] Live refresh failed:', error);
      if (state.data?.live) {
        setSyncState('waiting', '实时刷新失败', '保留上次实时数据');
      } else {
        await loadSnapshot({
          viaFallback: true,
          fallbackReason: `暂时无法从 GoatCounter 读取实时数据（${String(error?.message || error).slice(0, 120)}）`,
        });
      }
    } finally {
      state.refreshing = false;
    }
  }

  async function boot() {
    if (!LIVE_TOKEN) {
      await loadSnapshot();
      window.setInterval(loadSnapshot, SNAPSHOT_REFRESH_MS);
      return;
    }

    await refreshLive();
    window.setInterval(refreshLive, LIVE_REFRESH_MS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refreshLive();
    });
  }

  document.querySelectorAll('.range-button[data-range]').forEach((button, index, buttons) => {
    button.addEventListener('click', () => renderRange(button.dataset.range));
    button.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      const next = buttons[(index + direction + buttons.length) % buttons.length];
      next.focus();
      renderRange(next.dataset.range);
    });
  });

  resetContent();
  boot();
})();
