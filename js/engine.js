/**
 * 关系棱镜 · 分析引擎
 *
 * 接口契约（B/C 按此替换实现，页面不直接改）：
 * - analyzePersonality(answers) → PersonalityResult
 *   answers: { [questionId]: optionIndex }
 * - analyzePatterns(events, stage) → PatternResult
 *   events: PatternEvent[]（页面已过滤掉未填完整的片段，3–5 条）
 * - 结果保存到 localStorage 由 app.js 统一处理（love:personality / love:pattern）
 * - B 负责 PERSONALITY_QUESTIONS（含 12 道 MBTI 题）与 analyzePersonality；C 负责规律常量与 analyzePatterns
 *
 * @typedef {Object} PersonalityEventOption
 * @property {string} label
 * @property {Array<[string,string,number]>} [add] 恋爱维度加分 [维度, 类型, 分值]
 * @property {[string,string]} [mbti] MBTI 计分 [轴, 字母]
 *
 * @typedef {Object} PersonalityQuestion
 * @property {string} id
 * @property {'love'|'mbti'} [part]
 * @property {string} text
 * @property {PersonalityEventOption[]} options
 *
 * @typedef {Object} MbtiAxis
 * @property {string} key 'EI'|'SN'|'TF'|'JP'
 * @property {string} left 左侧字母，如 E
 * @property {string} right 右侧字母，如 I
 * @property {string} letter 你的倾向字母
 * @property {number} percent 倾向占比
 *
 * @typedef {Object} MbtiResult
 * @property {string} code 如 INFJ
 * @property {string} nickname 16 型昵称，如「提倡者」
 * @property {MbtiAxis[]} axes 四组倾向
 * @property {string} summary 一段话解读
 * @property {string[]} strengths
 * @property {string[]} watchouts
 * @property {string[]} tips
 *
 * @typedef {Object} PersonalityResult
 * @property {string} personaName 人格画像名，如「炽热直球的追光者」
 * @property {string[]} tags 分享卡用的四个短标签
 * @property {{key:string,label:string,type:string,typeLabel:string,blurb:string}[]} dimensions
 * @property {string} summary 一段话画像
 * @property {string[]} strengths
 * @property {string[]} risks
 * @property {string} advice
 * @property {MbtiResult} [mbti] MBTI 性格底色
 * @property {string} completedAt ISO 时间
 *
 * @typedef {Object} PatternEvent
 * @property {string} scene 一句话场景（可空）
 * @property {string} mine 我的第一反应
 * @property {string} theirs 对方的反应
 * @property {string} outcome 最后的结果
 *
 * @typedef {Object} PatternResult
 * @property {string} stage 关系阶段
 * @property {string} loopName 规律名
 * @property {string} loopDesc 规律说明
 * @property {'risk'|'growth'|'neutral'} tone 倾向
 * @property {string} headline 一句话结论
 * @property {string[]} triggers 触发点
 * @property {string[]} positives 正向信号
 * @property {string[]} advice 建议
 * @property {PatternEvent[]} events 原始片段（用于回填修改）
 * @property {string} completedAt ISO 时间
 */
