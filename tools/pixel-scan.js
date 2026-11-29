/* 关系棱镜 · 叠图文字像素取样复扫（QA 用）
 *
 * 为什么还需要这一步：tools/a11y-measure.js 走的是「沿祖先链解析背景」的口径，
 * 它看不见兄弟层和后绘制的遮罩。深色剧场上面那些浅色文字，祖先链能撞到的
 * 第一个不透明底色是页面根的浅色底，于是算出 1.0~1.3 这种「文字和底同色」的
 * 荒谬值 —— 那是解析式误判，不是真实观感。真实答案只能从渲染位图上取：
 * 把元素滚到视口中央 → 截整屏 → 对字形像素取邻域中位数当局部底色 → 算 WCAG。
 *
 * 输入：qa/a11y-scan.json（先跑 tools/a11y-scan.js 生成）
 * 用法:
 *   ELECTRON_RUN_AS_NODE=1 "/Applications/Qoder CN.app/Contents/MacOS/Qoder CN" \
 *     tools/pixel-scan.js [站点 URL]
 *   默认 http://127.0.0.1:8765
 *
 * 端口 9339；dpr 固定 2（截图尺寸 = 视口 CSS px × 2，和取样坐标一致）。
 * 结果写 qa/pixel-scan.json，并逐条打印 PASS/FAIL。
 */
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9339;
const PROFILE = '/tmp/prism-pixel-profile';
const BASE = (process.argv[2] || 'http://127.0.0.1:8765').replace(/\/$/, '');
const SCAN = path.join(__dirname, '..', 'qa', 'a11y-scan.json');
const OUT = path.join(__dirname, '..', 'qa', 'pixel-scan.json');
const VIEW = { w: 1280, h: 900 };
const DPR = 2;
const PY = '/usr/bin/python3';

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
  async evalJson(expression, sessionId) {
    const r = await this.send('Runtime.evaluate',
      { expression, returnByValue: true, awaitPromise: true }, sessionId);
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception || r.exceptionDetails).slice(0, 300));
    return r.result ? r.result.value : null;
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

/* 页面内：按「标签+类名+文本前缀+字号」把扫描结论对应回真实元素，
   滚动到视口中央后返回它的视口相对几何与计算色。 */
function locateScript(fail) {
  var m = /^([a-z0-9]+)\.([^ ]*)$/i.exec(fail.sel);
  var tag = m ? m[1] : '*';
  var cls = m && m[2] ? m[2] : '';
  return '(function(){' +
    'var tag=' + JSON.stringify(tag) + ',cls=' + JSON.stringify(cls) +
    ',txt=' + JSON.stringify(fail.text) + ',fs=' + fail.fs + ';' +
    'var sel=tag+(cls?"."+cls:"");' +
    'var els=[].slice.call(document.querySelectorAll(sel)).filter(function(el){' +
    ' if(el.children.length) return false;' +
    ' var t=(el.textContent||"").trim();' +
    ' if(txt && t.indexOf(txt)!==0 && t.indexOf(txt)<0) return false;' +
    ' var cs=getComputedStyle(el);' +
    ' if(Math.abs(parseFloat(cs.fontSize)-fs)>0.6) return false;' +
    ' var r=el.getBoundingClientRect(); return r.width>0&&r.height>0;' +
    ' });' +
    'var el=els[0]; if(!el) return JSON.stringify({found:false,sel:sel});' +
    'var need=el.getBoundingClientRect().top+window.scrollY-window.innerHeight/2+el.offsetHeight/2;' +
    'window.scrollTo(0,Math.max(0,need));' +
    'return JSON.stringify({found:true,scrolledTo:Math.round(window.scrollY)});' +
    '})()';
}

function geomScript(fail) {
  var m = /^([a-z0-9]+)\.([^ ]*)$/i.exec(fail.sel);
  var tag = m ? m[1] : '*';
  var cls = m && m[2] ? m[2] : '';
  return '(function(){' +
    'var tag=' + JSON.stringify(tag) + ',cls=' + JSON.stringify(cls) +
    ',txt=' + JSON.stringify(fail.text) + ',fs=' + fail.fs + ';' +
    'var sel=tag+(cls?"."+cls:"");' +
    'var el=[].slice.call(document.querySelectorAll(sel)).filter(function(e){' +
    ' if(e.children.length) return false;' +
    ' var t=(e.textContent||"").trim();' +
    ' if(txt && t.indexOf(txt)<0) return false;' +
    ' var cs=getComputedStyle(e);' +
    ' if(Math.abs(parseFloat(cs.fontSize)-fs)>0.6) return false;' +
    ' var r=e.getBoundingClientRect(); return r.width>0&&r.height>0;' +
    ' })[0];' +
    'if(!el) return JSON.stringify({found:false});' +
    'var cs=getComputedStyle(el),r=el.getBoundingClientRect();' +
    'var cm=/rgba?\\(([^)]+)\\)/.exec(cs.color);' +
    'var cp=cm?cm[1].split(",").map(function(x){return Math.round(parseFloat(x))}):null;' +
    /* 真正的渲染色透明度 = color 自己的 alpha × 祖先链 opacity 乘积。
       剧场带上的文字常用 rgba(...,.62)，丢掉这一档就会在位图里找不到字形像素。 */
    'var a=(cm&&cm[1].split(",").length>3)?parseFloat(cm[1].split(",")[3]):1;' +
    'for(var n=el.parentElement;n&&n.nodeType===1;n=n.parentElement){a*=parseFloat(getComputedStyle(n).opacity)||1;}' +
    'return JSON.stringify({found:true,tag:sel,color:cp,alpha:Math.round(a*1000)/1000,' +
    'fs:parseFloat(cs.fontSize),fw:parseInt(cs.fontWeight,10)||400,' +
    'x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),' +
    'vis:r.top>=0&&r.bottom<=innerHeight});' +
    '})()';
}

