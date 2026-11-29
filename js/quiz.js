(function () {
  'use strict';

  var questions = window.LoveEngine.PERSONALITY_QUESTIONS;
  var answers = {};
  var current = 0;
  var advanceTimer = null;
  var letters = ['A', 'B', 'C', 'D'];
  var feedbackIndex = 0;
  var FEEDBACK_LINES = ['记下了', '这一面，很清楚', '棱镜亮了一格', '继续，我在拼', '嗯，这个选择有分量', '又贴近了一点'];
  var PART_LABELS = { love: 'PART 1 · 恋爱人格', mbti: 'PART 2 · MBTI 倾向' };
  var PAIRIN_KEY = 'love:pairin';
  var pairinToken = '';
  var pairinFromUrl = false;

  /* ---------- 关系版图：恋爱 / 家人 / 挚友 三套题 ---------- */
  var ctxKey = 'lover';
  var ctxChips = document.getElementById('ctx-chips');
  var ctxNote = document.getElementById('ctx-note');
  var railNote = document.getElementById('rail-note');
  var partTag = document.getElementById('part-tag');
  var RAIL_NOTES = {
    lover: '先问相处场景，再问日常倾向。键盘按 1–4 也能选，回车下一题。',
    family: '先问回家那几天的真实反应，再问日常倾向。键盘按 1–4 也能选，回车下一题。',
    friend: '先问那些越熟越不好开口的事，再问日常倾向。键盘按 1–4 也能选，回车下一题。'
  };

  function currentContext() {
    return window.LoveEngine.contextOf(ctxKey);
  }

  function applyContext(key, options) {
    var ctx = window.LoveEngine.contextOf(key);
    ctxKey = ctx.key;
    questions = ctx.questions;
    PART_LABELS.love = ctx.partLabel;
    if (!options || !options.keepAnswers) {
      answers = {};
      current = 0;
    }
    if (current >= questions.length) current = 0;
    if (window.LoveStore.saveQuizContext) window.LoveStore.saveQuizContext(ctxKey);
    paintChips();
    if (railNote) railNote.textContent = RAIL_NOTES[ctxKey] || RAIL_NOTES.lover;
    if (ctxNote && pairinToken) {
      ctxNote.textContent = '合盘邀请对应的是恋爱画像，这一轮先把「恋人」测完，家人和挚友可以之后再测。';
    }
    render(options || {});
  }

  function paintChips() {
    if (!ctxChips) return;
    ctxChips.innerHTML = '';
    (window.LoveEngine.CONTEXT_ORDER || ['lover']).forEach(function (key) {
      var ctx = window.LoveEngine.contextOf(key);
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'ctx-chip';
      var locked = !!pairinToken && key !== 'lover';
      button.setAttribute('aria-pressed', String(key === ctxKey));
      if (locked) button.setAttribute('aria-disabled', 'true');
      var title = document.createElement('b');
      title.textContent = ctx.label;
      var desc = document.createElement('span');
      desc.textContent = ctx.intro;
      button.appendChild(title);
      button.appendChild(desc);
      button.addEventListener('click', function () {
        if (pairinToken && key !== 'lover') {
          window.toast('合盘这一轮先测恋人，测完再去测家人和挚友');
          return;
        }
        if (key === ctxKey) return;
        applyContext(key, { focus: true });
        window.toast('换到「' + ctx.label + '」这一套题：' + ctx.intro);
      });
      ctxChips.appendChild(button);
    });
  }

  try {
    var pairinParam = new URLSearchParams(window.location.search).get('pairin') || '';
    if (pairinParam.length <= 4000) {
      pairinToken = pairinParam;
      pairinFromUrl = !!pairinToken;
      if (pairinToken) window.sessionStorage.setItem(PAIRIN_KEY, pairinToken);
    }
  } catch (error) {
    pairinToken = '';
  }

  function readPairToken() {
    if (pairinToken) return pairinToken;
    try { return window.sessionStorage.getItem(PAIRIN_KEY) || ''; } catch (error) { return ''; }
  }

  function clearPairToken() {
    pairinToken = '';
    try { window.sessionStorage.removeItem(PAIRIN_KEY); } catch (error) { /* 忽略 */ }
  }

  var questionText = document.getElementById('question-text');
  var optionsBox = document.getElementById('options');
  var progressText = document.getElementById('progress-text');
  var progressBar = document.getElementById('progress-bar');
  var backBtn = document.getElementById('back-btn');
  var nextBtn = document.getElementById('next-btn');
  var hint = document.getElementById('quiz-hint');
  var bubble = document.getElementById('quiz-bubble');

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
    void questionText.offsetWidth;
    questionText.classList.add('q-enter');
    optionsBox.classList.add('q-enter');
  }

  function render(options) {
    clearAdvance();
    var question = questions[current];
    var part = question.part || 'love';
    partTag.textContent = PART_LABELS[part];

    questionText.textContent = question.text;
    optionsBox.innerHTML = '';

    question.options.forEach(function (option, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'option';
      button.setAttribute('aria-pressed', String(selectedIndex() === index));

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

    progressText.textContent = '第 ' + (current + 1) + ' / ' + questions.length + ' 题';
    progressBar.style.width = Math.round(((current + 1) / questions.length) * 100) + '%';
    backBtn.disabled = current === 0;
    nextBtn.disabled = selectedIndex() === undefined;
    nextBtn.textContent = isLast() ? '生成我的画像' : '下一题';

    if (selectedIndex() === undefined) {
      hint.textContent = '凭直觉选，支持键盘 1–4';
    } else if (isLast()) {
      hint.textContent = '点击「生成我的画像」';
    } else {
      hint.textContent = '已选择，点击「下一题」继续';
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
    Array.prototype.forEach.call(optionsBox.children, function (child, childIndex) {
      var chosen = childIndex === index;
      child.setAttribute('aria-pressed', String(chosen));
      child.classList.remove('is-chosen');
      if (chosen) {
        void child.offsetWidth;
        child.classList.add('is-chosen');
      }
    });
    nextBtn.disabled = false;
    hint.textContent = isLast() ? '点击「生成我的画像」' : '已选择，正在进入下一题…';
    respond();

    clearAdvance();
    if (!isLast()) {
      advanceTimer = setTimeout(function () {
        advanceTimer = null;
        goNext();
      }, 360);
    }
  }

  function finish() {
    var result = window.LoveEngine.analyzePersonality(answers, ctxKey);
    if (window.LoveStore.savePersonality(result)) {
      var pairToken = readPairToken();
      var target = pairToken
        ? 'pair.html?me=' + encodeURIComponent(pairToken)
        : 'report.html?ctx=' + ctxKey + '#personality';
      var message = pairToken
        ? '正在把两个人的棱镜，合在一起。'
        : '正在把你这 22 个答案，拼成一张「' + currentContext().label + '」画像。';
      clearPairToken();
      if (window.LoveFX && window.LoveFX.go) {
        window.LoveFX.go(message, target);
      } else {
        window.location.href = target;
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
    if (prevPart === 'love' && nextPart === 'mbti') {
      window.toast('第 2 部分：MBTI 性格倾向（12 题）');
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

    if (/^[1-4]$/.test(event.key)) {
      var index = parseInt(event.key, 10) - 1;
      if (index < questions[current].options.length) {
        var button = optionsBox.children[index];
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

  var wanted = 'lover';
  try {
    var qCtx = new URLSearchParams(window.location.search).get('ctx') || '';
    var savedCtx = window.LoveStore.getQuizContext ? window.LoveStore.getQuizContext() : '';
    if (window.LoveEngine.CONTEXTS[qCtx]) wanted = qCtx;
    else if (window.LoveEngine.CONTEXTS[savedCtx]) wanted = savedCtx;
  } catch (error) {
    wanted = 'lover';
  }
  if (pairinToken) wanted = 'lover';
  applyContext(wanted, { keepAnswers: true });

  if (pairinFromUrl) {
    window.setTimeout(function () {
      window.toast('合盘邀请已就位：测完自动合成你们俩的合盘');
    }, 500);
  }
})();