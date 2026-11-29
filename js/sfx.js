(function () {
  'use strict';

  /* 交互音效包：Web Audio 现场合成，无音频文件
     - tap 选项点击 / flip 切题气声 / milestone 进度里程碑
     - reveal 结果揭晓琶音 / save 分享卡快门 / success 成功两音 / notice 轻提示
     默认轻音量开启，左下角可一键静音并记住偏好 */
  var KEY = 'love:sound';
  var enabled = true;
  try { enabled = localStorage.getItem(KEY) !== '0'; } catch (error) { enabled = true; }

  var ctx = null;
  function ensureCtx() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (error) { ctx = null; }
    return ctx;
  }

  function tone(freq, start, dur, opts) {
    opts = opts || {};
    var c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') { try { c.resume(); } catch (error) { /* 忽略 */ } }
    var t0 = c.currentTime + start;
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t0 + dur);
    var vol = opts.vol || 0.03;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  /* 短促气声（翻页 / 快门用） */
  function noiseBurst(dur, freq, vol) {
    var c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') { try { c.resume(); } catch (error) { /* 忽略 */ } }
    var len = Math.max(1, Math.floor(c.sampleRate * dur));
    var buffer = c.createBuffer(1, len, c.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource();
    src.buffer = buffer;
    var filter = c.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = freq;
    var gain = c.createGain();
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  var sounds = {
    tap: function () { tone(820, 0, 0.085, { type: 'sine', vol: 0.03, to: 620 }); },
    flip: function () { noiseBurst(0.13, 1800, 0.012); },
    milestone: function () {
      tone(523, 0, 0.11, { vol: 0.026 });
      tone(659, 0.07, 0.11, { vol: 0.026 });
      tone(784, 0.14, 0.16, { vol: 0.028 });
    },
    reveal: function () {
      tone(523, 0, 0.18, { vol: 0.038 });
      tone(659, 0.09, 0.18, { vol: 0.038 });
      tone(784, 0.18, 0.2, { vol: 0.04 });
      tone(1047, 0.3, 0.4, { vol: 0.035 });
    },
    save: function () {
      noiseBurst(0.05, 3000, 0.028);
      tone(1568, 0.035, 0.09, { vol: 0.028 });
    },
    success: function () {
      tone(659, 0, 0.1, { vol: 0.035 });
      tone(988, 0.08, 0.16, { vol: 0.03 });
    },
    notice: function () { tone(523, 0, 0.09, { type: 'triangle', vol: 0.02 }); }
  };

  var lastTap = 0;
  function play(name) {
    if (!enabled) return;
    if (name === 'tap') {
      var now = Date.now();
      if (now - lastTap < 40) return;
      lastTap = now;
    }
    var fn = sounds[name];
    if (fn) fn();
  }

  /* 全局轻点音 + 选项轻震动 */
  var TAP_SELECTOR = 'button, a, select, [role="button"]';
  document.addEventListener('pointerdown', function (event) {
    var el = event.target && event.target.closest ? event.target.closest(TAP_SELECTOR) : null;
    if (!el || el.id === 'sfx-toggle') return;
    play('tap');
    if (el.matches && el.matches('.option, .likert-btn') && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(8); } catch (error) { /* 忽略 */ }
    }
  }, true);

  /* 答题页：切题气声 + 进度里程碑（25% / 50% / 75%） */
  (function quizHooks() {
    var qNode = document.getElementById('question-text');
    var progressNode = document.getElementById('progress-text');
    if (!qNode) return;

    var milestones = { 25: false, 50: false, 75: false };
    function currentPct() {
      var m = progressNode ? /第\s*(\d+)\s*\/\s*(\d+)/.exec(progressNode.textContent || '') : null;
      if (!m) return null;
      var total = parseInt(m[2], 10);
      if (!total) return null;
      return Math.round(parseInt(m[1], 10) / total * 100);
    }
    var startPct = currentPct();
    if (startPct !== null) {
      [25, 50, 75].forEach(function (k) {
        if (startPct >= k) milestones[k] = true;
      });
    }

    var lastText = qNode.textContent;
    var observer = new MutationObserver(function () {
      var text = qNode.textContent;
      if (!text || text === lastText) return;
      lastText = text;
      play('flip');
      var pct = currentPct();
      if (pct === null) return;
      [25, 50, 75].forEach(function (k) {
        if (!milestones[k] && pct >= k) {
          milestones[k] = true;
          setTimeout(function () { play('milestone'); }, 280);
        }
      });
    });
    observer.observe(qNode, { childList: true, characterData: true, subtree: true });
  })();

  /* 报告页：结果揭晓琶音（与入场动效对齐；无交互历史时等第一次点击） */
  if (/report\.html$/.test(location.pathname)) {
    var revealed = false;
    function revealOnce() {
      if (revealed) return;
      revealed = true;
      play('reveal');
    }
    if (navigator.userActivation && navigator.userActivation.hasBeenActive) {
      setTimeout(revealOnce, 850);
    } else {
      document.addEventListener('pointerdown', function () {
        setTimeout(revealOnce, 160);
      }, { capture: true, once: true });
    }
  }

  /* toast 提示音：「已保存分享卡」给快门音，其余「已…」给成功两音，其他给轻提示 */
  if (typeof window.toast === 'function') {
    var baseToast = window.toast;
    window.toast = function (message) {
      var text = String(message || '');
      if (text === '已保存分享卡') play('save');
      else if (/^已/.test(text)) play('success');
      else play('notice');
      return baseToast(message);
    };
  }

  /* 左下角静音开关 */
  var button = document.createElement('button');
  button.id = 'sfx-toggle';
  button.type = 'button';
  button.textContent = '♪';
  function refresh() {
    button.classList.toggle('is-off', !enabled);
    button.setAttribute('aria-label', enabled ? '关闭交互音效' : '开启交互音效');
    button.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  }
  refresh();
  button.addEventListener('click', function (event) {
    event.stopPropagation();
    enabled = !enabled;
    try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch (error) { /* 忽略 */ }
    refresh();
    if (enabled) play('tap');
  });
  function mount() { document.body.appendChild(button); }
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);

  window.LoveSFX = {
    play: play,
    isEnabled: function () { return enabled; }
  };
})();
