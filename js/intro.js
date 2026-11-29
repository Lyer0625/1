(function () {
  'use strict';

  /* 进站广告弹层：同一会话只展示一次（关闭浏览器后重置）
     - 点击 X / 空白处 / 按 Esc 关闭
     - 两个 CTA 链接正常跳转
     - 打开时锁定页面滚动，关闭后还原焦点 */
  var modal = document.getElementById('intro-modal');
  if (!modal) return;
  var card = modal.querySelector('.intro-card');
  var closeBtn = document.getElementById('intro-close');
  var lastFocus = null;
  var SEEN_KEY = 'intro:seen';

  function seenThisSession() {
    try { return window.sessionStorage.getItem(SEEN_KEY) === '1'; } catch (error) { return false; }
  }
  function markSeen() {
    try { window.sessionStorage.setItem(SEEN_KEY, '1'); } catch (error) { /* 无痕模式忽略 */ }
  }

  function reduceMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function focusables() {
    return Array.prototype.slice.call(
      card.querySelectorAll('a[href], button:not([disabled])')
    ).filter(function (el) { return el.offsetParent !== null; });
  }

  function open() {
    if (!modal.hidden) return;
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.documentElement.classList.add('intro-open');
    void modal.offsetWidth;
    modal.classList.add('is-open');
    if (closeBtn) {
      try { closeBtn.focus({ preventScroll: true }); } catch (error) { closeBtn.focus(); }
    }
    if (window.LoveSFX && window.LoveSFX.play) window.LoveSFX.play('notice');
  }

  function close() {
    if (modal.hidden) return;
    modal.classList.remove('is-open');
    document.documentElement.classList.remove('intro-open');
    if (window.LoveSFX && window.LoveSFX.play) window.LoveSFX.play('tap');
    window.setTimeout(function () {
      modal.hidden = true;
      if (lastFocus && lastFocus.focus && document.contains(lastFocus)) {
        try { lastFocus.focus({ preventScroll: true }); } catch (error) { /* 忽略 */ }
      }
    }, reduceMotion() ? 0 : 240);
  }

  if (closeBtn) closeBtn.addEventListener('click', close);

  modal.addEventListener('click', function (event) {
    var trigger = event.target.closest && event.target.closest('[data-intro-close]');
    if (!trigger) return;
    if (trigger.tagName === 'A') return; /* 链接交给浏览器跳转 */
    close();
  });

  document.addEventListener('keydown', function (event) {
    if (modal.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === 'Tab') {
      var items = focusables();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  window.setTimeout(function () {
    if (seenThisSession()) return;
    open();
    if (!modal.hidden) markSeen();
  }, reduceMotion() ? 80 : 340);
})();
