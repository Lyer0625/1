(function () {
  'use strict';

  var engine = window.LoveEngine;
  var store = window.LoveStore;
  var codec = window.LovePairCodec;
  var DIMS = ['attachment', 'expression', 'conflict', 'need'];
  var MBTI_NICKNAMES = {
    ISTJ: '物流师', ISFJ: '守卫者', INFJ: '提倡者', INTJ: '建筑师',
    ISTP: '鉴赏家', ISFP: '探险家', INFP: '调停者', INTP: '逻辑学家',
    ESTP: '企业家', ESFP: '表演者', ENFP: '竞选者', ENTP: '辩论家',
    ESTJ: '总经理', ESFJ: '执政官', ENFJ: '主人公', ENTJ: '指挥官'
  };

  /* 依恋组合 → 对照句（键按字母排序，保证对称） */
  var ATTACH_LINES = {
    'anxious+avoidant': '经典的追—逃组合：一个越问越急，一个越退越远。先约定好「冷静多久、什么时候回来聊」，能救下大半误会。',
    'anxious+anxious': '两个人都很投入，也都容易不安。约定「不隔夜、不消失」，比反复确认更管用。',
    'avoidant+avoidant': '两个人都需要空间。距离不是问题，但记得定期把心里话拿出来晒晒太阳。',
    'anxious+secure': '一个敏感、一个稳定：稳的那位多给一句确认，敏感的那位就会慢慢学会不追问。',
    'avoidant+secure': '一个愿意靠近，一个需要空间：把节奏谈清楚，谁都不用委屈自己。',
    'secure+secure': '两个人都能稳稳接住情绪，这段关系里很容易长出安全感。'
  };
  var EXPRESSION_LINES = {
    'direct+gradual': '一个直球，一个慢热：直球的说清楚是关心，慢热的慢半拍不是拒绝。',
    'direct+playful': '一个直球，一个试探：直球先把话说明白，试探的人就不用靠玩笑确认了。',
    'gradual+playful': '一个慢热，一个试探：一个怕太慢对方走了，一个怕太直被拒绝，其实都在意。',
    'direct+direct': '两个直球型：好消息是不用猜，坏消息是吵架也都很响。',
    'gradual+gradual': '两个慢热型：升温慢，但每一步都算数。',
    'playful+playful': '两个试探型：玩笑都听得懂，就差谁先认真一次。'
  };
  var CONFLICT_LINES = {
    'cool+talk': '一个要说开，一个要先缓缓：给「冷静」加上期限，沟通就不会变成追债。',
    'appease+talk': '一个要把话讲透，一个先求和：退让的那位多说一句真实想法，就够救场。',
    'appease+cool': '一个先冷处理，一个先低头：别让沉默和委屈互相误会。',
    'talk+talk': '两个沟通型：问题很难过夜，这是你们最值钱的本事。',
    'cool+cool': '两个冷静型：都不爱当场吵，记得别把冷静拖成冷战。',
    'appease+appease': '两个退让型：气氛很和平，但委屈需要有人先说出声。'
  };
  var NEED_LINES = {
    'space+together': '一个想黏在一起，一个需要独处：说清「我要空间，不是不要你」，就能少吵一半。',
    'growth+together': '一个想多相处，一个想一起变好：把成长变成约会内容，两边都满足。',
    'growth+space': '一个要自己的节奏，一个想共同进步：各自努力、偶尔对齐目标，刚刚好。',
    'together+together': '两个陪伴型：只要在一起，日常就是约会。',
    'space+space': '两个独立型：各自精彩，见面时电量满格。',
    'growth+growth': '两个成长型：你们在谈的不只是恋爱，是一起升级。'
  };
  var REMINDERS = {
    'anxious+avoidant': '下次 TA 退开时，先问一句「你需要多久」，再决定要不要追。',
    'anxious+anxious': '不安的时候先说出来，别用试探让对方猜。',
    'avoidant+avoidant': '谁先开口都不算输，沉默才是。',
    'anxious+secure': '稳的一方多给一句确认，敏感的一方少一次脑补。',
    'avoidant+secure': '空间可以给，但回来的时间要说明白。',
    'secure+secure': '把你们的稳定，分一点给身边的人。'
  };
  var SYNC_LINES = [
    '四个面都不同：差异很大，但每一处差异都能谈。',
    '只有一个面同频：你们更像两种语言，需要互相翻译。',
    '一半相似，一半互补：刚好的合盘。',
    '三个面同频：默契这件事，你们是有的。',
    '四个面全同频：你们像两面并排的镜子。'
  ];

  var pageMe = null;
  var state = { them: null, local: null, token: '' };
  var els = {
    empty: document.getElementById('pair-empty'),
    invite: document.getElementById('pair-invite'),
    invitePerson: document.getElementById('pair-invite-person'),
    accept: document.getElementById('pair-accept'),
    useExisting: document.getElementById('pair-use-existing'),
    inviteNote: document.getElementById('pair-invite-note'),
    combined: document.getElementById('pair-combined'),
    me: document.getElementById('pair-me'),
    them: document.getElementById('pair-them'),
    syncBadge: document.getElementById('pair-sync-badge'),
    syncLine: document.getElementById('pair-sync-line'),
    syncMbti: document.getElementById('pair-sync-mbti'),
    dims: document.getElementById('pair-dims'),
    mbtiPanel: document.getElementById('pair-mbti-panel'),
    mbti: document.getElementById('pair-mbti'),
    reminder: document.getElementById('pair-reminder'),
    copy: document.getElementById('pair-copy'),
    lede: document.getElementById('pair-lede')
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function pairKey(a, b) {
    return [a, b].sort().join('+');
  }

  function typeLabel(dim, type) {
    var meta = engine.DIMENSIONS[dim];
    if (!meta || !meta.types[type]) return '未知';
    return meta.types[type].label;
  }

  function dimLabel(dim) {
    var meta = engine.DIMENSIONS[dim];
    return meta ? meta.label : dim;
  }

  function validCode(code) {
    return /^[EI][SN][TF][JP]$/.test(code || '');
  }

  function avatarSrc(code) {
    return validCode(code) ? 'assets/avatars/' + code.toLowerCase() + '.jpg' : 'assets/mascot-prism.jpg';
  }

  function localToPerson(personality) {
    if (!personality) return null;
    var dm = {};
    (personality.dimensions || []).forEach(function (dim) {
      if (dim && dim.key) dm[dim.key] = dim.type;
    });
    return {
      pn: personality.personaName || '我的画像',
      tg: (personality.tags || []).slice(0, 4),
      dm: dm,
      mb: personality.mbti && personality.mbti.code ? personality.mbti.code : ''
    };
  }

  function renderPerson(node, person, role) {
    node.innerHTML = '';
    var figure = el('figure', 'pair-avatar');
    var img = el('img');
    img.src = avatarSrc(person.mb);
    img.alt = '';
    img.width = 96;
    img.height = 96;
    img.loading = 'lazy';
    img.decoding = 'async';
    figure.appendChild(img);
    node.appendChild(figure);

    node.appendChild(el('p', 'pair-role', role));
    node.appendChild(el('h3', 'pair-name', person.pn));

    var pills = el('div', 'pills pair-pills');
    (person.tg || []).forEach(function (tag) {
      pills.appendChild(el('span', 'pill', tag));
    });
    node.appendChild(pills);

    if (person.mb) {
      var nick = MBTI_NICKNAMES[person.mb] || '';
      node.appendChild(el('p', 'pair-mbti-line', person.mb + (nick ? ' · ' + nick : '')));
    }
  }

  function mbtiMatches(a, b) {
    if (!validCode(a) || !validCode(b)) return -1;
    var count = 0;
    for (var i = 0; i < 4; i += 1) {
      if (a.charAt(i) === b.charAt(i)) count += 1;
    }
    return count;
  }

  function syncSummary(mePerson, themPerson) {
    var matches = 0;
    DIMS.forEach(function (dim) {
      if (mePerson.dm[dim] && mePerson.dm[dim] === themPerson.dm[dim]) matches += 1;
    });
    var mbtiSame = mbtiMatches(mePerson.mb, themPerson.mb);
    return { dimMatches: matches, mbtiSame: mbtiSame };
  }

  function buildDims(mePerson, themPerson) {
    els.dims.innerHTML = '';
    DIMS.forEach(function (dim) {
      var mine = mePerson.dm[dim];
      var theirs = themPerson.dm[dim];
      if (!mine || !theirs) return;
      var same = mine === theirs;
      var row = el('div', 'pair-dim-row' + (same ? ' is-same' : ''));

      var head = el('div', 'pair-dim-head');
      head.appendChild(el('span', 'pair-dim-label', dimLabel(dim)));
      head.appendChild(el('span', 'pair-dim-tag', same ? '同频' : '互补'));
      row.appendChild(head);

      var types = el('div', 'pair-dim-types');
      types.appendChild(el('span', 'pair-type pair-type-mine', typeLabel(dim, mine)));
      types.appendChild(el('span', 'pair-dim-link', same ? '=' : '×'));
      types.appendChild(el('span', 'pair-type pair-type-theirs', typeLabel(dim, theirs)));
      row.appendChild(types);

      var lineMap = {
        attachment: ATTACH_LINES,
        expression: EXPRESSION_LINES,
        conflict: CONFLICT_LINES,
        need: NEED_LINES
      }[dim];
      var line = lineMap[pairKey(mine, theirs)] || '';
      if (line) row.appendChild(el('p', 'pair-dim-line', line));

      els.dims.appendChild(row);
    });
  }

  function buildMbti(mePerson, themPerson) {
    if (!validCode(mePerson.mb) || !validCode(themPerson.mb)) {
      els.mbtiPanel.classList.add('hidden');
      els.syncMbti.textContent = '有一方的 MBTI 暂缺，这份合盘先看四个维度。';
      return;
    }
    els.mbtiPanel.classList.remove('hidden');
    els.syncMbti.textContent = 'MBTI 对照：' + mePerson.mb + ' × ' + themPerson.mb +
      '，四个字母里 ' + mbtiMatches(mePerson.mb, themPerson.mb) + ' 个相同。';

    var axes = [
      { key: 'EI', label: '能量来源', left: 'E', right: 'I' },
      { key: 'SN', label: '信息偏好', left: 'S', right: 'N' },
      { key: 'TF', label: '决策方式', left: 'T', right: 'F' },
      { key: 'JP', label: '生活节奏', left: 'J', right: 'P' }
    ];
    els.mbti.innerHTML = '';
    axes.forEach(function (axis) {
      var letterIndex = ['EI', 'SN', 'TF', 'JP'].indexOf(axis.key);
      var myLetter = mePerson.mb.charAt(letterIndex);
      var theirLetter = themPerson.mb.charAt(letterIndex);
      var same = myLetter === theirLetter;
      var row = el('div', 'pair-mbti-row' + (same ? ' is-same' : ''));
      row.appendChild(el('span', 'pair-dim-label', axis.label));
      var values = el('span', 'pair-mbti-values');
      values.appendChild(el('b', '', myLetter));
      values.appendChild(el('span', 'pair-dim-link', same ? '=' : '×'));
      values.appendChild(el('b', '', theirLetter));
      row.appendChild(values);
      row.appendChild(el('span', 'pair-dim-tag', same ? '同频' : '互补'));
      els.mbti.appendChild(row);
    });
  }

  function buildReminder(mePerson, themPerson) {
    var key = pairKey(mePerson.dm.attachment || '', themPerson.dm.attachment || '');
    els.reminder.textContent = REMINDERS[key] || '先看清自己，再看懂对方，差异就有地方安放。';
  }

  function combinedText(mePerson, themPerson, summary) {
    var lines = ['【我们的关系棱镜 · 双人合盘】'];
    lines.push('我：' + mePerson.pn + (mePerson.mb ? '（' + mePerson.mb + '）' : ''));
    lines.push('TA：' + themPerson.pn + (themPerson.mb ? '（' + themPerson.mb + '）' : ''));
    lines.push('同频：' + summary.dimMatches + ' / 4 个维度' +
      (summary.mbtiSame >= 0 ? '，MBTI ' + summary.mbtiSame + ' / 4 个字母相同' : ''));
    DIMS.forEach(function (dim) {
      if (mePerson.dm[dim] && themPerson.dm[dim]) {
        lines.push(dimLabel(dim) + '：' + typeLabel(dim, mePerson.dm[dim]) + ' × ' + typeLabel(dim, themPerson.dm[dim]));
      }
    });
    lines.push('留一句话给这段关系：' + els.reminder.textContent);
    lines.push('—— 关系棱镜 · 2026 Qoder 高校创造力大赛 · LifeHack');
    return lines.join('\n');
  }

  function renderCombined(mePerson, themPerson) {
    var summary = syncSummary(mePerson, themPerson);
    state.local = mePerson;
    state.them = themPerson;

    renderPerson(els.me, mePerson, '我');
    renderPerson(els.them, themPerson, 'TA');
    els.syncBadge.textContent = '同频 ' + summary.dimMatches + ' / 4';
    els.syncLine.textContent = SYNC_LINES[summary.dimMatches] || '';
    buildDims(mePerson, themPerson);
    buildMbti(mePerson, themPerson);
    buildReminder(mePerson, themPerson);

    els.empty.classList.add('hidden');
    els.invite.classList.add('hidden');
    els.combined.classList.remove('hidden');
    els.lede.textContent = '把两份画像拼在一起的结果，只代表相处倾向，不代表关系好坏。';
    document.title = '我们俩的合盘 · 关系棱镜';

    els.copy.onclick = function () {
      window.copyText(combinedText(mePerson, themPerson, summary), '已复制合盘文案');
    };

    try {
      document.title = mePerson.pn.slice(0, 6) + ' × ' + themPerson.pn.slice(0, 6) + ' · 双人合盘';
    } catch (error) {
      /* 标题失败不影响内容 */
    }
  }

  function showEmpty(message) {
    els.invite.classList.add('hidden');
    els.combined.classList.add('hidden');
    els.empty.classList.remove('hidden');
    els.lede.textContent = message || '两个人各测一次，把画像标签拼在一起，看看哪里同频、哪里互补。';
  }

  function stashPairToken(token) {
    if (!token) return;
    try { window.sessionStorage.setItem('love:pairin', token); } catch (error) { /* 无痕模式忽略 */ }
  }

  function showInvite(themPerson, token, localPerson) {
    renderPerson(els.invitePerson, themPerson, 'TA');
    els.accept.href = 'quiz.html?pairin=' + encodeURIComponent(token);
    if (localPerson) {
      els.useExisting.hidden = false;
      els.useExisting.onclick = function () {
        renderCombined(localPerson, themPerson);
      };
      els.inviteNote.textContent = '你上次测过「' + localPerson.pn + '」，可以直接拿来合成，也可以重测一遍。';
    } else {
      els.useExisting.hidden = true;
    }
    els.empty.classList.add('hidden');
    els.combined.classList.add('hidden');
    els.invite.classList.remove('hidden');
    els.lede.textContent = 'TA 发来一份合盘邀请，等你测完就能看到「我们俩」。';
  }

  function init() {
    var params = new URLSearchParams(window.location.search);
    var token = params.get('me') || '';
    state.token = token;
    var them = token.length <= 4000 ? codec.decode(token) : null;
    var local = localToPerson(
      (store.getPersonalityByContext && store.getPersonalityByContext('lover')) || store.getPersonality()
    );

    if (!them) {
      showEmpty(token ? '这条邀请链接不完整，可能被截断了。让 TA 重新复制一次试试。' : '');
      return;
    }

    state.them = them;
    stashPairToken(token);

    if (local) {
      renderCombined(local, them);
    } else {
      showInvite(them, token, null);
    }
  }

  init();
})();
