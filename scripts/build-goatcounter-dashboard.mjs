#!/usr/bin/env node

import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  DEFAULT_SITE_URL,
  SITE_TIME_ZONE,
  RANGE_DEFINITIONS,
  rangeBounds,
  eventType,
  eventSource,
  summarizeHits,
  normalizeSiteUrl,
  fetchRange,
} from '../website/dashboard/goatcounter-live.mjs';

export { eventType, eventSource, summarizeHits };

const OUTPUT_PATH = fileURLToPath(
  new URL('../website/dashboard/analytics-data.json', import.meta.url),
);

export async function buildDashboardData({
  token,
  siteUrl = DEFAULT_SITE_URL,
  now = new Date(),
} = {}) {
  if (!token) throw new Error('GOATCOUNTER_API_TOKEN is required');
  const normalizedSiteUrl = normalizeSiteUrl(siteUrl);
  const ranges = {};

  for (const definition of RANGE_DEFINITIONS) {
    const bounds = rangeBounds(definition.days, now);
    const hits = await fetchRange(normalizedSiteUrl, token, bounds.start, bounds.end);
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
    ranges,
    notes: {
      pageviews: '页面访问次数，由 GoatCounter 记录。',
      download_click: '下载入口点击次数，不等于完成下载。',
      download_complete: '浏览器完整取回文件并触发保存，不等于用户已运行程序。',
      attribution: '来源分布基于埋点事件路径中的 src 维度。',
    },
  };
}

async function main() {
  const token = process.env.GOATCOUNTER_API_TOKEN;
  if (!token) {
    throw new Error('Missing GOATCOUNTER_API_TOKEN repository secret');
  }

  const data = await buildDashboardData({
    token,
    siteUrl: process.env.GOATCOUNTER_SITE_URL || DEFAULT_SITE_URL,
  });
  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  process.stdout.write(`Dashboard data written to ${OUTPUT_PATH}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  });
}
