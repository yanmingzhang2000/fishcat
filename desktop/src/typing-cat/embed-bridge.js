/*
 * FishCat Typing Cat embed bridge.
 * This file only exposes a small allowlisted command surface to the fishcat
 * landing page. It never forwards text input, key labels, or mouse coordinates
 * to analytics.
 */
(function () {
  'use strict';

  if (window.parent === window) return;

  var api = null;
  var readySent = false;
  var models = { orange: true, black: true, gray: true, calico: true };
  var idleStates = { active: true, calm: true, drowsy: true, yawn: true, sleep: true, deep: true, waking: true };

  function post(payload) {
    window.parent.postMessage(payload, window.location.origin);
  }

  function findApi() {
    api = window.FishCatTyping || null;
    if (!api || readySent) return;
    readySent = true;
    post({ type: 'fishcat:ready', version: '0.3.2' });
  }

  function finite(value, fallback) {
    var number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, finite(value, min)));
  }

  function keyCode(value) {
    return typeof value === 'string' ? value.slice(0, 48) : '';
  }

  function applyCommand(data) {
    if (!api) return;
    var command = data && data.command;
    var value = data && data.value;

    if (command === 'set-model' && models[value]) {
      Promise.resolve(api.setModel(value)).then(function () {
        post({ type: 'fishcat:model-changed', model: value });
      }).catch(function () {
        post({ type: 'fishcat:model-error', model: value });
      });
      return;
    }

    if (command === 'set-christmas-hat') {
      api.setChristmasHat(Boolean(value));
      return;
    }

    if (command === 'set-key' && data.code) {
      api.setKey(keyCode(data.code), Boolean(data.pressed));
      return;
    }

    if (command === 'release-key' && data.code) {
      api.setKey(keyCode(data.code), false);
      return;
    }

    if (command === 'set-pointer') {
      api.setPointerNormalized(clamp(data.x, 0, 1), clamp(data.y, 0, 1));
      return;
    }

    if (command === 'set-mouse-button' && (data.button === 'left' || data.button === 'right')) {
      api.setMouseButton(data.button, Boolean(data.pressed));
      return;
    }

    if (command === 'notify-activity') {
      api.notifyActivity();
      return;
    }

    if (command === 'force-idle' && idleStates[value]) {
      api.forceIdleState(value);
      return;
    }

    if (command === 'set-active') {
      api.setActive(Boolean(value));
      return;
    }

    if (command === 'clear-input') {
      api.clearInput();
    }
  }

  window.addEventListener('message', function (event) {
    if (event.source !== window.parent) return;
    if (event.origin !== window.location.origin) return;
    if (!event.data || event.data.type !== 'fishcat:command') return;
    applyCommand(event.data);
  });

  findApi();
  var attempts = 0;
  var timer = window.setInterval(function () {
    attempts += 1;
    findApi();
    if (readySent || attempts > 200) window.clearInterval(timer);
  }, 50);
})();
