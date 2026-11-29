(function () {
  'use strict';

  var engine = window.LoveEngine;
  var EVENT_COUNT = 5;
  var eventList = document.getElementById('event-list');
  var stageSelect = document.getElementById('stage');
  var stageLabel = document.getElementById('stage-label');
  var analyzeBtn = document.getElementById('analyze-btn');
  var demoBtn = document.getElementById('demo-fill');
  var ctxChips = document.getElementById('ctx-chips');
  var ctxNote = document.getElementById('ctx-note');
  var cards = [];
  var ctxKey = 'lover';
  var saved = null;

  var DEMOS = {
    lover: {
      stage: '磨合期',
      rows: [
        { scene: '他临时取消了周末约会', mine: '情绪爆发', theirs: '回避转移', outcome: '冷战' },
        { scene: '我想聊聊最近的状态', mine: '主动沟通', theirs: '冷淡敷衍', outcome: '没变化' },
        { scene: '吵完之后谁都没先开口', mine: '沉默回避', theirs: '冷淡敷衍', outcome: '更疏远' }
      ]
    },
    family: {
      stage: '拉锯期',
      rows: [
        { scene: '妈第三次问我要不要考公', mine: '急了顶嘴', theirs: '反过来教育我', outcome: '冷战' },
        { scene: '我说想找实习，他们先讲了一堆道理', mine: '摆事实讲道理', theirs: '冷处理', outcome: '没变化' },
        { scene: '饭桌上又被问感情状况', mine: '沉默不接话', theirs: '反过来教育我', outcome: '冷战' }
      ]
    },
    friend: {
      stage: '慢慢淡了',
      rows: [
        { scene: '约了两次都被鸽', mine: '直接问清楚', theirs: '打太极', outcome: '谁都不理谁' },
        { scene: '她交了新朋友，群里开始冷', mine: '上头说重话', theirs: '装没事', outcome: '就当没发生' },
        { scene: '我生日她只回了个表情包', mine: '不主动找', theirs: '装没事', outcome: '渐行渐远' }
      ]
    }
  };

  var PLACEHOLDERS = {
    lover: '例：他临时取消了周末约会',
    family: '例：妈第三次问我要不要考公',
    friend: '例：约了两次都被鸽'
  };

  function ctx() {
    return engine.contextOf(ctxKey);
  }

  function makeSelect(field, options, value, label) {
    var select = document.createElement('select');
    select.dataset.field = field;
    select.setAttribute('aria-label', label);
    var placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '请选择';
    select.appendChild(placeholder);
    options.forEach(function (option) {
      var node = document.createElement('option');
      node.value = option;
      node.textContent = option;
      select.appendChild(node);
    });
    if (value) select.value = value;
    return select;
  }

  function buildCard(index) {
    var c = ctx();
    var preset = saved && saved.events && saved.events[index] ? saved.events[index] : {};
    var article = document.createElement('article');
    article.className = 'panel event-card';

    var head = document.createElement('div');
    head.className = 'event-head';
    var title = document.createElement('span');
    title.className = 'event-index';
    title.textContent = '片段 ' + (index + 1);
    var state = document.createElement('span');
    state.className = 'event-state';
    state.textContent = '未填写';
    head.appendChild(title);
    head.appendChild(state);

    var body = document.createElement('div');
    body.className = 'event-body';

    var sceneLabel = document.createElement('label');
    sceneLabel.className = 'field';
    var sceneSpan = document.createElement('span');
    sceneSpan.textContent = '一句话场景（可选）';
    var sceneInput = document.createElement('input');
    sceneInput.type = 'text';
    sceneInput.maxLength = 40;
    sceneInput.placeholder = PLACEHOLDERS[ctxKey] || PLACEHOLDERS.lover;
    sceneInput.dataset.field = 'scene';
    sceneInput.value = preset.scene || '';
    sceneLabel.appendChild(sceneSpan);
    sceneLabel.appendChild(sceneInput);

    var grid = document.createElement('div');
    grid.className = 'field-grid';

    var mineLabel = document.createElement('label');
    mineLabel.className = 'field';
    var mineSpan = document.createElement('span');
    mineSpan.textContent = '我的第一反应';
    mineLabel.appendChild(mineSpan);
    mineLabel.appendChild(makeSelect('mine', c.mine, preset.mine, '我的第一反应'));

    var theirsLabel = document.createElement('label');
    theirsLabel.className = 'field';
    var theirsSpan = document.createElement('span');
    theirsSpan.textContent = '对方的反应';
    theirsLabel.appendChild(theirsSpan);
    theirsLabel.appendChild(makeSelect('theirs', c.theirs, preset.theirs, '对方的反应'));

    var outcomeLabel = document.createElement('label');
    outcomeLabel.className = 'field';
    var outcomeSpan = document.createElement('span');
    outcomeSpan.textContent = '最后的结果';
    outcomeLabel.appendChild(outcomeSpan);
    outcomeLabel.appendChild(makeSelect('outcome', c.outcome, preset.outcome, '最后的结果'));

    grid.appendChild(mineLabel);
    grid.appendChild(theirsLabel);
    grid.appendChild(outcomeLabel);

    body.appendChild(sceneLabel);
    body.appendChild(grid);
    article.appendChild(head);
    article.appendChild(body);

    var stateEl = state;
    function refreshState() {
      var mine = article.querySelector('[data-field="mine"]').value;
      var theirs = article.querySelector('[data-field="theirs"]').value;
      var outcome = article.querySelector('[data-field="outcome"]').value;
      var done = Boolean(mine && theirs && outcome);
      stateEl.textContent = done ? '已填写' : '未填写';
      stateEl.classList.toggle('done', done);
    }
    article.addEventListener('change', refreshState);
    refreshState();

    cards.push({ card: { root: article, state: stateEl, preset: preset }, article: article });
    return article;
  }

  function rebuildStageOptions(keepValue) {
    var c = ctx();
    stageSelect.innerHTML = '';
    var placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '请选择';
    stageSelect.appendChild(placeholder);
    c.stages.forEach(function (name) {
      var node = document.createElement('option');
      node.value = name;
      node.textContent = name;
      stageSelect.appendChild(node);
    });
    if (stageLabel) {
      stageLabel.textContent = ctxKey === 'family' ? '家里现在处在哪个阶段'
        : ctxKey === 'friend' ? '这段友情现在走到哪一步'
        : '你们现在的关系阶段';
    }
    if (keepValue && c.stages.indexOf(keepValue) >= 0) stageSelect.value = keepValue;
  }

  function paintChips() {
    if (!ctxChips) return;
    ctxChips.innerHTML = '';
    (engine.CONTEXT_ORDER || ['lover']).forEach(function (key) {
      var item = engine.contextOf(key);
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'ctx-chip';
      button.setAttribute('aria-pressed', String(key === ctxKey));
      var title = document.createElement('b');
      title.textContent = item.label;
      var desc = document.createElement('span');
      desc.textContent = item.intro;
      button.appendChild(title);
      button.appendChild(desc);
      button.addEventListener('click', function () {
        if (key === ctxKey) return;
        switchContext(key);
      });
      ctxChips.appendChild(button);
    });
  }

  /* 换关系类型：保留你已经写下的场景文字，只把三个下拉换成这一套关系的说法 */
  function switchContext(key) {
    var kept = cards.map(function (entry) {
      var input = entry.article.querySelector('[data-field="scene"]');
      return input ? input.value : '';
    });
    ctxKey = engine.contextOf(key).key;
    saved = window.LoveStore.getPatternByContext ? window.LoveStore.getPatternByContext(ctxKey) : null;
    if (window.LoveStore.savePatternContext) window.LoveStore.savePatternContext(ctxKey);
    eventList.innerHTML = '';
    cards = [];
    for (var i = 0; i < EVENT_COUNT; i += 1) {
      eventList.appendChild(buildCard(i));
    }
    var oldStage = stageSelect.value;
    rebuildStageOptions(false);
    cards.forEach(function (entry, index) {
      if (kept[index]) setField(entry.article, 'scene', kept[index]);
    });
    if (saved && saved.stage) {
      stageSelect.value = saved.stage;
    } else if (oldStage) {
      stageSelect.value = '';
    }
    paintChips();
    if (ctxNote) {
      ctxNote.textContent = '已换到「' + ctx().label + '」：下拉里的说法和关系阶段都跟着换了，之前的场景文字还留着。';
    }
    window.toast('换到「' + ctx().label + '」的片段记录');
  }

  function setField(article, field, value) {
    var input = article.querySelector('[data-field="' + field + '"]');
    if (!input) return;
    input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  if (demoBtn) {
    demoBtn.addEventListener('click', function () {
      var demo = DEMOS[ctxKey] || DEMOS.lover;
      if (demo.stage && Array.prototype.some.call(stageSelect.options, function (o) { return o.value === demo.stage; })) {
        stageSelect.value = demo.stage;
      }
      cards.slice(0, demo.rows.length).forEach(function (entry, index) {
        var item = demo.rows[index];
        if (!item) return;
        setField(entry.article, 'scene', item.scene);
        setField(entry.article, 'mine', item.mine);
        setField(entry.article, 'theirs', item.theirs);
        setField(entry.article, 'outcome', item.outcome);
      });
      window.toast('示例片段已填好，点「生成关系规律」看看');
      analyzeBtn.focus({ preventScroll: true });
    });
  }

  analyzeBtn.addEventListener('click', function () {
    if (!stageSelect.value) {
      window.toast('先选一下现在的关系阶段');
      stageSelect.focus();
      return;
    }

    var events = [];
    cards.forEach(function (entry) {
      var article = entry.article;
      var item = {
        scene: article.querySelector('[data-field="scene"]').value.trim(),
        mine: article.querySelector('[data-field="mine"]').value,
        theirs: article.querySelector('[data-field="theirs"]').value,
        outcome: article.querySelector('[data-field="outcome"]').value
      };
      if (item.mine && item.theirs && item.outcome) events.push(item);
    });

    if (events.length < 3) {
      window.toast('至少填写 3 个完整片段（三个下拉都选上）');
      return;
    }

    var result = engine.analyzePatterns(events, stageSelect.value, ctxKey);
    if (window.LoveStore.savePattern(result)) {
      if (window.LoveFX && window.LoveFX.go) {
        window.LoveFX.go('正在把这几段片段连起来，找出反复出现的那条线。', 'report.html#pattern');
      } else {
        window.location.href = 'report.html#pattern';
      }
    } else {
      window.toast('浏览器存储不可用，请允许本地存储后重试');
    }
  });

  /* ---------- 初始化：URL ?ctx= > 上次用的关系类型 > 恋人 ---------- */
  var wanted = 'lover';
  try {
    var qCtx = new URLSearchParams(window.location.search).get('ctx') || '';
    var savedCtx = window.LoveStore.getPatternContext ? window.LoveStore.getPatternContext() : '';
    if (engine.CONTEXTS[qCtx]) wanted = qCtx;
    else if (engine.CONTEXTS[savedCtx]) wanted = savedCtx;
  } catch (error) {
    wanted = 'lover';
  }
  ctxKey = engine.contextOf(wanted).key;
  saved = window.LoveStore.getPatternByContext ? window.LoveStore.getPatternByContext(ctxKey) : null;

  rebuildStageOptions(false);
  for (var i = 0; i < EVENT_COUNT; i += 1) {
    eventList.appendChild(buildCard(i));
  }
  if (saved && saved.stage && Array.prototype.some.call(stageSelect.options, function (o) { return o.value === saved.stage; })) {
    stageSelect.value = saved.stage;
  }
  paintChips();
})();
