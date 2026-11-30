/* 关系棱镜 · 离线服务工作者
 *
 * 只做两件事：
 *   1）把站点自己的静态文件提前存进浏览器缓存；
 *   2）断网或网络很慢时，直接用缓存里的版本回应页面请求。
 *
 * 隐私边界（和 assurance.html 里的自证一致）：
 *   - 只处理本站同源请求；任何跨源请求一律直接放行，不读、不写、不记录。
 *   - 不收集任何访问数据，没有统计脚本，不上传任何用户输入。
 *   - 缓存里只有页面、样式、脚本、图片；用户的答案永远只存在浏览器 localStorage 里，SW 不碰。
 */
'use strict';

/* v15：两条改动合到一个版本 ——
   1) 首页剧场预告带由深色舞台改为浅色半透明（透出底层封面），站点绝对地址换成新发布地址；
   2) 桌面两栏首屏收起示例卡上的对话气泡与小棱头像，修掉压住左栏小字的重叠。
   静态资源内容变了，必须换缓存名才能让老用户拿到新样式。 */
var CACHE = 'relationship-prism-v15';

var CORE = [
  './',
  'index.html',
  'quiz.html',
  'quiz-pro.html',
  'pattern.html',
  'report.html',
  'pair.html',
  'theater.html',
  'assurance.html',
  'evidence.html',
  'css/style.css',
  'css/anime-theme.css',
  'js/app.js',
  'js/engine.js',
  'js/contexts.js',
  'js/anime.js',
  'js/intro.js',
  'js/net.js',
  'js/sfx.js',
  'js/quiz.js',
  'js/quiz-pro.js',
  'js/pattern-page.js',
  'js/report.js',
  'js/ai-coach.js',
  'js/pair.js',
  'js/theater.js',
  'js/assurance.js',
  'js/evidence.js',
  'js/evidence-refs.js',
  'assets/favicon.svg',
  'assets/bg-hero.jpg',
  'assets/bg-quiz.jpg',
  'assets/bg-pattern.jpg',
  'assets/bg-report.jpg',
  'assets/bg-theater.jpg',
  'assets/mascot-prism.jpg',
  'assets/mascot-duo.jpg',
  'assets/promo-intro.jpg'
];

/* v8 新增：纵深图层、立绘、标题字体、真 3D 棱镜（three.js 本地化，不请求外网） */
var DEPTH = [
  'js/depth.js',
  'js/hero-gl.js',
  'js/vendor/three.module.min.js',
  'assets/depth-sky.jpg',
  'assets/depth-mid.jpg',
  'assets/depth-fore.jpg',
  'assets/mascot-tachie.png',
  'assets/mascot-tachie-blink.png',
  'assets/fonts/noto-serif-sc.css'
];

/* 标题字体分片：按 unicode-range 分块，缺一片只影响那一块的字形 */
var FONT_SHARDS = [];
for (var wt = 0; wt < 2; wt++) {
  for (var chunk = 0; chunk < 5; chunk++) {
    var weight = wt ? '900' : '700';
    var idx = chunk < 10 ? '0' + chunk : String(chunk);
    FONT_SHARDS.push('assets/fonts/noto-serif-sc-' + weight + '-' + idx + '.woff2');
  }
}

/* 16 型人格头像：运行时按 MBTI 码取，先探测再缓存，取不到的就跳过 */
var AVATARS = [
  'intj', 'intp', 'entj', 'entp',
  'infj', 'infp', 'enfj', 'enfp',
  'istj', 'istp', 'estj', 'estp',
  'isfj', 'isfp', 'esfj', 'esfp'
].map(function (code) { return 'assets/avatars/' + code + '.jpg'; });

async function addAll(list) {
  var cache = await caches.open(CACHE);
  await Promise.all(list.map(function (url) {
    return cache.add(url).catch(function () { /* 单个文件缺失不影响整体 */ });
  }));
}

self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    /* 第一层：首屏必需，装完就接管 */
    await addAll(CORE);
    await sizeReport(true).catch(function () { /* 统计失败不影响安装 */ });
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
    notify();
  })());
  /* 第二层：纵深图层、字体分片、16 型精灵、three.js —— 慢慢补，不抢首屏带宽 */
  event.waitUntil((async function () {
    await new Promise(function (r) { setTimeout(r, 2500); });
    await addAll(DEPTH.concat(FONT_SHARDS, AVATARS));
    await sizeReport(true).catch(function () { /* 忽略 */ });
    notify();
  })());
});

