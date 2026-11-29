/* 关系棱镜 · 断源实机回归（QA 用）
 *
 * 干什么：脚本自己起一个本机静态服务，用真实 Chrome（headless + CDP）把 9 个页面正常访问
 * 一遍，让 Service Worker 装好并把文档和静态资源写进缓存；然后**杀掉这个服务**——这才是
 * 真断源（TCP 直接连不上，SW 内部的 fetch 也会失败，绕不过去），再逐个导航，检查：
 *   1) 页面打得开（不是浏览器的 ERR_* 页）；
 *   2) sw.js 给 HTML 注入了 data-rp-offline 标记；
 *   3) 标题和正文还在，net.js 的离线提示条出现了。
 *
 * 为什么不用 CDP 的 Network.emulateNetworkConditions / Fetch.failRequest 单独断网：
 * 那两个域是按 session（页面 target）生效的，Service Worker 自己的 fetch 属于另一个
 * target，实测照样能连上源站，会得到「假离线」。所以这里直接停掉源站。
 *
 * 用法:
 *   ELECTRON_RUN_AS_NODE=1 "/Applications/Qoder CN.app/Contents/MacOS/Qoder CN" \
 *     tools/offline-live.js
 *   可选：第二个参数传站点根目录（默认 ../rough-site）
 *
 * 输出: 每页一行 PASS/FAIL + 末尾 n/9；退出码 0 表示全过。
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CDP_PORT = 9335;
const SITE_PORT = Number(process.env.RP_OFFLINE_PORT || 0); /* 0 = 让系统分配空闲端口 */
const PROFILE = '/tmp/prism-offline-profile';
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'rough-site'));
var BASE = null;

function freePort() {
  const net = require('net');
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close(() => resolve(p));
    });
  });
}

const PAGES = [
  'index.html', 'quiz.html', 'quiz-pro.html', 'pattern.html',
  'report.html', 'pair.html', 'theater.html', 'assurance.html', 'evidence.html'
];

function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.events = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }
  send(method, params, sessionId) {
    const id = ++this.id;
    const payload = { id, method, params: params || {} };
    if (sessionId) payload.sessionId = sessionId;
    this.ws.send(JSON.stringify(payload));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async waitEvent(method, timeoutMs, fromLen) {
    const start = fromLen || 0;
    for (let t = 0; t < (timeoutMs || 20000); t += 100) {
      for (let i = start; i < this.events.length; i += 1) {
        if (this.events[i].method === method) return this.events[i];
      }
      await wait(100);
    }
    throw new Error('timeout waiting ' + method);
  }
}

/* 只用 net + http 模块，不用全局 fetch（undici）。
   undici 在「服务端正在启动/被杀」时会解析到半截响应，抛出内部
   assert(!this.paused)，是个不可 catch 的 uncaughtException，会把整个脚本带崩。
   这里全部改成可捕获的错误处理。 */
function tcpOpen(host, p, timeoutMs) {
  const net = require('net');
  return new Promise((resolve) => {
    const sock = net.connect(p, host);
    const done = (v) => { sock.destroy(); resolve(v); };
    sock.setTimeout(timeoutMs || 400);
    sock.once('connect', () => done(true));
    sock.once('error', () => done(false));
    sock.once('timeout', () => done(false));
  });
}

function httpGetJson(url, timeoutMs) {
  const http = require('http');
  return new Promise((resolve) => {
    let settled = false;
    const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
    let req;
    try {
      req = http.get(url, { timeout: timeoutMs || 1500 }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { body += c; });
        res.on('error', () => finish(null));
        res.on('end', () => {
          if (res.statusCode !== 200) { finish(null); return; }
          try { finish(JSON.parse(body)); } catch (e) { finish(null); }
        });
      });
    } catch (e) { finish(null); return; }
    req.on('timeout', () => { req.destroy(); finish(null); });
    req.on('error', () => finish(null));
  });
}

async function getWsUrl() {
  for (let i = 0; i < 60; i += 1) {
    const info = await httpGetJson('http://127.0.0.1:' + CDP_PORT + '/json/version');
    if (info && info.webSocketDebuggerUrl) return info.webSocketDebuggerUrl;
    await wait(250);
  }
  throw new Error('chrome devtools endpoint not reachable');
}

async function waitForServer(up) {
  for (let i = 0; i < 40; i += 1) {
    if (await tcpOpen('127.0.0.1', Number(BASE.split(':')[2])) === up) return true;
    await wait(250);
  }
  return false;
}

