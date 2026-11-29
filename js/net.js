/* 关系棱镜 · 网络状态与离线支持
 *
 * 职责：
 *   1）注册 sw.js，让站点在断网或网络很慢时还能打开；
 *   2）把当前网络状态用一句大白话告诉用户，不弹窗、不打断操作；
 *   3）给 assurance.html 提供自查接口 window.RPNet。
 *
 * 这里没有任何统计、没有任何上传：只读本机 navigator.onLine 与本地缓存。
 */
(function () {
  'use strict';

  var supported = ('serviceWorker' in navigator) && (
    location.protocol === 'https:' ||
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1' ||
    location.hostname === '[::1]'
  );

  var banner = null;
  var timers = [];

  function killTimers() {
    timers.forEach(function (t) { window.clearTimeout(t); });
    timers = [];
  }

  function show(text, tone, autoHide) {
    if (!banner) {
      banner = document.createElement('div');
      banner.className = 'rp-net-banner';
      banner.setAttribute('role', 'status');
      banner.setAttribute('aria-live', 'polite');
      document.body.appendChild(banner);
    }
    banner.textContent = text;
    banner.classList.remove('is-online', 'is-offline', 'is-slow', 'is-fading');
    banner.classList.add('is-' + tone);
    killTimers();
    if (autoHide) {
      timers.push(window.setTimeout(function () {
        if (banner) banner.classList.add('is-fading');
      }, 4200));
      timers.push(window.setTimeout(function () {
        if (banner) { banner.remove(); banner = null; }
      }, 4900));
    }
  }

  function clear() {
    if (banner) { banner.remove(); banner = null; }
    killTimers();
  }

  /* sw.js 在断网或慢网时会给 HTML 打一个 meta 标记，值分别是 offline / slow */
  function servedFrom() {
    var m = document.querySelector('meta[name="data-rp-offline"]');
    return m ? (m.getAttribute('content') || 'offline') : '';
  }

  function offlineCopy() { return servedFrom() === 'offline'; }
  function slowCopy() { return servedFrom() === 'slow'; }

  function describe() {
    if (slowCopy()) {
      show('网络有点慢 · 先给你看存好的版本，新版会自动换上', 'slow', false);
      return;
    }
    if (offlineCopy()) {
      show('现在没网 · 这是之前存好的版本，你的测试结果都还在', 'offline', false);
      return;
    }
    if (!navigator.onLine) {
      show('没网了 · 页面和结果都存在本机，可以继续用', 'offline', false);
      return;
    }
    clear();
  }

  var lastWasOffline = offlineCopy();

  window.addEventListener('offline', function () {
    lastWasOffline = true;
    show('没网了 · 页面和结果都存在本机，可以继续用', 'offline', false);
  });

  window.addEventListener('online', function () {
    if (lastWasOffline) {
      show('网络回来了 · 已自动换成最新版本', 'online', true);
      lastWasOffline = false;
      return;
    }
    describe();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', describe, { once: true });
  } else {
    describe();
  }

  /* ---------------------------------------------------------------- 注册 SW */

  function register() {
    if (!supported) return;
    var swUrl = (location.protocol + '//' + location.host +
      location.pathname.replace(/[^/]*$/, '') + 'sw.js');
    navigator.serviceWorker.register(swUrl, { scope: './' }).then(function () {
      return navigator.serviceWorker.ready;
    }).then(function () {
      state.ready = true;
    }).catch(function (error) {
      state.registerError = String(error && error.message || error);
    });
    if (navigator.serviceWorker.addEventListener) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }
  }

  var state = {
    supported: supported,
    ready: false,
    cache: '',
    registerError: '',
    online: navigator.onLine
  };

  /* 页面里直接读 CacheStorage 在部分环境会卡住，统计一律交给 SW 算，再回消息给页面 */
  var pending = {};

  function onSwMessage(event) {
    var data = event.data || {};
    if (data.type === 'rp-ready') {
      state.ready = true;
      state.cache = data.cache || '';
      return;
    }
    if (data.type === 'rp-size' && pending[data.id]) {
      pending[data.id](data.info || { ok: false, error: 'no-info' });
      delete pending[data.id];
    }
  }

  function ask(type, ms) {
    return new Promise(function (resolve, reject) {
      var ctrl = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!ctrl) { reject(new Error('离线模块还没接管这个页面，刷新一次即可')); return; }
      var id = type + '-' + Date.now() + '-' + Math.round(Math.random() * 1000000);
      var timer = window.setTimeout(function () {
        if (pending[id]) { delete pending[id]; reject(new Error('统计超时，请刷新后重试')); }
      }, ms || 9000);
      pending[id] = function (info) { window.clearTimeout(timer); resolve(info); };
      ctrl.postMessage({ type: type, id: id });
    });
  }

  window.RPNet = {
    info: function () {
      state.online = navigator.onLine;
      return {
        supported: state.supported,
        ready: state.ready,
        cache: state.cache,
        registerError: state.registerError,
        online: state.online,
        offlineCopy: offlineCopy(),
        servedFrom: servedFrom(),
        slowCopy: slowCopy(),
        protocol: location.protocol,
        hostname: location.hostname
      };
    },
    caches: function () {
      return ask('rp-size').then(function (info) { return (info && info.keys) || []; });
    },
    size: function () {
      return ask('rp-size');
    },
    clearCache: function () {
      return ask('rp-clear').then(function (info) { return (info && info.deleted) || []; });
    },
    /* 离线可读的统计快照：由 SW 在安装和统计时写入缓存 */
    stats: function () {
      return fetch('rp-stats.json', { cache: 'default' }).then(function (r) {
        return r.ok ? r.json() : { ok: false, error: 'stats-http-' + r.status };
      }).catch(function (error) {
        return { ok: false, error: String(error && error.message || error) };
      });
    },
    unregister: function () {
      if (!navigator.serviceWorker) return Promise.resolve(false);
      return navigator.serviceWorker.getRegistrations().then(function (list) {
        return Promise.all(list.map(function (r) { return r.unregister(); })).then(function () { return true; });
      });
    }
  };

  /* 页面完全加载后再注册，避免和首屏抢带宽 */
  if (document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register, { once: true });
  }
})();