(async function main() {
  if (!fs.existsSync(SCAN)) throw new Error('先跑 tools/a11y-scan.js 生成 ' + SCAN);
  const scan = JSON.parse(fs.readFileSync(SCAN, 'utf8'));
  fs.rmSync(PROFILE, { recursive: true, force: true });
  fs.mkdirSync(PROFILE, { recursive: true });
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--user-data-dir=' + PROFILE,
    '--remote-debugging-port=' + PORT,
    '--window-size=' + VIEW.w + ',' + VIEW.h,
    'about:blank'
  ], { stdio: 'ignore' });

  const report = { at: new Date().toISOString(), base: BASE, dpr: DPR, items: [] };
  let fails = 0;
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
      { width: VIEW.w, height: VIEW.h, deviceScaleFactor: DPR, mobile: false }, sessionId);

    for (const page of Object.keys(scan.pages)) {
      const list = (scan.pages[page] || {}).contrastFails || [];
      if (!list.length) continue;

      const from = cdp.events.length;
      const lp = cdp.waitEvent('Page.loadEventFired', 25000, from).catch(() => {});
      await cdp.send('Page.navigate', { url: BASE + '/' + page }, sessionId);
      await lp;
      await wait(1500);

      for (const fail of list) {
        const loc = JSON.parse(await cdp.evalJson(locateScript(fail), sessionId));
        if (!loc.found) {
          report.items.push({ page, sel: fail.sel, text: fail.text, error: '定位不到元素' });
          console.log('SKIP ' + page.padEnd(14) + fail.sel.padEnd(24) + ' 定位不到（文本可能已改）');
          continue;
        }
        await wait(1800); /* 等滚动落位 + IntersectionObserver 入场动画跑完（约 0.7~0.9s），否则截到半透明帧 */
        const g = JSON.parse(await cdp.evalJson(geomScript(fail), sessionId));
        if (!g.found || !g.vis) {
          report.items.push({ page, sel: fail.sel, text: fail.text, error: '滚出视口/几何无效' });
          console.log('SKIP ' + page.padEnd(14) + fail.sel.padEnd(24) + ' 几何无效');
          continue;
        }
        const shot = await cdp.send('Page.captureScreenshot', { format: 'png' }, sessionId);
        const pngPath = path.join('/tmp', 'rp-pixel-' + page.replace('.html', '') + '-' +
          report.items.length + '.png');
        fs.writeFileSync(pngPath, Buffer.from(shot.data, 'base64'));
        const payload = JSON.stringify({ items: [{
          tag: g.tag, color: g.color, alpha: g.alpha, fs: g.fs, fw: g.fw,
          x: g.x, y: g.y, w: g.w, h: g.h
        }] });
        const py = spawnSync(PY, [path.join(__dirname, 'pixel-contrast.py'), pngPath, payload, String(DPR)],
          { encoding: 'utf8' });
        if (py.status !== 0) {
          report.items.push({ page, sel: fail.sel, error: 'python 失败: ' + (py.stderr || '').slice(0, 160) });
          console.log('ERROR ' + page + ' ' + fail.sel);
          continue;
        }
        const res = JSON.parse(py.stdout)[0];
        const row = Object.assign({ page, parseGot: fail.got, parseNeed: fail.need }, g, res);
        delete row.found; delete row.vis;
        report.items.push(row);
        if (!res.pass) fails += 1;
        console.log((res.pass ? 'PASS ' : 'FAIL ') + page.padEnd(14) + g.tag.padEnd(22) +
          ' ' + String(res.fs || g.fs) + 'px α' + (g.alpha == null ? '1' : g.alpha) +
          ' 解析式=' + fail.got +
          ' 实测 min=' + (res.min == null ? '-' : res.min) +
          ' p5=' + (res.p5 == null ? '-' : res.p5) +
          ' 中位=' + (res.median == null ? '-' : res.median) +
          ' 阈值=' + (res.threshold || '-') + ' 取样=' + (res.measured || 0) +
          (res.lowLocal ? ' [局部偏低]' : '') + (res.note ? ' [' + res.note + ']' : '') +
          ' |' + fail.text);
      }
    }
    fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
    console.log('\n像素复核 ' + (report.items.length - fails) + '/' + report.items.length +
      ' 达标（低于 AA 的 ' + fails + ' 处）→ ' + OUT);
  } finally {
    chrome.kill('SIGTERM');
  }
  process.exit(fails ? 1 : 0);
})().catch((error) => { console.error('FAILED', error.message); process.exit(2); });
