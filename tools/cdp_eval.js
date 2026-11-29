/* 关系棱镜 · 通用 CDP 页面求值（QA 用）
 *
 * cdp_shot.js 要顺带截图、且事件等待有竞态；这里只做「开页面 → 跑一段 JS → 打印结果」，
 * 用于抽查 computed style、DOM 结构这类不需要图的值。
 *
 * 用法:
 *   ELECTRON_RUN_AS_NODE=1 "/Applications/Qoder CN.app/Contents/MacOS/Qoder CN" \
 *     tools/cdp_eval.js <url> <js 文件路径> [宽] [高]
 *   js 文件里的代码会被包成 (async () => { ... })()，所以可以直接写 return。
 *
 * 端口 9338，档案每次清空（避免旧 Service Worker 抢占页面、拿到旧版资源）。
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9338;
const PROFILE = '/tmp/prism-eval-profile';
const url = process.argv[2];
const script = fs.readFileSync(path.resolve(process.argv[3]), 'utf8');
const width = parseInt(process.argv[4] || '1440', 10);
const height = parseInt(process.argv[5] || '900', 10);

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
    '--window-size=' + width + ',' + height,
    'about:blank'
  ], { stdio: 'ignore' });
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
      { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
    const from = cdp.events.length;
    const lp = cdp.waitEvent('Page.loadEventFired', 25000, from).catch(() => {});
    await cdp.send('Page.navigate', { url }, sessionId);
    await lp;
    await wait(1500);
    const r = await cdp.send('Runtime.evaluate', {
      expression: '(async () => {' + script + '})()',
      awaitPromise: true, returnByValue: true
    }, sessionId);
    if (r.exceptionDetails) {
      console.error('EXCEPTION', JSON.stringify(r.exceptionDetails.exception || r.exceptionDetails).slice(0, 600));
      process.exit(2);
    }
    const v = r.result && r.result.value;
    console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 2));
  } finally {
    chrome.kill('SIGTERM');
  }
})().catch((error) => { console.error('FAILED', error.message); process.exit(2); });
