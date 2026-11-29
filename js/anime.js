/* 关系棱镜 · 轻量动效与过渡层
   不依赖任何库；所有装饰都可降级，不影响内容与流程。 */
(function () {
  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js-fx');

  function safeSessionGet(key) {
    try { return window.sessionStorage.getItem(key); } catch (error) { return null; }
  }
  function safeSessionSet(key, value) {
    try { window.sessionStorage.setItem(key, value); } catch (error) { /* 无痕模式忽略 */ }
  }
  function safeSessionRemove(key) {
    try { window.sessionStorage.removeItem(key); } catch (error) { /* 忽略 */ }
  }

  /* ---------- 背景氛围：花瓣与少量星点 ---------- */
  function mountAmbient() {
    if (reduceMotion || document.querySelector('.ambient')) return;
    var ambient = document.createElement('div');
    ambient.className = 'ambient';
    ambient.setAttribute('aria-hidden', 'true');

    var petals = [
      { left: '8%', dur: 18, delay: -4, scale: 1 },
      { left: '17%', dur: 24, delay: -15, scale: .8 },
      { left: '31%', dur: 21, delay: -8, scale: 1.1 },
      { left: '46%', dur: 26, delay: -19, scale: .75 },
      { left: '62%', dur: 20, delay: -2, scale: .95 },
      { left: '74%', dur: 25, delay: -12, scale: .7 },
      { left: '86%', dur: 19, delay: -6, scale: 1.05 },
      { left: '94%', dur: 23, delay: -17, scale: .8 }
    ];
    petals.forEach(function (item) {
      var petal = document.createElement('span');
      petal.className = 'petal';
      petal.style.left = item.left;
      petal.style.animationDuration = item.dur + 's';
      petal.style.animationDelay = item.delay + 's';
      petal.style.transform = 'scale(' + item.scale + ')';
      ambient.appendChild(petal);
    });

    var sparks = [
      { left: '12%', top: '24%', delay: '0s' },
      { left: '68%', top: '18%', delay: '1.2s' },
      { left: '82%', top: '62%', delay: '2.1s' },
      { left: '24%', top: '76%', delay: '.7s' },
      { left: '54%', top: '42%', delay: '1.7s' }
    ];
    sparks.forEach(function (item) {
      var spark = document.createElement('span');
      spark.className = 'spark';
      spark.style.left = item.left;
      spark.style.top = item.top;
      spark.style.animationDelay = item.delay;
      ambient.appendChild(spark);
    });

    /* 首页再叠三团柔和光晕，给背景一点景深；别的页面保持干净 */
    if (document.querySelector('.hero')) {
      var bokehLayer = document.createElement('div');
      bokehLayer.className = 'bokeh-layer';
      for (var b = 1; b <= 3; b += 1) {
        var blob = document.createElement('span');
        blob.className = 'bokeh bokeh-' + b;
        bokehLayer.appendChild(blob);
      }
      ambient.appendChild(bokehLayer);
    }

    document.body.appendChild(ambient);
  }

  /* ---------- 纸纤维层：静态纹理，不跟动效开关联动 ---------- */
  function mountGrain() {
    if (document.querySelector('.paper-grain')) return;
    var grain = document.createElement('div');
    grain.className = 'paper-grain';
    grain.setAttribute('aria-hidden', 'true');
    /* 放在最前面：z-index 与 main 同级时，靠 DOM 顺序让内容盖住纹理 */
    document.body.insertBefore(grain, document.body.firstChild);
  }

  /* ---------- 滚动显现 ---------- */
  function setupReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    if (!items.length) return;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (item) { item.classList.add('is-in'); });
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: .12, rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (item) { observer.observe(item); });
  }

  /* ---------- 首页预览卡的轻微视差 ---------- */
  function setupParallax() {
    if (reduceMotion) return;
    var card = document.querySelector('.preview-card');
    if (!card || window.matchMedia('(pointer: coarse)').matches) return;
    var frame = null;
    var currentX = 0;
    var currentY = 0;
    var currentRX = 0;
    var currentRY = 0;

    function apply() {
      frame = null;
      card.style.setProperty('--par-x', currentX.toFixed(2) + 'px');
      card.style.setProperty('--par-y', currentY.toFixed(2) + 'px');
      card.style.setProperty('--par-rx', currentRX.toFixed(2) + 'deg');
      card.style.setProperty('--par-ry', currentRY.toFixed(2) + 'deg');
    }

    card.addEventListener('pointermove', function (event) {
      if (window.innerWidth < 981) return;
      var rect = card.getBoundingClientRect();
      var x = (event.clientX - rect.left) / rect.width - .5;
      var y = (event.clientY - rect.top) / rect.height - .5;
      currentX = x * 8;
      currentY = y * 8;
      currentRX = y * 3.4;
      currentRY = x * -4.4;
      if (!frame) frame = window.requestAnimationFrame(apply);
    });

    card.addEventListener('pointerleave', function () {
      currentX = 0;
      currentY = 0;
      currentRX = 0;
      currentRY = 0;
      if (!frame) frame = window.requestAnimationFrame(apply);
    });
  }

  /* ---------- 首页背景光斑：随滚动轻微错位 ---------- */
  function setupScrollDepth() {
    if (reduceMotion) return;
    if (!document.querySelector('.bokeh-layer')) return;
    var lastY = -1;
    var ticking = false;

    function apply() {
      ticking = false;
      var y = Math.round(window.scrollY || window.pageYOffset || 0);
      if (y === lastY) return;
      lastY = y;
      root.style.setProperty('--page-scroll', y + 'px');
    }

    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(apply);
      }
    }, { passive: true });
    apply();
  }

  /* ---------- 首屏棱镜：指针靠近时轻微折射倾斜 ---------- */
  function setupPrismHero() {
    if (reduceMotion) return;
    var scene = document.querySelector('.prism-scene');
    if (!scene) return;
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;

    var frame = null;
    var rx = 0;
    var ry = 0;
    var tx = 0;
    var ty = 0;

    function apply() {
      frame = null;
      scene.style.setProperty('--prism-rx', rx.toFixed(2) + 'deg');
      scene.style.setProperty('--prism-ry', ry.toFixed(2) + 'deg');
      scene.style.setProperty('--prism-x', tx.toFixed(2) + 'px');
      scene.style.setProperty('--prism-y', ty.toFixed(2) + 'px');
    }

    function queue() {
      if (!frame) frame = window.requestAnimationFrame(apply);
    }

    scene.addEventListener('pointermove', function (event) {
      if (window.innerWidth < 721) return;
      if (scene.classList.contains('is-dragging')) return;
      var rect = scene.getBoundingClientRect();
      var x = (event.clientX - rect.left) / rect.width - .5;
      var y = (event.clientY - rect.top) / rect.height - .5;
      ry = x * 7;
      rx = -y * 5;
      tx = x * 5;
      ty = y * 3;
      queue();
    });

    scene.addEventListener('pointerleave', function () {
      rx = 0;
      ry = 0;
      tx = 0;
      ty = 0;
      queue();
    });
  }

  /* ---------- 首屏真 3D 棱镜：拖拽旋转 / 松手惯性 ---------- */
  function setupPrism3D() {
    var scene = document.querySelector('.prism-scene');
    var anchor = document.querySelector('.p3d-anchor');
    if (!scene || !anchor) return;

    var dragRY = 0;
    var dragRX = 0;
    var dragging = false;
    var lastX = 0;
    var lastY = 0;
    var velocity = 0;
    var frame = null;

    function apply() {
      frame = null;
      anchor.style.setProperty('--p3d-drag-ry', dragRY.toFixed(2) + 'deg');
      anchor.style.setProperty('--p3d-drag-rx', dragRX.toFixed(2) + 'deg');
    }

    anchor.addEventListener('pointerdown', function (event) {
      dragging = true;
      velocity = 0;
      lastX = event.clientX;
      lastY = event.clientY;
      anchor.classList.add('is-dragging');
      scene.classList.add('is-dragging');
      if (anchor.setPointerCapture) {
        try { anchor.setPointerCapture(event.pointerId); } catch (error) { /* 忽略 */ }
      }
      event.preventDefault();
    });

    anchor.addEventListener('pointermove', function (event) {
      if (!dragging) return;
      var dx = event.clientX - lastX;
      var dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      dragRY += dx * .5;
      dragRX = Math.max(-26, Math.min(32, dragRX - dy * .32));
      velocity = dx * .5;
      if (!frame) frame = window.requestAnimationFrame(apply);
    });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      anchor.classList.remove('is-dragging');
      scene.classList.remove('is-dragging');
      if (reduceMotion || Math.abs(velocity) < 1.2) return;
      (function glide() {
        velocity *= .93;
        dragRY += velocity;
        apply();
        if (Math.abs(velocity) > .25) {
          window.requestAnimationFrame(glide);
        }
      })();
    }

    anchor.addEventListener('pointerup', endDrag);
    anchor.addEventListener('pointercancel', endDrag);
    anchor.addEventListener('lostpointercapture', endDrag);
  }

  /* ---------- 生成过渡层 ---------- */
  var activeOverlay = null;

  function buildOverlay(message) {
    var overlay = document.createElement('div');
    overlay.className = 'analysis-overlay';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');

    var card = document.createElement('div');
    card.className = 'analysis-card';

    var image = document.createElement('img');
    image.src = 'assets/mascot-prism.jpg';
    image.alt = '';
    image.width = 104;
    image.height = 104;
    image.setAttribute('aria-hidden', 'true');

    var eyebrow = document.createElement('p');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = '关系棱镜';

    var title = document.createElement('h2');
    title.textContent = '正在校准你的棱镜';

    var copy = document.createElement('p');
    copy.textContent = message || '把答案和片段放在一起，看看关系里反复出现的那条线。';

    var loader = document.createElement('div');
    loader.className = 'prism-loader';
    loader.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 4; i += 1) loader.appendChild(document.createElement('span'));

    var note = document.createElement('p');
    note.className = 'note';
    note.textContent = '全程在浏览器本地完成，不会上传任何内容。';

    card.appendChild(image);
    card.appendChild(eyebrow);
    card.appendChild(title);
    card.appendChild(copy);
    card.appendChild(loader);
    card.appendChild(note);
    overlay.appendChild(card);
    return overlay;
  }

  function showOverlay(message, autoClose) {
    if (activeOverlay) activeOverlay.remove();
    var overlay = buildOverlay(message);
    document.body.appendChild(overlay);
    document.body.classList.add('overlay-open');
    activeOverlay = overlay;
    if (autoClose) {
      window.setTimeout(function () { hideOverlay(overlay); }, autoClose);
    }
    return overlay;
  }

  function hideOverlay(overlay) {
    if (!overlay || !overlay.parentNode) return;
    overlay.classList.add('is-out');
    window.setTimeout(function () {
      overlay.remove();
      if (!document.querySelector('.analysis-overlay')) {
        document.body.classList.remove('overlay-open');
      }
      if (activeOverlay === overlay) activeOverlay = null;
    }, 320);
  }

  window.LoveFX = {
    go: function (message, url) {
      safeSessionSet('love:transition', message || '正在把你的答案，整理成一份关系棱镜。');
      window.setTimeout(function () { window.location.href = url; }, 80);
    },
    show: showOverlay,
    hide: hideOverlay
  };

  /* 从答题 / 规律页过来时，短暂显示“正在校准”，避免报告突然出现 */
  var pending = safeSessionGet('love:transition');
  if (pending) {
    safeSessionRemove('love:transition');
    if (!reduceMotion) {
      showOverlay(pending, 950);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      mountAmbient();
      mountGrain();
      setupReveal();
      setupParallax();
      setupPrismHero();
      setupPrism3D();
      setupScrollDepth();
    }, { once: true });
  } else {
    mountAmbient();
    mountGrain();
    setupReveal();
    setupParallax();
    setupPrismHero();
    setupPrism3D();
    setupScrollDepth();
  }
})();