(function () {
  'use strict';

  var DIMENSIONS = {
    attachment: {
      label: '依恋风格',
      types: {
        secure: { label: '安全型', blurb: '既能亲密，也能独处' },
        anxious: { label: '焦虑型', blurb: '爱得很投入，也很怕被丢下' },
        avoidant: { label: '回避型', blurb: '慢热、需要空间，但认定了很认真' }
      }
    },
    expression: {
      label: '表达方式',
      types: {
        direct: { label: '直球型', blurb: '喜欢就直接说，不绕弯' },
        gradual: { label: '慢热型', blurb: '先观察再靠近，慢热但真诚' },
        playful: { label: '试探型', blurb: '用玩笑藏真心，试探着前进' }
      }
    },
    conflict: {
      label: '冲突处理',
      types: {
        talk: { label: '沟通型', blurb: '遇到问题愿意当面拆开讲' },
        cool: { label: '冷静型', blurb: '习惯先降温再处理' },
        appease: { label: '退让型', blurb: '倾向先求和，再慢慢消化委屈' }
      }
    },
    need: {
      label: '关系需求',
      types: {
        together: { label: '陪伴型', blurb: '把相处本身当作充电' },
        space: { label: '独立型', blurb: '需要各自的空间和节奏' },
        growth: { label: '成长型', blurb: '希望两个人一起变好' }
      }
    }
  };

  var PERSONA = {
    secure: { direct: '坦荡直球的安全港湾', gradual: '温柔坚定的慢热港湾', playful: '松弛有趣的安全玩家' },
    anxious: { direct: '炽热直球的追光者', gradual: '默默靠近的守星人', playful: '试探着撒娇的小太阳' },
    avoidant: { direct: '直来直往的独行侠', gradual: '安静观察的月面人', playful: '嘴硬心软的逃逸大师' }
  };

  var STRENGTHS = {
    secure: ['情绪稳定，能直接表达需要', '给得出信任，也接得住对方的不安', '冲突后愿意主动修复'],
    anxious: ['投入度高，爱得很认真', '对关系变化敏感，能第一时间察觉问题', '愿意为对方付出很多'],
    avoidant: ['独立、有边界感', '不轻易开始，但认定了很专一', '遇到问题能保持冷静']
  };

  var RISKS = {
    secure: ['偶尔会低估对方的敏感度', '太会消化情绪，容易忽略自己的委屈'],
    anxious: ['容易脑补，把不确定放大成危机', '需要持续确认，容易把彼此都弄累'],
    avoidant: ['容易用冷静或沉默代替沟通', '被追问时想逃，容易被对方误读']
  };

  var ADVICE = {
    secure: '把你的稳定分一点给对方的情绪，也别把自己的需要藏起来。',
    anxious: '先问再猜：把「他是不是不爱我了」换成「你现在方便聊聊吗」。',
    avoidant: '给自己 10 分钟冷静没问题，但要提前说一句「我需要缓一下，晚点聊」。'
  };

  var MBTI_AXES = {
    EI: { label: '能量来源', left: 'E', right: 'I', leftLabel: '外向', rightLabel: '内向' },
    SN: { label: '信息偏好', left: 'S', right: 'N', leftLabel: '实感', rightLabel: '直觉' },
    TF: { label: '决策方式', left: 'T', right: 'F', leftLabel: '思考', rightLabel: '情感' },
    JP: { label: '生活节奏', left: 'J', right: 'P', leftLabel: '判断', rightLabel: '感知' }
  };

  var MBTI_NICKNAMES = {
    ISTJ: '物流师', ISFJ: '守卫者', INFJ: '提倡者', INTJ: '建筑师',
    ISTP: '鉴赏家', ISFP: '探险家', INFP: '调停者', INTP: '逻辑学家',
    ESTP: '企业家', ESFP: '表演者', ENFP: '竞选者', ENTP: '辩论家',
    ESTJ: '总经理', ESFJ: '执政官', ENFJ: '主人公', ENTJ: '指挥官'
  };

  var MBTI_SUMMARY = {
    E: '在关系里，你从互动中获得能量，越聊越近。',
    I: '在关系里，你需要独处充电，那不代表冷淡。',
    S: '你更相信具体行动和真实细节，做了什么比说了什么更重要。',
    N: '你更关注潜台词和可能性，容易从一句话里读出很多层意思。',
    T: '冲突时你本能地想解决问题，先讲道理，再照顾情绪。',
    F: '冲突时你本能地先照顾情绪和气氛，希望关系不被拉扯。',
    J: '你喜欢关系有清晰的节奏和约定，不确定会让你不安。',
    P: '你更享受顺其自然的节奏，讨厌被计划和标签绑住。'
  };

  var MBTI_LETTER = {
    E: { strength: '愿意主动开口，关系里不缺热度', watchout: '热得快，容易忽略对方需要慢慢来', tip: '把「我们聊聊」换成「你想现在聊，还是晚点？」' },
    I: { strength: '专注、稳定，能给到高质量的陪伴', watchout: '不说≠没事，容易让对方靠猜', tip: '把「我需要缓一下」提前说出口，并给一个回来的时间' },
    S: { strength: '看重具体行动，承诺过的事会做到', watchout: '容易只盯眼前细节，忽略关系的长期走向', tip: '偶尔聊聊「我们想成为什么样」，别只处理眼前的事' },
    N: { strength: '对关系和情绪变化有敏锐直觉', watchout: '容易脑补，把可能性当成事实', tip: '把「我感觉」换成「我看到……我猜……，对吗？」' },
    T: { strength: '冲突里能保持理性，抓得住问题本身', watchout: '先讲道理，容易让对方觉得没被理解', tip: '先回一句「我懂你难受」，再给方案' },
    F: { strength: '共情力强，能让对方感觉被看见', watchout: '为了气氛和谐，容易压下自己的真实需要', tip: '先照顾情绪，也别忘说出自己的立场和底线' },
    J: { strength: '关系有规划感，让对方心里有数', watchout: '太想尽快有结论，容易把分歧逼成对立', tip: '重要决定设一个明确的讨论时间，别在情绪里要答案' },
    P: { strength: '松弛有弹性，能接住关系里的变化', watchout: '习惯走一步看一步，对方可能觉得不够确定', tip: '小事上给一个明确答复，会让人更安心' }
  };

  var LOVE_QUESTIONS = [
    {
      id: 'q1',
      text: '暗恋或暧昧时，你更像哪一种？',
      options: [
        { label: '主动制造见面机会，让对方明白', add: [['expression', 'direct', 2], ['attachment', 'secure', 1], ['need', 'together', 1]] },
        { label: '先观察对方的节奏，再慢慢靠近', add: [['expression', 'gradual', 2], ['attachment', 'avoidant', 1]] },
        { label: '用玩笑和暗示反复试探', add: [['expression', 'playful', 2], ['attachment', 'anxious', 1]] },
        { label: '喜欢放在心里，怕打扰到对方', add: [['attachment', 'avoidant', 2], ['expression', 'gradual', 1]] }
      ]
    },
    {
      id: 'q2',
      text: '对方超过半天没回消息，你通常会？',
      options: [
        { label: '直接问一句「在忙吗？」', add: [['expression', 'direct', 2], ['attachment', 'secure', 2]] },
        { label: '反复看手机，越想越不安', add: [['attachment', 'anxious', 3]] },
        { label: '装作不在意，自己也先不回', add: [['attachment', 'avoidant', 2], ['conflict', 'cool', 1]] },
        { label: '顺手分享个好玩的，自然破冰', add: [['expression', 'playful', 2], ['attachment', 'secure', 1]] }
      ]
    },
    {
      id: 'q3',
      text: '你们第一次出现分歧，你会？',
      options: [
        { label: '当场把各自的想法讲清楚', add: [['conflict', 'talk', 3], ['attachment', 'secure', 1]] },
        { label: '先冷静一下，回头再谈', add: [['conflict', 'cool', 2], ['attachment', 'avoidant', 1]] },
        { label: '为了避免争吵，先顺着对方', add: [['conflict', 'appease', 3], ['attachment', 'anxious', 1]] },
        { label: '用开玩笑的方式把话题岔开', add: [['expression', 'playful', 2], ['conflict', 'cool', 1]] }
      ]
    },
    {
      id: 'q4',
      text: '你理想的约会节奏是？',
      options: [
        { label: '随时可以黏在一起', add: [['need', 'together', 3], ['attachment', 'anxious', 1]] },
        { label: '各自有空间，见面时高质量相处', add: [['need', 'space', 3], ['attachment', 'secure', 1]] },
        { label: '一起做有成长感的事，比如自习、运动', add: [['need', 'growth', 3], ['attachment', 'secure', 1]] },
        { label: '看对方安排，我都可以', add: [['conflict', 'appease', 2], ['attachment', 'anxious', 1]] }
      ]
    },
    {
      id: 'q5',
      text: '当你感到被忽略时，你会？',
      options: [
        { label: '直接说出来：我需要多一点回应', add: [['attachment', 'secure', 2], ['conflict', 'talk', 2]] },
        { label: '忍住不说，但心里默默记账', add: [['attachment', 'anxious', 2], ['conflict', 'cool', 1]] },
        { label: '用冷淡让对方自己察觉', add: [['attachment', 'avoidant', 2], ['conflict', 'cool', 2]] },
        { label: '找机会为对方做点事，希望被看见', add: [['conflict', 'appease', 2], ['attachment', 'anxious', 1]] }
      ]
    },
    {
      id: 'q6',
      text: '对方夸你时，你会？',
      options: [
        { label: '大方接住，也回夸对方', add: [['attachment', 'secure', 2], ['expression', 'direct', 1]] },
        { label: '有点不好意思，笑着带过', add: [['expression', 'gradual', 2]] },
        { label: '先怀疑一下：是不是有事求我', add: [['attachment', 'avoidant', 2], ['expression', 'playful', 1]] },
        { label: '心里开心，嘴上损对方两句', add: [['expression', 'playful', 2], ['attachment', 'secure', 1]] }
      ]
    },
    {
      id: 'q7',
      text: '关系里最让你不安的是？',
      options: [
        { label: '对方情绪突然变冷', add: [['attachment', 'anxious', 3]] },
        { label: '失去自己的空间和节奏', add: [['attachment', 'avoidant', 2], ['need', 'space', 2]] },
        { label: '一直原地踏步，没有成长', add: [['need', 'growth', 3]] },
        { label: '猜来猜去，不知道对方怎么想', add: [['expression', 'direct', 2], ['attachment', 'secure', 1]] }
      ]
    },
    {
      id: 'q8',
      text: '吵架之后，你更常做的是？',
      options: [
        { label: '主动约个时间复盘', add: [['conflict', 'talk', 3], ['attachment', 'secure', 1]] },
        { label: '等对方先开口', add: [['conflict', 'cool', 2], ['attachment', 'avoidant', 1]] },
        { label: '先道歉，把气氛哄好', add: [['conflict', 'appease', 3], ['attachment', 'anxious', 1]] },
        { label: '发首歌或梗图，当作没事发生', add: [['expression', 'playful', 2], ['conflict', 'cool', 1]] }
      ]
    },
    {
      id: 'q9',
      text: '关于「我们」的未来，你倾向于？',
      options: [
        { label: '定期聊聊下一步，心里有数', add: [['attachment', 'secure', 2], ['conflict', 'talk', 1], ['need', 'growth', 1]] },
        { label: '顺其自然，不想给彼此压力', add: [['attachment', 'avoidant', 2], ['need', 'space', 1]] },
        { label: '希望尽快确认关系或名分', add: [['attachment', 'anxious', 2], ['need', 'together', 2]] },
        { label: '先把眼前过好，未来一起再想', add: [['need', 'growth', 1], ['attachment', 'secure', 1]] }
      ]
    },
    {
      id: 'q10',
      text: '如果给恋爱中的自己一个关键词，你会选？',
      options: [
        { label: '热烈', add: [['attachment', 'anxious', 2], ['need', 'together', 1]] },
        { label: '坦荡', add: [['attachment', 'secure', 2], ['expression', 'direct', 2]] },
        { label: '自由', add: [['attachment', 'avoidant', 2], ['need', 'space', 2]] },
        { label: '细腻', add: [['expression', 'gradual', 2], ['conflict', 'appease', 1]] }
      ]
    }
  ];

  var MBTI_QUESTIONS = [
    {
      id: 'm1',
      part: 'mbti',
      text: '周五晚上临时空出来，你更想怎么过？',
      options: [
        { label: '约上朋友或喜欢的人，出去热闹一下', mbti: ['EI', 'E'] },
        { label: '待在自己的小空间，安静地充会儿电', mbti: ['EI', 'I'] }
      ]
    },
    {
      id: 'm2',
      part: 'mbti',
      text: '走进一个几乎都不认识的局，你通常？',
      options: [
        { label: '很快就能聊开，越聊越有精神', mbti: ['EI', 'E'] },
        { label: '先观察一会儿，等熟人或合适的话题', mbti: ['EI', 'I'] }
      ]
    },
    {
      id: 'm3',
      part: 'mbti',
      text: '心情低落的时候，哪种方式更能让你缓过来？',
      options: [
        { label: '找人聊聊、出去走走', mbti: ['EI', 'E'] },
        { label: '先一个人待着，想清楚再开口', mbti: ['EI', 'I'] }
      ]
    },
    {
      id: 'm4',
      part: 'mbti',
      text: '刚开始对一个人有好感，你更先注意到？',
      options: [
        { label: 'ta 做过的具体小事，和相处时的真实细节', mbti: ['SN', 'S'] },
        { label: '你们之间的默契感，以及「以后可能会怎样」', mbti: ['SN', 'N'] }
      ]
    },
    {
      id: 'm5',
      part: 'mbti',
      text: '对方说「我没事」，你更容易？',
      options: [
        { label: '看 ta 的表情和语气，按字面判断', mbti: ['SN', 'S'] },
        { label: '忍不住琢磨背后的潜台词和动机', mbti: ['SN', 'N'] }
      ]
    },
    {
      id: 'm6',
      part: 'mbti',
      text: '做判断时，你更相信？',
      options: [
        { label: '实际发生过、看得见摸得着的东西', mbti: ['SN', 'S'] },
        { label: '直觉和「说不上来但感觉得到」的东西', mbti: ['SN', 'N'] }
      ]
    },
    {
      id: 'm7',
      part: 'mbti',
      text: '对方跟你吐槽工作，你的第一反应是？',
      options: [
        { label: '帮 ta 分析问题、一起想办法', mbti: ['TF', 'T'] },
        { label: '先安慰，让 ta 觉得被理解', mbti: ['TF', 'F'] }
      ]
    },
    {
      id: 'm8',
      part: 'mbti',
      text: '两个人意见不合时，你更在意？',
      options: [
        { label: '谁更有道理、事情怎么解决', mbti: ['TF', 'T'] },
        { label: '气氛和对方的感受有没有被照顾', mbti: ['TF', 'F'] }
      ]
    },
    {
      id: 'm9',
      part: 'mbti',
      text: '面对异地、同居这类重要决定，你更倾向？',
      options: [
        { label: '列清利弊，看现实条件再定', mbti: ['TF', 'T'] },
        { label: '先问自己的心，也问对方的感受', mbti: ['TF', 'F'] }
      ]
    },
    {
      id: 'm10',
      part: 'mbti',
      text: '对约会安排，你更喜欢？',
      options: [
        { label: '提前定好时间、地点和计划', mbti: ['JP', 'J'] },
        { label: '当天看心情，随性一点', mbti: ['JP', 'P'] }
      ]
    },
    {
      id: 'm11',
      part: 'mbti',
      text: '关系里出现问题时，你通常？',
      options: [
        { label: '不解决会一直惦记，想尽快有结论', mbti: ['JP', 'J'] },
        { label: '能先放一放，很多事过阵子会淡', mbti: ['JP', 'P'] }
      ]
    },
    {
      id: 'm12',
      part: 'mbti',
      text: '你期待的恋爱节奏更像？',
      options: [
        { label: '有大致规划：多久确认关系、何时进入下一阶段', mbti: ['JP', 'J'] },
        { label: '跟着感觉走，走到哪算哪', mbti: ['JP', 'P'] }
      ]
    }
  ];

  var PERSONALITY_QUESTIONS = LOVE_QUESTIONS.concat(MBTI_QUESTIONS);

  var MINE = ['主动沟通', '情绪爆发', '迁就退让', '沉默回避', '玩笑带过'];
  var THEIRS = ['积极回应', '主动哄我', '冷淡敷衍', '回避转移', '同样激动'];
  var OUTCOME = ['说开了', '暂时和好', '没变化', '冷战', '更疏远'];
  var STAGES = ['暧昧期', '热恋期', '磨合期', '稳定期'];

  /* ---------- 关系版图：家人 / 挚友 两套独立题库（同一套四维度计分） ---------- */

  var FAMILY_QUESTIONS = [
    {
      id: 'a1',
      text: '放长假回家，头三天你通常是什么状态？',
      options: [
        { label: '一进门就把最近的事全说了', add: [['expression', 'direct', 2], ['attachment', 'secure', 1], ['need', 'together', 1]] },
        { label: '先观察家里的节奏，再慢慢靠近', add: [['expression', 'gradual', 2], ['attachment', 'avoidant', 1]] },
        { label: '嘴上怼两句，其实很想念一起吃饭', add: [['expression', 'playful', 2], ['attachment', 'anxious', 1]] },
        { label: '提前把容易被问的话题想好怎么躲', add: [['attachment', 'avoidant', 2], ['conflict', 'cool', 1]] }
      ]
    },
    {
      id: 'a2',
      text: '爸妈问「最近怎么样」，你最不想接的是哪一句？',
      options: [
        { label: '有没有对象', add: [['attachment', 'anxious', 2], ['conflict', 'cool', 1]] },
        { label: '钱够不够花', add: [['attachment', 'avoidant', 1], ['expression', 'gradual', 2]] },
        { label: '学业工作顺不顺', add: [['need', 'growth', 2], ['attachment', 'anxious', 1]] },
        { label: '其实都想说，就是不知道怎么开口', add: [['attachment', 'anxious', 2], ['expression', 'direct', 1]] }
      ]
    },
    {
      id: 'a3',
      text: '家里意见不合（选专业、要不要考公这类），你会？',
      options: [
        { label: '摆事实讲道理，一定要聊出个结论', add: [['conflict', 'talk', 3], ['attachment', 'secure', 1]] },
        { label: '先答应下来，回头按自己的节奏来', add: [['conflict', 'appease', 3], ['attachment', 'avoidant', 1]] },
        { label: '说不过就沉默，饭桌气氛直接降温', add: [['conflict', 'cool', 3], ['attachment', 'avoidant', 1]] },
        { label: '撒娇打岔，把话题糊过去', add: [['expression', 'playful', 2], ['conflict', 'cool', 1]] }
      ]
    },
    {
      id: 'a4',
      text: '你更希望爸妈用哪种方式对你？',
      options: [
        { label: '有事直接问，别猜也别憋着', add: [['expression', 'direct', 2], ['conflict', 'talk', 2]] },
        { label: '给足空间，他们需要时我在', add: [['need', 'space', 3], ['attachment', 'secure', 1]] },
        { label: '常联系，最好每天说两句', add: [['need', 'together', 3], ['attachment', 'anxious', 1]] },
        { label: '一起把日子过得有奔头', add: [['need', 'growth', 3], ['attachment', 'secure', 1]] }
      ]
    },
    {
      id: 'a5',
      text: '妈连发五条语音你没听，她打电话来问，你会？',
      options: [
        { label: '如实说刚在忙，下次提前讲一声', add: [['attachment', 'secure', 3], ['conflict', 'talk', 1]] },
        { label: '说「听了听了」，先糊弄过去', add: [['conflict', 'appease', 2], ['expression', 'playful', 1]] },
        { label: '有点烦：为什么随时都要找我', add: [['attachment', 'avoidant', 2], ['need', 'space', 2]] },
        { label: '慌一下，赶紧解释，怕她多想', add: [['attachment', 'anxious', 3]] }
      ]
    },
    {
      id: 'a6',
      text: '家里一有大事（老人生病、爸妈吵架），你的第一反应？',
      options: [
        { label: '立刻站出来安排、跑腿、拿主意', add: [['attachment', 'secure', 2], ['conflict', 'talk', 2], ['need', 'growth', 1]] },
        { label: '先闷着，等自己能稳住再说', add: [['attachment', 'avoidant', 2], ['conflict', 'cool', 2]] },
        { label: '挨个安慰别人，自己那份没人说', add: [['conflict', 'appease', 2], ['attachment', 'anxious', 1]] },
        { label: '装作没事，怕自己一开口就崩', add: [['expression', 'playful', 2], ['attachment', 'avoidant', 1]] }
      ]
    },
    {
      id: 'a7',
      text: '你和爸妈最像在「重复上演」的一幕是？',
      options: [
        { label: '一个追问，一个躲开', add: [['attachment', 'avoidant', 2], ['conflict', 'cool', 2]] },
        { label: '一个付出，一个愧疚', add: [['attachment', 'anxious', 2], ['conflict', 'appease', 2]] },
        { label: '一个脾气急，一个比 ta 更急', add: [['attachment', 'anxious', 1], ['conflict', 'talk', 1], ['expression', 'direct', 1]] },
        { label: '一个先低头，一个就坡下驴', add: [['attachment', 'secure', 2], ['conflict', 'talk', 1]] }
      ]
    },
    {
      id: 'a8',
      text: '你心里对「家」最真实的期待是？',
      options: [
        { label: '各过各的，但知道彼此都在', add: [['need', 'space', 3], ['attachment', 'secure', 1]] },
        { label: '能坐下来把话说开，不用演', add: [['conflict', 'talk', 3], ['attachment', 'secure', 1]] },
        { label: '热热闹闹，随时能凑一桌饭', add: [['need', 'together', 3]] },
        { label: '一起把日子往上过', add: [['need', 'growth', 3]] }
      ]
    },
    {
      id: 'a9',
      text: '爸妈认真夸你一次时，你常常？',
      options: [
        { label: '心里高兴，嘴上说「还行吧」', add: [['expression', 'playful', 2], ['attachment', 'avoidant', 1]] },
        { label: '不好意思，赶紧转话题', add: [['expression', 'gradual', 2]] },
        { label: '其实想等一句更具体的认可', add: [['attachment', 'anxious', 2]] },
        { label: '大方接住，也说出我看到他们的付出', add: [['attachment', 'secure', 3], ['expression', 'direct', 1]] }
      ]
    },
    {
      id: 'a10',
      text: '如果给「作为孩子的自己」一个关键词，你会选？',
      options: [
        { label: '报喜不报忧', add: [['attachment', 'avoidant', 2], ['conflict', 'appease', 1]] },
        { label: '想被当成大人', add: [['need', 'space', 2], ['conflict', 'talk', 1]] },
        { label: '心软', add: [['attachment', 'anxious', 2], ['conflict', 'appease', 2]] },
        { label: '坦荡', add: [['attachment', 'secure', 2], ['expression', 'direct', 2]] }
      ]
    }
  ];

  var FRIEND_QUESTIONS = [
    {
      id: 'b1',
      text: '好朋友多久不联系，你会先觉得不对劲？',
      options: [
        { label: '两三天，我会主动找过去', add: [['attachment', 'anxious', 2], ['need', 'together', 2]] },
        { label: '两三周，我本来就忙', add: [['attachment', 'avoidant', 1], ['need', 'space', 2]] },
        { label: '不定，见面就一切照旧', add: [['attachment', 'secure', 2], ['expression', 'gradual', 1]] },
        { label: '我不会主动算这个数', add: [['need', 'space', 2], ['attachment', 'avoidant', 1]] }
      ]
    },
    {
      id: 'b2',
      text: '对方突然疏远，你的第一反应是？',
      options: [
        { label: '直接问：我们之间是不是有什么', add: [['expression', 'direct', 2], ['conflict', 'talk', 2]] },
        { label: '先反省自己哪句说错了', add: [['attachment', 'anxious', 3]] },
        { label: 'ta 不找我，我也不找 ta', add: [['attachment', 'avoidant', 3], ['conflict', 'cool', 1]] },
        { label: '发个梗图试探一下', add: [['expression', 'playful', 2]] }
      ]
    },
    {
      id: 'b3',
      text: '你们第一次闹矛盾，多半是因为？',
      options: [
        { label: '期待不对等：我看得比 ta 重', add: [['attachment', 'anxious', 2], ['need', 'together', 1]] },
        { label: '边界：该不该说、该不该帮', add: [['attachment', 'avoidant', 2], ['need', 'space', 2]] },
        { label: '第三方传话，越描越黑', add: [['conflict', 'cool', 2], ['expression', 'gradual', 1]] },
        { label: '没什么大事，就是谁都不先低头', add: [['conflict', 'appease', 2], ['attachment', 'avoidant', 1]] }
      ]
    },
    {
      id: 'b4',
      text: '朋友求你帮忙而你不想帮时，你会？',
      options: [
        { label: '说实话：这次我帮不了', add: [['expression', 'direct', 2], ['attachment', 'secure', 2]] },
        { label: '硬着头皮帮，之后自己别扭', add: [['conflict', 'appease', 3], ['attachment', 'anxious', 1]] },
        { label: '拖着不回，让 ta 自己懂', add: [['attachment', 'avoidant', 2], ['conflict', 'cool', 2]] },
        { label: '开个玩笑，把事糊过去', add: [['expression', 'playful', 2], ['conflict', 'cool', 1]] }
      ]
    },
    {
      id: 'b5',
      text: '你最想要哪一种友情？',
      options: [
        { label: '随时能吵、随时能和', add: [['conflict', 'talk', 2], ['attachment', 'secure', 1]] },
        { label: '各忙各的，关键时候一定在', add: [['need', 'space', 2], ['attachment', 'secure', 2]] },
        { label: '常见面、常聊天、常在一起', add: [['need', 'together', 3]] },
        { label: '互相推着往前走的人', add: [['need', 'growth', 3]] }
      ]
    },
    {
      id: 'b6',
      text: '群里没人接你的话，你会？',
      options: [
        { label: '无所谓，本来也不是说给所有人', add: [['attachment', 'secure', 2]] },
        { label: '反复翻记录，觉得自己说错话了', add: [['attachment', 'anxious', 3]] },
        { label: '下次少说了', add: [['attachment', 'avoidant', 2], ['expression', 'gradual', 1]] },
        { label: '自己再发个表情包救场', add: [['expression', 'playful', 2], ['conflict', 'appease', 1]] }
      ]
    },
    {
      id: 'b7',
      text: '朋友谈恋爱后冷落你，你更常？',
      options: [
        { label: '说清楚：我有点吃醋，但为你高兴', add: [['expression', 'direct', 2], ['attachment', 'secure', 2]] },
        { label: '默默退后，不去打扰', add: [['attachment', 'avoidant', 2], ['need', 'space', 2]] },
        { label: '阴阳一句「有了对象忘了我」', add: [['expression', 'playful', 2], ['attachment', 'anxious', 1]] },
        { label: '主动约，把关系往回拉', add: [['need', 'together', 2], ['attachment', 'anxious', 1]] }
      ]
    },
    {
      id: 'b8',
      text: '吵完之后，谁更容易先开口？',
      options: [
        { label: '我，我受不了僵着', add: [['conflict', 'talk', 2], ['attachment', 'anxious', 1]] },
        { label: 'ta，我们总有一个先低头', add: [['conflict', 'appease', 2]] },
        { label: '都不开口，靠时间冲淡', add: [['conflict', 'cool', 3], ['attachment', 'avoidant', 1]] },
        { label: '借一顿饭、一个梗自然和好', add: [['expression', 'playful', 2], ['attachment', 'secure', 1]] }
      ]
    },
    {
      id: 'b9',
      text: '你在友情里最怕的是？',
      options: [
        { label: '被比下去、被替代', add: [['attachment', 'anxious', 2]] },
        { label: '被要求随时在场', add: [['attachment', 'avoidant', 2], ['need', 'space', 2]] },
        { label: '有话说不开，越走越客套', add: [['expression', 'direct', 1], ['conflict', 'cool', 1], ['expression', 'gradual', 1]] },
        { label: '走着走着就散了', add: [['need', 'together', 2], ['attachment', 'anxious', 1]] }
      ]
    },
    {
      id: 'b10',
      text: '如果给「作为朋友的自己」一个关键词，你会选？',
      options: [
        { label: '讲义气', add: [['attachment', 'anxious', 1], ['need', 'together', 2]] },
        { label: '慢热但长情', add: [['expression', 'gradual', 2], ['attachment', 'secure', 1]] },
        { label: '嘴硬', add: [['attachment', 'avoidant', 2], ['expression', 'playful', 1]] },
        { label: '直', add: [['expression', 'direct', 2], ['conflict', 'talk', 2]] }
      ]
    }
  ];

  function pick(acc, dim, order) {
    var best = order[0];
    var bestScore = -1;
    order.forEach(function (type) {
      var value = acc[dim][type] || 0;
      if (value > bestScore) {
        bestScore = value;
        best = type;
      }
    });
    return { type: best, score: bestScore };
  }

  function scoreAnswers(answers, bank) {
    var acc = { attachment: {}, expression: {}, conflict: {}, need: {} };
    (bank || PERSONALITY_QUESTIONS).forEach(function (question) {
      var index = answers[question.id];
      if (index === undefined || index === null) return;
      var option = question.options[index];
      if (!option) return;
      (option.add || []).forEach(function (entry) {
        var dim = entry[0];
        var type = entry[1];
        var points = entry[2];
        acc[dim][type] = (acc[dim][type] || 0) + points;
      });
    });
    return {
      attachment: pick(acc, 'attachment', ['secure', 'anxious', 'avoidant']),
      expression: pick(acc, 'expression', ['direct', 'gradual', 'playful']),
      conflict: pick(acc, 'conflict', ['talk', 'cool', 'appease']),
      need: pick(acc, 'need', ['together', 'space', 'growth'])
    };
  }

  function buildMbti(leftPercents) {
    var axes = [];
    var code = '';
    ['EI', 'SN', 'TF', 'JP'].forEach(function (key) {
      var conf = MBTI_AXES[key];
      var raw = leftPercents && leftPercents[key];
      var leftPercent = raw === undefined || raw === null ? 50 : raw;
      leftPercent = Math.max(1, Math.min(99, Math.round(leftPercent)));
      var letter = leftPercent >= 50 ? conf.left : conf.right;
      var percent = Math.max(leftPercent, 100 - leftPercent);
      axes.push({
        key: key,
        label: conf.label,
        left: conf.left,
        right: conf.right,
        leftLabel: conf.leftLabel,
        rightLabel: conf.rightLabel,
        leftPercent: leftPercent,
        rightPercent: 100 - leftPercent,
        letter: letter,
        percent: percent
      });
      code += letter;
    });

    var letters = code.split('');
    return {
      code: code,
      nickname: MBTI_NICKNAMES[code] || '',
      axes: axes,
      summary: letters.map(function (letter) { return MBTI_SUMMARY[letter]; }).join(''),
      strengths: letters.map(function (letter) { return MBTI_LETTER[letter].strength; }),
      watchouts: letters.map(function (letter) { return MBTI_LETTER[letter].watchout; }),
      tips: letters.map(function (letter) { return MBTI_LETTER[letter].tip; })
    };
  }

  function analyzeMBTI(answers) {
    var coins = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
    MBTI_QUESTIONS.forEach(function (question) {
      var index = answers[question.id];
      if (index === undefined || index === null) return;
      var option = question.options[index];
      if (option && option.mbti) coins[option.mbti[1]] += 1;
    });

    var percents = {};
    ['EI', 'SN', 'TF', 'JP'].forEach(function (key) {
      var conf = MBTI_AXES[key];
      var leftScore = coins[conf.left];
      var rightScore = coins[conf.right];
      var total = leftScore + rightScore;
      percents[key] = total ? Math.round((leftScore / total) * 100) : 50;
    });
    return buildMbti(percents);
  }

  function analyzePersonality(answers, contextKey) {
    var ctx = contextOf(contextKey);
    var scores = scoreAnswers(answers || {}, ctx.questions);
    var a = DIMENSIONS.attachment.types[scores.attachment.type];
    var e = DIMENSIONS.expression.types[scores.expression.type];
    var c = DIMENSIONS.conflict.types[scores.conflict.type];
    var n = DIMENSIONS.need.types[scores.need.type];
    var aBlurb = (ctx.attachmentBlurbs || {})[scores.attachment.type] || a.blurb;

    return {
      context: ctx.key,
      contextLabel: ctx.label,
      personaName: ctx.persona[scores.attachment.type][scores.expression.type],
      tags: [a.label, e.label, c.label, n.label],
      dimensions: [
        { key: 'attachment', label: DIMENSIONS.attachment.label, type: scores.attachment.type, typeLabel: a.label, blurb: aBlurb },
        { key: 'expression', label: DIMENSIONS.expression.label, type: scores.expression.type, typeLabel: e.label, blurb: e.blurb },
        { key: 'conflict', label: DIMENSIONS.conflict.label, type: scores.conflict.type, typeLabel: c.label, blurb: c.blurb },
        { key: 'need', label: DIMENSIONS.need.label, type: scores.need.type, typeLabel: n.label, blurb: n.blurb }
      ],
      summary: ctx.summary(a.label, e.label, c.label, n.label, aBlurb, e.blurb, c.blurb, n.blurb),
      strengths: STRENGTHS[scores.attachment.type].slice(),
      risks: RISKS[scores.attachment.type].slice(),
      advice: (ctx.advice || ADVICE)[scores.attachment.type],
      mbti: analyzeMBTI(answers || {}),
      completedAt: new Date().toISOString()
    };
  }

  function composePersonality(loveAnswers, mbti, contextKey) {
    var base = analyzePersonality(loveAnswers || {}, contextKey);
    if (mbti) base.mbti = mbti;
    return base;
  }

  var LOOPS = {
    chase: {
      name: '追—逃循环',
      desc: '你越想把话说开，对方越先退回自己的壳里；对方一退，你更着急。情绪在「追问—回避」之间打转，问题本身反而没被处理。',
      tone: 'risk'
    },
    chaseSoft: {
      name: '追—逃循环（初现）',
      desc: '已经出现「一方追问、一方回避」的苗头。现在看清它，比等它固化要容易得多。',
      tone: 'risk'
    },
    coldWar: {
      name: '回避—冷战循环',
      desc: '你把沉默当保护色，对方把沉默当答案。两个人都在等对方先开口，距离就是这样一点点拉开的。',
      tone: 'risk'
    },
    appease: {
      name: '讨好—复发循环',
      desc: '每次冲突你都先退一步，表面很快和好，但没说出口的委屈会攒到下一次。短期平静，长期累积。',
      tone: 'risk'
    },
    repair: {
      name: '沟通—修复循环',
      desc: '你们已经有一套「说出来—被听见」的路径。冲突没有消失，但每次都能更了解彼此一点。',
      tone: 'growth'
    },
    repairSoft: {
      name: '沟通—修复循环（萌芽）',
      desc: '你们已经出现过一次把话说开的体验。把这条路径多走几次，它会变成关系的默认选项。',
      tone: 'growth'
    },
    probe: {
      name: '试探—观望循环',
      desc: '你们都还在用暗示和玩笑确认心意，谁都不肯先亮底牌。关系推进慢，容易被误会卡住。',
      tone: 'neutral'
    },
    unknown: {
      name: '尚未成形的互动',
      desc: '目前样本里还没有明显重复的互动模式。继续记录几段真实片段，规律会更清楚。',
      tone: 'neutral'
    }
  };

  var STAGE_ADVICE = {
    暧昧期: [
      '把试探换成一次轻量的直接表达：说一个具体感受，不要求对方立刻回应。',
      '观察对方的「回应方式」，而不是只盯回应速度。',
      '给关系设一个小节点，比如两周后聊聊彼此的感受。'
    ],
    热恋期: [
      '在亲密里保留各自的节奏，独立不会削弱爱。',
      '把「你应该懂我」换成具体请求。',
      '每月做一次轻复盘：最近什么让你开心、什么让你不安。'
    ],
    磨合期: [
      '冲突时先对齐事实，再谈感受，最后谈方案。',
      '约定暂停规则：谁需要冷静，先说「我需要 20 分钟」。',
      '记录重复出现的争执主题，那通常才是真问题。'
    ],
    稳定期: [
      '定期更新彼此的需求，人是会变的。',
      '保留小惊喜和单独约会。',
      '把「理所当然」说出来，感谢要具体。'
    ]
  };

  var TONE_ADVICE = {
    chase: '想追问时，先给自己 10 分钟安顿情绪，再发一句不带压力的邀请：「等你方便时，我们聊聊刚才那件事。」',
    chaseSoft: '下次想追问前，先说清楚自己的感受，再给对方一个可以稍后回应的空间。',
    coldWar: '把沉默换成有期限的暂停：「我现在有点满，晚上 9 点我们再聊。」',
    appease: '练习一次温和的拒绝：先肯定对方，再说出自己的需要。',
    repair: '把你们有效的修复流程写下来，下次冲突直接照着走。',
    repairSoft: '把那一次「说开了」的对话复盘一下：是什么让你们愿意开口？把它复制下来。',
    probe: '把一次试探换成一次具体表达，比如「我其实很在意这件事」。',
    unknown: '选一个具体片段，试着把「我当时其实在想…」说完整。'
  };

  /* ---------------------------------------------------------------- 关系版图 */
  /* 每种关系各有一套题库、词表、阶段和循环文案；计分维度始终是同一套四维度。
     词表按位置对齐，所以循环判定逻辑三种关系共用：
       mine[0]=愿意把话说清 / mine[1]=上头 / mine[2]=先退 / mine[3]=沉默 / mine[4]=打岔
       theirs[0..1]=接得住 / theirs[2]=冷淡 / theirs[3]=回避
       outcome[0]=说开了 / outcome[1..2]=没真解决 / outcome[3..4]=变差
     家人、挚友两套文案放在 js/contexts.js，通过 registerContext 注册进来。 */
  var CONTEXTS = {
    lover: {
      key: 'lover',
      label: '恋人',
      chip: '恋爱里',
      intro: '暧昧、热恋、磨合里你最像哪一种',
      partLabel: 'PART 1 · 恋爱人格',
      questions: PERSONALITY_QUESTIONS,
      persona: PERSONA,
      mine: MINE, theirs: THEIRS, outcome: OUTCOME, stages: STAGES,
      stageAdvice: STAGE_ADVICE,
      loops: LOOPS,
      toneAdvice: TONE_ADVICE,
      you: '你们',
      goodWord: '积极响应',
      positive2: '你愿意主动沟通时，对方是接得住的——别低估直接表达的力量。',
      positive0: '样本还没记录到明显的修复时刻，可以从下一次小摩擦开始练习。',
      headline: function (tone, name) {
        if (tone === 'risk') return '你们最容易卡在「' + name + '」里。';
        if (tone === 'growth') return '你们已经拥有自己的修复通道。';
        return '关系还在形成自己的节奏。';
      },
      summary: function (aL, eL, cL, nL, aB, eB, cB, nB) {
        return '你是' + aL + '的' + eL + '：' + aB + '，' + eB + '。在关系里，你' + cB + '，也' + nB + '。';
      }
    }
  };

  var CONTEXT_ORDER = ['lover'];

  function contextOf(key) {
    return CONTEXTS[key] || CONTEXTS.lover;
  }

  function registerContext(obj) {
    if (!obj || !obj.key) return null;
    CONTEXTS[obj.key] = obj;
    if (CONTEXT_ORDER.indexOf(obj.key) === -1) CONTEXT_ORDER.push(obj.key);
    return obj;
  }

  function analyzePatterns(events, stage, contextKey) {
    var ctx = contextOf(contextKey);
    var M = ctx.mine;
    var T = ctx.theirs;
    var O = ctx.outcome;
    var list = (events || []).filter(function (e) {
      return e && e.mine && e.theirs && e.outcome;
    });

    function count(predicate) {
      return list.filter(predicate).length;
    }
    function negative(e) {
      return e.outcome === O[3] || e.outcome === O[4];
    }
    function positive(e) {
      return e.outcome === O[0];
    }
    function goodResponse(e) {
      return e.theirs === T[0] || e.theirs === T[1];
    }

    var repair = count(function (e) { return e.mine === M[0] && goodResponse(e) && positive(e); });
    var repairAny = count(function (e) { return e.mine === M[0] && positive(e); });
    var coldWar = count(function (e) { return e.mine === M[3] && negative(e); });
    var chase = count(function (e) {
      return (e.mine === M[1] || e.mine === M[0]) && (e.theirs === T[3] || e.theirs === T[2]);
    });
    var appease = count(function (e) {
      return e.mine === M[2] && (e.outcome === O[1] || e.outcome === O[2]);
    });
    var probe = count(function (e) { return e.mine === M[4] || e.theirs === T[2]; });

    var key = 'unknown';
    if (repair >= 2) key = 'repair';
    else if (coldWar >= 2) key = 'coldWar';
    else if (chase >= 2) key = 'chase';
    else if (appease >= 2) key = 'appease';
    else if (repair >= 1) key = 'repairSoft';
    else if (chase >= 1) key = 'chaseSoft';
    else if (probe >= 2) key = 'probe';

    var loop = ctx.loops[key] || ctx.loops.unknown;

    var triggers = [];
    list.forEach(function (e) {
      if (negative(e) || e.theirs === T[2] || e.theirs === T[3]) {
        var text = '你「' + e.mine + '」× 对方「' + e.theirs + '」→ ' + e.outcome;
        if (triggers.indexOf(text) === -1) triggers.push(text);
      }
    });
    triggers = triggers.slice(0, 3);
    if (!triggers.length) {
      triggers.push('暂未发现明显的负面触发组合，继续记录会更清楚。');
    }

    var positives = [];
    var repairMoments = count(function (e) { return positive(e) || goodResponse(e); });
    if (repairMoments > 0) {
      positives.push('有 ' + repairMoments + ' 次互动以「' + O[0] + '」或' + ctx.goodWord + '收尾，这是' + ctx.you + '可复用的修复经验。');
    }
    if (repairAny > 0) {
      positives.push(ctx.positive2);
    }
    if (!positives.length) {
      positives.push(ctx.positive0);
    }

    var defaultStage = ctx.stages[2];
    var advice = [];
    if (ctx.toneAdvice[key]) advice.push(ctx.toneAdvice[key]);
    (ctx.stageAdvice[stage] || ctx.stageAdvice[defaultStage] || STAGE_ADVICE['磨合期']).forEach(function (item) {
      advice.push(item);
    });
    advice = advice.slice(0, 4);

    return {
      context: ctx.key,
      contextLabel: ctx.label,
      stage: stage || defaultStage,
      loopKey: key,
      loopName: loop.name,
      loopDesc: loop.desc,
      tone: loop.tone,
      headline: ctx.headline(loop.tone, loop.name),
      triggers: triggers,
      positives: positives,
      advice: advice,
      events: list,
      completedAt: new Date().toISOString()
    };
  }

  window.LoveEngine = {
    DIMENSIONS: DIMENSIONS,
    PERSONALITY_QUESTIONS: PERSONALITY_QUESTIONS,
    CONTEXTS: CONTEXTS,
    CONTEXT_ORDER: CONTEXT_ORDER,
    contextOf: contextOf,
    registerContext: registerContext,
    _raw: {
      LOVE_QUESTIONS: LOVE_QUESTIONS,
      FAMILY_QUESTIONS: FAMILY_QUESTIONS,
      FRIEND_QUESTIONS: FRIEND_QUESTIONS,
      MBTI_QUESTIONS: MBTI_QUESTIONS,
      PERSONA: PERSONA,
      LOOPS: LOOPS,
      STAGE_ADVICE: STAGE_ADVICE,
      TONE_ADVICE: TONE_ADVICE,
      MINE: MINE,
      THEIRS: THEIRS,
      OUTCOME: OUTCOME,
      STAGES: STAGES
    },
    MINE: MINE,
    THEIRS: THEIRS,
    OUTCOME: OUTCOME,
    STAGES: STAGES,
    analyzePersonality: analyzePersonality,
    buildMbti: buildMbti,
    composePersonality: composePersonality,
    analyzePatterns: analyzePatterns
  };
})();