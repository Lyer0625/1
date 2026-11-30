(function () {
  'use strict';

  var KEY_PERSONALITY = 'love:personality';
  var KEY_PERSONALITY_PRO = 'love:personality:pro';
  var KEY_PERSONALITY_SIMPLE = 'love:personality:simple';
  var KEY_PATTERN = 'love:pattern';
  var KEY_PRO_PROGRESS = 'love:pro-progress';
  /* 关系版图：每种关系各存一份画像和规律，键名 love:personality:<关系> / love:pattern:<关系> */
  var CTX_PREFIX_P = 'love:personality:';
  var CTX_PREFIX_Q = 'love:pattern:';
  var KEY_CTX_QUIZ = 'love:ctx:quiz';
  var KEY_CTX_PATTERN = 'love:ctx:pattern';

  function ctxKey(prefix, key) {
    return prefix + (key || 'lover');
  }

  function contextKeys() {
    var list = ['lover'];
    if (window.LoveEngine && window.LoveEngine.CONTEXT_ORDER) {
      window.LoveEngine.CONTEXT_ORDER.forEach(function (k) {
        if (list.indexOf(k) === -1) list.push(k);
      });
    }
    return list;
  }

  function looksPro(value) {
    return !!(value && (value.source === 'pro' || (value.mbti && value.mbti.pro)));
  }

  function read(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      /* 本地存储不可用时静默降级 */
    }
  }

  window.LoveStore = {
    getPersonality: function () { return read(KEY_PERSONALITY); },
    getPersonalityBySource: function (source) {
      var stored = read(source === 'pro' ? KEY_PERSONALITY_PRO : KEY_PERSONALITY_SIMPLE);
      if (stored) return stored;
      // 兼容旧数据：只有「最近一次结果」时，按它的版本归属返回
      var latest = read(KEY_PERSONALITY);
      if (!latest) return null;
      return (source === 'pro') === looksPro(latest) ? latest : null;
    },
    savePersonality: function (value) {
      var ok = write(KEY_PERSONALITY, value);
      if (looksPro(value)) write(KEY_PERSONALITY_PRO, value);
      else write(KEY_PERSONALITY_SIMPLE, value);
      if (value && value.context) write(ctxKey(CTX_PREFIX_P, value.context), value);
      return ok;
    },
    /* 关系版图：按关系类型读画像。家人/挚友只有专属键；恋人兼容旧数据。 */
    getPersonalityByContext: function (key) {
      var ctx = key || 'lover';
      var stored = read(ctxKey(CTX_PREFIX_P, ctx));
      if (stored) return stored;
      if (ctx !== 'lover') return null;
      var latest = read(KEY_PERSONALITY);
      return latest && (!latest.context || latest.context === 'lover') ? latest : null;
    },
    personalityMap: function () {
      var map = {};
      contextKeys().forEach(function (k) { map[k] = window.LoveStore.getPersonalityByContext(k); });
      return map;
    },
    getPatternByContext: function (key) {
      var ctx = key || 'lover';
      var stored = read(ctxKey(CTX_PREFIX_Q, ctx));
      if (stored) return stored;
      if (ctx !== 'lover') return null;
      var latest = read(KEY_PATTERN);
      return latest && (!latest.context || latest.context === 'lover') ? latest : null;
    },
    patternMap: function () {
      var map = {};
      contextKeys().forEach(function (k) { map[k] = window.LoveStore.getPatternByContext(k); });
      return map;
    },
    getQuizContext: function () {
      var v = read(KEY_CTX_QUIZ);
      return typeof v === 'string' ? v : 'lover';
    },
    saveQuizContext: function (key) { return write(KEY_CTX_QUIZ, key || 'lover'); },
    getPatternContext: function () {
      var v = read(KEY_CTX_PATTERN);
      return typeof v === 'string' ? v : 'lover';
    },
    savePatternContext: function (key) { return write(KEY_CTX_PATTERN, key || 'lover'); },
    getPattern: function () { return read(KEY_PATTERN); },
    savePattern: function (value) {
      var ok = write(KEY_PATTERN, value);
      if (value && value.context) write(ctxKey(CTX_PREFIX_Q, value.context), value);
      return ok;
    },
    getProProgress: function () { return read(KEY_PRO_PROGRESS); },
    saveProProgress: function (value) { return write(KEY_PRO_PROGRESS, value); },
    clearProProgress: function () { remove(KEY_PRO_PROGRESS); },
    clearPersonality: function (key) {
      if (key) { remove(ctxKey(CTX_PREFIX_P, key)); return; }
      remove(KEY_PERSONALITY);
      remove(KEY_PERSONALITY_PRO);
      remove(KEY_PERSONALITY_SIMPLE);
      contextKeys().forEach(function (k) { remove(ctxKey(CTX_PREFIX_P, k)); });
    },
    clearPattern: function (key) {
      if (key) { remove(ctxKey(CTX_PREFIX_Q, key)); return; }
      remove(KEY_PATTERN);
      contextKeys().forEach(function (k) { remove(ctxKey(CTX_PREFIX_Q, k)); });
    }
  };

  var toastTimer = null;
  window.toast = function (message) {
    var node = document.querySelector('.toast');
    if (!node) {
      node = document.createElement('div');
      node.className = 'toast';
      node.setAttribute('role', 'status');
      node.setAttribute('aria-live', 'polite');
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      node.classList.remove('show');
    }, 2400);
  };

  window.copyText = function (text, successMessage) {
    function done() { window.toast(successMessage || '已复制'); }
    function fallback() {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', 'readonly');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (error) { ok = false; }
      area.remove();
      window.toast(ok ? (successMessage || '已复制') : '复制失败，请手动选择文本');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  };

  /* 双人合盘：只编码画像标签（人格名 / 四个类型标签 / MBTI），绝不带答案原文 */
  function encodePairToken(value) {
    try {
      var json = JSON.stringify(value);
      var binary = btoa(unescape(encodeURIComponent(json)));
      return binary.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (error) {
      return '';
    }
  }

  function decodePairToken(token) {
    if (!token || typeof token !== 'string') return null;
    try {
      var padded = token.replace(/-/g, '+').replace(/_/g, '/');
      while (padded.length % 4) padded += '=';
      var json = decodeURIComponent(escape(atob(padded)));
      var data = JSON.parse(json);
      return data && typeof data === 'object' ? data : null;
    } catch (error) {
      return null;
    }
  }

  window.LovePairCodec = {
    encode: function (personality) {
      if (!personality || !personality.personaName) return '';
      var dims = {};
      (personality.dimensions || []).forEach(function (dim) {
        if (dim && dim.key) dims[dim.key] = dim.type;
      });
      return encodePairToken({
        v: 1,
        pn: personality.personaName,
        tg: (personality.tags || []).slice(0, 4),
        dm: dims,
        mb: personality.mbti && personality.mbti.code ? personality.mbti.code : ''
      });
    },
    decode: function (token) {
      var data = decodePairToken(token);
      if (!data || data.v !== 1 || !data.pn || !data.dm) return null;
      return data;
    }
  };

  /* ---------- 视觉层打磨：顶栏状态、阅读进度、报告目录、答题进度色 ---------- */
  function initPolish() {
    var doc = document;
    var root = doc.documentElement;
    var header = doc.querySelector('.site-header');
    var shell = doc.querySelector('.report-shell');
    var isReading = !!(shell && (doc.body.classList.contains('page-report') || doc.body.classList.contains('page-pair')));

    var bar = null;
    if (isReading) {
      bar = doc.createElement('div');
      bar.className = 'read-progress';
      bar.setAttribute('aria-hidden', 'true');
      bar.innerHTML = '<span></span>';
      doc.body.appendChild(bar);
    }

    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var y = window.scrollY || root.scrollTop || 0;
        if (header) {
          if (y > 10) header.classList.add('is-stuck');
          else header.classList.remove('is-stuck');
        }
        measureHeader();
        if (bar) {
          var max = root.scrollHeight - window.innerHeight;
          var pct = max > 0 ? Math.min(100, Math.max(0, (y / max) * 100)) : 0;
          bar.firstChild.style.width = pct.toFixed(1) + '%';
        }
        if (tocLinks.length) spy();
      });
    }

    /* 顶栏高度会随吸顶状态变化，写成变量供吸顶元素对齐 */
    function measureHeader() {
      if (!header) return;
      var h = Math.round(header.getBoundingClientRect().height);
      if (h > 0 && h !== lastHeaderH) {
        lastHeaderH = h;
        root.style.setProperty('--header-h', h + 'px');
      }
    }
    var lastHeaderH = 0;
    measureHeader();
    if ('ResizeObserver' in window) {
      try { new ResizeObserver(measureHeader).observe(header); } catch (error) { /* 忽略 */ }
    }
    window.addEventListener('load', measureHeader);

    /* 报告目录：只显示已经生成的部分 */
    var toc = doc.getElementById('report-toc');
    var tocLinks = toc ? Array.prototype.slice.call(toc.querySelectorAll('a[data-toc]')) : [];
    var tocScheduled = false;

    /* 未生成的条目仍可点：关系规律直接带去录片段，其余提示「生成后出现」 */
    tocLinks.forEach(function (link) {
      link.addEventListener('click', function (ev) {
        if (!link.classList.contains('is-hidden')) return;
        var key = link.getAttribute('data-toc');
        if (key === 'pattern-section') {
          ev.preventDefault();
          window.location.href = 'pattern.html';
        }
      });
    });

    function isShown(el) { return el && !el.classList.contains('hidden'); }

    function syncToc() {
      if (!toc || tocScheduled) return;
      tocScheduled = true;
      requestAnimationFrame(function () {
        tocScheduled = false;
        if (!toc) return;
        var live = 0;
        tocLinks.forEach(function (link) {
          var target = doc.getElementById(link.getAttribute('data-toc'));
          var shown = isShown(target) && target.offsetHeight > 0;
          link.classList.toggle('is-hidden', !shown);
          link.title = shown ? '' : (link.getAttribute('data-toc') === 'pattern-section'
            ? '补 3–5 段相处片段后出现，点这里去录片段'
            : '完成对应步骤后自动出现');
          if (shown) live += 1;
        });
        toc.classList.toggle('hidden', live === 0);
        toc.classList.toggle('is-single', live < 2);
        /* 目录被隐藏（不足两节）时，正文不能留在 220px 的侧栏轨道里 */
        var gridEl = toc.parentElement;
        if (gridEl && gridEl.classList.contains('report-grid')) {
          gridEl.classList.toggle('is-solo', live < 2);
        }
        spy();
      });
    }

    function spy() {
      if (!tocLinks.length) return;
      var best = null;
      tocLinks.forEach(function (link) {
        if (link.classList.contains('is-hidden')) return;
        var target = doc.getElementById(link.getAttribute('data-toc'));
        if (!target) return;
        if (target.getBoundingClientRect().top <= 150) best = link;
      });
      if (!best && tocLinks.length) {
        for (var i = 0; i < tocLinks.length; i += 1) {
          if (!tocLinks[i].classList.contains('is-hidden')) { best = tocLinks[i]; break; }
        }
      }
      tocLinks.forEach(function (link) { link.classList.toggle('is-active', link === best); });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();

    if (toc) {
      syncToc();
      setTimeout(syncToc, 120);
      setTimeout(syncToc, 700);
      if ('MutationObserver' in window) {
        new MutationObserver(syncToc).observe(doc.querySelector('.report-main') || shell || doc.body, {
          subtree: true,
          attributes: true,
          attributeFilter: ['class']
        });
      }
    }

    /* 答题页：进度条每走一步，页面底色轻轻换一档色温 */
    var quizBar = doc.getElementById('progress-bar');
    if (quizBar && 'MutationObserver' in window) {
      var hueStep = function () {
        var pct = parseFloat(quizBar.style.width) || 0;
        doc.body.style.setProperty('--quiz-step', Math.min(1, pct / 100).toFixed(2));
      };
      new MutationObserver(hueStep).observe(quizBar, { attributes: true, attributeFilter: ['style'] });
      hueStep();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPolish);
  } else {
    initPolish();
  }
})();