/* 关系棱镜 · 页面内无障碍/对比度量测（QA 用，不参与站点运行）
 *
 * 本文件导出一个函数，tools/a11y-scan.js 用 fn.toString() 直接拼成表达式送进
 * Runtime.evaluate —— 不再维护一份手工转义的字符串副本（那种写法里 `''`、`\s+`
 * 极易被二次转义打坏，之前 /tmp/measure.js 就是这么废掉的）。
 *
 * 口径说明：
 *   · 控件：可见的 a/button/input/select/textarea/[role=button]/summary，
 *     统计缺「可访问名」的（文本、aria-label、label[for]、closest label、title 全没有）。
 *   · 文字：body 下无子元素且有可见文本的叶子节点。
 *     - solidNodes：沿祖先链能撞到不透明底色 → 可用 WCAG 解析式算，取渐变里最不利一档。
 *     - layeredNodes：链上出现 background-image url(...)（视差插画/立绘）或始终没有
 *       不透明层 → 解析式算不准，交给 tools/pixel-contrast.py 用截图像素取样。
 *   · 阈值：大字（≥24px，或 ≥18.66px 且字重 ≥700）3:1，其余 4.5:1（WCAG 2.1 AA 1.4.3）。
 * 只做只读量测，不改任何文件、不发网络请求。
 */
'use strict';