function notify() {
  return self.clients.matchAll({ includeUncontrolled: true }).then(function (list) {
    list.forEach(function (c) {
      try { c.postMessage({ type: 'rp-ready', cache: CACHE }); } catch (e) { /* 忽略 */ }
    });
  });
}

function originOf(u) {
  try { return new URL(u, self.location.href).origin; } catch (e) { return ''; }
}

self.addEventListener('message', function (event) {
  var data = event.data || {};
  if (data.type === 'rp-ping') notify();
  if (data.type === 'rp-clear') {
    event.waitUntil(caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return caches.delete(k); })).then(function () { return keys; });
    }).then(function (deleted) {
      if (event.source) {
        try { event.source.postMessage({ type: 'rp-size', id: data.id, info: { ok: true, deleted: deleted, entries: 0, bytes: 0, keys: [], perCache: [] } }); } catch (e) { /* 忽略 */ }
      }
    }));
  }
  if (data.type === 'rp-size') {
    event.waitUntil(sizeReport(true).then(function (info) {
      if (event.source) {
        try { event.source.postMessage({ type: 'rp-size', id: data.id, info: info }); } catch (e) { /* 忽略 */ }
      }
    }));
  }
});

/* 由 SW 自己统计缓存：页面里直接读 CacheStorage 在部分环境下会卡住，SW 里读是可靠的。
   统计结果同时写成缓存里的 rp-stats.json，方便离线自查页直接读。 */
var STATS_FILE = 'rp-stats.json';

async function sizeReport(withFile) {
  try {
    var keys = await caches.keys();
    var perCache = [];
    var entries = 0;
    var bytes = 0;
    for (var i = 0; i < keys.length; i++) {
      var cache = await caches.open(keys[i]);
      var reqs = await cache.keys();
      var cBytes = 0;
      for (var j = 0; j < reqs.length; j++) {
        try {
          var res = await cache.match(reqs[j]);
          if (!res) continue;
          var len = parseInt(res.headers.get('content-length') || '0', 10);
          if (len > 0) { cBytes += len; continue; }
          var blob = await res.blob();
          cBytes += blob.size;
        } catch (e) { /* 单条读不到就跳过 */ }
      }
      entries += reqs.length;
      bytes += cBytes;
      perCache.push({ key: keys[i], entries: reqs.length, bytes: cBytes });
    }
    var info = {
      ok: true,
      keys: keys,
      entries: entries,
      bytes: bytes,
      files: perCache.map(function (x) { return x.key + ' → ' + x.entries + ' 个文件'; }),
      perCache: perCache,
      at: new Date().toISOString()
    };
    if (withFile) {
      try {
        var cache = await caches.open(CACHE);
        await cache.put(STATS_FILE, new Response(JSON.stringify(info), {
          headers: { 'Content-Type': 'application/json' }
        }));
      } catch (e) { /* 写统计文件失败不影响主流程 */ }
    }
    return info;
  } catch (error) {
    return { ok: false, error: String(error && error.message || error) };
  }
}

self.addEventListener('fetch', function (event) {
  var req = event.request;

  /* 只服务同源 GET；跨源、POST、带范围的下载一律放行不处理 */
  if (req.method !== 'GET') return;
  if (originOf(req.url) !== originOf(self.location.href)) return;

  var dest = req.destination;
  if (dest === 'document' || req.mode === 'navigate') {
    event.respondWith(fromNetworkThenCache(req));
    return;
  }
  /* 静态资源：先用缓存的，后台悄悄更新 */
  event.respondWith(staleWhileRevalidate(req));
});

