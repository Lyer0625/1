/* 关系棱镜 · 离线断言集的无头执行器（QA 用）
 *
 * tools/offline-tests.js 本来是设计成「粘进浏览器 Console」跑的，这里用一个
 * 真实 Chrome 通过 CDP 把它整体求值，直接把 12 项结果读回来，省去人工粘贴。
 *
 * 求值方式：文件本体就是一个顶层 IIFE 表达式
 *   (async function runOfflineSuite(){ ... })();
 * 所以把它再包一层括号当 expression 传给 Runtime.evaluate + awaitPromise，
 * 拿到的就是 results 数组；不能用 cdp_shot.js 那种 `(async()=>{ <script> })()`
 * 包法，那样内层 promise 不会被 await，返回值是 undefined。
 *
 * 用法:
 *   ELECTRON_RUN_AS_NODE=1 "/Applications/Qoder CN.app/Contents/MacOS/Qoder CN" \
 *     tools/offline-suite-run.js [站点 URL]
 *   默认 http://127.0.0.1:8765
 *
 * 端口用 9336，避开 cdp_shot(9333) / design-audit(9334) / offline-live(9335)。
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9336;
const PROFILE = '/tmp/prism-suite-profile';
const BASE = (process.argv[2] || 'http://127.0.0.1:8765').replace(/\/$/, '');
const SUITE = path.join(__dirname, 'offline-tests.js');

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
  const src = fs.readFileSync(SUITE, 'utf8');
  fs.rmSync(PROFILE, { recursive: true, force: true });
  fs.mkdirSync(PROFILE, { recursive: true });
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run',
    '--user-data-dir=' + PROFILE,
    '--remote-debugging-port=' + PORT,
    '--window-size=1280,900',
    'about:blank'
  ], { stdio: 'ignore' });

  let bad = 0;
  try {
    const ws = new WebSocket(await getWsUrl());
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve); ws.addEventListener('error', reject);
    });
    const cdp = new CDP(ws);
    const { targetId } = await cdp.send('Target.createTarget', { url: BASE + '/index.html' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);
    await cdp.waitEvent('Page.loadEventFired', 20000);
    await wait(1500);

    const r = await cdp.send('Runtime.evaluate', {
      expression: '(' + src.replace(/;\s*$/, '') + ')',
      awaitPromise: true, returnByValue: true
    }, sessionId);

    if (r.exceptionDetails) {
      console.error('套件抛异常:', JSON.stringify(r.exceptionDetails.exception || r.exceptionDetails).slice(0, 500));
      process.exit(2);
    }
    const rows = r.result.value;
    if (!Array.isArray(rows)) {
      console.error('返回值不是数组:', JSON.stringify(rows).slice(0, 300));
      process.exit(2);
    }
    for (const row of rows) {
      if (!row.pass) bad += 1;
      console.log((row.pass ? 'PASS ' : 'FAIL ') + row.name.padEnd(30) + ' ' + (row.detail || ''));
    }
    console.log('\n离线断言 ' + (rows.length - bad) + '/' + rows.length + ' 通过');
  } finally {
    chrome.kill('SIGTERM');
  }
  process.exit(bad ? 1 : 0);
})().catch((error) => { console.error('FAILED', error.message); process.exit(2); });
