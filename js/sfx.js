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

  /* 声像：按点击位置左右偏移，最多 ±0.45，耳机下不会过宽 */
  function route(node, pan) {
    var c = ensureCtx();
    if (typeof pan === 'number' && typeof c.createStereoPanner === 'function') {
      var p = c.createStereoPanner();
      p.pan.value = Math.max(-.45, Math.min(.45, pan));
      node.connect(p);
      p.connect(c.destination);
    } else {
      node.connect(c.destination);
    }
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
    route(gain, opts.pan);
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
    route(gain, pan);
    src.start();
  }

  /* 触感反馈：只在支持的设备上，跟随音效开关 */
  function buzz(pattern) {
    if (!enabled) return;
    if (typeof navigator.vibrate !== 'function') return;
    try { navigator.vibrate(pattern); } catch (error) { /* 忽略 */ }
  }

  var sounds = {
    tap: function (pan) { tone(820, 0, 0.085, { type: 'sine', vol: 0.03, to: 620, pan: pan }); },
    flip: function (pan) { noiseBurst(0.13, 1800, 0.012, pan); },
    milestone: function (pan) {
      tone(523, 0, 0.11, { vol: 0.026, pan: pan });
      tone(659, 0.07, 0.11, { vol: 0.026, pan: pan });
      tone(784, 0.14, 0.16, { vol: 0.028, pan: pan });
      buzz([10, 40, 10]);
    },
    reveal: function (pan) {
      tone(523, 0, 0.18, { vol: 0.038, pan: pan });
      tone(659, 0.09, 0.18, { vol: 0.038, pan: pan });
      tone(784, 0.18, 0.2, { vol: 0.04, pan: pan });
      tone(1047, 0.3, 0.4, { vol: 0.035, pan: pan });
      buzz([14, 50, 22]);
    },
    save: function (pan) {
      noiseBurst(0.05, 3000, 0.028, pan);
      tone(1568, 0.035, 0.09, { vol: 0.028, pan: pan });
      buzz(16);
    },
    success: function (pan) {
      tone(659, 0, 0.1, { vol: 0.035, pan: pan });
      tone(988, 0.08, 0.16, { vol: 0.03, pan: pan });
      buzz([12, 40, 18]);
    },
    notice: function () { tone(523, 0, 0.09, { type: 'triangle', vol: 0.02 }); }
  };

  var lastTap = 0;
  function play(name, pan) {
    if (!enabled) return;
    if (name === 'tap') {
      var now = Date.now();
      if (now - lastTap < 40) return;
      lastTap = now;
    }
    var fn = sounds[name];
    if (fn) fn(pan);
  }

  /* 点击位置 → 左右声像：屏幕左侧偏左、右侧偏右 */
  function panOf(event) {
    var w = window.innerWidth || 1;
    var x = typeof event.clientX === 'number' ? event.clientX : w / 2;
    return (x / w - .5) * 1.4;
  }

  /* 全局轻点音 + 选项轻震动 */
  var TAP_SELECTOR = 'button, a, select, [role="button"]';
  document.addEventListener('pointerdown', function (event) {
    var el = event.target && event.target.closest ? event.target.closest(TAP_SELECTOR) : null;
    if (!el || el.id === 'sfx-toggle') return;
    play('tap', panOf(event));
    if (el.matches && el.matches('.option, .likert-btn')) {
      buzz([9]);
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
