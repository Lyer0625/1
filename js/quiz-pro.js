(function () {
  'use strict';

  /*
   * 精研版 MBTI 题库设计：
   * - 每个维度 12 题，正、反向各 6 道（抵消习惯性同意偏差）
   * - 5 级梯度作答，连续计分
   * - 题项依据 Jung 类型学、McCrae & Costa (1989) 的 MBTI×五因素映射、
   *   NEO-PI-R 分面结构、IPIP 公有题库、认知闭合需求研究（Webster & Kruglanski, 1994）
   */

  var SCALE = [
    { label: '完全不像我', short: '完全不像', value: -2 },
    { label: '不太像我', short: '不太像', value: -1 },
    { label: '一半一半', short: '一半一半', value: 0 },
    { label: '比较像我', short: '比较像', value: 1 },
    { label: '非常像我', short: '非常像', value: 2 }
  ];

  var LEFT = { EI: 'E', SN: 'S', TF: 'T', JP: 'J' };
  var AXES = ['EI', 'SN', 'TF', 'JP'];

  // BANK[axis][k] = [pole, text]；k 递增时正反向交替（EI/TF 左先，SN/JP 右先）
  var BANK = {
    EI: [
      ['E', '和人相处之后，我通常越聊越有精神。'],
      ['I', '热闹的聚会结束后，我需要独处一阵才能恢复状态。'],
      ['E', '在陌生的聚会上，我常主动开口认识新朋友。'],
      ['I', '我更喜欢先在心里想清楚，再开口表达。'],
      ['E', '我习惯边想边说，说着说着思路就清楚了。'],
      ['I', '认识新朋友，对我来说通常需要不少心理准备。'],
      ['E', '周末闲下来时，我更想约人出门。'],
      ['I', '独处的时间对我是必需的，被连续打扰会明显消耗我。'],
      ['E', '心里有事时，找人聊聊比独自消化更快让我缓过来。'],
      ['I', '在一群人里，我多半是听的那个，很少主动成为焦点。'],
      ['E', '在小组里，我愿意主动带动气氛、推进话题。'],
      ['I', '我的想法常常在心里酝酿很久，才愿意说出来。']
    ],
    SN: [
      ['N', '我常常由一句话联想到背后的含义和可能性。'],
      ['S', '我更容易记住具体发生了什么，而不是当时的整体感觉。'],
      ['N', '我对「如果……会怎样」的假设话题很感兴趣。'],
      ['S', '做事之前，我更信赖亲身试过、看得见的经验。'],
      ['N', '我经常在脑子里预演未来的各种情形。'],
      ['S', '对方说的话，我倾向按字面意思理解。'],
      ['N', '比起细节，我更先抓住整体的感觉和脉络。'],
      ['S', '我喜欢把事情拆成一步一步可执行的细节。'],
      ['N', '我喜欢用比喻和联想来理解事物。'],
      ['S', '比起「将来可能会怎样」，我更关心眼前实际的问题。'],
      ['N', '做事时，我容易被新的灵感和想法带着走。'],
      ['S', '学新东西时，我喜欢先看具体的例子和示范。']
    ],
    TF: [
      ['T', '做决定时，我先看哪个方案更合理，而不是谁会更舒服。'],
      ['F', '做决定时，我会认真考虑它会不会伤到身边的人。'],
      ['T', '指出问题时，我认为把事实讲清楚比委婉更重要。'],
      ['F', '对方情绪低落时，我会先安慰共情，再谈解决办法。'],
      ['T', '争论时，我更能保持冷静，专注在事情本身。'],
      ['F', '我很容易被别人的情绪影响。'],
      ['T', '我欣赏直接的批评，那比客套更有用。'],
      ['F', '即使对方有错，我也不太忍心把话说得太重。'],
      ['T', '评价一件事，我更看重逻辑是否站得住。'],
      ['F', '气氛和谐对我很重要，我愿意为此做出让步。'],
      ['T', '朋友来倾诉，我的第一反应常是帮 ta 分析怎么解决。'],
      ['F', '评价一件事，我会先想它对人的影响。']
    ],
    JP: [
      ['P', '计划赶不上变化也没关系，我享受临场的弹性。'],
      ['J', '我喜欢提前把计划定好，临时变动会让我不安。'],
      ['P', '我不喜欢被日程表绑住，更想跟着当下的感觉走。'],
      ['J', '我习惯列清单，把要做的事一件件划掉。'],
      ['P', '事情有多种可能时，我不急着定下来。'],
      ['J', '开始一件事前，我希望先知道明确的步骤和目标。'],
      ['P', '不到最后一刻，我常常提不起劲开始做事。'],
      ['J', '我不喜欢事情悬而未决，希望尽快有结论。'],
      ['P', '我的东西通常有一种「自己找得到」的乱。'],
      ['J', '出门旅行前，我会把行程安排得比较清楚。'],
      ['P', '如果要额外走一遍流程，我更愿意按自己的方式来。'],
      ['J', '我通常会在截止时间之前把该做的事做完。']
    ]
  };

  var PRO_ITEMS = [];
  for (var k = 0; k < 12; k += 1) {
    AXES.forEach(function (axis) {
      var entry = BANK[axis][k];
      PRO_ITEMS.push({
        id: 'p' + (PRO_ITEMS.length + 1),
        axis: axis,
        pole: entry[0],
        text: entry[1]
      });
    });
  }

  function score(answers) {
    var result = {};
    AXES.forEach(function (axis) {
      var position = 0;
      var count = 0;
      var neutral = 0;
      PRO_ITEMS.forEach(function (item) {
        if (item.axis !== axis) return;
        var index = answers[item.id];
        if (index === undefined || index === null) return;
        var value = index - 2;
        if (value === 0) neutral += 1;
        position += (item.pole === LEFT[axis] ? 1 : -1) * value;
        count += 1;
      });
      result[axis] = {
        leftPercent: count ? 50 + (position / (2 * count)) * 50 : 50,
        neutral: neutral,
        answered: count
      };
    });
    return result;
  }

  function bandOf(percent) {
    var distance = Math.abs(percent - 50);
    if (distance <= 5) return '边界型';
    if (distance <= 15) return '轻度';
    if (distance <= 30) return '明显';
    return '强烈';
  }

  function analyze(answers) {
    var scored = score(answers || {});
    var percents = {};
    var neutralTotal = 0;
    var answeredTotal = 0;
    AXES.forEach(function (axis) {
      percents[axis] = scored[axis].leftPercent;
      neutralTotal += scored[axis].neutral;
      answeredTotal += scored[axis].answered;
    });
    var mbti = window.LoveEngine.buildMbti(percents);
    mbti.axes.forEach(function (axis) {
      axis.neutral = scored[axis.key].neutral;
      axis.band = bandOf(axis.percent);
    });
    mbti.pro = {
      itemCount: PRO_ITEMS.length,
      scale: 5,
      neutralRatio: answeredTotal ? Math.round((neutralTotal / answeredTotal) * 100) / 100 : 0
    };
    return mbti;
  }

  var loveQuestions = window.LoveEngine.PERSONALITY_QUESTIONS.filter(function (question) {
    return (question.part || 'love') !== 'mbti';
  });

  var questions = PRO_ITEMS.map(function (item) {
    return { id: item.id, part: 'pro', text: item.text };
  }).concat(loveQuestions);

  // —— 断点续测：每次作答都写入本地进度，重开页面自动恢复到第一道未答题 ——
  var PROGRESS_VERSION = 1;

  function maxIndexFor(question) {
    return question.part === 'pro' ? SCALE.length - 1 : question.options.length - 1;
  }

  function loadProgress() {
    var saved = window.LoveStore && window.LoveStore.getProProgress ? window.LoveStore.getProProgress() : null;
    if (!saved || saved.v !== PROGRESS_VERSION || !saved.answers || saved.total !== questions.length) return null;
    var restored = {};
    var count = 0;
    questions.forEach(function (question) {
      var value = saved.answers[question.id];
      if (typeof value === 'number' && Math.floor(value) === value && value >= 0 && value <= maxIndexFor(question)) {
        restored[question.id] = value;
        count += 1;
      }
    });
    return count ? { answers: restored, count: count } : null;
  }

  function saveProgress() {
    if (!window.LoveStore || !window.LoveStore.saveProProgress) return;
    window.LoveStore.saveProProgress({
      v: PROGRESS_VERSION,
      total: questions.length,
      answers: answers,
      savedAt: Date.now()
    });
  }

  function clearProgress() {
    if (window.LoveStore && window.LoveStore.clearProProgress) window.LoveStore.clearProProgress();
  }

  var answers = {};
  var current = 0;
  var advanceTimer = null;
  var feedbackIndex = 0;
  var FEEDBACK_LINES = ['记下了', '这一档，很具体', '更清楚了', '继续，在拼了', '有分量的一笔', '棱镜又细了一点'];
  var PART_LABELS = { pro: 'PART 1 · 精研 MBTI · 48 题', love: 'PART 2 · 恋爱人格 · 10 题' };
  var PRO_CONTEXT = '按「平时的你」作答，不用选「理想的你」。';
  var LOVE_CONTEXT = '想想你在真实关系里的样子，不用美化。';

  var questionText = document.getElementById('question-text');
  var optionsBox = document.getElementById('options');
  var likertBox = document.getElementById('likert');
  var likertScale = document.getElementById('likert-scale');
  var progressText = document.getElementById('progress-text');
  var progressBar = document.getElementById('progress-bar');
  var partTag = document.getElementById('part-tag');
  var backBtn = document.getElementById('back-btn');
  var nextBtn = document.getElementById('next-btn');
  var hint = document.getElementById('quiz-hint');
  var bubble = document.getElementById('quiz-bubble');
  var contextLine = document.getElementById('pro-context');
  var resumeNode = document.getElementById('pro-resume');
  var resumeAt = document.getElementById('pro-resume-at');
  var resumeReset = document.getElementById('pro-resume-reset');

  SCALE.forEach(function (entry, index) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'likert-btn';
    button.setAttribute('data-value', String(index));
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', entry.label + '（' + (index + 1) + '/5）');
    var dot = document.createElement('span');
    dot.className = 'likert-dot';
    dot.setAttribute('aria-hidden', 'true');
    var text = document.createElement('span');
    text.className = 'likert-text';
    text.textContent = entry.short;
    button.appendChild(dot);
    button.appendChild(text);
    button.addEventListener('click', function () {
      select(index);
    });
    likertScale.appendChild(button);
  });

  function isLast() {
    return current === questions.length - 1;
  }

  function selectedIndex() {
    return answers[questions[current].id];
  }

  function clearAdvance() {
    if (advanceTimer) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
  }

  function animateIn() {
    questionText.classList.remove('q-enter');
    optionsBox.classList.remove('q-enter');
    likertBox.classList.remove('q-enter');
    void questionText.offsetWidth;
    questionText.classList.add('q-enter');
    if (questions[current].part === 'pro') {
      likertBox.classList.add('q-enter');
    } else {
      optionsBox.classList.add('q-enter');
    }
  }

  function renderLoveOptions(selected) {
    var letters = ['A', 'B', 'C', 'D'];
    optionsBox.innerHTML = '';
    questions[current].options.forEach(function (option, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'option';
      button.setAttribute('aria-pressed', String(selected === index));

      var letter = document.createElement('span');
      letter.className = 'letter';
      letter.setAttribute('aria-hidden', 'true');
      letter.textContent = letters[index];

      var label = document.createElement('span');
      label.className = 'option-text';
      label.textContent = option.label;

      button.appendChild(letter);
      button.appendChild(label);
      button.addEventListener('click', function () {
        select(index);
      });
      optionsBox.appendChild(button);
    });
  }

  function render(options) {
    clearAdvance();
    var question = questions[current];
    var part = question.part || 'love';
    partTag.textContent = PART_LABELS[part];
    questionText.textContent = question.text;
    contextLine.textContent = part === 'pro' ? PRO_CONTEXT : LOVE_CONTEXT;

    var selected = selectedIndex();
    if (part === 'pro') {
      optionsBox.innerHTML = '';
      optionsBox.hidden = true;
      likertBox.hidden = false;
      Array.prototype.forEach.call(likertScale.children, function (child, childIndex) {
        child.setAttribute('aria-pressed', String(selected === childIndex));
        child.classList.toggle('is-chosen', selected === childIndex);
      });
    } else {
      likertBox.hidden = true;
      optionsBox.hidden = false;
      renderLoveOptions(selected);
    }

    progressText.textContent = '第 ' + (current + 1) + ' / ' + questions.length + ' 题';
    progressBar.style.width = Math.round(((current + 1) / questions.length) * 100) + '%';
    backBtn.disabled = current === 0;
    nextBtn.disabled = selected === undefined;
    nextBtn.textContent = isLast() ? '生成精研画像' : '下一题';

    if (selected === undefined) {
      hint.textContent = part === 'pro' ? '按直觉选一档，支持键盘 1–5' : '凭直觉选，支持键盘 1–4';
    } else if (isLast()) {
      hint.textContent = '点击「生成精研画像」';
    } else if (part === 'pro') {
      hint.textContent = '已选：' + SCALE[selected].label + '，正在进入下一题…';
    } else {
      hint.textContent = '已选择，正在进入下一题…';
    }

    animateIn();
    if (options && options.focus) {
      try {
        questionText.focus({ preventScroll: true });
      } catch (error) {
        questionText.focus();
      }
    }
  }

  function respond() {
    if (!bubble) return;
    bubble.textContent = FEEDBACK_LINES[feedbackIndex % FEEDBACK_LINES.length];
    feedbackIndex += 1;
    bubble.classList.remove('is-pop');
    void bubble.offsetWidth;
    bubble.classList.add('is-pop');
  }

  function select(index) {
    answers[questions[current].id] = index;
    saveProgress();
    var part = questions[current].part || 'love';
    var buttons = part === 'pro' ? likertScale.children : optionsBox.children;
    Array.prototype.forEach.call(buttons, function (child, childIndex) {
      var chosen = childIndex === index;
      child.setAttribute('aria-pressed', String(chosen));
      child.classList.remove('is-chosen');
      if (chosen) {
        void child.offsetWidth;
        child.classList.add('is-chosen');
      }
    });
    nextBtn.disabled = false;
    if (part === 'pro') {
      hint.textContent = isLast() ? '点击「生成精研画像」' : '已选：' + SCALE[index].label + '，正在进入下一题…';
    } else {
      hint.textContent = isLast() ? '点击「生成精研画像」' : '已选择，正在进入下一题…';
    }
    respond();

    clearAdvance();
    if (!isLast()) {
      advanceTimer = setTimeout(function () {
        advanceTimer = null;
        goNext();
      }, 340);
    }
  }

  function finish() {
    var proAnswers = {};
    PRO_ITEMS.forEach(function (item) {
      proAnswers[item.id] = answers[item.id];
    });
    var loveAnswers = {};
    loveQuestions.forEach(function (question) {
      loveAnswers[question.id] = answers[question.id];
    });

    var mbti = analyze(proAnswers);
    var result = window.LoveEngine.composePersonality(loveAnswers, mbti);
    result.source = 'pro';
    result.pro = { version: 1, itemCount: questions.length, mbtiItems: PRO_ITEMS.length, scale: 5 };

    if (window.LoveStore.savePersonality(result)) {
      clearProgress();
      if (window.LoveFX && window.LoveFX.go) {
        window.LoveFX.go('正在把你的 58 个答案，拼成一张更细的画像。', 'report.html#personality');
      } else {
        window.location.href = 'report.html#personality';
      }
    } else {
      window.toast('浏览器存储不可用，请允许本地存储后重试');
    }
  }

  function goNext() {
    if (selectedIndex() === undefined) return;
    if (isLast()) {
      finish();
      return;
    }
    var prevPart = questions[current].part || 'love';
    current += 1;
    var nextPart = questions[current].part || 'love';
    if (prevPart === 'pro' && nextPart === 'love') {
      window.toast('第 2 部分：恋爱人格（10 题）');
    }
    render({ focus: true });
  }

  backBtn.addEventListener('click', function () {
    clearAdvance();
    if (current > 0) {
      current -= 1;
      render({ focus: true });
    }
  });

  nextBtn.addEventListener('click', function () {
    clearAdvance();
    goNext();
  });

  document.addEventListener('keydown', function (event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    var target = event.target;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;

    if (/^[1-5]$/.test(event.key)) {
      var index = parseInt(event.key, 10) - 1;
      var question = questions[current];
      var count = question.part === 'pro' ? SCALE.length : question.options.length;
      if (index < count) {
        var box = question.part === 'pro' ? likertScale : optionsBox;
        var button = box.children[index];
        if (button) {
          event.preventDefault();
          button.click();
        }
      }
      return;
    }

    if (event.key === 'Enter') {
      if (target && target.closest && target.closest('button, a')) return;
      if (!nextBtn.disabled) {
        event.preventDefault();
        clearAdvance();
        goNext();
      }
    }
  });

  window.LovePro = {
    questions: PRO_ITEMS,
    scale: SCALE,
    score: score,
    analyze: analyze,
    progress: { load: loadProgress, save: saveProgress, clear: clearProgress }
  };

  var savedProgress = loadProgress();
  if (savedProgress) {
    answers = savedProgress.answers;
    current = 0;
    while (current < questions.length && answers[questions[current].id] !== undefined) {
      current += 1;
    }
    if (current >= questions.length) current = questions.length - 1;
    if (resumeNode && resumeAt) {
      resumeAt.textContent = String(current + 1);
      resumeNode.hidden = false;
    }
  }

  if (resumeReset) {
    resumeReset.addEventListener('click', function () {
      clearAdvance();
      clearProgress();
      answers = {};
      current = 0;
      if (resumeNode) resumeNode.hidden = true;
      render({ focus: true });
      window.toast('已清空进度，从第 1 题重新开始');
    });
  }

  render();
})();
