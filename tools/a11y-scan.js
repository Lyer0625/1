/* 关系棱镜 · 无障碍/对比度复扫（QA 用）
 *
 * 把 tools/a11y-measure.js 里那段页面内量测脚本，用真实 Chrome（headless + CDP）
 * 跑遍 9 个页面，汇总成一份 JSON。量的是：
 *   · 可见控件数、无名控件（缺可访问名）列表
 *   · 可见文字节点数，其中「底色可用解析式算出来」的 solidNodes 与
 *     「压在插画/渐变图上、只能靠截图像素取样」的 layeredNodes
 *   · contrastFails：解析式口径下低于 WCAG AA 的文字（大字 3:1，其余 4.5:1）
 *   · minSolid：解析式里最差的对比度，附元素与字号
 * layeredNodes 那部分由 tools/pixel-contrast.py 单独取样，不在这里出结论。
 *
 * 用法:
 *   ELECTRON_RUN_AS_NODE=1 "/Applications/Qoder CN.app/Contents/MacOS/Qoder CN" \
 *     tools/a11y-scan.js [站点 URL] [输出 json]
 *   默认 http://127.0.0.1:8765 ，输出 qa/a11y-scan.json
 *
 * 端口 9337，避开 cdp_shot(9333)/design-audit(9334)/offline-live(9335)/suite(9336)。
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9337;
const PROFILE = '/tmp/prism-a11y-profile';
const BASE = (process.argv[2] || 'http://127.0.0.1:8765').replace(/\/$/, '');
const OUT = path.resolve(process.argv[3] || path.join(__dirname, '..', 'qa', 'a11y-scan.json'));
const VIEW = { w: 1440, h: 900 };
const PAGES = ['index.html', 'quiz.html', 'quiz-pro.html', 'pattern.html',
  'report.html', 'pair.html', 'theater.html', 'assurance.html', 'evidence.html'];

/* 量测函数本身是模块（tools/a11y-measure.js），这里 toString 成表达式注入页面。
   注意：外层括号 + 立即调用，返回值是 JSON 字符串，避免对象被 CDP 截断。 */
const MEASURE = '(' + require('./a11y-measure.js').toString() + ')()';

/* 先把整页滚一遍，把 IntersectionObserver 的 .reveal 入场全部触发，再回到顶部。
   不这么做的话：入场容器 opacity:0 的节点会被量测器判为「没画在屏幕上」而跳过，
   首页只能量到 53 个文字节点（滚完能覆盖 118 个）——覆盖率假低；
   反过来如果不跳过，那些节点又会产生 1.0~1.3 的假低对比。
   先触发再量，两个问题一起解决。 */
const REVEAL_SWEEP = `(async function () {
  /* 首页有一次性的开场弹层：html.intro-open 把 overflow 锁成 hidden，
     不关掉就滚不动，整页只能量到首屏 55 个节点。这里等价于用户点一下关闭。 */
  var closed = false;
  var btn = document.getElementById('intro-close') || document.querySelector('[data-intro-close]');
  if (btn && document.documentElement.classList.contains('intro-open')) {
    btn.click();
    closed = true;
    await new Promise(function (r) { setTimeout(r, 420); });
  }
  var step = Math.round(innerHeight * 0.7);
  var max = document.documentElement.scrollHeight;
  for (var y = 0; y < max; y += step) {
    window.scrollTo(0, y);
    await new Promise(function (r) { setTimeout(r, 130); });
  }
  window.scrollTo(0, 0);
  await new Promise(function (r) { setTimeout(r, 260); });
  /* 滚回顶部后，.reveal 的 is-in 会被观察器按「离开视口」再摘掉，
     所以不能靠滚动来保留入场态。这里直接把入场终态钉住：入场动画只改
     opacity/transform 的起始值，钉成终态等于「用户已经滚到这里、动画放完」，
     量的是静止状态下的真实配色。 */
  var forced = 0;
  [].slice.call(document.querySelectorAll('.reveal')).forEach(function (e) {
    if (!e.classList.contains('is-in')) { e.classList.add('is-in'); forced += 1; }
    e.style.opacity = '1';
    e.style.transform = 'none';
  });
  /* 但「钉住 is-in」只保证类在，过渡本身还在跑：首页 .stat-inner > .stat 是
     opacity 0→1 / .5s，并按 nth-child 排 .09/.18/.27s 延迟，且它自己不是 .reveal，
     inline 改不到它。结果量测撞在动画中途，抓到一串 0.49/0.67/0.79 的「阶梯」——
     看起来像四档渐隐配色，其实是同一个元素在不同延迟阶段的瞬时 alpha（假告警）。
     这里注入一张表把过渡/动画直接关掉：add is-in 之后终态立即生效，
     量到的才是用户静止状态下真正读到的颜色。 */
  var st = document.createElement('style');
  st.id = 'rp-qa-notransition';
  st.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
  document.head.appendChild(st);
  var stats = 0;
  [].slice.call(document.querySelectorAll('.stat-inner > .stat, .stat')).forEach(function (e) {
    e.style.opacity = '1';
    e.style.transform = 'none';
    stats += 1;
  });
  await new Promise(function (r) { setTimeout(r, 120); });
  var pinned = [].slice.call(document.querySelectorAll('.stat-inner > .stat')).map(function (e) {
    return Math.round(parseFloat(getComputedStyle(e).opacity) * 100) / 100;
  });
  var hidden = [].slice.call(document.querySelectorAll('.reveal')).filter(function (e) {
    return !e.classList.contains('is-in');
  }).length;
  return JSON.stringify({
    reveals: document.querySelectorAll('.reveal').length, notIn: hidden, forced: forced,
    stats: stats, pinned: pinned,
    h: document.documentElement.scrollHeight, closedIntro: closed,
    scrollLocked: getComputedStyle(document.documentElement).overflow === 'hidden'
  });
})()`;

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