(async function main() {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) throw new Error('站点根目录不对: ' + ROOT);
  /* 干净档案：复用旧 profile 时，上一版的 CacheStorage 可能还在，
     断源后命中的是老缓存 → 假 PASS。每次跑都当新用户冷启动。 */
  fs.rmSync(PROFILE, { recursive: true, force: true });
  fs.mkdirSync(PROFILE, { recursive: true });

  const port = SITE_PORT || await freePort();
  BASE = 'http://127.0.0.1:' + port;
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'],
    { cwd: ROOT, stdio: 'ignore' });
  let serverExited = null;
  server.on('exit', (code) => { serverExited = code; });
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run',
    '--user-data-dir=' + PROFILE,
    '--remote-debugging-port=' + CDP_PORT,
    '--window-size=1280,900',
    'about:blank'
  ], { stdio: 'ignore' });

  let fails = 0;
  try {
    if (!await waitForServer(true)) {
      throw new Error('本机静态服务起不来（端口 ' + port + '，子进程退出码 ' + serverExited + '）');
    }
    const ws = new WebSocket(await getWsUrl());
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve); ws.addEventListener('error', reject);
    });
    const cdp = new CDP(ws);
    const { targetId } = await cdp.send('Target.createTarget', { url: BASE + '/index.html' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Network.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);

    /* 1) 联网预热：逐页访问，让 SW 安装 + 预缓存 */
    for (const p of PAGES) {
      const from = cdp.events.length;
      const lp = cdp.waitEvent('Page.loadEventFired', 20000, from).catch(() => {});
      await cdp.send('Page.navigate', { url: BASE + '/' + p }, sessionId);
      await lp;
      await wait(400);
    }
    await wait(6000); /* 等 SW install/activate + precache 写完（190+ 条目） */

    const swInfo = await cdp.send('Runtime.evaluate', {
      expression: `(async () => {
        var reg = await navigator.serviceWorker.getRegistration();
        var keys = await caches.keys();
        var n = 0;
        for (var k of keys) { var c = await caches.open(k); n += (await c.keys()).length; }
        return JSON.stringify({ ctrl: !!navigator.serviceWorker.controller, keys: keys, entries: n });
      })()`,
      awaitPromise: true, returnByValue: true
    }, sessionId);
    console.log('预热后 SW 状态:', swInfo.result.value);

    /* 2) 真断源：杀掉源站进程，同时把网络状态也标成离线（让 navigator.onLine 为 false）
          注意这里用 TCP 探测而不是 fetch：源站被杀时正在保活的连接会被撕断，
          undici 解析半截响应会抛内部 assert，把脚本整个带崩。 */
    server.kill('SIGTERM');
    const confirmedDown = await waitForServer(false);
    if (!confirmedDown) console.log('  警告：源站似乎还在监听');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1
    }, sessionId);

    /* 3) 断源后逐页导航 */
    for (const p of PAGES) {
      const from = cdp.events.length;
      const lp = cdp.waitEvent('Page.loadEventFired', 20000, from).catch(() => {});
      await cdp.send('Page.navigate', { url: BASE + '/' + p }, sessionId);
      await lp;
      await wait(800);
      const r = await cdp.send('Runtime.evaluate', {
        expression: `(() => {
          var m = document.querySelector('meta[name="data-rp-offline"]');
          var h1 = document.querySelector('h1');
          var banner = document.querySelector('.rp-net-banner');
          var bad = /^(ERR_|加载失败|This site can)/i.test((document.body && document.body.innerText || '').slice(0, 40));
          return JSON.stringify({
            mark: m ? m.getAttribute('content') : null,
            h1: h1 ? h1.textContent.trim().slice(0, 16) : null,
            bodyLen: (document.body && document.body.innerText || '').length,
            banner: banner ? banner.textContent.slice(0, 20) : null,
            errPage: bad,
            online: navigator.onLine
          });
        })()`,
        returnByValue: true
      }, sessionId);
      const d = JSON.parse(r.result.value);
      const pass = !!d.mark && !!d.h1 && d.bodyLen > 200 && !!d.banner && !d.errPage;
      if (!pass) fails += 1;
      console.log((pass ? 'PASS ' : 'FAIL ') + p.padEnd(15) +
        ' 标记=' + (d.mark || '无') + ' 标题=' + (d.h1 || '无') +
        ' 正文字数=' + d.bodyLen + ' 提示条=' + (d.banner || '无') +
        (d.errPage ? ' [错误页!]' : '') + (d.online ? ' [navigator.onLine=true]' : ''));
    }

    console.log('\n断源回归 ' + (PAGES.length - fails) + '/' + PAGES.length + ' 通过');
  } finally {
    try { server.kill('SIGTERM'); } catch (e) { }
    chrome.kill('SIGTERM');
  }
  process.exit(fails ? 1 : 0);
})().catch((error) => { console.error('FAILED', error.message); process.exit(2); });
