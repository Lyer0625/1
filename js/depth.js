/* 关系棱镜 · v8 纵深 / 3D 镜头 / 立绘微动 / 滚动叙事
   依赖：无第三方库（WebGL 棱镜按需加载本地 three.js）。
   降级：prefers-reduced-motion、低性能设备、无 WebGL、无 JS 时，
        内容层与原有 CSS 3D 棱镜完全不受影响。 */
(function () {
  'use strict';

  var root = document.documentElement;
  var mq = function (q) { return window.matchMedia && window.matchMedia(q); };
  var reduce = mq('(prefers-reduced-motion: reduce)').matches;
  var coarse = mq('(pointer: coarse)').matches;
  var weak = (navigator.hardwareConcurrency || 8) <= 2 ||
    (navigator.deviceMemory || 8) <= 2 ||
    (navigator.connection && /(2g|slow-2g)/.test(navigator.connection.effectiveType || ''));
  var lite = reduce || weak || /[?&]lite=1/.test(window.location.search || '');
  if (lite) root.classList.add('rp-lite');

  /* ---------- 1. 视差层注入 ---------- */
  function mountLayers() {
    if (document.querySelector('.depth-layer')) return;
    ['mid', 'fore'].forEach(function (kind) {
      var layer = document.createElement('div');
      layer.className = 'depth-layer depth-' + kind;
      layer.setAttribute('aria-hidden', 'true');
      document.body.insertBefore(layer, document.querySelector('main') || null);
    });
  }

  /* ---------- 2. 指针 + 滚动：统一一个 rAF 循环，静止后自动停 ---------- */
  var pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  var cam = { x: 0, y: 0, tx: 0, ty: 0 };
  var scrollState = { y: 0, ty: 0, split: 0, spec: 0 };
  var raf = null;
  var idleFrames = 0;

  function near(a, b) { return Math.abs(a - b) < .02; }

  function tick() {
    raf = null;
    pointer.x += (pointer.tx - pointer.x) * .07;
    pointer.y += (pointer.ty - pointer.y) * .07;
    cam.x += (cam.tx - cam.x) * .1;
    cam.y += (cam.ty - cam.y) * .1;
    scrollState.y += (scrollState.ty - scrollState.y) * .12;
    scrollState.split += (scrollState.spec - scrollState.split) * .1;

    root.style.setProperty('--depth-x', (pointer.x * 26).toFixed(2) + 'px');
    root.style.setProperty('--depth-y', (pointer.y * 16).toFixed(2) + 'px');
    root.style.setProperty('--depth-s', Math.round(scrollState.y) + 'px');
    /* 无单位版本：给 calc(... * 8deg) 这类 3D 镜头用 */
    root.style.setProperty('--px', pointer.x.toFixed(4));
    root.style.setProperty('--py', pointer.y.toFixed(4));
    root.style.setProperty('--hero-cam-x', cam.x.toFixed(2) + 'deg');
    root.style.setProperty('--hero-cam-y', cam.y.toFixed(2) + 'deg');
    root.style.setProperty('--hero-split', scrollState.split.toFixed(3));

    var moving = !near(pointer.x, pointer.tx) || !near(pointer.y, pointer.ty) ||
      !near(cam.x, cam.tx) || !near(cam.y, cam.ty) ||
      !near(scrollState.y, scrollState.ty) || !near(scrollState.split, scrollState.spec);
    idleFrames = moving ? 0 : idleFrames + 1;
    if (moving || idleFrames < 40) {
      raf = window.requestAnimationFrame(tick);
    } else {
      root.style.setProperty('--anim-running', '0');
    }
  }

  function kick() {
    if (raf === null || idleFrames >= 40) {
      idleFrames = 0;
      raf = window.requestAnimationFrame(tick);
    }
  }

  function trackPointer() {
    if (lite || coarse) return;
    window.addEventListener('pointermove', function (event) {
      var w = window.innerWidth || 1;
      var h = window.innerHeight || 1;
      pointer.tx = event.clientX / w - .5;
      pointer.ty = event.clientY / h - .5;
      var hero = document.querySelector('.hero');
      if (hero && window.innerWidth > 1023) {
        var rect = hero.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < h) {
          cam.tx = ((event.clientX - rect.left) / rect.width - .5) * 3.4;
          cam.ty = ((event.clientY - rect.top) / rect.height - .5) * -2.6;
        } else {
          cam.tx = 0;
          cam.ty = 0;
        }
      }
      kick();
    }, { passive: true });
    window.addEventListener('pointerleave', function () {
      pointer.tx = 0; pointer.ty = 0; cam.tx = 0; cam.ty = 0; kick();
    }, { passive: true });
  }

  function trackScroll() {
    var band = document.querySelector('.spectrum-band');
    function measure() {
      var y = window.scrollY || window.pageYOffset || 0;
      scrollState.ty = Math.min(y, 900);
      var vh = window.innerHeight || 1;
      if (band) {
        var r = band.getBoundingClientRect();
        var p = 1 - Math.max(0, Math.min(1, (r.top + r.height * .3) / vh));
        scrollState.spec = lite ? 1 : Math.max(.04, p);
      } else {
        scrollState.spec = lite ? 1 : Math.max(.04, Math.min(1, y / (vh * .8)));
      }
      kick();
    }
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    measure();
  }

  /* ---------- 3. 滚动叙事带：全站唯一一处，插在首屏与「怎么生成」之间 ---------- */
  function mountSpectrum() {
    if (document.querySelector('.spectrum-band')) return;
    var hero = document.querySelector('.hero');
    if (!hero || !hero.parentNode) return;
    var band = document.createElement('div');
    band.className = 'spectrum-band';
    band.setAttribute('aria-hidden', 'true');
    hero.parentNode.insertBefore(band, hero.nextSibling);
    if (lite) band.style.setProperty('--spec-x', '1');
  }

  /* ---------- 4. 立绘：呼吸（CSS）＋眨眼＋头眼跟随 ---------- */
  function mountTachie() {
    var card = document.querySelector('.preview-card');
    if (!card || document.querySelector('.rp-tachie')) return;
    var wrap = document.createElement('div');
    wrap.className = 'rp-tachie';
    wrap.setAttribute('aria-hidden', 'true');
    var open = document.createElement('img');
    open.src = 'assets/mascot-tachie.png';
    open.alt = '';
    open.width = 373;
    open.height = 560;
    open.loading = 'eager';
    open.decoding = 'async';
    var blink = document.createElement('img');
    blink.src = 'assets/mascot-tachie-blink.png';
    blink.alt = '';
    blink.className = 'rp-tachie-blink';
    blink.width = 373;
    blink.height = 560;
    /* eager：这一张是「闭眼帧」，只在眨眼那 90ms 被换上来。写成 lazy 时 Chrome
       会因为它的祖先还没进过视口/被盖住而根本不发请求，第一次眨眼就慢一帧
       （实测 document.images 里它一直停在 complete:false / naturalWidth:0）。
       它本来就在 sw.js 的预缓存清单里，提前取不增加任何额外流量。 */
    blink.loading = 'eager';
    blink.decoding = 'async';
    wrap.appendChild(open);
    wrap.appendChild(blink);
    card.appendChild(wrap);

    if (lite) return;

    function follow(event) {
      var r = card.getBoundingClientRect();
      if (r.bottom < -200 || r.top > window.innerHeight + 200) return;
      var x = (event.clientX - (r.left + r.width * .78)) / (window.innerWidth || 1);
      var y = (event.clientY - (r.top + r.height * .1)) / (window.innerHeight || 1);
      wrap.style.setProperty('--ta-x', (x * -13).toFixed(2) + 'px');
      wrap.style.setProperty('--ta-y', (y * -8).toFixed(2) + 'px');
      wrap.style.setProperty('--ta-r', Math.max(-2.4, Math.min(2.4, x * -5)).toFixed(2) + 'deg');
    }
    window.addEventListener('pointermove', follow, { passive: true });

    var blinkTimer = null;
    function scheduleBlink() {
      var wait = 2600 + Math.random() * 3200;
      blinkTimer = window.setTimeout(function () {
        wrap.classList.add('is-blink');
        window.setTimeout(function () {
          wrap.classList.remove('is-blink');
          scheduleBlink();
        }, 120 + Math.random() * 90);
      }, wait);
    }
    scheduleBlink();
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (blinkTimer) window.clearTimeout(blinkTimer);
      } else {
        scheduleBlink();
      }
    });
  }

  /* ---------- 5. WebGL 真 3D 棱镜：可见时才加载本地 three.js ---------- */
  function mountGL() {
    var scene = document.querySelector('.prism-scene');
    if (!scene || lite || window.RP_GL_LOADED) return;
    if (!window.WebGLRenderingContext) return;
    try {
      var probe = document.createElement('canvas');
      var gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return;
    } catch (error) { return; }

    function load() {
      if (window.RP_GL_LOADED) return;
      /* 直接双击打开（file://）时 ES module 会被本地文件策略拦住，
         这里先跳过，首屏继续用 2D 版画棱镜，不影响任何功能。 */
      if (location.protocol === 'file:') return;
      window.RP_GL_LOADED = true;
      import('./hero-gl.js').then(function (mod) {
        if (mod && typeof mod.mountHeroPrism === 'function') mod.mountHeroPrism(scene);
      }).catch(function () {
        window.RP_GL_LOADED = false;
      });
    }

    if (!('IntersectionObserver' in window)) { window.setTimeout(load, 1800); return; }
    var seen = false;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting && !seen) {
          seen = true;
          window.setTimeout(load, 420);
          io.disconnect();
        }
      });
    }, { threshold: .2 });
    io.observe(scene);
  }

  /* ---------- 6. 进站开场：首屏分层入场（只在首页，2.6 秒） ---------- */
  function mountOpening() {
    if (lite || !document.querySelector('.hero')) return;
    if (/[?&]opening=0/.test(window.location.search || '')) return;

    function play() {
      root.classList.add('rp-open');
      window.setTimeout(function () { root.classList.remove('rp-open'); }, 2600);
    }

    if (root.classList.contains('intro-open') && 'MutationObserver' in window) {
      /* 广告弹层还开着：等它关掉再播，两层动画不叠 */
      var mo = new MutationObserver(function () {
        if (!root.classList.contains('intro-open')) {
          mo.disconnect();
          play();
        }
      });
      mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    } else {
      play();
    }

    if (/[?&]opening=full/.test(window.location.search || '')) mountTour();
  }

  /* ---------- 7. 录屏演示模式：?opening=full，约 30 秒自动走一遍，任何操作即停 ---------- */
  function mountTour() {
    var stops = [
      ['.hero', 3000],
      ['.spectrum-band', 3000],
      ['#how', 3400],
      ['.stat-band', 2400],
      ['.map-spot', 3400],
      ['.pair-spot', 3000],
      ['.theater-spot', 3600],
      ['.cta-band', 3200]
    ];
    var i = 0;
    var timer = null;
    var stopped = false;

    function stop() {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (name) {
        window.removeEventListener(name, stop, { capture: true });
      });
    }

    function step() {
      if (stopped || i >= stops.length) return;
      var node = document.querySelector(stops[i][0]);
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      timer = window.setTimeout(function () {
        i += 1;
        step();
      }, stops[i][1]);
    }

    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (name) {
      window.addEventListener(name, stop, { passive: true, capture: true });
    });
    window.setTimeout(step, 2800);
  }

  function start() {
    mountLayers();
    mountSpectrum();
    mountTachie();
    trackPointer();
    trackScroll();
    mountGL();
    mountOpening();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
