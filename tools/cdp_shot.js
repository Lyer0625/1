/* 桌面视口截图 + DOM 量测小工具（QA 用）
   用法: node cdp_shot.js <url> <out.png> [width] [height] [evaluateJS]
   输出: 截图文件 + stdout 打印 evaluateJS 的返回值（JSON）
*/
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333;
const PROFILE = '/tmp/prism-cdp-profile';

const url = process.argv[2];
const out = process.argv[3];
const width = parseInt(process.argv[4] || '1440', 10);
const height = parseInt(process.argv[5] || '900', 10);
const script = process.argv[6] || 'document.title';

function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

async function getWsUrl() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:' + PORT + '/json/version');
      if (res.ok) return (await res.json()).webSocketDebuggerUrl;
    } catch (e) { /* not up yet */ }
    await wait(250);
  }
  throw new Error('chrome devtools endpoint not reachable');
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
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
  waitEvent(method, timeoutMs) {
    const found = this.events.find((e) => e.method === method);
    if (found) return Promise.resolve(found);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout waiting ' + method)), timeoutMs || 15000);
      const check = (ev) => {
        if (ev.method === method) { clearTimeout(timer); resolve(ev); }
      };
      this.pendingEventWaiters = this.pendingEventWaiters || [];
      this.pendingEventWaiters.push(check);
      this.ws.addEventListener('message', (raw) => check(JSON.parse(raw.data)));
    });
  }
}

(async function main() {
  fs.mkdirSync(PROFILE, { recursive: true });
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--default-background-color=00000000',
    '--user-data-dir=' + PROFILE,
    '--remote-debugging-port=' + PORT,
    '--window-size=' + width + ',' + height,
    'about:blank'
  ], { stdio: 'ignore' });

  let result = null;
  try {
    const wsUrl = await getWsUrl();
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve);
      ws.addEventListener('error', reject);
    });
    const cdp = new CDP(ws);
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });

    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: false
    }, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);

    const loadPromise = cdp.waitEvent('Page.loadEventFired', 20000);
    await cdp.send('Page.navigate', { url }, sessionId);
    await loadPromise;
    await wait(900);

    const evalRes = await cdp.send('Runtime.evaluate', {
      expression: '(async () => {' + script + '})()',
      awaitPromise: true, returnByValue: true
    }, sessionId);
    result = evalRes.result ? evalRes.result.value : evalRes.exceptionDetails;

    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' }, sessionId);
    fs.writeFileSync(path.resolve(out), Buffer.from(shot.data, 'base64'));
    console.log(JSON.stringify(result, null, 2));
  } finally {
    chrome.kill('SIGTERM');
  }
  process.exit(0);
})().catch((error) => { console.error('FAILED', error.message); process.exit(1); });
