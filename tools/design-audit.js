/* 设计体检脚本（QA 用，不参与站点运行）
   用法：node tools/design-audit.js [端口前缀 URL] [输出 json]
        默认 http://127.0.0.1:8765 ，输出 tools/design-audit.json
   对 9 个页面 × 2 个视口（390 / 1440）量测：
     · 命中区：可点击控件里 min(w,h) < 44px 与 < 24px 的个数（Apple HIG 44 / WCAG 2.5.8 24）
     · 字号：可见文本节点的字号分布、< 12px 的个数
     · 间距：出现的 margin/padding 像素值种类数（刻度收敛用）
     · 溢出：横向溢出容器的个数（改字号后用来抓回归）
     · 图片：缺 width/height 或缺 loading="lazy" 的 img
     · 控制台：error/warning 条数
   只做只读量测，不改任何文件。
*/
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9334;
const PROFILE = '/tmp/prism-audit-profile';
const BASE = process.argv[2] || 'http://127.0.0.1:8765';
const OUT = process.argv[3] || path.join(__dirname, 'design-audit.json');
const PAGES = ['index.html', 'quiz.html', 'quiz-pro.html', 'pattern.html', 'report.html', 'pair.html', 'theater.html', 'assurance.html', 'evidence.html'];
const VIEWS = [{ w: 390, h: 844 }, { w: 1440, h: 900 }];

const SCRIPT = `
var out = {};
var click = [].slice.call(document.querySelectorAll('a[href],button,input,select,textarea,[role=button]'));
var t44 = 0, t24 = 0, tTotal = 0, worst = [];
click.forEach(function (e) {
  var r = e.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return;
  if (getComputedStyle(e).display === 'none' || getComputedStyle(e).visibility === 'hidden') return;
  if (r.top > document.documentElement.scrollHeight || r.bottom < 0) return;
  tTotal++;
  var m = Math.min(r.width, r.height);
  if (m < 44) t44++;
  if (m < 24) { t24++; if (worst.length < 10) worst.push((e.tagName||'')+'.'+String(e.className||'').slice(0,22)+' '+Math.round(r.width)+'x'+Math.round(r.height)); }
});
out.tapTotal = tTotal; out.tapUnder44 = t44; out.tapUnder24 = t24; out.tapWorst = worst;
var groups = {};
click.forEach(function (e) {
  var r = e.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return;
  if (Math.min(r.width, r.height) >= 44) return;
  var key = (e.id ? '#' + e.id : '') + (e.className ? '.' + String(e.className).trim().split(/\s+/).join('.') : '');
  key = e.tagName.toLowerCase() + (key || '');
  var p = e.parentElement;
  if (p && p.className) key = String(p.className).trim().split(/\s+/)[0] + ' > ' + key;
  var g = groups[key] || (groups[key] = { n: 0, h: Math.round(r.height) });
  g.n++;
});
out.tapGroups = groups;
var sizes = {}, tiny = 0, tinySample = [];
[].slice.call(document.querySelectorAll('body *')).forEach(function (e) {
  if (e.children.length > 0) return;
  var txt = (e.textContent || '').trim();
  if (!txt) return;
  var cs = getComputedStyle(e);
  if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return;
  var fs = Math.round(parseFloat(cs.fontSize) * 10) / 10;
  sizes[fs] = (sizes[fs] || 0) + 1;
  if (fs < 12) { tiny++; if (tinySample.length < 8) tinySample.push(fs + 'px ' + String(e.className||'').slice(0,20) + ' “' + txt.slice(0, 10) + '”'); }
});
out.fontSteps = Object.keys(sizes).length;
out.fontSizes = sizes;
out.under12 = tiny;
out.under12Sample = tinySample;
var pads = {};
[].slice.call(document.querySelectorAll('body *')).forEach(function (e) {
  var cs = getComputedStyle(e);
  ['marginTop','marginBottom','paddingTop','paddingBottom','paddingLeft','paddingRight'].forEach(function (p) {
    var v = Math.round(parseFloat(cs[p]) || 0);
    if (v > 0) pads[v] = (pads[v] || 0) + 1;
  });
});
out.padSteps = Object.keys(pads).length;
var doc = document.documentElement, over = [], bodyW = doc.clientWidth;
function clipped(e) {
  var p = e.parentElement;
  while (p) {
    var ox = getComputedStyle(p).overflowX;
    if (ox === 'hidden' || ox === 'clip' || ox === 'auto' || ox === 'scroll') return true;
    p = p.parentElement;
  }
  return false;
}
[].slice.call(document.querySelectorAll('body *')).forEach(function (e) {
  if (e.classList && e.classList.contains('skip-link')) return;
  var r = e.getBoundingClientRect();
  if (r.width <= 0) return;
  if (r.right > bodyW + 2 || r.left < -2) {
    if (getComputedStyle(e).position === 'fixed') return;
    if (clipped(e)) return;
    if (over.length < 8) over.push(String(e.tagName)+'.'+String(e.className||'').slice(0,20)+' '+Math.round(r.left)+'→'+Math.round(r.right));
  }
});
out.overflow = over.length;
out.overflowSample = over;
var imgs = [].slice.call(document.querySelectorAll('img'));
out.imgTotal = imgs.length;
out.imgNoSize = imgs.filter(function (i) { return !i.getAttribute('width') || !i.getAttribute('height'); }).length;
out.imgNoLazy = imgs.filter(function (i) { return i.getAttribute('loading') !== 'lazy' && !i.closest('[data-critical-img]'); }).length;
out.scrollH = document.body.scrollHeight;
return out;
`;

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
      } else if (msg.method) this.events.push(msg);
    });
  }
  send(method, params, sessionId) {
    const id = ++this.id;
    const payload = { id, method, params: params || {} };
    if (sessionId) payload.sessionId = sessionId;
    this.ws.send(JSON.stringify(payload));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  waitEvent(method, timeoutMs) {
    const found = this.events.find((e) => e.method === method);
    if (found) return Promise.resolve(found);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout ' + method)), timeoutMs || 20000);
      const check = (ev) => { if (ev.method === method) { clearTimeout(timer); resolve(ev); } };
      this.ws.addEventListener('message', (raw) => check(JSON.parse(raw.data)));
    });
  }
}

