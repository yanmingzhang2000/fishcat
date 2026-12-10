/**
 * Shared GoatCounter data layer.
 * Used by:
 *  - website/dashboard/dashboard.js (live browser dashboard)
 *  - scripts/build-goatcounter-dashboard.mjs (hourly snapshot build)
 */

export const DEFAULT_SITE_URL = 'https://fishcat-moyumiao.goatcounter.com';
export const SITE_TIME_ZONE = 'Asia/Shanghai';
export const SITE_UTC_OFFSET = '+08:00';

export const EVENT_LABELS = {
  trial_start: '开始试玩',
  trial_complete_30s: '完成 30 秒试玩',
  download_click: '点击下载',
  download_complete: '完整取回文件',
  download_failed: '下载失败',
  copy_download_link: '复制下载链接',
  page_error: '页面错误',
};

export const EVENT_NAMES = Object.keys(EVENT_LABELS).sort((a, b) => b.length - a.length);

export const RANGE_DEFINITIONS = [
  { key: 'today', label: '今日', days: 1 },
  { key: '7d', label: '最近 7 天', days: 7 },
  { key: '30d', label: '最近 30 天', days: 30 },
];

function localDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SITE_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

function shiftedLocalDate(daysAgo, now = new Date()) {
  const { year, month, day } = localDateParts(now);
  const shifted = new Date(Date.UTC(year, month - 1, day - daysAgo + 1));
  return shifted.toISOString().slice(0, 10);
}

export function rangeBounds(days, now = new Date()) {
  return {
    start: `${shiftedLocalDate(days, now)}T00:00:00${SITE_UTC_OFFSET}`,
    end: now.toISOString(),
  };
}

export function eventType(hit) {
  if (!hit || hit.event !== true || typeof hit.path !== 'string') return null;
  if (!hit.path.startsWith('fishcat-event-')) return null;
  return EVENT_NAMES.find(
    (name) => hit.path === `fishcat-event-${name}` || hit.path.startsWith(`fishcat-event-${name}-`),
  ) || 'unknown_event';
}

export function eventSource(pathValue) {
  const value = String(pathValue || '');
  const marker = '-src-';
  const start = value.indexOf(marker);
  if (start === -1) return 'direct';

  const rest = value.slice(start + marker.length);
  const stopMarkers = ['-med-', '-cmp-', '-cnt-']
    .map((item) => rest.indexOf(item))
    .filter((index) => index >= 0);
  const end = stopMarkers.length > 0 ? Math.min(...stopMarkers) : rest.length;
  return rest.slice(0, end) || 'direct';
}

export function isDashboardPath(pathValue) {
  return /(?:^|\/)dashboard(?:\/|$)/i.test(String(pathValue || ''));
}

export function summarizeHits(hits) {
  const events = Object.fromEntries(EVENT_NAMES.map((name) => [name, 0]));
  const sources = new Map();
  const topPages = [];
  let pageviews = 0;

  for (const hit of hits) {
    const count = Number(hit?.count) || 0;
    const type = eventType(hit);
    if (type) {
      if (type !== 'unknown_event') events[type] += count;
      const source = eventSource(hit.path);
      sources.set(source, (sources.get(source) || 0) + count);
      continue;
    }
    if (isDashboardPath(hit?.path)) continue;
    pageviews += count;
    topPages.push({
      path: String(hit.path || ''),
      title: String(hit.title || ''),
      count,
    });
  }

  topPages.sort((a, b) => b.count - a.count || a.path.localeCompare(b.path));

  const total =
    pageviews +
    events.trial_start +
    events.trial_complete_30s +
    events.download_click +
    events.download_complete +
    events.download_failed +
    events.copy_download_link +
    events.page_error;

  return {
    pageviews,
    total,
    events,
    funnel: {
      pageviews,
      trial_start: events.trial_start,
      trial_complete_30s: events.trial_complete_30s,
      download_click: events.download_click,
      download_complete: events.download_complete,
    },
    event_breakdown: EVENT_NAMES.map((name) => ({
      event: name,
      label: EVENT_LABELS[name],
      count: events[name],
    })),
    sources: [...sources.entries()]
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count || a.source.localeCompare(b.source)),
    top_pages: topPages.slice(0, 8),
  };
}

export function normalizeSiteUrl(value) {
  return String(value || DEFAULT_SITE_URL).replace(/\/+$/, '');
}

async function fetchPage(siteUrl, token, start, end, excludedPathIds = []) {
  const params = new URLSearchParams({
    start,
    end,
    limit: '100',
    group: 'day',
  });
  if (excludedPathIds.length > 0) {
    params.set('exclude_paths', excludedPathIds.join(','));
  }

  const response = await fetch(`${siteUrl}/api/v0/stats/hits?${params}`, {
    headers: {
      accept: 'application/json',
      authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GoatCounter API ${response.status}: ${body.slice(0, 300)}`);
  }
  return response.json();
}

export async function fetchRange(siteUrl, token, start, end) {
  const hits = [];
  const excludedPathIds = [];

  for (let page = 0; page < 20; page++) {
    const result = await fetchPage(siteUrl, token, start, end, excludedPathIds);
    const batch = Array.isArray(result.hits) ? result.hits : [];
    hits.push(...batch);
    if (!result.more || batch.length === 0) return hits;

    for (const hit of batch) {
      const id = Number(hit.path_id);
      if (Number.isFinite(id) && !excludedPathIds.includes(String(id))) {
        excludedPathIds.push(String(id));
      }
    }
    if (excludedPathIds.length === 0) return hits;
  }

  throw new Error('GoatCounter API returned too many result pages');
}

export async function fetchLiveDashboardData({
  siteUrl = DEFAULT_SITE_URL,
  apiToken,
  now = new Date(),
} = {}) {
  if (!apiToken) throw new Error('GoatCounter API token is required');
  const normalizedSiteUrl = normalizeSiteUrl(siteUrl);
  const ranges = {};

  for (const definition of RANGE_DEFINITIONS) {
    const bounds = rangeBounds(definition.days, now);
    const hits = await fetchRange(normalizedSiteUrl, apiToken, bounds.start, bounds.end);
    ranges[definition.key] = {
      label: definition.label,
      start: bounds.start,
      end: bounds.end,
      ...summarizeHits(hits),
    };
  }

  return {
    schema_version: 1,
    status: 'ready',
    source: 'GoatCounter',
    site_url: normalizedSiteUrl,
    timezone: SITE_TIME_ZONE,
    generated_at: now.toISOString(),
    live: true,
    ranges,
    notes: {
      pageviews: '页面访问次数，由 GoatCounter 记录。',
      download_click: '下载入口点击次数，不等于完成下载。',
      download_complete: '浏览器完整取回文件并触发保存，不等于用户已运行程序。',
      attribution: '来源分布基于埋点事件路径中的 src 维度。',
    },
  };
}
