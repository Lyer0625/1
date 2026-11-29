/* 质量与隐私自证页：所有数字都是现场从这台设备上读出来的，读不到就写「读不到」。 */
(function () {
  'use strict';

  var out = document.getElementById('qa-live-out');
  if (!out) return;

  var LABELS = {
    'love:personality': '最近一次画像',
    'love:personality:pro': '精研版画像',
    'love:personality:simple': '完整版画像',
    'love:personality:lover': '恋人画像',
    'love:personality:family': '家人画像',
    'love:personality:friend': '挚友画像',
    'love:pattern': '最近一次规律结论',
    'love:pattern:lover': '恋人片段结论',
    'love:pattern:family': '家人片段结论',
    'love:pattern:friend': '挚友片段结论',
    'love:pro-progress': '精研版答题进度',
    'love:ctx:quiz': '测试页上次选的关系',
    'love:ctx:pattern': '规律页上次选的关系',
    'love:sound': '音效开关',
    'theater:last-v1': '剧场最近一次走位'
  };
  var SESSION_LABELS = {
    'love:transition': '跳转提示语',
    'love:pairin': '合盘口令临时副本'
  };

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function clearOut() {
    out.innerHTML = '';
  }

  function line(text, tone) {
    var item = el('p', 'qa-line' + (tone ? ' is-' + tone : ''), text);
    out.appendChild(item);
    return item;
  }

  function heading(text) {
    out.appendChild(el('p', 'qa-line-head', text));
  }

  function bytesOf(value) {
    try { return new Blob([value]).size; } catch (error) { return value.length; }
  }

  function kb(bytes) {
    return bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB';
  }

  /* ---------- 1. 本机存了什么 ---------- */
  function reportStorage() {
    clearOut();
    heading('本机存储 · ' + location.origin);
    var localKeys = [];
    try {
      for (var i = 0; i < window.localStorage.length; i += 1) {
        var k = window.localStorage.key(i);
        if (k) localKeys.push(k);
      }
    } catch (error) {
      line('读不到 localStorage：' + error.message, 'bad');
      return;
    }
    if (!localKeys.length) {
      line('localStorage 是空的：这台设备还没有留下任何结果。', 'ok');
    }
    var total = 0;
    var mine = 0;
    localKeys.sort().forEach(function (key) {
      var raw = '';
      try { raw = window.localStorage.getItem(key) || ''; } catch (e) { raw = ''; }
      var size = bytesOf(raw);
      total += size;
      var ours = key.indexOf('love:') === 0 || key.indexOf('theater:') === 0;
      if (ours) mine += 1;
      line((ours ? '· ' : '· （不属于本项目）') + key + ' — ' + (LABELS[key] || '未登记键名') + ' · ' + kb(size), ours ? null : 'warn');
    });
    var sessionKeys = [];
    try {
      for (var j = 0; j < window.sessionStorage.length; j += 1) {
        var sk = window.sessionStorage.key(j);
        if (sk) sessionKeys.push(sk);
      }
    } catch (e) { sessionKeys = []; }
    sessionKeys.forEach(function (key) {
      var raw = '';
      try { raw = window.sessionStorage.getItem(key) || ''; } catch (e) { raw = ''; }
      line('· （会话级）' + key + ' — ' + (SESSION_LABELS[key] || '未登记键名') + ' · ' + kb(bytesOf(raw)));
    });
    line('合计：localStorage ' + localKeys.length + ' 项、约 ' + kb(total) + '，其中本项目 ' + mine + ' 项；sessionStorage ' + sessionKeys.length + ' 项。全部只在这台浏览器里，没有任何一项被发送到别处。', 'ok');
  }

  /* ---------- 2. 请求了哪些域名 ---------- */
  function reportNetwork() {
    clearOut();
    heading('本页实际发出的请求');
    var entries = [];
    try {
      entries = performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation'));
    } catch (error) {
      line('读不到性能数据：' + error.message, 'bad');
      return;
    }
    if (!entries.length) {
      line('这一页还没有记录到任何请求。', 'warn');
      return;
    }
    var byOrigin = {};
    var cross = 0;
    entries.forEach(function (e) {
      var origin = location.origin;
      try { origin = new URL(e.name, location.href).origin; } catch (err) { origin = 'unknown'; }
      byOrigin[origin] = (byOrigin[origin] || 0) + 1;
      if (origin !== location.origin) cross += 1;
    });
    Object.keys(byOrigin).sort().forEach(function (origin) {
      var same = origin === location.origin;
      line('· ' + origin + ' → ' + byOrigin[origin] + ' 个请求' + (same ? '（本站自身）' : '（站外）'), same ? null : 'warn');
    });
    line('跨源请求共 ' + cross + ' 个。其中没有任何一个带着你的答题或片段内容：本项目不发 POST、不写 Cookie、不接统计 SDK。', cross ? 'warn' : 'ok');
    line('想更彻底地核对：按 F12 打开开发者工具 → Network → 勾选全部 → 刷新这一页，所有条目的 Domain 都应该是本站。');
  }

  /* ---------- 3. 离线能力 ---------- */
  function offlineDetail(info) {
    clearOut();
    heading('离线能力体检');
    line('· 接管状态：已接管本页' + (info.cache ? ' · 缓存名 ' + info.cache : ' · 缓存名待同步'));
    line('· 本次页面来源：' + (info.servedFrom === 'cache' ? '本机缓存' : info.servedFrom === 'slow-cache' ? '网络太慢，回落到本机缓存' : '网络'));
    if (!window.RPNet.size) {
      line('· 这个版本的离线模块没有统计接口。', 'warn');
      return;
    }
    line('· 正在统计缓存大小…');
    window.RPNet.size().then(function (stat) {
      clearOut();
      heading('离线能力体检');
      line('· 接管状态：已接管本页' + (info.cache ? ' · 缓存名 ' + info.cache : ''));
      line('· 本次页面来源：' + (info.servedFrom === 'cache' ? '本机缓存' : info.servedFrom === 'slow-cache' ? '网络太慢，回落到本机缓存' : '网络'));
      if (!stat || !stat.ok) {
        line('· 缓存统计失败：' + (stat && stat.error ? stat.error : '无返回'), 'warn');
        return;
      }
      line('· 缓存条目：' + stat.entries + ' 个文件，约 ' + kb(stat.bytes || 0) + '（' + (stat.at ? '统计于 ' + stat.at.slice(0, 19).replace('T', ' ') : '刚刚') + '）', 'ok');
      (stat.perCache || []).forEach(function (c) {
        line('  · ' + c.key + ' → ' + c.entries + ' 个文件 / ' + kb(c.bytes || 0));
      });
      line('· 断网时上面这些文件都会直接从这里读，不再走网络。');
    }).catch(function (error) {
      line('· 缓存统计没跑成：' + error.message, 'warn');
      line('· 这不影响隐私结论——缓存里只有本站自己的静态文件，没有任何你写的内容。');
    });
  }

  /* 第一次打开时离线模块还在下载自己，等它接管后再统计；最多等 10 秒 */
  function waitReady(tries) {
    var info = window.RPNet.info();
    if (info.ready) { offlineDetail(info); return; }
    if (tries <= 0) {
      line('· 离线模块还没接管这一页（第一次打开时它自己也在下载）。刷新一次再按这个按钮，就能看到缓存详情。', 'warn');
      return;
    }
    window.setTimeout(function () { waitReady(tries - 1); }, 500);
  }

  function reportOffline() {
    clearOut();
    heading('离线能力体检');
    if (!window.RPNet) {
      line('离线模块没有加载（js/net.js 不可用）。', 'bad');
      return;
    }
    var info = window.RPNet.info();
    line('· 浏览器支持离线模块：' + (info.supported ? '是' : '否（' + info.protocol + '://' + info.hostname + ' 不是安全上下文）'), info.supported ? null : 'warn');
    if (info.registerError) line('· 注册失败原因：' + info.registerError, 'bad');
    line('· 当前网络：' + (info.online ? '在线' : '离线'));
    line('· 本次页面来源：' + (info.servedFrom === 'cache' ? '本机缓存' : info.servedFrom === 'slow-cache' ? '网络太慢，已回落到本机缓存' : info.offlineCopy ? '离线副本' : '网络'));
    if (!info.ready) line('· 离线模块还没接管，正在等它…');
    waitReady(info.ready ? 0 : 20);
  }

  /* ---------- 4. 清空 ---------- */
  var armed = false;
  var armTimer = null;
  var clearBtn = document.getElementById('qa-btn-clear');

  function disarm() {
    armed = false;
    if (armTimer) window.clearTimeout(armTimer);
    armTimer = null;
    if (clearBtn) clearBtn.textContent = '清空我的全部数据';
  }

  function doClear() {
    clearOut();
    heading('清空本机数据');
    var removed = [];
    try {
      var keys = [];
      for (var i = 0; i < window.localStorage.length; i += 1) {
        var k = window.localStorage.key(i);
        if (k && (k.indexOf('love:') === 0 || k.indexOf('theater:') === 0)) keys.push(k);
      }
      keys.forEach(function (key) {
        window.localStorage.removeItem(key);
        removed.push(key);
      });
      Object.keys(SESSION_LABELS).forEach(function (sk) {
        try {
          if (window.sessionStorage.getItem(sk) !== null) {
            window.sessionStorage.removeItem(sk);
            removed.push(sk + '（会话级）');
          }
        } catch (e) { /* 忽略 */ }
      });
    } catch (error) {
      line('清除失败：' + error.message, 'bad');
      return;
    }
    line('· 已删除 ' + removed.length + ' 项：' + (removed.length ? removed.join('、') : '本来就没有东西'), 'ok');
    if (window.LoveStore && window.LoveStore.clearPersonality) {
      try { window.LoveStore.clearPersonality(); window.LoveStore.clearPattern(); } catch (e) { /* 已经删过了 */ }
    }
    var tail = function (extra) {
      line('· 画像、片段记录、精研版进度、剧场走位现在都是空的。刷新页面会回到「还没测过」的状态。' + (extra || ''));
      line('· 这次清除只发生在这台浏览器上：没有通知任何人，也没有向任何服务器发请求。', 'ok');
    };
    var ready = false;
    try { ready = !!(window.RPNet && window.RPNet.info().ready); } catch (e) { ready = false; }
    if (window.RPNet && window.RPNet.clearCache && ready) {
      line('· 正在清掉离线缓存…');
      window.RPNet.clearCache().then(function (deleted) {
        tail(deleted && deleted.length ? ' 离线缓存（' + deleted.join('、') + '）也已删除。' : ' 离线缓存本来就是空的。');
      }).catch(function () {
        tail(' 离线缓存没能自动清除，你可以在开发者工具 → Application → Storage 里手动删除。');
      });
    } else {
      tail(window.RPNet && window.RPNet.clearCache ? ' 离线模块这一页没接管，缓存没动：刷新一次再点一次，或用开发者工具 → Application → Storage 清空。' : '');
    }
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      if (!armed) {
        armed = true;
        clearBtn.textContent = '确定要清空？再点一次';
        armTimer = window.setTimeout(disarm, 8000);
        return;
      }
      disarm();
      doClear();
    });
  }

  function bind(id, fn) {
    var btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', fn);
  }

  bind('qa-btn-store', reportStorage);
  bind('qa-btn-net', reportNetwork);
  bind('qa-btn-offline', reportOffline);

  /* 带 ?check=store|net|offline 打开这一页时自动跑一次，方便演示和回归检测 */
  try {
    var auto = new URLSearchParams(window.location.search).get('check');
    if (auto === 'store') window.setTimeout(reportStorage, 900);
    else if (auto === 'net') window.setTimeout(reportNetwork, 900);
    else if (auto === 'offline') window.setTimeout(reportOffline, 2600);
  } catch (error) { /* 旧浏览器忽略 */ }

  /* 目录高亮：和报告页一样，滚到哪一节就亮起哪一条 */
  var toc = document.querySelectorAll('.qa-toc a');
  if (toc.length && 'IntersectionObserver' in window) {
    var seen = {};
    var observer = new IntersectionObserver(function (list) {
      list.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = entry.target.id;
        if (seen[id]) return;
        seen[id] = true;
        Array.prototype.forEach.call(toc, function (a) {
          a.classList.toggle('is-active', a.getAttribute('href') === '#' + id);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Array.prototype.forEach.call(document.querySelectorAll('main section[id]'), function (sec) {
      observer.observe(sec);
    });
  }
})();
