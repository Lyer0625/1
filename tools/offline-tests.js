/* 关系棱镜 · Service Worker 离线层断言集（1 项沙箱自检 + 11 项行为断言 = 12 项）
 *
 * 这不是 CI，是任何一台机器 30 秒能复跑的手工验证：
 *   打开站点任意页面（在线状态）→ F12 → Console → 整体粘贴本文件 → 回车。
 *   最后一行会打印 RP-OFFLINE n/12 通过，并给出一张明细表。
 *
 * 做法：把线上那份 sw.js 的源码读进来，放进一个同源隐藏 iframe 的全局里 eval，
 * 用假的 caches / fetch / Request / clients 顶掉浏览器 API，再按真实事件顺序
 * 调用 sw.js 自己注册的 fetch / activate 处理函数。测的是 sw.js 本体，不是抄写件。
 *
 * 覆盖：断源回落 + 标记注入、no-store 探测、慢网 1.5 秒兜底、正常联网不注入、
 * 未缓存页面断源说明页、首次访问写缓存、跨源不拦截、非 GET 不拦截、
 * 缓存写失败不影响页面、激活清旧版本缓存、已带标记不二次注入。
 */
(async function runOfflineSuite() {
  var SRC = 'sw.js';
  var results = [];
  function ok(name, cond, detail) {
    results.push({ name: name, pass: !!cond, detail: detail == null ? '' : String(detail) });
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function base() { return location.origin + '/'; }

  var src;
  try {
    var resp = await fetch(SRC, { cache: 'no-store' });
    src = await resp.text();
  } catch (e) {
    console.error('读不到 sw.js：请在站点页面的 Console 里运行本脚本', e);
    return null;
  }
  var CACHE_NAME = (src.match(/var CACHE = '([^']+)'/) || [, ''])[1];

  /* 同源 iframe：只为拿到同源 location，不把 sw.js 当脚本执行 */
  var frame = document.createElement('iframe');
  frame.style.display = 'none';
  frame.src = base() + 'sw.js';
  document.body.appendChild(frame);
  await new Promise(function (res) { frame.onload = res; setTimeout(res, 2000); });
  var w = frame.contentWindow;
  if (!w || !w.location || w.location.href.indexOf(base()) !== 0) {
    ok('沙箱 iframe 同源可用', false, w && w.location && w.location.href);
    console.table(results); frame.remove(); return results;
  }

  var HTML = '<!doctype html><html><head><title>t</title></head><body><h1>hi</h1></body></html>';
  var calls = { fetch: [], put: [], delete: [], respondWith: 0 };

  function mkRes(body, init) {
    var headers = Object.assign({ 'Content-Type': 'text/html; charset=utf-8' }, (init && init.headers) || {});
    return new Response(body, { status: (init && init.status) || 200, headers: headers });
  }
  function mkReq(o) {
    return {
      url: o.url, method: o.method || 'GET', mode: o.mode || 'navigate',
      destination: o.destination || 'document', headers: new Headers(),
      clone: function () { return mkReq(o); }
    };
  }

  /* 真实 CacheStorage 是按 URL 匹配的，'index.html' 这种相对写法要归一化，
     否则 sw.js 里第二道兜底 caches.match(urlWithoutSearch(...)) 永远命中不了 */
  function keyOf(x) {
    var u = (typeof x === 'string') ? x : (x && x.url) || '';
    try { u = new URL(u, base()).href; } catch (e) { /* 保留原样 */ }
    return u.split('?')[0];
  }

  var netMode = { kind: 'ok', body: HTML, delay: 0 };
  function FakeRequest(req, init) {
    if (req && typeof req === 'object') {
      this.url = req.url; this.method = req.method; this.mode = req.mode;
      this.destination = req.destination; this.headers = req.headers;
    } else { this.url = req; this.headers = new Headers(); }
    this.cache = (init && init.cache) || '';
  }

  var db = { 'relationship-prism-v8': {}, 'relationship-prism-v7': {} };
  db[CACHE_NAME] = {};
  db[CACHE_NAME][base() + 'index.html'] = mkRes(HTML);
  var openFails = false;

  function makeCache(name) {
    db[name] = db[name] || {};
    var store = db[name];
    return {
      match: function (req) {
        var vals = Object.keys(store).map(function (k) { return store[k]; });
        var k = keyOf(req);
        var hit = null;
        for (var i = 0; i < vals.length; i++) {
          if (Object.keys(store)[i] === k) { hit = vals[i]; break; }
        }
        return Promise.resolve(hit ? hit.clone() : null);
      },
      put: function (req, res) {
        var u = keyOf(req);
        calls.put.push(u);
        if (openFails) return Promise.reject(new Error('QuotaExceeded'));
        store[u] = res;
        return Promise.resolve();
      },
      add: function (u) {
        if (openFails) return Promise.reject(new Error('QuotaExceeded'));
        store[keyOf(u)] = mkRes(HTML); calls.put.push(u);
        return Promise.resolve();
      },
      keys: function () {
        return Promise.resolve(Object.keys(store).map(function (u) { return mkReq({ url: u }); }));
      }
    };
  }
  var cachesFake = {
    open: function (n) { return Promise.resolve(makeCache(n)); },
    keys: function () { return Promise.resolve(Object.keys(db)); },
    delete: function (n) { calls.delete.push(n); delete db[n]; return Promise.resolve(true); },
    match: function (req) { return makeCache(CACHE_NAME).match(req); }
  };

  function fakeFetch(req) {
    var url = typeof req === 'string' ? req : req.url;
    calls.fetch.push({ url: url, cache: (req && typeof req === 'object') ? req.cache : '', mode: req && req.mode, dest: req && req.destination });
    if (netMode.kind === 'down') return Promise.reject(new Error('net down'));
    var delay = netMode.delay;
    var body = netMode.body;
    return new Promise(function (resolve) {
      setTimeout(function () { resolve(mkRes(body)); }, delay);
    });
  }

  /* Window 上的 caches / fetch 在 Chrome 里是只读访问器，直接赋值会被静默忽略，
     必须用 defineProperty 顶掉，否则测的就不是沙箱而是真缓存 */
  function stub(target, name, value) {
    try { Object.defineProperty(target, name, { value: value, configurable: true, writable: true }); }
    catch (e) { target[name] = value; }
    return target[name] === value;
  }
  var stubbed = {
    fetch: stub(w, 'fetch', fakeFetch),
    caches: stub(w, 'caches', cachesFake),
    Request: stub(w, 'Request', FakeRequest),
    Response: stub(w, 'Response', Response),
    Headers: stub(w, 'Headers', Headers)
  };
  if (!stubbed.caches || !stubbed.fetch) {
    ok('沙箱能顶掉 caches / fetch', false, JSON.stringify(stubbed));
    frame.remove(); console.table(results); return results;
  }
  w.clientId = 'sandbox';
  try { Object.defineProperty(w, 'self', { value: w, configurable: true, writable: true }); } catch (e) { /* 已经是 w */ }
  w.addEventListener = function (type, fn) { (handlers[type] = handlers[type] || []).push(fn); };
  var handlers = {};
  w.skipWaiting = function () { return Promise.resolve(); };
  w.registration = { active: null, waiting: null };
  w.clients = { matchAll: function () { return Promise.resolve([]); }, claim: function () { return Promise.resolve([]); }, get: function () { return Promise.resolve(null); } };

  try {
    w.eval(src);
  } catch (e) {
    ok('sw.js 能在沙箱里求值', false, e && e.message);
    frame.remove(); console.table(results); return results;
  }
  ok('sw.js 在沙箱里注册了 install / activate / fetch', !!(handlers.install && handlers.activate && handlers.fetch),
    [handlers.install && 'install', handlers.activate && 'activate', handlers.fetch && 'fetch'].join('+'));

  function fireFetch(req) {
    var answered = false, p = null;
    (handlers.fetch || []).forEach(function (fn) {
      fn({ request: req, respondWith: function (x) { answered = true; calls.respondWith++; p = x; } });
    });
    if (!answered) return Promise.resolve(null);
    return Promise.resolve(p);
  }
  function indexReq() { return mkReq({ url: base() + 'index.html' }); }
  function reloadDoc() { db[CACHE_NAME][base() + 'index.html'] = mkRes(HTML); }

  /* T1 断源：已缓存文档 -> 本地副本 + offline 标记 */
  reloadDoc();
  netMode = { kind: 'down', delay: 0 };
  var r1 = await fireFetch(indexReq());
  var b1 = r1 ? await r1.text() : '';
  ok('T1 断源时回落到本地副本并注入 offline 标记', !!(r1 && r1.status === 200 && b1.indexOf('data-rp-offline') >= 0 && b1.indexOf('content="offline"') >= 0),
    'X-RP-Offline=' + (r1 && r1.headers.get('X-RP-Offline')));

  /* T2 文档探测必须 no-store：否则断源时浏览器磁盘缓存直接答上，标记永远不会注入（这个 bug 实测过，8 页只有 2 页出横幅） */
  var docCalls = calls.fetch.filter(function (c) { return c.dest === 'document' || c.mode === 'navigate'; });
  ok('T2 文档网络探测带 cache:no-store', docCalls.length > 0 && docCalls.every(function (c) { return c.cache === 'no-store'; }),
    docCalls.map(function (c) { return c.cache || '(未设)'; }).join(','));

  /* T3 慢网：1.5 秒内网络没回来 -> 先上本地副本，标 slow */
  reloadDoc();
  netMode = { kind: 'ok', body: HTML, delay: 4000 };
  var t0 = Date.now();
  var r3 = await fireFetch(indexReq());
  var dt = Date.now() - t0;
  var b3 = r3 ? await r3.text() : '';
  ok('T3 慢网 1.5 秒内回落到本地副本（标 slow）', !!(r3 && b3.indexOf('content="slow"') >= 0 && dt < 2600), dt + 'ms');

  /* T4 源站正常：原样返回网络响应，不注入标记 */
  netMode = { kind: 'ok', body: '<!doctype html><html><head></head><body>fresh-from-net</body></html>', delay: 0 };
  await sleep(80);
  var r4 = await fireFetch(indexReq());
  var b4 = r4 ? await r4.text() : '';
  ok('T4 源站正常时不注入离线标记', !!(r4 && b4.indexOf('fresh-from-net') >= 0 && b4.indexOf('data-rp-offline') < 0));

  /* T5 没缓存 + 断源 -> 可读说明页，而不是把异常抛给浏览器 */
  delete db[CACHE_NAME][base() + 'never-seen.html'];
  netMode = { kind: 'down', delay: 0 };
  await sleep(30);
  var r5 = await fireFetch(mkReq({ url: base() + 'never-seen.html' }));
  var b5 = r5 ? await r5.text() : '';
  ok('T5 未缓存页面在断源时返回可读说明页', !!(r5 && b5.indexOf('还没存到本地') >= 0),
    'status=' + (r5 && r5.status) + ' body=' + (b5 || '(空)').replace(/<[^>]+>/g, ' ').trim().slice(0, 24));

  /* T6 没缓存 + 联网 -> 正常返回并把文档写进缓存 */
  netMode = { kind: 'ok', body: HTML, delay: 0 };
  var before6 = calls.put.length;
  var r6 = await fireFetch(mkReq({ url: base() + 'brand-new.html' }));
  await sleep(150);
  ok('T6 首次在线访问会把文档写进缓存', !!(r6 && calls.put.length > before6), 'put ' + before6 + ' -> ' + calls.put.length);

  /* T7 跨源不拦截 */
  calls.respondWith = 0;
  await fireFetch(mkReq({ url: 'https://cdn.example.com/x.js', mode: 'cors', destination: 'script' }));
  ok('T7 跨源请求不拦截（不调 respondWith）', calls.respondWith === 0);

  /* T8 非 GET 不拦截 */
  calls.respondWith = 0;
  await fireFetch(mkReq({ url: base() + 'index.html', method: 'POST' }));
  ok('T8 非 GET 请求不拦截', calls.respondWith === 0);

  /* T9 缓存写入失败不影响页面 */
  netMode = { kind: 'ok', body: HTML, delay: 0 };
  openFails = true;
  var r9 = await fireFetch(indexReq());
  await sleep(120);
  openFails = false;
  ok('T9 缓存写入被拒时页面仍拿到 200 响应', !!(r9 && r9.status === 200), r9 && r9.status);

  /* T10 激活时清掉非当前版本的缓存 */
  db['relationship-prism-v8'] = {}; db['relationship-prism-v7'] = {};
  netMode = { kind: 'ok', body: HTML, delay: 0 };
  var delBefore = calls.delete.length;
  await new Promise(function (resolve) {
    (handlers.activate || []).forEach(function (fn) {
      fn({ waitUntil: function (p) { Promise.resolve(p).catch(function () { }); resolve(); } });
    });
    setTimeout(resolve, 500);
  });
  await sleep(400);
  ok('T10 激活时删除旧版本缓存', calls.delete.length > delBefore && db['relationship-prism-v8'] === undefined && db['relationship-prism-v7'] === undefined,
    'deleted=' + calls.delete.join(',') + ' left=' + Object.keys(db).join(','));

  /* T11 已带标记的文档不重复注入 */
  db[CACHE_NAME][base() + 'index.html'] = mkRes(HTML.replace('<head>', '<head><meta name="data-rp-offline" content="offline">'));
  netMode = { kind: 'down', delay: 0 };
  var r11 = await fireFetch(indexReq());
  var b11 = r11 ? await r11.text() : '';
  var hits = (b11.match(/data-rp-offline/g) || []).length;
  ok('T11 已带标记的文档不会被二次注入', hits === 1, '出现 ' + hits + ' 次');

  frame.remove();
  var pass = results.filter(function (r) { return r.pass }).length;
  console.log('%cRP-OFFLINE ' + pass + '/' + results.length + ' 通过', 'font-weight:bold;color:#e45a73');
  console.table(results);
  window.RPOfflineSuite = { pass: pass, total: results.length, results: results };
  return results;
})();
