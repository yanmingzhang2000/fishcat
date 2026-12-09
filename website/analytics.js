/*
 * FishCat P0 analytics.
 *
 * All business events pass through this file. Events are immediately written
 * to window.dataLayer for local QA and future GTM use. When a GoatCounter
 * endpoint is configured, allowlisted custom events are also sent there.
 *
 * Privacy boundary: no input contents, key values, mouse contents, full
 * referrer URL, or free-form text is collected.
 */
(function () {
  'use strict';

  if (window.FishCatAnalytics) return;

  var script = document.currentScript;
  var MAX_VALUE_LENGTH = 120;

  var EVENT_FIELDS = {
    page_view: [],
    trial_start: [],
    trial_complete_30s: ['duration_seconds'],
    download_click: ['cta_position', 'download_mode'],
    download_complete: ['cta_position', 'download_mode', 'file_bytes'],
    download_failed: ['cta_position', 'download_mode', 'error_code', 'fallback_started'],
    copy_download_link: ['cta_position', 'copy_result'],
    page_error: ['error_type', 'error_source', 'error_line']
  };

  var GOAT_EVENT_SEGMENTS = {
    trial_start: [],
    trial_complete_30s: ['duration_seconds'],
    download_click: ['cta_position', 'download_mode'],
    download_complete: ['cta_position', 'download_mode'],
    download_failed: ['cta_position', 'error_code'],
    copy_download_link: ['cta_position', 'copy_result'],
    page_error: ['error_type', 'error_source']
  };

  function meta(name) {
    var el = document.querySelector('meta[name="' + name + '"]');
    return el ? String(el.getAttribute('content') || '').trim() : '';
  }

  function data(name) {
    return script && script.dataset ? String(script.dataset[name] || '').trim() : '';
  }

  var config = {
    provider: data('provider') || meta('fishcat-analytics-provider'),
    goatcounterUrl: data('goatcounterUrl') || meta('fishcat-goatcounter-url'),
    goatcounterScript: data('goatcounterScript') || meta('fishcat-goatcounter-script') || 'https://gc.zgo.at/count.js',
    build: data('build') || meta('fishcat-build') || 'unknown',
    appVersion: data('appVersion') || meta('fishcat-app-version') || 'unknown',
    fileVersion: data('fileVersion') || meta('fishcat-file-version') || 'unknown'
  };

  var query = new URLSearchParams(location.search);
  var referrerHost = '';
  try {
    referrerHost = document.referrer ? new URL(document.referrer).hostname : '';
  } catch (error) {}

  function cleanValue(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    if (typeof value === 'boolean') return value;
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .trim()
      .slice(0, MAX_VALUE_LENGTH);
  }

  function safeUtm(name) {
    return cleanValue(query.get(name) || '');
  }

  var referrerType = !referrerHost ? 'direct' : (referrerHost === location.hostname ? 'internal' : 'external');
  var entrySource = safeUtm('utm_source') || referrerHost || 'direct';
  var base = {
    schema_version: 1,
    build: cleanValue(config.build),
    app_version: cleanValue(config.appVersion),
    file_version: cleanValue(config.fileVersion),
    page_path: cleanValue(location.pathname),
    page_title: cleanValue(document.title),
    device_class: matchMedia('(max-width: 640px)').matches ? 'mobile' : 'desktop',
    environment: /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? 'local' : 'production',
    entry_source: entrySource,
    referrer_host: cleanValue(referrerHost),
    referrer_type: referrerType,
    utm_source: safeUtm('utm_source'),
    utm_medium: safeUtm('utm_medium'),
    utm_campaign: safeUtm('utm_campaign'),
    utm_content: safeUtm('utm_content'),
    utm_term: safeUtm('utm_term')
  };

  window.dataLayer = window.dataLayer || [];
  var providerReady = false;
  var providerQueued = [];

  function allowedProperties(name, properties) {
    var result = {};
    var allowed = EVENT_FIELDS[name] || [];
    if (!properties || typeof properties !== 'object') return result;
    for (var i = 0; i < allowed.length; i++) {
      var key = allowed[i];
      if (Object.prototype.hasOwnProperty.call(properties, key)) {
        result[key] = cleanValue(properties[key]);
      }
    }
    return result;
  }

  function payloadFor(name, properties) {
    return Object.assign({ event: name }, base, allowedProperties(name, properties));
  }

  function pathSegment(value, maxLength) {
    return String(cleanValue(value))
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, maxLength || 48);
  }

  function eventPath(payload) {
    // GoatCounter uses path as the event name and rejects names starting with "/".
    // Custom events have no arbitrary dimensions, so source and campaign are
    // encoded in the event name to keep every click traceable after export.
    var segments = ['fishcat-event', pathSegment(payload.event, 48)];
    var fields = GOAT_EVENT_SEGMENTS[payload.event] || [];
    for (var i = 0; i < fields.length; i++) {
      var value = pathSegment(payload[fields[i]], 48);
      if (value) segments.push(value);
    }
    var dimensions = [
      ['src', payload.entry_source || 'direct'],
      ['med', payload.utm_medium],
      ['cmp', payload.utm_campaign],
      ['cnt', payload.utm_content]
    ];
    for (var j = 0; j < dimensions.length; j++) {
      var dimension = pathSegment(dimensions[j][1], 48);
      if (dimension) segments.push(dimensions[j][0], dimension);
    }
    return segments.join('-');
  }

  function sendToGoatCounter(payload) {
    if (payload.event === 'page_view') return; // count.js sends the page view itself
    if (!providerReady || !window.goatcounter || typeof window.goatcounter.count !== 'function') {
      providerQueued.push(payload);
      return;
    }
    window.goatcounter.count({
      path: eventPath(payload),
      title: 'FishCat ' + payload.event,
      event: true
    });
  }

  function flushProviderQueue() {
    if (!providerReady || !window.goatcounter || typeof window.goatcounter.count !== 'function') return;
    var queued = providerQueued.splice(0);
    for (var i = 0; i < queued.length; i++) sendToGoatCounter(queued[i]);
  }

  function loadProvider() {
    if (config.provider !== 'goatcounter' || !config.goatcounterUrl) return;
    window.goatcounter = window.goatcounter || {};
    window.goatcounter.allow_local = base.environment === 'local';
    var el = document.createElement('script');
    el.async = true;
    el.src = config.goatcounterScript;
    el.setAttribute('data-goatcounter', config.goatcounterUrl);
    el.onload = function () {
      providerReady = true;
      flushProviderQueue();
    };
    document.head.appendChild(el);
  }

  function track(name, properties) {
    if (!Object.prototype.hasOwnProperty.call(EVENT_FIELDS, name)) return false;
    var payload = payloadFor(name, properties);
    window.dataLayer.push(payload);
    if (config.provider === 'goatcounter') sendToGoatCounter(payload);
    return true;
  }

  window.FishCatAnalytics = {
    track: track,
    snapshot: function () { return window.dataLayer.slice(); },
    getConfig: function () {
      return {
        provider: config.provider || 'none',
        build: config.build,
        appVersion: config.appVersion,
        fileVersion: config.fileVersion,
        providerReady: providerReady
      };
    }
  };

  var errorKeys = Object.create(null);
  var errorCount = 0;
  function sourceName(value) {
    if (!value) return '';
    try {
      var path = new URL(value, location.href).pathname;
      return cleanValue(path.split('/').pop() || path);
    } catch (error) {
      return cleanValue(String(value).split(/[?#]/)[0].split('/').pop() || '');
    }
  }
  function reportError(type, source, line) {
    var key = type + '|' + source + '|' + line;
    if (errorKeys[key] || errorCount >= 10) return;
    errorKeys[key] = true;
    errorCount++;
    track('page_error', { error_type: type, error_source: source, error_line: line });
  }
  addEventListener('error', function (event) {
    if (event && event.message) {
      reportError('uncaught', sourceName(event.filename), Number(event.lineno) || 0);
      return;
    }
    var target = event && event.target;
    if (target && target !== window) {
      var asset = target.currentSrc || target.src || target.href || '';
      if (asset) reportError('resource', sourceName(asset), 0);
    }
  }, true);
  addEventListener('unhandledrejection', function (event) {
    var reason = event && event.reason;
    reportError('unhandled_rejection', reason && reason.name ? reason.name : 'unknown', 0);
  });

  track('page_view');
  loadProvider();
})();