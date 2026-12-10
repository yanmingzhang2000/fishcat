/**
 * FishCat dashboard runtime config.
 *
 * apiToken: GoatCounter API token, used by the browser to read stats directly.
 *           Create it in GoatCounter -> user menu -> API. Select only the
 *           "Read statistics" permission and this site's access. The token is
 *           intentionally public, so it must never have write/export/site
 *           management permissions. Leave empty to use snapshots only.
 *
 * refreshMs: how often the page re-fetches live stats (default 60s).
 */
window.FISHCAT_DASHBOARD_CONFIG = {
  siteUrl: 'https://fishcat-moyumiao.goatcounter.com',
  apiToken: '1kuy2ud7mv1rqztfqrjedcvjl15d2uomje6o8f1zbpkanjyf7uh',
  refreshMs: 60000,
};
