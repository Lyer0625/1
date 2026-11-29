/* 关系棱镜 · 证据室（evidence.html）
 *
 * 这一页不写死任何题目或文献：题库、维度、加分权重全部从 js/engine.js 的常量现场读取，
 * 文献清单由 tools/build-evidence-refs.py 从 pitch/方法论与文献依据.md 生成到 js/evidence-refs.js。
 * 所以改了题库或改了文献文档，这一页会自动跟着变，不会出现「文档和代码不一致」。
 */
(function () {
  'use strict';

  var engine = window.LoveEngine;
  var refs = window.RP_REFS;
  if (!engine) return;
  var raw = engine._raw;
  var order = engine.CONTEXT_ORDER || ['lover'];

  var DIM_KEYS = ['attachment', 'expression', 'conflict', 'need'];
  var DIM_SHORT = { attachment: '依恋', expression: '表达', conflict: '冲突', need: '需求' };

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function mount(id, node) {
    var host = document.getElementById(id);
    if (host) { host.innerHTML = ''; host.appendChild(node); }
    return host;
  }

  /* 把 *斜体* 和 https://doi.org/... 渲染出来，其余一律当纯文本，避免注入 */
  function rich(container, str) {
    var parts = String(str).split('*');
    parts.forEach(function (part, i) {
      if (!part) return;
      if (i % 2 === 1) {
        var em = document.createElement('em');
        em.textContent = part;
        container.appendChild(em);
      } else {
        linkify(container, part);
      }
    });
  }

  function linkify(container, str) {
    var re = /https?:\/\/[^\s，。）)]+/g;
    var last = 0;
    var m;
    while ((m = re.exec(str)) !== null) {
      if (m.index > last) container.appendChild(document.createTextNode(str.slice(last, m.index)));
      var a = document.createElement('a');
      a.href = m[0];
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = m[0];
      container.appendChild(a);
      last = m.index + m[0].length;
    }
    if (last < str.length) container.appendChild(document.createTextNode(str.slice(last)));
  }

  function collectQuestions() {
    var all = [];
    order.forEach(function (key) {
      var ctx = engine.contextOf(key);
      (ctx.questions || []).forEach(function (q) { all.push({ ctx: ctx, q: q }); });
    });
    return all;
  }

  /* ---------------------------------------------------------------- 1. 概览 */
  function renderStats() {
    var qs = collectQuestions();
    var addCount = 0;
    var optCount = 0;
    var mbtiCount = 0;
    var minOpt = 99;
    var maxOpt = 0;
    qs.forEach(function (row) {
      var opts = row.q.options || [];
      optCount += opts.length;
      minOpt = Math.min(minOpt, opts.length);
      maxOpt = Math.max(maxOpt, opts.length);
      opts.forEach(function (o) {
        if (o.add) addCount += o.add.length;
        if (o.mbti) mbtiCount += 1;
      });
    });
    var perCtx = order.map(function (k) { return engine.contextOf(k).questions.length; });
    var tiles = [
      [order.length + ' 套', '题库（' + order.map(function (k) { return engine.contextOf(k).label; }).join(' / ') + '）'],
      [qs.length + ' 题', '每套 ' + perCtx.join(' / ') + ' 题，全部列在本页'],
      [optCount + ' 个选项', '每题 ' + minOpt + '–' + maxOpt + ' 个选项，单选'],
      [addCount + ' 条加权', '选项 → 维度加分的映射，逐条可见'],
      ['4 个维度', '依恋 / 表达 / 冲突 / 需求，三套题库共用'],
      [(refs ? refs.count : 0) + ' 条文献', refs ? (refs.verifiedDoi + ' 条 DOI 或书目页直接核实，' + refs.bibVerified + ' 条多来源书目核实') : '文献清单']
    ];
    var wrap = el('div', 'ev-stats');
    tiles.forEach(function (t) {
      var card = el('div', 'ev-stat');
      card.appendChild(el('b', null, t[0]));
      card.appendChild(el('span', null, t[1]));
      wrap.appendChild(card);
    });
    mount('ev-stats', wrap);
  }

  /* ---------------------------------------------------------------- 2. 算法 */
  function dimStat(key) {
    var qs = collectQuestions();
    var items = 0;
    var lo = 99;
    var hi = 0;
    var seen = {};
    qs.forEach(function (row) {
      (row.q.options || []).forEach(function (o) {
        (o.add || []).forEach(function (entry) {
          if (entry[0] !== key) return;
          items += 1;
          lo = Math.min(lo, entry[2]);
          hi = Math.max(hi, entry[2]);
          seen[entry[1]] = true;
        });
      });
    });
    return { items: items, lo: lo, hi: hi, types: Object.keys(seen) };
  }

  function renderScoring() {
    var box = el('div', 'ev-dims');

    DIM_KEYS.forEach(function (key) {
      var dim = engine.DIMENSIONS[key];
      var stat = dimStat(key);
      var card = el('article', 'ev-dim');
      card.appendChild(el('h3', null, dim.label + '（' + DIM_SHORT[key] + '）'));
      var ul = el('ul', 'ev-types');
      Object.keys(dim.types).forEach(function (type) {
        var li = el('li');
        li.appendChild(el('b', null, dim.types[type].label));
        li.appendChild(el('span', null, dim.types[type].blurb));
        ul.appendChild(li);
      });
      card.appendChild(ul);
      var rule = el('p', 'ev-rule');
      rule.appendChild(document.createTextNode(
        '本题库里有 ' + stat.items + ' 条加分指向这个维度，单条权重 ' + stat.lo + '–' + stat.hi +
        ' 分。计分方式：把你在每道题所选选项的加分按类型累加，' +
        '取总分最高的类型作为结果；总分并列时，按 js/engine.js 里 scoreAnswers 声明的顺序取前者，' +
        '即 ' + Object.keys(dim.types).map(function (t) { return dim.types[t].label; }).join(' > ') + '。' +
        '这里不做加权标准化，也没有常模分位数：它只是把你勾选的选项累加，不是心理测量。'));
      card.appendChild(rule);
      box.appendChild(card);
    });

    var mbti = el('article', 'ev-dim');
    mbti.appendChild(el('h3', null, 'MBTI 底色（轻量版 ' + raw.MBTI_QUESTIONS.length + ' 题）'));
    var mbtiP = el('p', 'ev-rule');
    mbtiP.appendChild(document.createTextNode(
      '每题二选一，选中哪一侧就给那一极记 1 票。四个轴各自算左极占比 = 左票 / (左票 + 右票) × 100，' +
      '四舍五入并限制在 1–99；占比 ≥ 50 就取左极字母，否则取右极字母，拼成四字母类型。' +
      '展示时的百分比取 max(左占比, 100 − 左占比)，所以它表示「偏向哪边、偏多少」，不是置信度。'));
    mbti.appendChild(mbtiP);
    box.appendChild(mbti);

    var pro = el('article', 'ev-dim');
    pro.appendChild(el('h3', null, 'MBTI 底色（精研版 48 题 · 5 点量表）'));
    var proP = el('p', 'ev-rule');
    proP.appendChild(document.createTextNode(
      '四个轴各 12 题（js/quiz-pro.js 的 BANK），正反向交替出题。' +
      '选项从「完全不像我」到「非常像我」依次记 −2、−1、0、+1、+2；' +
      '每题按它属于哪一极取符号，累加后 leftPercent = 50 + 累加值 / (2 × 已答题数) × 50。' +
      '选「一半一半」不计入方向、只单独计为中性，页面会显示中性比例。' +
      '强度分档：与 50 的差 ≤5 为边界型、≤15 为轻度、≤30 为明显、更大为强烈。' +
      '这套算法和轻量版的二选一不同源，所以两版结果会并列展示、不互相覆盖。'));
    pro.appendChild(proP);
    box.appendChild(pro);

    mount('ev-scoring-body', box);
  }

  /* ---------------------------------------------------------------- 3. 题库 */
  function addChip(entry) {
    var dim = engine.DIMENSIONS[entry[0]];
    var type = dim && dim.types[entry[1]];
    return el('span', 'ev-add',
      (dim ? DIM_SHORT[entry[0]] : entry[0]) + ' +' + entry[2] + ' ' + (type ? type.label : entry[1]));
  }

  function renderBank() {
    var wrap = el('div', 'ev-bank');
    order.forEach(function (key) {
      var ctx = engine.contextOf(key);
      var section = el('section', 'ev-ctx');
      var h = el('h3', 'ev-ctx-title', ctx.label + ' · ' + ctx.questions.length + ' 题');
      section.appendChild(h);
      section.appendChild(el('p', 'ev-ctx-intro', ctx.intro));

      var groups = [];
      ctx.questions.forEach(function (q) {
        var part = q.part || 'love';
        var last = groups[groups.length - 1];
        if (!last || last.part !== part) {
          last = {
            part: part,
            title: part === 'mbti' ? 'MBTI 倾向题（三套题库共用同一组 12 题）' : ctx.label + '情境题',
            items: []
          };
          groups.push(last);
        }
        last.items.push(q);
      });

      groups.forEach(function (grp) {
        var box = el('div', 'ev-part');
        box.appendChild(el('h4', 'ev-part-title', grp.title + ' · ' + grp.items.length + ' 题'));
        var list = el('ol', 'ev-qs');
        grp.items.forEach(function (q) {
          var li = el('li', 'ev-q');
          li.appendChild(el('p', 'ev-q-text', q.id.toUpperCase() + '　' + q.text));
          var opts = el('ul', 'ev-opts');
          (q.options || []).forEach(function (o) {
            var row = el('li', 'ev-opt');
            row.appendChild(el('span', 'ev-opt-label', o.label));
            var meta = el('span', 'ev-meta');
            if (o.add) o.add.forEach(function (entry) { meta.appendChild(addChip(entry)); });
            if (o.mbti) meta.appendChild(el('span', 'ev-add ev-mbti', o.mbti[0] + ' → ' + o.mbti[1]));
            if (!o.add && !o.mbti) meta.appendChild(el('span', 'ev-add', '不计分'));
            row.appendChild(meta);
            opts.appendChild(row);
          });
          li.appendChild(opts);
          list.appendChild(li);
        });
        box.appendChild(list);
        section.appendChild(box);
      });
      wrap.appendChild(section);
    });
    mount('ev-bank-body', wrap);
  }

  /* ---------------------------------------------------------------- 4. 文献 */
  function renderRefs() {
    if (!refs) return;
    var legend = document.getElementById('ev-refs-legend');
    if (legend) rich(legend, refs.legend || '');
    var wrap = el('div', 'ev-refgroups');
    refs.groups.forEach(function (grp) {
      var box = el('section', 'ev-refgroup');
      box.appendChild(el('h3', null, grp.title + '（' + grp.items.length + ' 条）'));
      var list = el('ol', 'ev-refs');
      grp.items.forEach(function (item) {
        var li = el('li', 'ev-ref');
        li.appendChild(el('span', 'ev-ref-n', item.n + '.'));
        var body = el('span', 'ev-ref-body');
        rich(body, item.text);
        li.appendChild(body);
        if (item.status) li.appendChild(el('span', 'ev-ref-status', '【' + item.status + '】'));
        list.appendChild(li);
      });
      box.appendChild(list);
      wrap.appendChild(box);
    });
    mount('ev-refs-body', wrap);

    var notes = el('div', 'ev-notes');
    (refs.notes || []).forEach(function (n) { notes.appendChild(el('p', 'note', n)); });
    if (refs.deleted && refs.deleted.length) {
      var d = el('p', 'note');
      d.appendChild(document.createTextNode(
        '另有 ' + refs.deleted.length + ' 条（编号 ' + refs.deleted.map(function (x) { return x.n; }).join('、') +
        '）在方法论文档里被标为已删除：检索不到可靠条目，为避免虚构，它不进站点、也不支撑任何论断。'));
      notes.appendChild(d);
    }
    mount('ev-refs-notes', notes);
  }

  /* ---------------------------------------------------------------- 5. 复现 */
  function renderRepro() {
    var code = document.getElementById('ev-code');
    if (!code) return;
    var snippet = [
      "// 打开本页控制台，粘这一段：拿本站默认示例答案，重算一遍画像",
      "var ctx = LoveEngine.contextOf('lover');",
      "var answers = {};",
      "ctx.questions.forEach(function (q, i) { answers[q.id] = i % q.options.length; });",
      "var p = LoveEngine.analyzePersonality(answers, 'lover');",
      "console.table(p.dimensions.map(function (d) { return { 维度: d.label, 类型: d.typeLabel, 依据分: d.key }; }));",
      "p.personaName;  // 与报告页顶部显示的画像名一致"
    ].join('\n');
    code.textContent = snippet;
    var btn = document.getElementById('ev-copy');
    if (btn) {
      btn.addEventListener('click', function () {
        if (window.copyText) window.copyText(snippet, '复现代码已复制，粘到控制台就能重算');
      });
    }
  }

  renderStats();
  renderScoring();
  renderBank();
  renderRefs();
  renderRepro();
})();