module.exports = function rpA11yMeasure() {
  function parseColor(s) {
    var m = /rgba?\(([^)]+)\)/.exec(s || '');
    if (!m) return null;
    var p = m[1].split(',').map(function (x) { return parseFloat(x); });
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function lum(c) {
    function f(v) { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function ratio(a, b) {
    var l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function over(fg, bg) { /* fg 半透明时合成到 bg 上 */
    var a = fg.a == null ? 1 : fg.a;
    return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
  }
  function hex(s) {
    var m = /^#([0-9a-f]{3,6})$/i.exec(s);
    if (!m) return null;
    var h = m[1];
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  /* background-image 是「逗号分隔的图层列表」，而且「写在前面的画在上面」。
     夜色带 ::before = radial(柔光) , radial(暖光) , linear(165deg 深紫)，
     三层的 alpha 完全不同。之前把整串里的颜色一次性抓出来当成同一层的候选，
     于是第一个柔光色标被当成「贴在文字底下的那层」，深色带上的浅色字
     全被算成 1.1~1.3 —— 纯假告警。这里按括号深度切顶层逗号，一层一组。 */
  function splitLayers(bi) {
    var out = [], depth = 0, cur = '';
    for (var i = 0; i < bi.length; i += 1) {
      var ch = bi[i];
      if (ch === '(') depth += 1;
      else if (ch === ')') depth -= 1;
      if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim()) out.push(cur);
    return out;
  }
  /* 单个渐变图层里的色标（rgb()/rgba()/#hex/transparent） */
  function layerColors(layer) {
    var out = [];
    var re = /rgba?\([^)]+\)|#[0-9a-fA-F]{3,6}|\btransparent\b/g, m;
    while ((m = re.exec(layer))) {
      out.push(m[0].toLowerCase() === 'transparent' ? { r: 255, g: 255, b: 255, a: 0 }
        : (parseColor(m[0]) || hex(m[0])));
    }
    return out.filter(Boolean);
  }
  /* 图层组合爆炸的收敛：按亮度排序后最多留 8 档（最亮最暗必然保留，
     中间等距取样）。对比度只取决于亮度，合并同亮度不会漏掉「最不利一档」。 */
  function capCands(list) {
    if (list.length <= 8) return list;
    var s = list.slice().sort(function (a, b) { return lum(a) - lum(b); });
    var out = [], step = (s.length - 1) / 7;
    for (var i = 0; i < 8; i += 1) out.push(s[Math.round(i * step)]);
    return out;
  }
  /* 沿祖先链按「绘制顺序」收集背景层：同一元素上渐变画在 background-color 之上，
     所以先 push 渐变色标组，再 push 该元素自己的底色组。
     另外还要收祖先的 ::before / ::after —— 深色舞台带（.section.is-bleed.bleed-night::before）
     这种「整块夜色写在伪元素上」的写法，只看元素自身样式会一路撞到页面根的浅色底，
     于是把深色带上的浅色文字算成 1.0 左右，是纯粹的假告警。伪元素只有在
     它自己成盒（position 非 static 且有尺寸）时才真的盖在内容上，才计入。
     返回：
       { kind:'solid', cands:[色…] }  —— 链上确实撞到了不透明底色，解析式可算
                                         （渐变按「最不利的一档」取候选）
       { kind:'image' }               —— 链上出现真实图片（视差插画等）
       null                            —— 一路透明到底 / 始终没有不透明层
     后两类都不进解析式口径，交给 tools/pixel-contrast.py 截图像素取样。 */
  function pushLayer(groups, cs) {
    var bi = cs.backgroundImage || 'none';
    if (bi.indexOf('url(') >= 0) return 'image';
    var layers = splitLayers(bi).filter(function (L) { return /gradient/.test(L); });
    var hasGrad = false;
    layers.forEach(function (L) {          /* CSS 书写顺序 = 绘制顺序，前面在上 → 先进组 */
      var cols = layerColors(L);
      if (cols.length) {
        /* mid = 这一层「通常压在文字底下的那档」：取不透明色标的中位。
           渐变在盒子里是连续变化的，worst 档只说明「某个角」偏弱，
           mid 档才接近用户真正读到的对比度。两档都报，避免把
           「4.07 但最差角才 4.07」当成硬失败去乱改配色。 */
        var solid = cols.filter(function (x) { return x.a >= 0.999; });
        groups.push({ colors: cols, mid: solid.length ? solid[Math.floor((solid.length - 1) / 2)] : cols[0], opaque: false });
        hasGrad = true;
      }
    });
    var c = parseColor(cs.backgroundColor);
    if (c && c.a > 0) {
      groups.push({ colors: [c], mid: c, opaque: c.a >= 1 });
      /* 只有「没有渐变压在上面的不透明底色」才能终止上溯；
         有渐变时渐变在底色之上，还要继续往上找渐变透出什么。 */
      if (c.a >= 1 && !hasGrad) return 'opaque';
      if (c.a >= 1) return 'solid-under-gradient';
    }
    return hasGrad ? 'gradient-only' : null;
  }
  /* 一组的 mid 合成到已知 mid 底上 */
  function midOver(group, below) { return over(group.mid, below); }
  function coversParent(pseudoCs, host) {
    /* 伪元素要真的铺在宿主内容上：成盒、定位、且尺寸不小于宿主的一半 */
    if (!pseudoCs || pseudoCs.content === 'none' || pseudoCs.content === '') return false;
    if (pseudoCs.position === 'static') return false;
    if (parseFloat(pseudoCs.opacity) < 0.05) return false;
    var ph = parseFloat(pseudoCs.height), pw = parseFloat(pseudoCs.width);
    if (!(ph > 0 && pw > 0)) return false;
    var r = host.getBoundingClientRect();
    return ph >= r.height * 0.5 && pw >= r.width * 0.5;
  }
  function bgStack(el) {
    var groups = [];
    var reachedOpaque = false;
    var n = el;
    /* 一层层往「离文字更远」的方向收集：groups[0] 是紧贴文字的那层，
       最后一个是撞到不透明底的那层。终止条件是不透明底色出现，
       因为再往上的层已经被它挡完、不可能透出来。 */
    while (n && n.nodeType === 1) {
      var cs = getComputedStyle(n);
      var stop = pushLayer(groups, cs);
      if (stop === 'image') return { kind: 'image' };
      if (stop === 'opaque' || stop === 'solid-under-gradient') { reachedOpaque = true; break; }
      if (n !== el) {
        var sawImage = false;
        ['::before', '::after'].forEach(function (pe) {
          var pcs = getComputedStyle(n, pe);
          if (!coversParent(pcs, n)) return;
          var s = pushLayer(groups, pcs);
          if (s === 'image') sawImage = true;
          if (s === 'opaque' || s === 'solid-under-gradient') reachedOpaque = true;
        });
        if (sawImage) return { kind: 'image' };
        /* 伪元素里已经撞到不透明底（例如夜色带的 ::before 三段渐变+实色），
           外层再往上就没有意义了 */
        if (reachedOpaque) break;
      }
      n = n.parentElement;
    }
    if (!groups.length || !reachedOpaque) return null;
    /* 从下往上找第一个真不透明的层作为「地板」。它下面（数组里更靠后）的层
       已经被它挡完，不参与合成。 */
    var lastOpaque = -1;
    for (var k = groups.length - 1; k >= 0; k -= 1) {
      if (groups[k].colors.some(function (c) { return c.a >= 0.999; })) { lastOpaque = k; break; }
    }
    if (lastOpaque < 0) return null;   /* 一路半透明、撞不到实底 → 解析式不算，交给像素法 */
    groups = groups.slice(0, lastOpaque + 1);
    /* 逐层往上合成候选底色。一个渐变层在盒子里不同位置就是不同色标，所以
       每个色标都是一种真实底色；色标半透明时「透出下层」也一样真实，两种都留。
       最后取「最不利的一档」判 WCAG，宁可严也不宽松。 */
    var cands = groups[groups.length - 1].colors.filter(function (c) { return c.a >= 0.999; });
    for (var g = groups.length - 2; g >= 0; g -= 1) {
      var next = [];
      groups[g].colors.forEach(function (s) {
        cands.forEach(function (b) {
          next.push(over(s, b));
          if (s.a < 0.999) next.push(b);
        });
      });
      cands = capCands(next);
    }
    /* mid 口径：每层只取「常规那一档」依次合成，代表用户实际读到的底色。 */
    var midBg = groups[groups.length - 1].mid;
    for (var m = groups.length - 2; m >= 0; m -= 1) midBg = midOver(groups[m], midBg);
    return { kind: 'solid', cands: cands, mid: midBg };
  }
  function toHex(c) {
    function h(v) { v = Math.max(0, Math.min(255, Math.round(v))).toString(16); return v.length < 2 ? '0' + v : v; }
    return '#' + h(c.r) + h(c.g) + h(c.b) + (c.a < 0.999 ? ' a' + Math.round(c.a * 100) / 100 : '');
  }
  function visible(el) {
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    if (effOpacity(el) < 0.05) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  /* 有效不透明度 = 自身 × 祖先链。首页的 .reveal 入场容器在没滚到之前是
     opacity:0 —— 那上面的文字此刻根本没画在屏幕上，量它的对比度毫无意义
     （之前就是这批节点贡献了一堆 1.0~1.3 的假告警）。 */
  function effOpacity(el) {
    var a = 1;
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      a *= parseFloat(getComputedStyle(n).opacity) || 0;
      if (a < 0.05) return a;
    }
    return a;
  }
  function nameOf(el) {
    var t = (el.textContent || '').trim();
    if (t) return t.slice(0, 20);
    if (el.getAttribute('aria-label')) return el.getAttribute('aria-label').slice(0, 20);
    if (el.id && document.querySelector('label[for="' + el.id + '"]')) {
      return document.querySelector('label[for="' + el.id + '"]').textContent.trim().slice(0, 20);
    }
    var lab = el.closest && el.closest('label');
    if (lab && lab.textContent.trim()) return lab.textContent.trim().slice(0, 20);
    if (el.getAttribute('title')) return el.getAttribute('title').slice(0, 20);
    return null;
  }
  function cls(el) {
    return el.tagName.toLowerCase() + '.' + String(el.className || '').trim().split(/\s+/)[0];
  }

  var SEL = 'a[href], button, input:not([type=hidden]), select, textarea, [role=button], summary';
  var allControls = [].slice.call(document.querySelectorAll(SEL));
  var controls = allControls.filter(visible);
  var unnamed = [];
  controls.forEach(function (el) { if (!nameOf(el)) unnamed.push(cls(el)); });

  /* 对比度：可见文字叶子节点 */
  var texts = 0, fails = [], typFails = 0, solid = 0, layered = 0, minSolid = 99, minSolidAt = '', minTyp = 99, minTypAt = '';
  [].slice.call(document.querySelectorAll('body *')).forEach(function (el) {
    if (el.children.length > 0) return;
    var txt = (el.textContent || '').trim();
    if (!txt) return;
    if (/^(script|style|noscript|template)$/.test(el.tagName.toLowerCase())) return;
    if (!visible(el)) return;
    var cs = getComputedStyle(el);
    var fg = parseColor(cs.color);
    var bg = bgStack(el);
    if (!fg) return;
    texts++;
    /* 有效不透明度也压进前景：rgba(255,249,244,.62) 再乘祖先 opacity，
       才是屏幕上真正的那支笔画颜色 */
    fg = { r: fg.r, g: fg.g, b: fg.b, a: fg.a * effOpacity(el) };
    if (!bg || bg.kind === 'image') { layered++; return; }
    solid++;
    var fs = parseFloat(cs.fontSize);
    var fw = parseInt(cs.fontWeight, 10) || 400;
    var large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    var need = large ? 3 : 4.5;
    var got = 99, worstBg = null;
    bg.cands.forEach(function (b) {
      var fgc = fg.a < 1 ? over(fg, b) : fg;
      var v = ratio(fgc, b);
      if (v < got) { got = v; worstBg = b; }   /* 渐变里取最不利的一档 */
    });
    if (!isFinite(got)) return;
    /* 两档一起看：got = 渐变里最不利的一档（严格），typ = 常规档（用户实际读到）。
       只有 got 低于阈值而 typ 达标 → 记 worstOnly，属于「某个角偏弱」，
       不是这段文字读不出来；真要改的是 typ 也不达标的。 */
    var fgcMid = fg.a < 1 ? over(fg, bg.mid) : fg;
    var typ = ratio(fgcMid, bg.mid);
    if (!isFinite(typ)) typ = got;
    if (got < minSolid) { minSolid = got; minSolidAt = cls(el) + ' ' + fs + 'px'; }
    if (typ < minTyp) { minTyp = typ; minTypAt = cls(el) + ' ' + fs + 'px'; }
    if (got < need) {
      fails.push({ sel: cls(el), text: txt.slice(0, 14), fs: fs, fw: fw,
        got: Math.round(got * 100) / 100, typ: Math.round(typ * 100) / 100,
        need: need, worstOnly: typ >= need,
        /* 直接把「量测认为是哪两个色在打架」写进结果，人工复核时不用回头猜：
           fg 已乘过祖先 opacity 和自身 alpha，bgMid 是逐层合成后的常规底色。 */
        fg: toHex(fg), bgMid: toHex(bg.mid), bgWorst: worstBg ? toHex(worstBg) : '' });
      if (typ < need) typFails++;
    }
  });

  return JSON.stringify({
    controls: controls.length,
    controlsAll: allControls.length,
    unnamed: unnamed,
    textNodes: texts,
    solidNodes: solid,
    layeredNodes: layered,
    contrastFails: fails,
    typFails: typFails,
    minSolid: Math.round(minSolid * 100) / 100,
    minTyp: Math.round(minTyp * 100) / 100,
    minTypAt: minTypAt,
    minSolidAt: minSolidAt,
    title: document.title.slice(0, 12)
  });
};