async function fromNetworkThenCache(req) {
  var hit = (await caches.match(req, { ignoreSearch: true })) || (await caches.match(urlWithoutSearch(req.url)));

  /* 探测网络时必须绕过浏览器自己的磁盘缓存：否则源站已经不可达，浏览器还是会拿
     磁盘里那份「还没过期」的旧文档答上，Service Worker 以为网络正常，
     离线标记就不会注入，用户看不到「现在没网」的提示。实测就是这个原因，
     当时（站点 8 个页面）只有 2 个页面出现过横幅。改成 no-store 后每次都真问一次源站。 */
  var probe;
  try { probe = new Request(req, { cache: 'no-store' }); } catch (e) { probe = req; }

  /* 没存过这一页：只能等网络；真失败了才给「还没缓存」的说明页 */
  if (!hit) {
    try {
      var fresh = await fetch(probe);
      if (fresh && fresh.ok) {
        var copy = null;
        try { copy = fresh.clone(); } catch (e) { copy = null; }
        if (copy) save(req, copy);
      }
      return fresh;
    } catch (error) {
      return offlinePage(req.url);
    }
  }

  /* 存过这一页：网络和「本地副本」赛跑，1.5 秒内网络没回来就先上本地副本 */
  var timer = null;
  var net = fetch(probe).then(function (res) {
    /* 必须在把 res 交给页面之前先 clone，否则正文被读过后 clone 会报错 */
    if (res && res.ok) {
      var copy = null;
      try { copy = res.clone(); } catch (e) { copy = null; }
      if (copy) save(req, copy);
    }
    return res;
  });
  var guard = new Promise(function (resolve) {
    timer = setTimeout(function () { resolve('SLOW'); }, 1500);
  });
  var outcome = null;
  try {
    outcome = await Promise.race([net, guard]);
  } catch (error) {
    outcome = 'FAILED';
  }
  if (timer) clearTimeout(timer);
  if (outcome === 'SLOW') return withOfflineFlag(hit, 'slow');
  if (outcome === 'FAILED') return withOfflineFlag(hit, 'offline');
  if (outcome instanceof Response) return outcome;
  return withOfflineFlag(hit, 'offline');
}

/* 断网或慢网时给缓存的 HTML 打一个标记，页面里的 js/net.js 读到就显示对应提示条 */
async function withOfflineFlag(response, reason) {
  try {
    var body = await response.text();
    if (body.indexOf('data-rp-offline') < 0) {
      body = body.replace('<head>', '<head><meta name="data-rp-offline" content="' + (reason || 'offline') + '">');
    }
    return new Response(body, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-RP-Offline': reason || 'offline' }
    });
  } catch (e) {
    console.log('RP-OFFLINE-FLAG-ERR', String(e && e.message || e));
    return response;
  }
}

function urlWithoutSearch(u) {
  try {
    var x = new URL(u, self.location.href);
    x.search = '';
    return x.pathname.split('/').pop() || 'index.html';
  } catch (e) {
    return 'index.html';
  }
}

async function staleWhileRevalidate(req) {
  var cache = await caches.open(CACHE);
  var hit = await cache.match(req, { ignoreSearch: true });
  var refresh = fetch(req).then(function (res) {
    if (res && res.ok) {
      var copy = null;
      try { copy = res.clone(); } catch (e) { copy = null; }
      if (copy) save(req, copy);
    }
    return res;
  }).catch(function () { return null; });
  return hit || refresh || networkFail(req);
}

/* 后台写缓存：clone 好的副本单独存，失败也不影响已经返回给页面的内容 */
function save(req, copy) {
  caches.open(CACHE).then(function (c) {
    return c.put(req, copy);
  }).catch(function () { /* 缓存写失败就算了 */ });
}

function networkFail(req) {
  return new Response('', { status: 503, statusText: 'offline' });
}

function offlinePage(u) {
  var name = urlWithoutSearch(u);
  var html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8">'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">'
    + '<title>现在没有网 · 关系棱镜</title><style>'
    + 'body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fff7f1;'
    + 'color:#33263d;font-family:system-ui,-apple-system,"PingFang SC",sans-serif;text-align:center;padding:24px}'
    + '.card{max-width:420px;background:#fffdfb;border:2px solid #33263d;border-radius:24px;'
    + 'box-shadow:8px 8px 0 #ffd0da;padding:28px 22px}'
    + 'h1{font-size:22px;margin:0 0 10px}p{font-size:15px;line-height:1.7;margin:0 0 8px;color:#5f4d63}'
    + 'small{color:#6f5f72;font-size:12.5px}</style></head><body><div class="card">'
    + '<h1>这一页还没存到本地</h1>'
    + '<p>你现在没网，而 <b>' + name + '</b> 还没被缓存过。'
    + '连上网打开一次，之后就能离线看了。</p>'
    + '<p>之前测过的结果都存在你自己的浏览器里，不会因为断网丢失。</p>'
    + '<small>关系棱镜 · 数据只留在本机</small></div></body></html>';
  return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