async function getWsUrl() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:' + PORT + '/json/version');
      if (res.ok) return (await res.json()).webSocketDebuggerUrl;
    } catch (e) { /* not up yet */ }
    await wait(250);
  }
  throw new Error('chrome devtools endpoint not reachable');
}

(async function main() {
  fs.rmSync(PROFILE, { recursive: true, force: true });
  fs.mkdirSync(PROFILE, { recursive: true });
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--user-data-dir=' + PROFILE,
    '--remote-debugging-port=' + PORT,
    '--window-size=' + VIEW.w + ',' + VIEW.h,
    'about:blank'
  ], { stdio: 'ignore' });

  const out = { at: new Date().toISOString(), base: BASE, viewport: VIEW.w + 'x' + VIEW.h, pages: {} };
  let totalFails = 0;
  try {
    const ws = new WebSocket(await getWsUrl());
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve); ws.addEventListener('error', reject);
    });
    const cdp = new CDP(ws);
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);
    await cdp.send('Emulation.setDeviceMetricsOverride',
      { width: VIEW.w, height: VIEW.h, deviceScaleFactor: 1, mobile: false }, sessionId);

    for (const p of PAGES) {
      const from = cdp.events.length;
      const lp = cdp.waitEvent('Page.loadEventFired', 20000, from).catch(() => {});
      await cdp.send('Page.navigate', { url: BASE + '/' + p }, sessionId);
      await lp;
      await wait(1200); /* 等字体、分层背景、立绘入场完成 */
      const sweep = await cdp.send('Runtime.evaluate',
        { expression: REVEAL_SWEEP, awaitPromise: true, returnByValue: true }, sessionId);
      const sw = sweep.result && sweep.result.value ? JSON.parse(sweep.result.value) : {};
      await wait(500); /* 回到顶部后等首屏再画稳 */
      const r = await cdp.send('Runtime.evaluate',
        { expression: MEASURE, returnByValue: true }, sessionId);
      if (!r.result || !r.result.value) { out.pages[p] = { error: 'no result' }; continue; }
      const d = JSON.parse(r.result.value);
      d.revealSweep = sw;
      out.pages[p] = d;
      totalFails += d.contrastFails.length;
      console.log(p.padEnd(15) +
        ' 控件 ' + String(d.controls).padStart(3) +
        ' 无名 ' + d.unnamed.length +
        ' 文字 ' + String(d.textNodes).padStart(4) +
        ' 可解析 ' + String(d.solidNodes).padStart(4) +
        ' 压图 ' + String(d.layeredNodes).padStart(4) +
        ' 低于AA ' + String(d.contrastFails.length).padStart(3) +
        ' 常规档 ' + String(d.typFails).padStart(3) +
        ' 最低 ' + d.minSolid + ' @ ' + d.minSolidAt +
        ' 入场 ' + (sw.reveals || 0) + (sw.notIn ? '/未触发' + sw.notIn : ''));
    }
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
    console.log('\n对比度低于 AA 共 ' + totalFails + ' 处 → ' + OUT);
  } finally {
    chrome.kill('SIGTERM');
  }
})().catch((error) => { console.error('FAILED', error.message); process.exit(2); });
