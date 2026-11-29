(function () {
  'use strict';

  var panel = document.getElementById('ai-panel');
  if (!panel) return;

  var report = window.RP_REPORT || {};
  var personality = report.personality || null;
  var pattern = report.pattern || null;
  if (!personality && !pattern) return;

  var CFG_KEY = 'rp-ai-cfg';
  var LAST_KEY = 'rp-ai-last';

  var btnGenerate = document.getElementById('ai-generate');
  var btnConfig = document.getElementById('ai-config-toggle');
  var btnSample = document.getElementById('ai-sample-toggle');
  var form = document.getElementById('ai-config');
  var statusBox = document.getElementById('ai-status');
  var outputBox = document.getElementById('ai-output');
  var outputMeta = document.getElementById('ai-output-meta');
  var sampleBox = document.getElementById('ai-sample');
  var badge = document.getElementById('ai-mode');
  var baseInput = document.getElementById('ai-base');
  var modelInput = document.getElementById('ai-model');
  var keyInput = document.getElementById('ai-key');
  var btnSave = document.getElementById('ai-save');
  var btnClear = document.getElementById('ai-clear-cfg');

  var busy = false;
  var sampleOpen = false;

  var SYSTEM_PROMPT = '你是一位温和、克制、不说教的关系解读助手。你的任务是把程序已经算好的结果翻译成大白话，并给出真实可做的小行动。你不是心理医生：不做诊断，不使用“治愈”“病症”这类词，不评判任何人，不承诺关系结果，也不编造数据里没有的信息。';

  panel.classList.remove('hidden');

  function readCfg() {
    try {
      var raw = localStorage.getItem(CFG_KEY);
      if (!raw) return null;
      var cfg = JSON.parse(raw);
      if (!cfg || !cfg.base || !cfg.model || !cfg.key) return null;
      return cfg;
    } catch (e) {
      return null;
    }
  }

  function writeCfg(cfg) {
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) { /* 存不了就让用户每次都填 */ }
  }

  function clearCfg() {
    try { localStorage.removeItem(CFG_KEY); } catch (e) { /* 忽略 */ }
  }

  function readLast() {
    try {
      var raw = localStorage.getItem(LAST_KEY);
      if (!raw) return null;
      var last = JSON.parse(raw);
      if (!last || !last.text || last.fp !== fingerprint()) return null;
      return last;
    } catch (e) {
      return null;
    }
  }

  function writeLast(last) {
    try { localStorage.setItem(LAST_KEY, JSON.stringify(last)); } catch (e) { /* 忽略 */ }
  }

  function setStatus(text, kind) {
    statusBox.textContent = text || '';
    statusBox.className = 'ai-status' + (kind ? ' is-' + kind : '');
    statusBox.classList.toggle('hidden', !text);
  }

  function setBadge(configured) {
    badge.textContent = configured ? '已配置 · 本机' : '可选 · 自带 Key';
  }

  function fingerprint() {
    var bits = [];
    if (personality) bits.push(personality.context || '', personality.personaName || '');
    if (pattern) bits.push(pattern.loopName || '', pattern.stage || '');
    if (personality && personality.mbti) bits.push(personality.mbti.code || '');
    return bits.join('|');
  }

  function axisLine() {
    var mbti = personality && personality.mbti;
    if (!mbti || !mbti.axes || !mbti.axes.length) return '';
    var parts = mbti.axes.map(function (axis) {
      var pct = axis.letter === axis.left ? axis.leftPercent : axis.rightPercent;
      return axis.letter + pct + '%';
    });
    return mbti.code + (mbti.nickname ? ' ' + mbti.nickname : '') + '（' + parts.join(' / ') + '）';
  }

  /* 只汇总程序算好的结论：画像名、维度标签、循环名、触发组合。
     用户填写的片段原文（events / scene）一律不进提示词。 */
  function facts() {
    var lines = [];
    if (personality) {
      lines.push('【关系类型】' + (personality.contextLabel || '恋人'));
      var tagText = personality.tags && personality.tags.length ? '（标签：' + personality.tags.join(' / ') + '）' : '';
      lines.push('【人格画像】' + (personality.personaName || '') + tagText);
      if (personality.dimensions && personality.dimensions.length) {
        lines.push('【四个维度】' + personality.dimensions.map(function (dim) {
          return dim.label + '：' + dim.typeLabel;
        }).join('；'));
      }
      var axis = axisLine();
      if (axis) lines.push('【MBTI 倾向】' + axis);
    }
    if (pattern) {
      lines.push('【关系循环】' + (pattern.loopName || '') + (pattern.stage ? '（当前阶段：' + pattern.stage + '）' : ''));
      if (pattern.loopDesc) lines.push('【循环描述】' + pattern.loopDesc);
      if (pattern.triggers && pattern.triggers.length) lines.push('【反复的触发点】' + pattern.triggers.join('；'));
      if (pattern.positives && pattern.positives.length) lines.push('【已有的正向信号】' + pattern.positives.join('；'));
    }
    return lines.join('\n');
  }

  function userPrompt() {
    return '下面这份结果由程序在用户本机算出，是唯一的事实来源：\n' + facts()
      + '\n\n请输出中文，200–320 字，分三段：\n'
      + '1）先用 2–3 句话把这份结果讲透：承认真实的感受，点出最值得被看见的部分；\n'
      + '2）然后编号 1. 2. 3. 列出三个“今晚或这周就能做”的具体小行动，每条不超过 30 字；\n'
      + '3）最后一句温和的鼓励。\n'
      + '要求：不用 Markdown 标题和符号，只保留编号；不重复数据原值；全程不评判谁对谁错。';
  }

  function explainError(err) {
    if (err && err.name === 'AbortError') {
      return '等了 45 秒还没响应。可能是网络慢，或这个服务不允许浏览器直连。换一个 Base URL 或稍后再试；报告本身不受影响。';
    }
    if (err && err.status === 401) return 'Key 被拒绝了（401）。检查 Key 有没有复制完整，或换一个服务试试。';
    if (err && err.status === 403) return '这个 Key 没有权限（403），可能被限制了来源。到服务商后台确认后重试。';
    if (err && err.status === 404) return '接口地址不对（404）。Base URL 一般以 /v1 结尾，检查一下有没有多写或少写。';
    if (err && err.status === 429) return '请求太频繁或免费额度用完了（429）。等一会儿再试，报告本身不受影响。';
    if (err && err.status) {
      return 'AI 服务返回错误（' + err.status + '）' + (err.detail ? '：' + String(err.detail).slice(0, 120) : '') + '。报告本身不受影响。';
    }
    if (err && err.name === 'TypeError') {
      return '请求没有发出去：可能是 Base URL 写错、断网，或这个服务不允许浏览器直连。检查后重试；报告本身不受影响。';
    }
    return '生成失败：' + (err && err.message ? err.message : '未知原因') + '。报告本身不受影响。';
  }

  function generate(cfg) {
    var url = cfg.base.replace(/\/+$/, '') + '/chat/completions';
    var controller = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (controller) controller.abort();
    }, 45000);

    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + cfg.key
      },
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt() }
        ],
        temperature: 0.7,
        max_tokens: 800
      }),
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      return res.text().then(function (text) {
        var json = null;
        try { json = JSON.parse(text); } catch (e) { /* 非 JSON 由下面统一报错 */ }
        if (!res.ok) {
          var err = new Error('http-' + res.status);
          err.status = res.status;
          err.detail = json && json.error ? (json.error.message || json.error.code || '') : '';
          throw err;
        }
        if (!json) throw new Error('返回的不是 JSON');
        var content = json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
        if (!content) throw new Error('返回里没有正文');
        return { text: String(content).trim(), model: json.model || cfg.model };
      });
    }).finally(function () {
      clearTimeout(timer);
    });
  }

  function renderOutput(text, metaText) {
    outputBox.textContent = text;
    outputBox.classList.remove('hidden');
    outputMeta.textContent = metaText || '';
    outputMeta.classList.toggle('hidden', !metaText);
  }

  function run() {
    if (busy) return;
    var cfg = readCfg();
    if (!cfg) {
      form.classList.remove('hidden');
      baseInput.value = baseInput.value || 'https://dashscope.aliyuncs.com/compatible-mode/v1';
      modelInput.value = modelInput.value || 'qwen-plus';
      setStatus('先花 1 分钟填一次：Base URL、模型名、API Key。只存在这台设备的浏览器里，之后不用再填。', '');
      keyInput.focus();
      return;
    }
    busy = true;
    btnGenerate.disabled = true;
    btnGenerate.textContent = 'AI 正在读你的报告…';
    setStatus('通常 5–15 秒。只发送计算结果，不发送你填写的任何片段原文。', '');
    generate(cfg).then(function (result) {
      renderOutput(result.text, '由你配置的 ' + result.model + ' 生成 · 只在你这台设备上显示');
      writeLast({ fp: fingerprint(), text: result.text, model: result.model, at: new Date().toISOString() });
      setStatus('生成完成。不满意可以再生成一次，每次结果会略有不同。', 'ok');
    }).catch(function (err) {
      setStatus(explainError(err), 'error');
    }).then(function () {
      busy = false;
      btnGenerate.disabled = false;
      btnGenerate.textContent = '重新生成 AI 解读';
    });
  }

  btnGenerate.addEventListener('click', run);

  btnConfig.addEventListener('click', function () {
    var cfg = readCfg();
    if (cfg) {
      baseInput.value = cfg.base;
      modelInput.value = cfg.model;
      keyInput.value = cfg.key;
    }
    form.classList.toggle('hidden');
    if (!form.classList.contains('hidden')) keyInput.focus();
  });

  btnSave.addEventListener('click', function () {
    var base = baseInput.value.trim();
    var model = modelInput.value.trim();
    var key = keyInput.value.trim();
    if (!/^https?:\/\//i.test(base)) {
      setStatus('Base URL 要以 http:// 或 https:// 开头。', 'error');
      return;
    }
    if (!model) {
      setStatus('模型名不能为空，例如 qwen-plus 或 deepseek-chat。', 'error');
      return;
    }
    if (!key) {
      setStatus('API Key 不能为空。', 'error');
      return;
    }
    writeCfg({ base: base, model: model, key: key });
    setBadge(true);
    form.classList.add('hidden');
    setStatus('已保存在这台设备的浏览器里（localStorage 键 rp-ai-cfg）。清除浏览器数据即删除。', 'ok');
  });

  btnClear.addEventListener('click', function () {
    clearCfg();
    try { localStorage.removeItem(LAST_KEY); } catch (e) { /* 忽略 */ }
    setBadge(false);
    outputBox.classList.add('hidden');
    outputMeta.classList.add('hidden');
    keyInput.value = '';
    setStatus('已清除本机保存的 Key 和上次的 AI 解读。', 'ok');
  });

  btnSample.addEventListener('click', function () {
    sampleOpen = !sampleOpen;
    sampleBox.classList.toggle('hidden', !sampleOpen);
    btnSample.textContent = sampleOpen ? '收起示例' : '先看示例输出';
  });

  setBadge(!!readCfg());

  var last = readLast();
  if (last) {
    renderOutput(last.text, '上次生成（' + (last.model || 'AI') + '）· 只显示在这台设备');
  }
})();