(async function main() {
  fs.mkdirSync(PROFILE, { recursive: true });
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--user-data-dir=' + PROFILE, '--remote-debugging-port=' + PORT,
    '--window-size=1440,900', 'about:blank'
  ], { stdio: 'ignore' });

  const report = { at: new Date().toISOString(), base: BASE, pages: {} };
  try {
    let wsUrl = null;
    for (let i = 0; i < 60 && !wsUrl; i += 1) {
      try { const res = await fetch('http://127.0.0.1:' + PORT + '/json/version'); if (res.ok) wsUrl = (await res.json()).webSocketDebuggerUrl; } catch (e) { /* wait */ }
      if (!wsUrl) await wait(250);
    }
    if (!wsUrl) throw new Error('chrome devtools endpoint not reachable');
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
    const cdp = new CDP(ws);

    for (const page of PAGES) {
      report.pages[page] = {};
      for (const view of VIEWS) {
        const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
        const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
        await cdp.send('Page.enable', {}, sessionId);
        await cdp.send('Runtime.enable', {}, sessionId);
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: view.w, height: view.h, deviceScaleFactor: 1, mobile: false }, sessionId);
        const msgs = [];
        cdp.events.length = 0;
        await cdp.send('Page.navigate', { url: BASE + '/' + page }, sessionId);
        try { await cdp.waitEvent('Page.loadEventFired', 20000); } catch (e) { /* 继续量测 */ }
        await wait(view.w === 1440 ? 1400 : 900);
        const ev = await cdp.send('Runtime.evaluate', {
          expression: '(async () => {' + SCRIPT + '})()', awaitPromise: true, returnByValue: true
        }, sessionId);
        const metrics = ev.result ? ev.result.value : { error: String(ev.exceptionDetails) };
        const logRes = cdp.events.filter((m) => m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')).length;
        metrics.consoleErrors = logRes;
        report.pages[page]['' + view.w] = metrics;
        await cdp.send('Target.closeTarget', { targetId });
      }
      process.stdout.write('· ' + page + ' ok\n');
    }
  } finally {
    chrome.kill('SIGTERM');
  }

  fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
  const sum = (w) => {
    let t44 = 0, t24 = 0, tiny = 0, steps = 0, over = 0, errs = 0;
    PAGES.forEach((p) => {
      const m = report.pages[p] && report.pages[p][w];
      if (!m) return;
      t44 += m.tapUnder44 || 0; t24 += m.tapUnder24 || 0; tiny += m.under12 || 0;
      steps += m.fontSteps || 0; over += m.overflow || 0; errs += m.consoleErrors || 0;
    });
    return { width: w, under44: t44, under24: t24, textUnder12: tiny, fontStepsSum: steps, overflowNodes: over, consoleErr: errs };
  };
  console.log(JSON.stringify({ out: OUT, summary: [sum('390'), sum('1440')] }, null, 2));
  process.exit(0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
