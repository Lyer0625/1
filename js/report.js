(function () {
  'use strict';

  var engine = window.LoveEngine;
  var isProDemo = /(?:^|[?&])demo=pro(?:&|$)/.test(window.location.search);
  var isDemo = isProDemo || /(?:^|[?&])demo=1(?:&|$)/.test(window.location.search);
  var demoData = isDemo ? buildDemoData() : null;
  var personality = demoData ? demoData.personality : window.LoveStore.getPersonality();
  var pattern = demoData ? demoData.pattern : window.LoveStore.getPattern();

  var emptyState = document.getElementById('empty-state');
  var personalitySection = document.getElementById('personality-section');
  var mbtiSection = document.getElementById('mbti-section');
  var patternSection = document.getElementById('pattern-section');
  var sharePanel = document.getElementById('share-panel');
  var demoBanner = document.getElementById('demo-banner');
  var lede = document.getElementById('report-lede');
  var shareNote = document.getElementById('share-note');
  var canvas = document.getElementById('share-canvas');
  var pairPanel = document.getElementById('pair-panel');
  var pairLinkInput = document.getElementById('pair-link');
  var pairCopyLink = document.getElementById('pair-copy-link');
  var pairCopyMsg = document.getElementById('pair-copy-msg');
  var pairPreview = document.getElementById('pair-preview');
  var replayChooser = document.getElementById('replay-chooser');
  var replayResult = document.getElementById('replay-result');
  var replayReset = document.getElementById('replay-reset');
  var replayKey = 'unknown';
  var replayTarget = null;
  var replayOriginals = {};
  var ppRy = 0;
  var ppIndex = 0;
  var ppDragging = false;
  var ppStartX = 0;
  var ppStartRy = 0;
  var ppMoved = 0;
  var ppPointerId = null;
  var ppBound = false;

  var LOOP_CONTENT = {
    chase: {
      keywords: ['追问', '回避', '搁置'],
      nodes: [
        { label: '触发', title: '关系里的一点不确定', text: '延迟、冷淡或一次没说清，让你感觉距离变远。' },
        { label: '我的反应', title: '追问，想把话说开', text: '越不安越想确认，语气和频率都可能变重。' },
        { label: 'TA 的反应', title: '回避，先退回壳里', text: '被情绪强度压到，本能地先躲开、少说。' },
        { label: '循环结果', title: '问题被搁置', text: '焦虑没被安顿，下一次更容易重演。' }
      ],
      restart: '当 TA 退一步，你更用力；你越用力，TA 越退。',
      mine: '追问对你来说不是控制，而是想把关系拉回安全区。你真正想要的是「别丢下我」的确认。',
      mineQ: '下次想追问时，能不能先说「我有点不安」，而不是直接要答案？',
      theirs: 'TA 的回避不一定是没感情，更可能是被情绪强度压到了，先退开自保。',
      theirsQ: '如果能约定「我需要缓一下，晚上再聊」，你会不会更安心？'
    },
    coldWar: {
      keywords: ['沉默', '等待', '拉远'],
      nodes: [
        { label: '触发', title: '一次没有被接住的情绪', text: '你感到受伤，但不确定说出来会不会更糟。' },
        { label: '我的反应', title: '沉默，先拉开距离', text: '用不说的方式保护自己，也等对方先靠近。' },
        { label: 'TA 的反应', title: '把沉默当成答案', text: 'TA 也不敢先开口，于是跟着退回去。' },
        { label: '循环结果', title: '冷战，距离越来越远', text: '谁先开口变成输赢，问题本身没人碰。' }
      ],
      restart: '两个人都在等对方先开口，时间就这样把距离拉大。',
      mine: '沉默是你的保护色：先不说，就不用面对可能更糟的回应。但没说出口的期待，对方接收不到。',
      mineQ: '你真正想被对方知道的那句话是什么？',
      theirs: 'TA 可能把你的沉默读成「不想谈了」，于是更不敢靠近，也更难先低头。',
      theirsQ: '能不能把「冷静」改成有期限的暂停，而不是无限期等待？'
    },
    appease: {
      keywords: ['退让', '表面和好', '累积'],
      nodes: [
        { label: '触发', title: '一次分歧或落差', text: '气氛一紧，你先想把关系稳住。' },
        { label: '我的反应', title: '先退一步，把气氛哄好', text: '和平优先，自己的委屈先收起来。' },
        { label: 'TA 的反应', title: '以为已经没事了', text: '表面恢复得很快，TA 很难看见你的让步。' },
        { label: '循环结果', title: '委屈累积，下次更猛', text: '没说出口的部分，会在下一次一起爆发。' }
      ],
      restart: '表面和好不等于问题消失，没说出口的委屈会攒利息。',
      mine: '你习惯先退一步，把和平放在自己的委屈前面。这让关系很快恢复，却也让你的需要一直被推迟。',
      mineQ: '如果只多说出一个真实需要，你会说什么？',
      theirs: 'TA 很容易把「没事了」当真，因为表面确实很快恢复了。不是不在乎，而是没看见你压下去的部分。',
      theirsQ: '怎样在不指责的前提下，让 TA 知道你的让步和边界？'
    },
    repair: {
      keywords: ['表达', '被听见', '修复'],
      nodes: [
        { label: '触发', title: '一次分歧或误会', text: '问题出现时，你们没有急着把它压下去。' },
        { label: '我的反应', title: '把感受和需要说出来', text: '不绕弯，也不把责任全推给对方。' },
        { label: 'TA 的反应', title: '愿意听，也给出回应', text: '冲突没有消失，但你们开始更了解彼此。' },
        { label: '循环结果', title: '说开了，信任加一层', text: '修复经验被攒下来，下次更容易复制。' }
      ],
      restart: '修复不是没吵过，而是每次都更懂对方一点。',
      mine: '你愿意先开口，把感受和需要摆到桌面上，这是这段关系最珍贵的通道。',
      mineQ: '哪一次「说开了」的体验，最值得复制？',
      theirs: 'TA 愿意接住你的表达，说明 TA 也在学习怎么回应你。这种回应值得被看见和感谢。',
      theirsQ: '下次能不能把你们有效的修复流程说得更具体一点？'
    },
    probe: {
      keywords: ['试探', '观望', '卡住'],
      nodes: [
        { label: '触发', title: '一点好感或不确定', text: '你在意，但还不想先亮出底牌。' },
        { label: '我的反应', title: '用玩笑和暗示试探', text: '给自己留退路，也给对方留猜的空间。' },
        { label: 'TA 的反应', title: '也在观望，不先确认', text: '没读懂你的暗示，就不敢贸然靠近。' },
        { label: '循环结果', title: '关系变慢，容易卡住', text: '两个人都在等对方先确认，时间就这样过去。' }
      ],
      restart: '两个人都在等对方先亮底牌，关系就停在了猜测里。',
      mine: '你用玩笑和暗示保护自己，也给关系留了退路。但试探太多，真心就容易被当成玩笑。',
      mineQ: '如果只把一句玩笑换成真心话，会是哪一句？',
      theirs: 'TA 可能也在观望，没读懂你的试探，就不敢先亮底牌。',
      theirsQ: '你们能不能约定一次不绕弯的对话？'
    },
    unknown: {
      keywords: ['观察中', '样本少', '待成形'],
      nodes: [
        { label: '触发', title: '还没看清的起点', text: '片段还少，暂时看不清固定的触发点。' },
        { label: '我的反应', title: '你的第一反应', text: '先记住自己当下最常做出的那个动作。' },
        { label: 'TA 的反应', title: 'TA 的回应方式', text: '对方是靠近、退开，还是也在等？' },
        { label: '循环结果', title: '暂时没有固定走向', text: '再记录几段，线会慢慢显出来。' }
      ],
      restart: '规律不是猜出来的，是从一次次真实的互动里长出来的。',
      mine: '样本还少，但你的反应里已经能看出一些固定偏好。继续记录，会更有把握。',
      mineQ: '哪一段片段，你最想重新演一次？',
      theirs: '对方的行为也需要更多片段，才能看出稳定模式。',
      theirsQ: '下一次，试着记录 TA 的回应和最后的结果。'
    }
  };

  var REPLAY_CONTENT = {
    chase: {
      mine: [
        { label: '先讲感受', title: '先说「我有点慌」', text: '把追问换成一句坦白：我不安，但我不是要控制你。', result: '不安被说出来，TA 不必先自保，你们终于在同一层对话。' },
        { label: '有期限的暂停', title: '把追问改成短暂停', text: '「我们先各缓半小时，九点再聊。」', result: '暂停有了期限，等待就不再像被丢下，循环第一次减速。' }
      ],
      theirs: [
        { label: 'TA 说出需要', title: 'TA 直说「我需要缓一下」', text: '不再消失，而是给出回来的时间。', result: '回应变得可预期，你的焦虑不用靠追问来确认。' },
        { label: 'TA 先接情绪', title: 'TA 先接住情绪再谈事', text: '「我感觉你很急，我们慢慢说。」', result: '被看见的急会降温，问题才真正被摆上桌。' }
      ]
    },
    coldWar: {
      mine: [
        { label: '先开一个小口', title: '发一句不带指责的话', text: '「我还在难受，但我不想跟你僵着。」', result: '一句话把门留了缝，谁都不用先认输。' },
        { label: '约一个复盘时间', title: '约定「明晚聊十分钟」', text: '把无限期的等待，变成一个有期限的约定。', result: '沉默不再无限延长，距离被时间框住。' }
      ],
      theirs: [
        { label: 'TA 先递台阶', title: 'TA 先说「我在，只是没想好」', text: '不急着辩解，先让你知道 TA 没走。', result: '等待有了回声，冷战失去继续的理由。' },
        { label: 'TA 读懂沉默', title: 'TA 问「你是不是受伤了」', text: '把沉默翻译成情绪，而不是答案。', result: '被读懂的沉默，才愿意开口。' }
      ]
    },
    appease: {
      mine: [
        { label: '多说出一个需要', title: '和好前先说一个真实需要', text: '「我可以退一步，但我也想让你知道……」', result: '和平不再以委屈为代价，让步被看见。' },
        { label: '把委屈说小一点', title: '用「我有点」代替「没事」', text: '不需要爆发，只需要一点点真实。', result: '小的不满及时被听见，就不会攒成大的爆发。' }
      ],
      theirs: [
        { label: 'TA 看见让步', title: 'TA 问「你真的没事吗」', text: '不把表面的平静当成真的过去。', result: '让步被看见，委屈不用再攒利息。' },
        { label: 'TA 回应需求', title: 'TA 对你的需要给出回应', text: '哪怕只是记住，也是一种接住。', result: '你的需要第一次被放进关系里。' }
      ]
    },
    repair: {
      mine: [
        { label: '固化流程', title: '把有效的做法说具体', text: '「下次我们像今天这样，先讲感受再讲事。」', result: '修复经验被写下来，下一次可以直接复制。' },
        { label: '先感谢再提需求', title: '先感谢 TA 的接住', text: '「谢谢你没有急着反驳我。」', result: '被感谢的回应更愿意再来一次，正向循环更稳。' }
      ],
      theirs: [
        { label: 'TA 也说出感受', title: 'TA 也讲出自己的版本', text: '修复不是单方面的坦白，而是双向的。', result: '两个人的感受都被放进桌面，理解更完整。' },
        { label: 'TA 主动约下一次', title: 'TA 说「下次早点聊」', text: '把修复从被动变成共同习惯。', result: '修复变成两个人的默契，而不是一次性的运气。' }
      ]
    },
    probe: {
      mine: [
        { label: '玩笑换真心', title: '挑一句玩笑，换成真心话', text: '「其实我不是开玩笑，我挺在意你的。」', result: '底牌亮出一角，对方才敢向前一步。' },
        { label: '直接问一次', title: '不绕弯地问一次', text: '「我们这样，算什么？」', result: '答案也许不完美，但猜测先结束了。' }
      ],
      theirs: [
        { label: 'TA 接住真心', title: 'TA 认真回应你的认真', text: '不把真心当成玩笑打回去。', result: '试探的循环被一次认真打断。' },
        { label: 'TA 先亮底牌', title: 'TA 先说出自己的在意', text: '哪怕只是一句「我也在」。', result: '两个人不用再隔着玩笑猜来猜去。' }
      ]
    },
    unknown: {
      mine: [
        { label: '先记录下来', title: '下次先记下自己的第一反应', text: '不急着改，先看清自己最常做的动作。', result: '看清，是改变之前的第一步。' },
        { label: '试一个新动作', title: '挑一次，换一种反应试试', text: '哪怕只是一句「我想听你怎么想」。', result: '新动作会带来新反馈，规律开始松动。' }
      ],
      theirs: [
        { label: '记录 TA 的回应', title: '把 TA 的回应记下来', text: '靠近、退开，还是也在等？', result: '样本多一格，模式就清楚一分。' },
        { label: '直接问 TA 一次', title: '挑一次，直接问问 TA', text: '「你那时候是怎么想的？」', result: '猜测少一点，理解就多一点。' }
      ]
    }
  };

  function buildDemoData() {
    var answers = {
      q1: 2, q2: 1, q3: 0, q4: 0, q5: 0,
      q6: 0, q7: 0, q8: 0, q9: 2, q10: 1,
      m1: 0, m2: 1, m3: 0, m4: 1, m5: 1, m6: 0,
      m7: 1, m8: 1, m9: 0, m10: 1, m11: 0, m12: 1
    };
    var demoPersonality = engine.analyzePersonality(answers);
    demoPersonality.completedAt = new Date().toISOString();

    if (isProDemo) {
      var demoMbti = engine.buildMbti({ EI: 72, SN: 35, TF: 42, JP: 30 });
      demoMbti.axes.forEach(function (axis) {
        var distance = Math.abs(axis.percent - 50);
        axis.band = distance <= 5 ? '边界型' : distance <= 15 ? '轻度' : distance <= 30 ? '明显' : '强烈';
      });
      demoMbti.pro = { itemCount: 48, scale: 5, neutralRatio: 0.08 };
      demoPersonality.mbti = demoMbti;
      demoPersonality.source = 'pro';
      demoPersonality.pro = { version: 1, itemCount: 58, mbtiItems: 48, scale: 5 };
    }

    var demoPattern = engine.analyzePatterns([
      { scene: '', mine: '情绪爆发', theirs: '回避转移', outcome: '冷战' },
      { scene: '', mine: '主动沟通', theirs: '冷淡敷衍', outcome: '没变化' },
      { scene: '', mine: '情绪爆发', theirs: '冷淡敷衍', outcome: '更疏远' },
      { scene: '', mine: '主动沟通', theirs: '积极回应', outcome: '说开了' }
    ], '磨合期');

    return { personality: demoPersonality, pattern: demoPattern };
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function fillList(listId, items) {
    var list = document.getElementById(listId);
    list.innerHTML = '';
    (items || []).forEach(function (item) {
      list.appendChild(el('li', '', item));
    });
  }

  function loopKey(name) {
    if (!name) return 'unknown';
    if (name.indexOf('追') !== -1 && name.indexOf('逃') !== -1) return 'chase';
    if (name.indexOf('冷战') !== -1) return 'coldWar';
    if (name.indexOf('讨好') !== -1) return 'appease';
    if (name.indexOf('修复') !== -1) return 'repair';
    if (name.indexOf('试探') !== -1) return 'probe';
    return 'unknown';
  }

  function toneText(tone) {
    if (tone === 'risk') return '需要留意';
    if (tone === 'growth') return '正向循环';
    return '观察中';
  }

  function renderPersonality(data) {
    document.getElementById('p-title').textContent = data.personaName;
    var pills = document.getElementById('p-pills');
    pills.innerHTML = '';
    (data.tags || []).forEach(function (tag) {
      pills.appendChild(el('span', 'pill', tag));
    });
    document.getElementById('p-summary').textContent = data.summary;

    var dims = document.getElementById('p-dims');
    dims.innerHTML = '';
    (data.dimensions || []).forEach(function (dim) {
      var wrapper = el('div', 'dim');
      wrapper.appendChild(el('dt', '', dim.label));
      var dd = el('dd', '', dim.typeLabel);
      dd.appendChild(el('small', '', dim.blurb));
      wrapper.appendChild(dd);
      dims.appendChild(wrapper);
    });

    fillList('p-strengths', data.strengths);
    fillList('p-risks', data.risks);
    document.getElementById('p-advice').textContent = '给你的一个小建议：' + data.advice;
    renderPersonaPrism(data);
    personalitySection.classList.remove('hidden');
  }

  function renderLoopDiagram(data) {
    replayKey = loopKey(data.loopName);
    if (!REPLAY_CONTENT[replayKey]) replayKey = 'unknown';
    var theaterEntry = document.getElementById('theater-entry');
    if (theaterEntry) {
      theaterEntry.href = 'theater.html?loop=' + encodeURIComponent(data.loopKey || replayKey);
      var teTitle = theaterEntry.querySelector('.te-title');
      if (teTitle && data.loopName) teTitle.textContent = '把「' + data.loopName + '」真的演一遍';
    }
    var content = LOOP_CONTENT[loopKey(data.loopName)];
    var diagram = document.getElementById('loop-diagram');
    resetReplay();
    diagram.innerHTML = '';

    var track = el('div', 'loop-ring-track');
    track.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 4; i += 1) {
      track.appendChild(el('span', 'loop-ring-arrow'));
    }
    diagram.appendChild(track);

    content.nodes.forEach(function (node, index) {
      var article = el('article', 'loop-node loop-node-' + (index + 1));
      var step = el('span', 'loop-node-step', '0' + (index + 1));
      step.setAttribute('aria-hidden', 'true');
      article.appendChild(step);
      article.appendChild(el('span', 'loop-node-label', node.label));
      article.appendChild(el('h4', '', node.title));
      article.appendChild(el('p', '', node.text));
      if (index === 1 || index === 2) {
        var edit = el('button', 'loop-node-edit', '换个反应 ↺');
        edit.type = 'button';
        edit.setAttribute('data-node', String(index));
        edit.setAttribute('aria-expanded', 'false');
        edit.addEventListener('click', function () {
          if (replayTarget === index && !replayChooser.hidden) {
            closeReplayChooser();
          } else {
            openReplayChooser(index, node.label);
          }
        });
        article.appendChild(edit);
      }
      diagram.appendChild(article);
    });

    var core = el('div', 'loop-ring-core');
    core.setAttribute('aria-hidden', 'true');
    core.appendChild(el('span', 'loop-ring-core-icon', '↻'));
    core.appendChild(el('span', 'loop-ring-core-label', '同一个循环'));
    diagram.appendChild(core);

    document.getElementById('loop-restart').textContent = content.restart;
  }

  function closeReplayChooser() {
    replayTarget = null;
    if (replayChooser) {
      replayChooser.hidden = true;
      replayChooser.innerHTML = '';
    }
    var edits = document.querySelectorAll('#loop-diagram .loop-node-edit');
    Array.prototype.forEach.call(edits, function (btn) {
      btn.setAttribute('aria-expanded', 'false');
    });
  }

  function openReplayChooser(index, nodeLabel) {
    var content = REPLAY_CONTENT[replayKey] || REPLAY_CONTENT.unknown;
    var alts = index === 1 ? content.mine : content.theirs;
    replayTarget = index;
    replayChooser.innerHTML = '';
    replayChooser.appendChild(el('p', 'replay-chooser-label', '换一种「' + nodeLabel + '」：'));
    (alts || []).forEach(function (alt) {
      var btn = el('button', 'replay-option');
      btn.type = 'button';
      btn.appendChild(el('strong', '', alt.label));
      btn.appendChild(el('small', '', alt.title + ' ' + alt.text));
      btn.addEventListener('click', function () { applyReplay(index, alt); });
      replayChooser.appendChild(btn);
    });
    var cancel = el('button', 'replay-cancel', '先不换，收起');
    cancel.type = 'button';
    cancel.addEventListener('click', closeReplayChooser);
    replayChooser.appendChild(cancel);
    replayChooser.hidden = false;
    var edits = document.querySelectorAll('#loop-diagram .loop-node-edit');
    Array.prototype.forEach.call(edits, function (btn) {
      btn.setAttribute('aria-expanded', String(btn.getAttribute('data-node') === String(index)));
    });
  }

  function applyReplay(index, alt) {
    var diagram = document.getElementById('loop-diagram');
    var node = diagram.querySelector('.loop-node-' + (index + 1));
    if (!node) return;
    var h4 = node.querySelector('h4');
    var para = node.querySelector('p');
    if (!replayOriginals[index]) {
      replayOriginals[index] = { title: h4.textContent, text: para.textContent };
    }
    h4.textContent = alt.title;
    para.textContent = alt.text;
    node.classList.remove('is-rewritten');
    void node.offsetWidth;
    node.classList.add('is-rewritten');
    var label = node.querySelector('.loop-node-label');
    if (label && !label.querySelector('.loop-node-tag')) {
      label.appendChild(el('span', 'loop-node-tag', '改写'));
    }
    replayResult.textContent = alt.result;
    replayResult.hidden = false;
    replayReset.hidden = false;
    closeReplayChooser();
    diagram.classList.add('is-rehearsal');
    var icon = diagram.querySelector('.loop-ring-core-icon');
    var coreLabel = diagram.querySelector('.loop-ring-core-label');
    if (icon) icon.textContent = '✦';
    if (coreLabel) coreLabel.textContent = '换了一条路';
  }

  function resetReplay() {
    var diagram = document.getElementById('loop-diagram');
    Object.keys(replayOriginals).forEach(function (key) {
      var node = diagram.querySelector('.loop-node-' + (Number(key) + 1));
      if (!node) return;
      node.querySelector('h4').textContent = replayOriginals[key].title;
      node.querySelector('p').textContent = replayOriginals[key].text;
      node.classList.remove('is-rewritten');
      var tag = node.querySelector('.loop-node-tag');
      if (tag) tag.parentNode.removeChild(tag);
    });
    replayOriginals = {};
    replayTarget = null;
    if (replayChooser) {
      replayChooser.hidden = true;
      replayChooser.innerHTML = '';
    }
    if (replayResult) {
      replayResult.hidden = true;
      replayResult.textContent = '';
    }
    if (replayReset) replayReset.hidden = true;
    if (diagram) {
      diagram.classList.remove('is-rehearsal');
      var icon = diagram.querySelector('.loop-ring-core-icon');
      var coreLabel = diagram.querySelector('.loop-ring-core-label');
      if (icon) icon.textContent = '↻';
      if (coreLabel) coreLabel.textContent = '同一个循环';
    }
    var edits = document.querySelectorAll('#loop-diagram .loop-node-edit');
    Array.prototype.forEach.call(edits, function (btn) {
      btn.setAttribute('aria-expanded', 'false');
    });
  }

  function renderPersonaPrism(data) {
    var stage = document.getElementById('persona-prism');
    var prism3d = document.getElementById('pp-3d');
    var dotsBox = document.getElementById('pp-dots');
    if (!stage || !prism3d || !dotsBox) return;
    var dims = (data.dimensions || []).slice(0, 4);
    if (!dims.length) {
      stage.classList.add('hidden');
      return;
    }
    stage.classList.remove('hidden');
    prism3d.innerHTML = '';
    dotsBox.innerHTML = '';
    dims.forEach(function (dim, index) {
      var face = el('div', 'pp-face pp-face-' + (index + 1));
      face.setAttribute('data-face', String(index));
      face.appendChild(el('span', 'pp-face-index', '0' + (index + 1)));
      face.appendChild(el('span', 'pp-face-label', dim.label));
      face.appendChild(el('strong', 'pp-face-value', dim.typeLabel));
      face.appendChild(el('small', 'pp-face-blurb', dim.blurb));
      prism3d.appendChild(face);

      var dot = el('button', 'pp-dot', dim.label);
      dot.type = 'button';
      dot.setAttribute('aria-pressed', String(index === ppIndex));
      dot.addEventListener('click', function () {
        snapPrism(index, true);
      });
      dotsBox.appendChild(dot);
    });
    prism3d.appendChild(el('div', 'pp-cap pp-cap-top'));
    prism3d.appendChild(el('div', 'pp-cap pp-cap-bottom'));
    setupPrismDrag();
    setupPrismKeys(stage);

    ppIndex = 0;
    ppRy = -PP_PRESENT - 36;
    applyPrismRotation();
    window.setTimeout(function () {
      ppRy = -PP_PRESENT;
      applyPrismRotation();
    }, 80);
  }

  function applyPrismRotation() {
    var prism3d = document.getElementById('pp-3d');
    if (!prism3d) return;
    prism3d.style.setProperty('--pp-ry', ppRy.toFixed(2) + 'deg');
  }

  function setPrismActive(index) {
    ppIndex = ((index % 4) + 4) % 4;
    var dots = document.querySelectorAll('#pp-dots .pp-dot');
    Array.prototype.forEach.call(dots, function (dot, dotIndex) {
      dot.setAttribute('aria-pressed', String(dotIndex === ppIndex));
    });
  }

  function flashDim(index) {
    var cards = document.querySelectorAll('#p-dims .dim');
    var card = cards[index];
    if (!card) return;
    card.classList.remove('is-lit');
    void card.offsetWidth;
    card.classList.add('is-lit');
    window.clearTimeout(card.__litTimer);
    card.__litTimer = window.setTimeout(function () {
      card.classList.remove('is-lit');
    }, 2000);
  }

  var PP_PRESENT = 18;

  function prismIndexFromRy(ry) {
    return ((Math.round((-(ry + PP_PRESENT)) / 90) % 4) + 4) % 4;
  }

  function snapPrism(index, flash) {
    var target = -index * 90 - PP_PRESENT;
    while (target - ppRy > 180) target -= 360;
    while (ppRy - target > 180) target += 360;
    ppRy = target;
    applyPrismRotation();
    setPrismActive(index);
    if (flash) flashDim(index);
  }

  function setupPrismDrag() {
    if (ppBound) return;
    var stage = document.getElementById('pp-stage');
    if (!stage) return;
    ppBound = true;
    stage.addEventListener('pointerdown', function (event) {
      if (event.button !== undefined && event.button !== 0) return;
      ppDragging = true;
      ppStartX = event.clientX;
      ppStartRy = ppRy;
      ppMoved = 0;
      ppPointerId = event.pointerId;
      stage.classList.add('is-dragging');
      if (stage.setPointerCapture) {
        try { stage.setPointerCapture(event.pointerId); } catch (error) { /* noop */ }
      }
    });
    stage.addEventListener('pointermove', function (event) {
      if (!ppDragging || event.pointerId !== ppPointerId) return;
      var dx = event.clientX - ppStartX;
      ppMoved = Math.max(ppMoved, Math.abs(dx));
      ppRy = ppStartRy + dx * .42;
      applyPrismRotation();
    });
    stage.addEventListener('pointerup', function (event) {
      if (!ppDragging) return;
      ppDragging = false;
      stage.classList.remove('is-dragging');
      if (ppMoved < 7) {
        var face = event.target && event.target.closest ? event.target.closest('.pp-face') : null;
        if (face) {
          snapPrism(parseInt(face.getAttribute('data-face'), 10), true);
        } else {
          snapPrism(ppIndex, false);
        }
      } else {
        snapPrism(prismIndexFromRy(ppRy), false);
      }
    });
    stage.addEventListener('pointercancel', function () {
      ppDragging = false;
      stage.classList.remove('is-dragging');
      snapPrism(prismIndexFromRy(ppRy), false);
    });
  }

  function setupPrismKeys(stage) {
    if (!stage) return;
    stage.addEventListener('keydown', function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      var step = 0;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') step = 1;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') step = -1;
      var target = -1;
      if (step) target = (((ppIndex + step) % 4) + 4) % 4;
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = 3;
      if (target < 0) return;
      event.preventDefault();
      snapPrism(target, true);
      var dots = document.querySelectorAll('#pp-dots .pp-dot');
      if (dots[target] && dots[target] !== document.activeElement) {
        try { dots[target].focus({ preventScroll: true }); } catch (error) { /* noop */ }
      }
    });
  }

  if (replayReset) {
    replayReset.addEventListener('click', resetReplay);
  }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && replayChooser && !replayChooser.hidden) {
      closeReplayChooser();
    }
  });

  function renderEvidence(data) {
    var box = document.getElementById('pat-evidence');
    box.innerHTML = '';
    (data.events || []).slice(0, 5).forEach(function (event, index) {
      var item = el('div', 'evidence-item');
      item.appendChild(el('span', 'evidence-badge', '片段 ' + (index + 1)));
      var flow = el('div', 'evidence-flow');
      flow.appendChild(el('span', 'evidence-chip is-mine', '我 · ' + event.mine));
      flow.appendChild(el('span', 'evidence-arrow', '→'));
      flow.appendChild(el('span', 'evidence-chip is-theirs', 'TA · ' + event.theirs));
      flow.appendChild(el('span', 'evidence-arrow', '→'));
      flow.appendChild(el('span', 'evidence-chip is-outcome', event.outcome));
      item.appendChild(flow);
      box.appendChild(item);
    });
  }

  function renderPerspective(data) {
    var content = LOOP_CONTENT[loopKey(data.loopName)];
    var grid = document.getElementById('pat-perspective');
    grid.innerHTML = '';

    function buildCard(kind, title, text, question) {
      var article = el('article', 'perspective-card' + (kind === 'theirs' ? ' is-theirs' : ''));
      var head = el('h4', '');
      head.appendChild(el('span', 'perspective-avatar', kind === 'theirs' ? 'TA' : '我'));
      head.appendChild(document.createTextNode(title));
      article.appendChild(head);
      article.appendChild(el('p', '', text));
      article.appendChild(el('span', 'perspective-q', '可以试着这样问：' + question));
      grid.appendChild(article);
    }

    buildCard('mine', '在你的视角', content.mine, content.mineQ);
    buildCard('theirs', '在 TA 的视角', content.theirs, content.theirsQ);
  }

  function renderPattern(data) {
    document.getElementById('pat-stage').textContent = data.stage;
    var tone = document.getElementById('pat-tone');
    tone.className = 'tone tone-' + (data.tone || 'neutral');
    tone.textContent = toneText(data.tone);
    document.getElementById('pat-title').textContent = data.loopName;
    document.getElementById('pat-headline').textContent = data.headline;
    document.getElementById('pat-desc').textContent = data.loopDesc;
    fillList('pat-triggers', data.triggers);
    fillList('pat-positives', data.positives);
    fillList('pat-advice', data.advice);
    renderLoopDiagram(data);
    renderEvidence(data);
    renderPerspective(data);
    patternSection.classList.remove('hidden');
  }

  function mbtiRelationTip(mbti, patternData) {
    if (!mbti || !patternData) return '';
    var loopName = patternData.loopName;
    if (patternData.tone === 'growth') {
      return '在「' + loopName + '」里，把你们有效的修复方式写成一句约定，下次照着做。';
    }
    if (mbti.code.charAt(2) === 'F') {
      return '在「' + loopName + '」里，别只顾照顾气氛：把你的真实需要说出来，对方才知道怎么接住你。';
    }
    return '在「' + loopName + '」里，先别急着讲道理：先回应感受，再讨论对错，效率反而更高。';
  }

  function bandOf(percent) {
    var distance = Math.abs(percent - 50);
    if (distance <= 5) return '边界型';
    if (distance <= 15) return '轻度';
    if (distance <= 30) return '明显';
    return '强烈';
  }

  /* 百分比数字轻轻涨上去；减弱动效时直接落到终值 */
  function countUp(node, target, duration) {
    if (!node) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { node.textContent = target + '%'; return; }
    var span = typeof duration === 'number' ? duration : 720;
    var started = null;
    function tick(ts) {
      if (!started) started = ts;
      var progress = Math.min(1, (ts - started) / span);
      var eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = Math.round(target * eased) + '%';
      if (progress < 1) window.requestAnimationFrame(tick);
    }
    node.textContent = '0%';
    window.requestAnimationFrame(tick);
  }

  function renderMBTI(mbti) {
    document.getElementById('mbti-code').textContent = mbti.code;
    document.getElementById('mbti-title').textContent = mbti.nickname;
    document.getElementById('mbti-summary').textContent = mbti.summary;

    var avatarImg = document.getElementById('mbti-avatar-img');
    var avatarCap = document.getElementById('mbti-avatar-cap');
    if (avatarImg && mbti.code) {
      avatarImg.src = 'assets/avatars/' + String(mbti.code).toLowerCase() + '.jpg';
      avatarImg.alt = (mbti.nickname || mbti.code) + '（' + mbti.code + '）的棱镜精灵形象';
      if (avatarCap) avatarCap.textContent = '棱镜精灵 · ' + mbti.code;
    }

    var isPro = !!(mbti.pro || (personality && personality.source === 'pro'));
    var modeChip = document.getElementById('mbti-mode');
    if (modeChip) {
      modeChip.textContent = isPro ? '精研版 · ' + ((mbti.pro && mbti.pro.itemCount) || 48) + ' 题' : '倾向组合';
      modeChip.classList.toggle('tone-pro', isPro);
    }
    var note = document.getElementById('mbti-note');
    if (note) {
      note.textContent = isPro
        ? 'MBTI 描述的是倾向而不是能力；精研版用 48 道五级梯度题、正反向平衡计分估算，百分比越高倾向越强（边界型 → 轻度 → 明显 → 强烈），仅作自我探索参考。精灵形象为拟人化创作，与性别无关。'
        : 'MBTI 描述的是倾向而不是能力；本次用 12 道关系场景题估算，仅作自我探索参考。精灵形象为拟人化创作，与性别无关。';
    }
    var proUpsell = document.getElementById('mbti-retest-pro');
    if (proUpsell) proUpsell.hidden = isPro;
    var retestIds = ['persona-retest', 'mbti-retest'];
    retestIds.forEach(function (id) {
      var link = document.getElementById(id);
      if (link && isPro) {
        link.href = 'quiz-pro.html';
        link.textContent = '重新测精研版';
      }
    });

    var axesBox = document.getElementById('mbti-axes');
    axesBox.innerHTML = '';
    (mbti.axes || []).forEach(function (axis) {
      var row = el('div', 'axis');
      var labels = el('div', 'axis-labels');

      var left = el('span', 'axis-side axis-left' + (axis.letter === axis.left ? ' is-strong' : ''), axis.left + ' ' + axis.leftLabel);
      var leftNum = el('b', '', axis.leftPercent + '%');
      left.appendChild(leftNum);
      countUp(leftNum, axis.leftPercent);
      var right = el('span', 'axis-side axis-right' + (axis.letter === axis.right ? ' is-strong' : ''), axis.right + ' ' + axis.rightLabel);
      var rightNum = el('b', '', axis.rightPercent + '%');
      right.appendChild(rightNum);
      countUp(rightNum, axis.rightPercent);
      if (isPro) {
        var strongSide = axis.letter === axis.left ? left : right;
        strongSide.appendChild(el('i', 'axis-band', axis.band || bandOf(axis.percent)));
      }
      labels.appendChild(left);
      labels.appendChild(right);

      var track = el('div', 'axis-track');
      track.setAttribute('role', 'img');
      track.setAttribute('aria-label', axis.label + '：' + axis.leftLabel + ' ' + axis.leftPercent + '%，' + axis.rightLabel + ' ' + axis.rightPercent + '%，倾向 ' + axis.letter + (isPro ? '，强度 ' + (axis.band || bandOf(axis.percent)) : ''));

      var leftSeg = el('span', 'axis-seg' + (axis.letter === axis.left ? ' is-strong' : ''));
      leftSeg.style.width = axis.leftPercent + '%';
      var rightSeg = el('span', 'axis-seg axis-seg-right' + (axis.letter === axis.right ? ' is-strong' : ''));
      rightSeg.style.width = axis.rightPercent + '%';
      track.appendChild(leftSeg);
      track.appendChild(rightSeg);

      row.appendChild(labels);
      row.appendChild(track);
      axesBox.appendChild(row);
    });

    var tips = (mbti.tips || []).slice();
    var relationTip = mbtiRelationTip(mbti, pattern);
    if (relationTip) tips.push(relationTip);
    fillList('mbti-strengths', mbti.strengths);
    fillList('mbti-watchouts', mbti.watchouts);
    fillList('mbti-tips', tips);

    mbtiSection.classList.remove('hidden');
  }

  function renderCompare() {
    var section = document.getElementById('compare-section');
    if (!section || !personality || !personality.mbti || !personality.mbti.axes) return;

    var mainMbti = personality.mbti;
    var mainIsPro = !!(mainMbti.pro || personality.source === 'pro');
    var otherMbti = null;
    var demoCompare = false;

    if (isProDemo) {
      // 示例对照：固定一份「简单版 ENFJ」，与精研版示例 ENFP 在 J/P 上不同
      otherMbti = engine.buildMbti({ EI: 60, SN: 35, TF: 30, JP: 55 });
      demoCompare = true;
    } else if (!isDemo) {
      var otherPersonality = window.LoveStore.getPersonalityBySource(mainIsPro ? 'simple' : 'pro');
      if (otherPersonality && otherPersonality.mbti && otherPersonality.mbti.axes) {
        otherMbti = otherPersonality.mbti;
      }
    }

    var mode = document.getElementById('cmp-mode');
    var title = document.getElementById('cmp-title');
    var summary = document.getElementById('cmp-summary');
    var list = document.getElementById('cmp-axes');
    var note = document.getElementById('cmp-note');
    var toSimple = document.getElementById('cmp-to-simple');
    var toPro = document.getElementById('cmp-to-pro');
    list.innerHTML = '';

    if (!otherMbti) {
      mode.textContent = '还差一版';
      title.textContent = '再做一次' + (mainIsPro ? '简单版' : '精研版') + '，就能看到双版本对照';
      summary.textContent = mainIsPro
        ? '精研版结果已就位。补一份约 3 分钟的简单版，就能逐维度看到两套题是否对得上。'
        : '简单版结果已就位。用约 10 分钟的精研版再测一次，就能逐维度看到两版是否对得上。';
      note.textContent = '对照只用你的两版结果在本地生成，不上传、不评判对错。';
      if (toSimple) toSimple.hidden = !mainIsPro;
      if (toPro) toPro.hidden = mainIsPro;
      section.classList.remove('hidden');
      return;
    }

    var simpleMbti = mainIsPro ? otherMbti : mainMbti;
    var proMbti = mainIsPro ? mainMbti : otherMbti;
    var proByKey = {};
    proMbti.axes.forEach(function (axis) { proByKey[axis.key] = axis; });

    var same = 0;
    var diffs = [];
    simpleMbti.axes.forEach(function (axis) {
      var proAxis = proByKey[axis.key];
      if (!proAxis) return;
      if (axis.letter === proAxis.letter) {
        same += 1;
      } else {
        diffs.push(axis.label + '（' + axis.left + '/' + axis.right + '）');
      }
    });

    title.textContent = '四个维度，两版对上了 ' + same + ' 个';
    if (same === 4) {
      summary.textContent = '两套题给出了同一张画像——你的倾向比较稳定，不是题目措辞或当天状态带来的偶然结果。';
    } else if (same === 0) {
      summary.textContent = '四个维度两版判断都不同。这通常意味着你的倾向整体接近中点，会被不同题型和题量放大成不同结果，建议隔几天复测一次。';
    } else {
      summary.textContent = '不一致的是 ' + diffs.join('、') + '。先别急着认定谁对——看差距大小比看字母更重要。';
    }

    simpleMbti.axes.forEach(function (axis) {
      var proAxis = proByKey[axis.key];
      if (!proAxis) return;
      var row = el('div', 'cmp-row');
      row.appendChild(el('span', 'cmp-axis', axis.label));

      var simpleCell = el('span', 'cmp-cell');
      simpleCell.appendChild(el('span', 'cmp-src', '简单'));
      var simpleB = el('b', '', axis.letter + ' ');
      var simpleNum = el('span', '', axis.percent + '%');
      simpleB.appendChild(simpleNum);
      simpleCell.appendChild(simpleB);
      countUp(simpleNum, axis.percent);
      row.appendChild(simpleCell);

      var proCell = el('span', 'cmp-cell');
      proCell.appendChild(el('span', 'cmp-src cmp-src-pro', '精研'));
      var proB = el('b', '', proAxis.letter + ' ');
      var proNum = el('span', '', proAxis.percent + '%');
      proB.appendChild(proNum);
      proCell.appendChild(proB);
      countUp(proNum, proAxis.percent);
      proCell.appendChild(el('i', 'cmp-band', proAxis.band || bandOf(proAxis.percent)));
      row.appendChild(proCell);

      var sameLetter = axis.letter === proAxis.letter;
      row.appendChild(el('span', 'cmp-mark ' + (sameLetter ? 'is-same' : 'is-diff'), sameLetter ? '一致' : '有差异'));
      list.appendChild(row);
    });

    mode.textContent = demoCompare ? '示例对照' : '两版结果';
    note.textContent = (demoCompare ? '以上为示例对照，用来展示呈现方式。' : '') +
      '两版题目不同：简单版 12 道二选一，精研版 48 道五级梯度、正反向平衡计分。不一致不代表谁错——某一版在该维度接近 50% 时本就处在边界，优先参考更细的精研版；如果两版差距都很大却方向相反，建议隔几天再测一次。';
    if (toSimple) toSimple.hidden = false;
    if (toPro) toPro.hidden = false;
    section.classList.remove('hidden');
  }

  /* ---------------------------------------------------------- 关系版图 */
  function shortDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日测过';
  }

  function setBadge(el, label) {
    if (!el) return;
    el.textContent = label || '';
    el.hidden = !label;
  }

  /* 跨段对比：点亮 2 段以上才说话，且只引用已有的四维类型结果，不重新计分、不给分数比较。
     依据是依恋的对象特异性（La Guardia et al., 2000, JPSP 79(3):367–384）。 */
  function pickDim(p, key) {
    var found = null;
    (p.dimensions || []).forEach(function (d) { if (d && d.key === key) found = d; });
    return found;
  }

  function renderMapInsight(pMap, order) {
    var el = document.getElementById('rp-map-insight');
    if (!el) return;
    var rows = [];
    order.forEach(function (key) {
      var p = pMap && pMap[key];
      if (!p || !p.dimensions) return;
      var att = pickDim(p, 'attachment');
      if (!att || !att.type) return;
      rows.push({
        label: p.contextLabel || key,
        type: att.type,
        typeLabel: att.typeLabel || att.type,
        conflict: (pickDim(p, 'conflict') || {}).type || ''
      });
    });

    if (rows.length < 2) {
      el.hidden = true;
      el.textContent = '';
      return;
    }

    var named = rows.map(function (r) { return '对' + r.label + '是' + r.typeLabel; }).join('、');
    var sameAtt = rows.every(function (r) { return r.type === rows[0].type; });
    var head = '<b>' + named + '</b>。';
    var body;

    if (sameAtt) {
      var sameConflict = rows.every(function (r) { return r.conflict && r.conflict === rows[0].conflict; });
      body = sameConflict
        ? '连遇到分歧时的第一反应都一样——这不太像「遇上了某个人」，更像你带着走的默认设置。要改的是设置，不是换人。'
        : '但吵起来的做法并不一样：换一个对象，你会换一招。所以「我就是这样的人」这句话，只有一半是真的。';
    } else {
      var gap = [];
      rows.forEach(function (r) { if (r.type !== rows[0].type) gap.push('对' + r.label + '换成' + r.typeLabel); });
      body = '同一个人，在不同关系里就是不同的安全感——依恋研究本来就区分「对谁」依恋，而不是给你贴一个总标签。' +
        '所以别把其中某一格当成「真正的你」，' + gap[0] + '的那一格也是你。';
    }

    el.innerHTML = head + body +
      '<small>这句对比只用你已经测出的四维度类型，没有新的打分，也不预测任何关系结局。</small>';
    el.hidden = false;
  }

  function renderMap(pMap, qMap) {
    var grid = document.getElementById('rp-map-grid');
    var section = document.getElementById('map-section');
    var note = document.getElementById('rp-map-note');
    var lede = document.getElementById('map-lede');
    if (!grid || !section) return;
    var order = (window.LoveEngine && window.LoveEngine.CONTEXT_ORDER) || ['lover'];
    var lit = 0;
    grid.innerHTML = '';

    order.forEach(function (key) {
      var ctx = window.LoveEngine.contextOf(key);
      var p = pMap[key];
      var q = qMap[key];
      if (p || q) lit += 1;

      var card = document.createElement('article');
      card.className = 'rp-map-card' + (p || q ? '' : ' is-empty') +
        (personality && personality.context === key ? ' is-current' : '');

      var head = document.createElement('div');
      head.className = 'rp-map-head';
      var tag = document.createElement('span');
      tag.className = 'rp-map-tag';
      tag.textContent = ctx.label;
      head.appendChild(tag);
      var when = document.createElement('span');
      when.className = 'rp-map-when';
      when.textContent = shortDate((p && p.completedAt) || (q && q.completedAt));
      head.appendChild(when);

      var name = document.createElement('p');
      name.className = 'rp-map-name';
      name.textContent = p ? p.personaName : (q ? q.loopName : '这一面还空着');

      card.appendChild(head);
      card.appendChild(name);

      if (p && p.tags && p.tags.length) {
        var ul = document.createElement('ul');
        ul.className = 'rp-map-tags';
        p.tags.forEach(function (t) {
          var li = document.createElement('li');
          li.textContent = t;
          ul.appendChild(li);
        });
        card.appendChild(ul);
      }

      var loop = document.createElement('p');
      loop.className = 'rp-map-loop' + (q && q.tone === 'growth' ? ' is-growth' : '');
      if (q) {
        loop.appendChild(document.createTextNode('反复出现的：'));
        var em = document.createElement('em');
        em.textContent = q.loopName;
        loop.appendChild(em);
      } else {
        loop.textContent = '还没记过' + ctx.label + '的片段';
      }
      card.appendChild(loop);

      var actions = document.createElement('div');
      actions.className = 'rp-map-actions';
      var quiz = document.createElement('a');
      quiz.className = 'rp-map-cta';
      quiz.href = 'quiz.html?ctx=' + key;
      quiz.textContent = (p ? '再测一次 ' : '测一测 ') + ctx.label + ' →';
      actions.appendChild(quiz);
      if (p) {
        var pat = document.createElement('a');
        pat.className = 'rp-map-cta';
        pat.href = 'pattern.html?ctx=' + key;
        pat.textContent = (q ? '补几段片段' : '记几段片段') + ' →';
        actions.appendChild(pat);
      }
      card.appendChild(actions);
      grid.appendChild(card);
    });

    if (lede) {
      lede.textContent = '同一套四维度（依恋 / 表达 / 冲突 / 需求），用在恋人、家人、挚友身上会得出不一样的你。' +
        '下面这三格就是你现在点亮了的部分。';
    }
    if (note) {
      note.textContent = (lit === 0
        ? '你还没测过任何一段关系。先从最在意的那一格开始，3 分钟一套题。'
        : '你已经点亮 ' + lit + ' / ' + order.length + ' 段关系。' + (lit < order.length ? '剩下 ' + (order.length - lit) + ' 格空着——很多人测完恋人再测家人，会看见一个完全没预料到的自己。' : '三格都点亮了，可以把三份画像放在一起看：哪个你是常态，哪个只是被那一段关系逼出来的。')) +
        ' 三份结果分别存在这台设备的浏览器里，不会互相上传，也不会离开本机。';
    }
    renderMapInsight(pMap, order);
    section.classList.remove('hidden');
  }

  if (personality) renderPersonality(personality);
  if (pattern) renderPattern(pattern);
  setBadge(document.getElementById('p-ctx-badge'), personality && personality.contextLabel);
  setBadge(document.getElementById('pat-ctx-badge'), pattern && pattern.contextLabel);
  renderMap(
    isDemo ? { lover: personality } : (window.LoveStore.personalityMap ? window.LoveStore.personalityMap() : { lover: personality }),
    isDemo ? { lover: pattern } : (window.LoveStore.patternMap ? window.LoveStore.patternMap() : { lover: pattern })
  );
  if (personality && personality.mbti) renderMBTI(personality.mbti);
  if (personality && personality.mbti) renderCompare();

  var pairPersona = (window.LoveStore.getPersonalityByContext && window.LoveStore.getPersonalityByContext('lover')) || personality;
  if (pairPersona && !isDemo && window.LovePairCodec) {
    var pairToken = window.LovePairCodec.encode(pairPersona);
    if (pairToken) {
      var pairHref = 'pair.html?me=' + encodeURIComponent(pairToken);
      var pairUrl = new URL(pairHref, window.location.href).href;
      pairLinkInput.value = pairUrl;
      pairPreview.href = pairHref;
      pairCopyLink.addEventListener('click', function () {
        window.copyText(pairUrl, '已复制邀请链接，发给 TA 就行');
      });
      pairCopyMsg.addEventListener('click', function () {
        var inviteMsg = '我刚测完关系棱镜，是「' + pairPersona.personaName + '」。想看看我们俩的合盘 —— ' +
          '你打开这条链接，花 3 分钟测一下，两边画像会自动拼在一起（全程本地，不上传聊天记录）：\n' + pairUrl;
        window.copyText(inviteMsg, '已复制邀请话术，直接发给 TA 就行');
      });
      pairPanel.classList.remove('hidden');
    }
  }

  var hasMbti = !!(personality && personality.mbti);

  if (isDemo && demoBanner) {
    demoBanner.classList.remove('hidden');
    lede.textContent = isProDemo
      ? '这是一份精研版示例报告：48 道五级梯度 MBTI + 10 道恋爱人格。你可以先看看完整效果，再去做自己的测试。'
      : '这是一份示例报告。你可以先看看完整效果，再去做自己的测试。';
  }

  if (personality || pattern) {
    sharePanel.classList.remove('hidden');
    if (isDemo) {
      shareNote.textContent = '示例数据只用于展示效果，不会保存到你的浏览器。';
    } else if (personality && pattern && hasMbti) {
      lede.textContent = '下面是你的恋爱人格、MBTI 性格底色与关系规律。可以保存分享卡，也可以回到任意一步修改答案。';
    } else if (personality && pattern) {
      lede.textContent = '下面是你的恋爱人格与关系规律。重新做一次人格测试，还能补上 MBTI 性格底色。';
    } else if (personality && hasMbti) {
      lede.textContent = '人格画像与 MBTI 底色已生成。再补充 3–5 段相处片段，就能看到你们的关系规律。';
      shareNote.textContent = '分享卡已包含人格与 MBTI 底色；补一段规律分析会更完整。';
    } else if (personality) {
      lede.textContent = '人格画像已生成。重新测试可补上 MBTI 底色，或先分析 3–5 段相处片段。';
    } else {
      lede.textContent = '关系规律已生成。再做一次人格 + MBTI 测试，报告会更完整。';
      shareNote.textContent = '分享卡已包含关系规律；补一次人格 + MBTI 测试会更完整。';
    }
  } else {
    emptyState.classList.remove('hidden');
  }

  function cssVar(name, fallback) {
    var value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  function wrapText(ctx, text, maxWidth) {
    var chars = String(text || '').split('');
    var lines = [];
    var line = '';
    chars.forEach(function (ch) {
      var test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function fillRound(ctx, x, y, w, h, r, fill, stroke, lineWidth) {
    roundRect(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth || 2;
      ctx.stroke();
    }
  }

  function hardShadow(ctx, x, y, w, h, r, color, dx, dy) {
    ctx.save();
    roundRect(ctx, x + dx, y + dy, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function dashedLine(ctx, x1, y, x2, color) {
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
    ctx.restore();
  }

  function sparkle(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0);
    ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
    ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0);
    ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function halftone(ctx, x, y, cols, rows, gap, radius, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    for (var row = 0; row < rows; row += 1) {
      for (var col = 0; col < cols; col += 1) {
        ctx.beginPath();
        ctx.arc(x + col * gap, y + row * gap, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function prismLogo(ctx, cx, cy, size) {
    ctx.save();
    ctx.translate(cx, cy);
    function path() {
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.58);
      ctx.lineTo(-size * 0.56, size * 0.42);
      ctx.lineTo(size * 0.56, size * 0.42);
      ctx.closePath();
    }
    path();
    ctx.fillStyle = '#e45a73';
    ctx.fill();
    path();
    ctx.strokeStyle = '#33263d';
    ctx.lineWidth = Math.max(3, size * 0.08);
    ctx.stroke();
    ctx.save();
    path();
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, .32)';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.58);
    ctx.lineTo(size * 0.56, size * 0.42);
    ctx.lineTo(size * 0.10, size * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawMascot(ctx, cx, cy, s) {
    var ink = '#33263d';
    ctx.save();
    ctx.translate(cx, cy);

    ctx.fillStyle = 'rgba(51, 38, 61, .12)';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.55, s * 0.42, s * 0.10, 0, 0, Math.PI * 2);
    ctx.fill();

    function bodyPath() {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.62);
      ctx.lineTo(s * 0.54, s * 0.44);
      ctx.quadraticCurveTo(0, s * 0.56, -s * 0.54, s * 0.44);
      ctx.closePath();
    }

    bodyPath();
    ctx.fillStyle = '#ffd0da';
    ctx.fill();

    ctx.save();
    bodyPath();
    ctx.clip();
    ctx.fillStyle = '#cfe6f7';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.62);
    ctx.lineTo(s * 0.54, s * 0.44);
    ctx.lineTo(0, s * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, .45)';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.62);
    ctx.lineTo(-s * 0.20, s * 0.44);
    ctx.lineTo(-s * 0.54, s * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    bodyPath();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(4, s * 0.035);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -s * 0.62);
    ctx.lineTo(0, s * 0.47);
    ctx.strokeStyle = 'rgba(51, 38, 61, .35)';
    ctx.lineWidth = Math.max(2, s * 0.014);
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(-s * 0.16, s * 0.01, s * 0.045, s * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(s * 0.16, s * 0.01, s * 0.045, s * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-s * 0.172, -s * 0.015, s * 0.013, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s * 0.148, -s * 0.015, s * 0.013, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(2, s * 0.018);
    ctx.beginPath();
    ctx.arc(0, s * 0.08, s * 0.10, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();

    ctx.fillStyle = 'rgba(228, 90, 115, .35)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.29, s * 0.15, s * 0.08, s * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(s * 0.29, s * 0.15, s * 0.08, s * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  var spriteImg = null;
  var spriteKeyed = null;

  /* 米白底抠图：从四边洪水填充，只去掉与背景连成一片的浅色，
     角色内部的浅色（斗篷、高光）保留。同源图片，canvas 不被污染。 */
  function keySprite(img) {
    try {
      var w = img.naturalWidth;
      var h = img.naturalHeight;
      if (!w || !h) return null;
      var cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      var cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(img, 0, 0);
      var d = cx.getImageData(0, 0, w, h);
      var px = d.data;
      var r0 = px[0];
      var g0 = px[1];
      var b0 = px[2];
      function near(i) {
        return Math.abs(px[i] - r0) + Math.abs(px[i + 1] - g0) + Math.abs(px[i + 2] - b0) < 46;
      }
      var seen = new Uint8Array(w * h);
      var q = [];
      function push(x, y) {
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        var p = y * w + x;
        if (seen[p] || !near(p * 4)) return;
        seen[p] = 1;
        q.push(p);
      }
      for (var x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
      for (var y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
      while (q.length) {
        var p = q.pop();
        var cxp = p % w;
        var cyp = (p - cxp) / w;
        push(cxp + 1, cyp);
        push(cxp - 1, cyp);
        push(cxp, cyp + 1);
        push(cxp, cyp - 1);
      }
      for (var i = 0; i < w * h; i++) px[i * 4 + 3] = seen[i] ? 0 : 255;
      for (var yy = 1; yy < h - 1; yy++) {
        for (var xx = 1; xx < w - 1; xx++) {
          var pp = yy * w + xx;
          if (!seen[pp] && (seen[pp - 1] || seen[pp + 1] || seen[pp - w] || seen[pp + w])) {
            px[pp * 4 + 3] = 150;
          }
        }
      }
      cx.putImageData(d, 0, 0);
      return cv;
    } catch (e) {
      return null;
    }
  }

  function loadSprite(code) {
    if (!code || !/^[A-Za-z]{4}$/.test(String(code))) return;
    var img = new Image();
    img.onload = function () {
      spriteImg = img;
      spriteKeyed = keySprite(img);
      drawCard(personality, pattern);
      var pageImg = document.getElementById('mbti-avatar-img');
      if (pageImg && spriteKeyed) {
        /* 页面立绘改用抠好的透明图，米白方块不会再露出来 */
        pageImg.src = spriteKeyed.toDataURL('image/png');
        pageImg.classList.add('is-keyed');
      }
    };
    img.src = 'assets/avatars/' + String(code).toLowerCase() + '.jpg';
  }

  function drawCard(data, patternData) {
    var ctx = canvas.getContext('2d');
    var W = canvas.width;
    var H = canvas.height;
    var accent = cssVar('--site-accent', '#e45a73');
    var ink = '#33263d';
    var ink2 = '#5c4b60';
    var muted = '#8b7b8c';
    var paper = '#fffdfb';
    var sans = '"Yuanti SC", "Hiragino Maru Gothic ProN", "PingFang SC", "Microsoft YaHei", sans-serif';

    ctx.fillStyle = '#fff7f1';
    ctx.fillRect(0, 0, W, H);

    var glow = ctx.createRadialGradient(900, 210, 40, 900, 210, 430);
    glow.addColorStop(0, 'rgba(255, 208, 218, .9)');
    glow.addColorStop(1, 'rgba(255, 208, 218, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    var glow2 = ctx.createRadialGradient(120, 1220, 30, 120, 1220, 420);
    glow2.addColorStop(0, 'rgba(207, 230, 247, .85)');
    glow2.addColorStop(1, 'rgba(207, 230, 247, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    halftone(ctx, 52, 96, 5, 5, 26, 4, accent, 0.22);
    halftone(ctx, 900, 1230, 5, 5, 26, 4, '#7da7d9', 0.2);

    var cardX = 48;
    var cardY = 44;
    var cardW = W - 96;
    var cardH = H - 88;

    hardShadow(ctx, cardX, cardY, cardW, cardH, 42, '#ffd0da', 14, 16);
    fillRound(ctx, cardX, cardY, cardW, cardH, 42, paper, ink, 6);

    halftone(ctx, 760, 90, 6, 5, 22, 3.2, accent, 0.18);
    halftone(ctx, 100, 1130, 5, 4, 24, 3.2, '#7da7d9', 0.16);

    ctx.save();
    ctx.translate(W / 2, 52);
    ctx.rotate(-0.025);
    ctx.fillStyle = 'rgba(255, 233, 184, .94)';
    ctx.fillRect(-128, -18, 256, 36);
    ctx.strokeStyle = 'rgba(51, 38, 61, .35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-128, -18, 256, 36);
    for (var tape = -112; tape < 128; tape += 20) {
      ctx.beginPath();
      ctx.moveTo(tape, -18);
      ctx.lineTo(tape + 10, 18);
      ctx.strokeStyle = 'rgba(228, 90, 115, .22)';
      ctx.stroke();
    }
    ctx.restore();

    prismLogo(ctx, 128, 120, 58);
    ctx.fillStyle = ink;
    ctx.font = '800 34px ' + sans;
    ctx.fillText('关系棱镜', 172, 118);
    ctx.fillStyle = muted;
    ctx.font = '600 14px ' + sans;
    ctx.fillText('RELATIONSHIP PRISM', 173, 144);

    ctx.fillStyle = 'rgba(51, 38, 61, .06)';
    fillRound(ctx, W - 276, 88, 180, 46, 23, '#fff2e4', 'rgba(51, 38, 61, .3)', 1.5);
    ctx.fillStyle = ink2;
    ctx.font = '700 18px ' + sans;
    ctx.textAlign = 'center';
    ctx.fillText('MY PRISM REPORT', W - 186, 117);
    ctx.textAlign = 'left';

    ctx.fillStyle = accent;
    ctx.font = '800 20px ' + sans;
    ctx.fillText('我的恋爱人格', 104, 232);

    var name = data ? data.personaName : '人格测试未完成';
    ctx.fillStyle = ink;
    ctx.font = '800 70px ' + sans;
    var nameLines = wrapText(ctx, name, 720).slice(0, 2);
    var nameY = 312;
    nameLines.forEach(function (line) {
      ctx.fillText(line, 104, nameY);
      nameY += 82;
    });

    if (spriteKeyed || spriteImg) {
      var ss = 312;
      var sx = 872 - ss / 2;
      var sy = 296 - ss / 2;
      ctx.save();
      ctx.fillStyle = 'rgba(51, 38, 61, .1)';
      ctx.beginPath();
      ctx.ellipse(872, 452, 96, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      if (spriteKeyed) {
        ctx.drawImage(spriteKeyed, sx, sy, ss, ss);
      } else {
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(spriteImg, sx, sy, ss, ss);
      }
      ctx.restore();
    } else {
      drawMascot(ctx, 908, 300, 150);
    }
    sparkle(ctx, 982, 206, 14, accent);
    sparkle(ctx, 846, 205, 9, '#7da7d9');
    sparkle(ctx, 1002, 368, 8, '#b79ce6');

    var tagY = nameY + 6;
    var tagX = 104;
    var tagColors = ['#ffd0da', '#cfe6f7', '#e2d7f7', '#ffe9b8'];
    var tags = data && data.tags ? data.tags.slice(0, 4) : [];
    if (tags.length) {
      ctx.font = '700 21px ' + sans;
      tags.forEach(function (tag, index) {
        var textWidth = ctx.measureText(tag).width;
        var pillW = textWidth + 38;
        if (tagX + pillW > W - 112) {
          tagX = 104;
          tagY += 58;
        }
        fillRound(ctx, tagX + 3, tagY + 3, pillW, 46, 23, 'rgba(51, 38, 61, .16)');
        fillRound(ctx, tagX, tagY, pillW, 46, 23, tagColors[index % tagColors.length], ink, 2);
        ctx.fillStyle = ink;
        ctx.fillText(tag, tagX + 19, tagY + 31);
        tagX += pillW + 12;
      });
      tagY += 46;
    }

    var mbtiY = tagY + 26;
    if (data && data.mbti) {
      var mbti = data.mbti;
      ctx.font = '800 28px ' + sans;
      var codeW = ctx.measureText(mbti.code).width + 42;
      fillRound(ctx, 107, mbtiY + 4, codeW, 54, 13, accent);
      fillRound(ctx, 104, mbtiY, codeW, 54, 13, ink, ink, 2);
      ctx.fillStyle = '#fff9f4';
      ctx.fillText(mbti.code, 124, mbtiY + 36);
      ctx.fillStyle = ink;
      ctx.font = '800 28px ' + sans;
      ctx.fillText(mbti.nickname, 104 + codeW + 18, mbtiY + 36);
      ctx.fillStyle = muted;
      ctx.font = '600 16px ' + sans;
      ctx.fillText('MBTI 性格底色', 104 + codeW + 18, mbtiY + 58);
    } else {
      ctx.fillStyle = muted;
      ctx.font = '600 20px ' + sans;
      ctx.fillText('MBTI 底色 · 待补测', 104, mbtiY + 34);
    }

    var stage = patternData ? patternData.stage : '待分析';
    var stageLabel = '关系阶段 · ' + stage;
    ctx.font = '700 19px ' + sans;
    var stageW = ctx.measureText(stageLabel).width + 38;
    fillRound(ctx, W - 104 - stageW + 3, mbtiY + 7, stageW, 42, 21, 'rgba(51, 38, 61, .15)');
    fillRound(ctx, W - 104 - stageW, mbtiY + 4, stageW, 42, 21, '#ffe9b8', ink, 2);
    ctx.fillStyle = ink;
    ctx.fillText(stageLabel, W - 104 - stageW + 19, mbtiY + 32);

    var content = LOOP_CONTENT[loopKey(patternData ? patternData.loopName : '')];
    var panelX = 96;
    var panelY = 544;
    var panelW = W - 192;
    var panelH = 530;

    hardShadow(ctx, panelX, panelY, panelW, panelH, 30, '#e2d7f7', 9, 10);
    fillRound(ctx, panelX, panelY, panelW, panelH, 30, '#fff8f2', ink, 4);

    ctx.fillStyle = accent;
    ctx.font = '800 18px ' + sans;
    ctx.fillText('关系规律 · ' + stage, panelX + 34, panelY + 54);

    if (patternData) {
      var tone = toneText(patternData.tone);
      ctx.font = '700 18px ' + sans;
      var toneW = ctx.measureText(tone).width + 34;
      var toneColor = patternData.tone === 'growth' ? '#cfe8d5' : patternData.tone === 'risk' ? '#ffd0da' : '#e2d7f7';
      fillRound(ctx, panelX + panelW - 34 - toneW, panelY + 30, toneW, 38, 19, toneColor, ink, 2);
      ctx.fillStyle = ink;
      ctx.fillText(tone, panelX + panelW - 34 - toneW + 17, panelY + 56);
    }

    ctx.fillStyle = ink;
    ctx.font = '800 46px ' + sans;
    var loopName = patternData ? patternData.loopName : '规律分析未完成';
    var loopLines = wrapText(ctx, loopName, panelW - 68).slice(0, 2);
    var loopY = panelY + 116;
    loopLines.forEach(function (line) {
      ctx.fillText(line, panelX + 34, loopY);
      loopY += 52;
    });

    var chipY = panelY + 178;
    var chipX = panelX + 34;
    var chipColors = ['#ffd0da', '#cfe6f7', '#ffe9b8'];
    var keywords = patternData ? content.keywords : ['待补全'];
    ctx.font = '700 20px ' + sans;
    keywords.forEach(function (keyword, index) {
      var kw = ctx.measureText(keyword).width + 34;
      fillRound(ctx, chipX + 3, chipY + 3, kw, 42, 21, 'rgba(51, 38, 61, .14)');
      fillRound(ctx, chipX, chipY, kw, 42, 21, chipColors[index % chipColors.length], ink, 2);
      ctx.fillStyle = ink;
      ctx.fillText(keyword, chipX + 17, chipY + 28);
      chipX += kw + 10;
    });

    var flowY = panelY + 250;
    var flowLabels = ['触发', '我的反应', 'TA 的反应', '结果'];
    var flowColors = ['#ffe9b8', '#ffd0da', '#cfe6f7', '#e2d7f7'];
    var arrowW = 26;
    var gapX = 16;
    var boxW = (panelW - 68 - arrowW * 3 - gapX * 6) / 4;
    var boxX = panelX + 34;
    flowLabels.forEach(function (label, index) {
      fillRound(ctx, boxX, flowY, boxW, 64, 14, flowColors[index], 'rgba(51, 38, 61, .8)', 2);
      ctx.fillStyle = ink;
      ctx.font = '700 19px ' + sans;
      ctx.textAlign = 'center';
      ctx.fillText(label, boxX + boxW / 2, flowY + 39);
      ctx.textAlign = 'left';
      boxX += boxW;
      if (index < flowLabels.length - 1) {
        ctx.fillStyle = ink2;
        ctx.font = '800 22px ' + sans;
        ctx.fillText('→', boxX + 13, flowY + 40);
        boxX += arrowW + gapX * 2;
      }
    });

    dashedLine(ctx, panelX + 34, panelY + 348, panelX + panelW - 34, 'rgba(51, 38, 61, .22)');

    ctx.fillStyle = ink2;
    ctx.font = '700 17px ' + sans;
    ctx.fillText('留一句话给自己', panelX + 34, panelY + 386);

    var reminder = '';
    if (patternData && patternData.advice && patternData.advice.length) {
      reminder = patternData.advice[0];
    } else if (data && data.advice) {
      reminder = data.advice;
    } else {
      reminder = '先看清自己，再看懂关系。';
    }
    ctx.fillStyle = ink;
    ctx.font = '500 26px ' + sans;
    var reminderLines = wrapText(ctx, reminder, panelW - 68).slice(0, 3);
    var reminderY = panelY + 428;
    reminderLines.forEach(function (line) {
      ctx.fillText(line, panelX + 34, reminderY);
      reminderY += 38;
    });

    ctx.fillStyle = muted;
    ctx.font = '700 21px ' + sans;
    ctx.fillText('先看清自己，再看懂关系。', 104, 1152);
    ctx.font = '500 18px ' + sans;
    ctx.fillText('关系棱镜 · Relationship Prism', 104, 1188);

    var stamp = new Date();
    if ((data && data.completedAt) || (patternData && patternData.completedAt)) {
      stamp = new Date((data && data.completedAt) || patternData.completedAt);
    }
    var stampText = stamp.getFullYear() + '.' + String(stamp.getMonth() + 1).padStart(2, '0') + '.' + String(stamp.getDate()).padStart(2, '0');
    ctx.textAlign = 'right';
    ctx.fillStyle = muted;
    ctx.font = '500 18px ' + sans;
    ctx.fillText('测于 ' + stampText, W - 104, 1188);
    ctx.textAlign = 'left';

    dashedLine(ctx, 104, 1228, W - 104, 'rgba(51, 38, 61, .18)');

    ctx.fillStyle = ink2;
    ctx.font = '600 18px ' + sans;
    ctx.fillText('2026 Qoder 高校创造力大赛 · LifeHack 赛道', 104, 1272);
    ctx.textAlign = 'right';
    ctx.fillStyle = muted;
    ctx.font = '500 17px ' + sans;
    ctx.fillText('结果由本地规则生成，仅作自我探索参考', W - 104, 1272);
    ctx.textAlign = 'left';

    sparkle(ctx, 954, 1332, 10, '#e45a73');
    sparkle(ctx, 986, 1300, 6, '#7da7d9');
    sparkle(ctx, 912, 1304, 6, '#b79ce6');
  }

  drawCard(personality, pattern);
  loadSprite(personality && personality.mbti && personality.mbti.code);

  function shareText() {
    var lines = ['【我的关系棱镜】'];
    if (personality) {
      lines.push('人格画像：' + personality.personaName);
      lines.push('标签：' + (personality.tags || []).join(' / '));
      if (personality.mbti) {
        lines.push('MBTI：' + personality.mbti.code + ' ' + personality.mbti.nickname);
      }
    }
    if (pattern) {
      var content = LOOP_CONTENT[loopKey(pattern.loopName)];
      lines.push('关系规律：' + pattern.loopName + ' · ' + pattern.stage);
      lines.push('循环关键词：' + content.keywords.join(' / '));
      if (pattern.advice && pattern.advice.length) {
        lines.push('留一句话给自己：' + pattern.advice[0]);
      }
      lines.push('下一步：去循环剧场把这一幕演一遍，同一幕换个做法，走位就变了。');
    }
    if (!personality && !pattern) {
      lines.push('还差一步：先完成人格测试或规律分析。');
    }
    lines.push('先看清自己，再看懂关系。');
    lines.push('—— 关系棱镜 · 2026 Qoder 高校创造力大赛 · LifeHack');
    return lines.join('\n');
  }

  document.getElementById('download-btn').addEventListener('click', function () {
    if (!personality && !pattern) {
      window.toast('先完成测试或规律分析');
      return;
    }
    if (typeof canvas.toBlob !== 'function') {
      window.toast('当前浏览器不支持保存图片，请长按预览截图');
      return;
    }
    canvas.toBlob(function (blob) {
      if (!blob) {
        window.toast('生成图片失败，请长按预览截图');
        return;
      }
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      var name = (personality && personality.personaName) || '我的报告';
      link.href = url;
      link.download = '关系棱镜-' + name + '.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      window.toast('已保存分享卡');
    }, 'image/png');
  });

  document.getElementById('copy-btn').addEventListener('click', function () {
    window.copyText(shareText(), '已复制分享文案');
  });

  window.RP_REPORT = { personality: personality, pattern: pattern, isDemo: isDemo };

  if (location.hash === '#pair' && personality) {
    requestAnimationFrame(function () {
      pairPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  } else if (location.hash === '#personality' && personality) {
    requestAnimationFrame(function () {
      personalitySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  } else if (location.hash === '#pattern' && pattern) {
    requestAnimationFrame(function () {
      patternSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
})();
