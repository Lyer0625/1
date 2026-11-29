/* 循环剧场：把「反复出现的互动」做成可亲手操作的舞台
 * - 剧本全部是产品自己写的示例台词，不含任何用户输入内容
 * - 数据来源只有 LoveStore 里的画像标签（循环类型 / 人格名称）
 */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- 剧本数据 */

  var SCRIPTS = {
    chase: {
      name: '追—逃循环',
      tone: 'risk',
      setup: '周五晚上十一点，TA 回了一个「哦」。你盯着屏幕，忽然特别想把话说清楚。',
      start: { me: 22, ta: 72 },
      flow: ['b1', 'b2', '@pick3', 'b4', 'b5'],
      beats: {
        b1: {
          title: '第一幕 · 话涌上来了',
          line: '你决定这次不忍着，把手机制给了 TA。',
          options: [
            {
              kind: 'push', label: '把委屈一口气倒出来',
              say: '你每次都这样，我说了你也不改。',
              ta: '……你要这么想，我也没办法。',
              dMe: 8, dTa: 12, taPose: 'turn',
              note: '话说得越满，TA 越没有位置站进来。你冲上前，TA 就往后退。'
            },
            {
              kind: 'new', label: '只说一句自己的感受',
              say: '今晚没被接住，我有点慌。',
              ta: '啊……我没意识到你会这样。',
              dMe: 4, dTa: -6, taPose: 'open',
              note: '用「我」开头的话不带攻击性，TA 的防御会慢半拍启动，就有余地听你说。'
            },
            {
              kind: 'pause', label: '算了，说「没事」',
              say: '没事，你忙吧。',
              ta: '好。',
              dMe: -6, dTa: 8, taPose: 'turn',
              note: '这一次躲过去了，但问题没有走——它只是在等下一集。'
            }
          ]
        },
        b2: {
          title: '第二幕 · TA 说要静静',
          line: 'TA 说想一个人待会儿，转身去拿手机。',
          options: [
            {
              kind: 'push', label: '现在就要一个说法',
              say: '你别走，把话说清楚。',
              ta: '我真的需要静一静。',
              dMe: 10, dTa: 14, taPose: 'turn',
              note: '被追着要答案的人，第一反应是逃，不是答。'
            },
            {
              kind: 'new', label: '说一句就停下来',
              say: '那你缓一下，想聊了我都在。',
              ta: '（过了一会儿）……刚才我态度不好。',
              dMe: -8, dTa: -12, taPose: 'open',
              note: '你主动留出空间，TA 反而转过身来。这是整场最容易破局的一步。'
            },
            {
              kind: 'push', label: '连发十条讲道理',
              say: '我跟你讲，这件事其实是这样的……',
              ta: '（对方没有回复）',
              dMe: 6, dTa: 16, taPose: 'turn',
              note: '道理越多，情绪越没有地方落地。'
            }
          ]
        },
        b3hard: {
          title: '第三幕 · 情绪顶到最高',
          line: '你的手在发抖，TA 已经三分钟没说话了。',
          options: [
            {
              kind: 'push', label: '摔门出去，一整晚消失',
              say: '行，那我走。',
              ta: '……随便你。',
              dMe: -12, dTa: 10, taPose: 'turn',
              note: '消失是最贵的泄愤，代价要用好几天来还。'
            },
            {
              kind: 'new', label: '说出最底下那句话',
              say: '我不是要吵，我是怕你不想要我了。',
              ta: '……我没有。我只是不知道怎么说。',
              dMe: 2, dTa: -16, taPose: 'open',
              note: '情绪下面是需求。你说出需求，TA 才有东西可接。'
            },
            {
              kind: 'pause', label: '开个玩笑糊过去',
              say: '算了算了，我逗你玩的。',
              ta: '哈哈。',
              dMe: -4, dTa: 6, taPose: 'cross',
              note: '玩笑盖住的是问题，不是情绪。'
            }
          ]
        },
        b3soft: {
          title: '第三幕 · TA 先回头了',
          line: 'TA 放下手机，问你：是不是生气了？',
          options: [
            {
              kind: 'new', label: '顺着台阶把需求说清',
              say: '我在气这件事，不是在气你。',
              ta: '那我能做点什么？',
              dMe: 0, dTa: -14, taPose: 'open',
              note: 'TA 递了台阶，你把它当入口而不是终点，循环就松了。'
            },
            {
              kind: 'push', label: '趁势翻旧账',
              say: '你上次也这样！',
              ta: '……又来了。',
              dMe: 6, dTa: 12, taPose: 'cross',
              note: '一次机会被用来清算，TA 学到的是：下次别开口。'
            },
            {
              kind: 'pause', label: '说「没有啊」',
              say: '没有啊，你想多了。',
              ta: '哦。',
              dMe: -4, dTa: 8, taPose: 'turn',
              note: '否认自己的情绪，等于把 TA 刚伸出的手轻轻推开。'
            }
          ]
        },
        b3mid: {
          title: '第三幕 · 两个人都不说话',
          line: '聊天框停在「对方正在输入…」，又消失了。',
          options: [
            {
              kind: 'new', label: '先给一句不带目的的话',
              say: '我不想吵，我只是想你了。',
              ta: '……我也是。',
              dMe: -2, dTa: -12, taPose: 'open',
              note: '没有诉求的第一句话，让 TA 敢靠近。'
            },
            {
              kind: 'push', label: '追问刚才是不是打了字又删掉',
              say: '你刚打了什么？删了吧？',
              ta: '没什么。',
              dMe: 8, dTa: 10, taPose: 'turn',
              note: '盯住 TA 的输入框，等于盯住 TA 的犹豫。'
            },
            {
              kind: 'pause', label: '你也放下手机',
              say: '（什么都不发）',
              ta: '（什么都不发）',
              dMe: -6, dTa: 10, taPose: 'cross',
              note: '两句话都在等对方，沉默就多熬一晚。'
            }
          ]
        },
        b4: {
          title: '第四幕 · 今晚怎么收',
          line: '情绪落地了一点，该决定这个晚上怎么结束。',
          options: [
            {
              kind: 'new', label: '定一个下次的小规则',
              say: '以后要吵起来，我们先各缓二十分钟再谈。',
              ta: '行，那就二十分钟。',
              dMe: 0, dTa: -8, taPose: 'open',
              note: '循环不是靠一次顿悟改掉的，是靠一条可执行的规则。'
            },
            {
              kind: 'push', label: '当场要一个保证',
              say: '你现在跟我保证以后再也不会了。',
              ta: '……我保证。',
              dMe: 6, dTa: 6, taPose: 'cross',
              note: '被逼出来的保证，通常撑不过下一次情绪。'
            },
            {
              kind: 'pause', label: '什么都不说，直接睡',
              say: '睡了。',
              ta: '晚安。',
              dMe: -6, dTa: 8, taPose: 'turn',
              note: '安静收场不等于解决，只是把作业留到明天。'
            }
          ]
        },
        b5: {
          title: '第五幕 · 第二天早上',
          line: '第二天，手机亮了一下。',
          options: [
            {
              kind: 'new', label: '先接住，再聊细节',
              say: '早。昨晚谢谢你后来愿意说。',
              ta: '早。其实我想了挺久。',
              dMe: 0, dTa: -10, taPose: 'open',
              note: '第二天的第一句话，决定这件事是翻篇还是续集。'
            },
            {
              kind: 'push', label: '翻记录继续算账',
              say: '那你现在说说昨晚到底什么意思。',
              ta: '……能不能让我先吃个早饭。',
              dMe: 8, dTa: 12, taPose: 'turn',
              note: '追得太紧，昨天刚松开的那点空间又没了。'
            },
            {
              kind: 'pause', label: '假装什么都没发生',
              say: '今天吃什么？',
              ta: '随便。',
              dMe: -4, dTa: 6, taPose: 'cross',
              note: '绕开的话题不会消失，只会换个时间回来。'
            }
          ]
        }
      },
      endings: {
        snap: {
          title: '这一场，循环被你打断了',
          text: '你有三次以上没有往前追，TA 反而一次次转过身来。追—逃的关键从来不是「说到 TA 听懂」，而是你敢不敢停。',
          tip: '下次情绪上头时，把「我现在就要答案」换成「我们二十分钟后谈」。'
        },
        loosen: {
          title: '循环被你松开了一道缝',
          text: '有几步你换了做法，走位里出现了往回走的线段。剩下的步数，可以下一次再试。',
          tip: '只练一件事：TA 说「需要静静」时，回一句「好，我在」。'
        },
        hold: {
          title: '循环暂停了，但还没有断',
          text: '新做法和旧习惯各占一半。循环最怕的是每次都同一个动作，现在它已经不确定了。',
          tip: '把这次最顺手的那一步写在手机背面，吵的时候先看它。'
        },
        replay: {
          title: '这一次，循环又完整跑了一遍',
          text: '每一步都按老习惯走，你的走位和灰色的「老习惯」线几乎重合——这就是重复本身的样子。',
          tip: '不用改全部，下一次只挑一幕换掉就行。'
        }
      }
    },

    coldWar: {
      name: '回避—冷战循环',
      tone: 'risk',
      setup: '吵完之后，你们的聊天记录停在三天前。谁都没删对话，谁都没发下一条。',
      start: { me: 28, ta: 84 },
      flow: ['b1', 'b2', 'b3', 'b4'],
      beats: {
        b1: {
          title: '第一幕 · 第四天早上',
          line: '你醒来第一件事是看手机。你决定做点什么。',
          options: [
            {
              kind: 'new', label: '发一句不带指责的话',
              say: '我还挺难受的，但不想再僵着了。',
              ta: '我也……不知道从哪说起。',
              dMe: -2, dTa: -12, taPose: 'open',
              note: '冷战里先开口的人不是认输，是先把手伸出来。'
            },
            {
              kind: 'push', label: '发一句「你打算一直这样吗」',
              say: '你到底想冷战到什么时候？',
              ta: '……我想一个人待着。',
              dMe: 4, dTa: 10, taPose: 'turn',
              note: '质问会让沉默变得合理：TA 更觉得自己没错。'
            },
            {
              kind: 'pause', label: '继续等 TA 先开口',
              say: '（不发）',
              ta: '（不发）',
              dMe: 0, dTa: 8, taPose: 'turn',
              note: '两个人都在等，时间不会变近，只会变长。'
            }
          ]
        },
        b2: {
          title: '第二幕 · TA 回了一个字',
          line: 'TA 回：「嗯」。你盯着这个字看了十秒。',
          options: [
            {
              kind: 'new', label: '把「嗯」翻译成一次邀请',
              say: '你是不是还不想聊？那我先说说我这边。',
              ta: '不是不想，是怕说错。',
              dMe: 0, dTa: -10, taPose: 'open',
              note: '短回应背后通常是没想好，不是不在乎。'
            },
            {
              kind: 'push', label: '追问这一个字什么意思',
              say: '就一个「嗯」？',
              ta: '那你想让我说什么。',
              dMe: 6, dTa: 12, taPose: 'cross',
              note: '从字数里找证据，只会让对话更省字数。'
            },
            {
              kind: 'pause', label: '不回，等 TA 说多点',
              say: '（等）',
              ta: '（等）',
              dMe: -4, dTa: 8, taPose: 'turn',
              note: '你也沉默，冷战就从单方变成双方。'
            }
          ]
        },
        b3: {
          title: '第三幕 · 见面那天',
          line: '你们终于在食堂碰到，坐在同一张桌子的两侧。',
          options: [
            {
              kind: 'new', label: '先认领自己那一小块',
              say: '那天那句「你从不」是我说重了。',
              ta: '我也有，最近总躲着你。',
              dMe: -2, dTa: -14, taPose: 'open',
              note: '认领自己的一小块，比要求对方道歉容易一万倍。'
            },
            {
              kind: 'push', label: '把问题一次摊完',
              say: '我们把这几件事一件件说清楚。',
              ta: '（低头吃饭）嗯。',
              dMe: 6, dTa: 8, taPose: 'turn',
              note: '冰刚化就摊大账，TA 会重新缩回壳里。'
            },
            {
              kind: 'pause', label: '全程只聊别的',
              say: '今天菜还行。',
              ta: '嗯。',
              dMe: 0, dTa: 6, taPose: 'cross',
              note: '安全话题很舒服，但它盖不住还在的裂缝。'
            }
          ]
        },
        b4: {
          title: '第四幕 · 当天晚上',
          line: '回到家，各自的手机都亮着。',
          options: [
            {
              kind: 'new', label: '约好下一次破冰时间',
              say: '明天这个点，我们聊十分钟？',
              ta: '好。',
              dMe: 0, dTa: -10, taPose: 'open',
              note: '冷战的反面不是热情，是可预期的联系。'
            },
            {
              kind: 'push', label: '要求立刻确认没事了',
              say: '那我们算和好了吧？',
              ta: '……算吧。',
              dMe: 5, dTa: 6, taPose: 'cross',
              note: '被催出来的「好了」，常常第二天又冷回去。'
            },
            {
              kind: 'pause', label: '今晚先这样',
              say: '先睡了。',
              ta: '晚安。',
              dMe: -3, dTa: 5, taPose: 'turn',
              note: '刚松开的口子没被接住，可能会重新冻上。'
            }
          ]
        }
      },
      endings: {
        snap: {
          title: '僵住的那一圈，被你化开了',
          text: '你没有逼 TA 认输，也没有继续等 TA 先动。冷战靠「谁都不说」维持，你先说一句不带刺的话，它就少了一半燃料。',
          tip: '把开场白准备好：说自己的状态，不说对方的错。'
        },
        loosen: {
          title: '冰面出现了裂纹',
          text: '有几步你换成了不带攻击性的表达，距离开始往回走。剩下的交给下一次见面。',
          tip: '先练一句：「我还在难受，但我不想跟你僵着。」'
        },
        hold: {
          title: '冷战暂停了，机制还在',
          text: '你开口了，但更多是在拖延而不是推进。循环被按下暂停，没有被关闭。',
          tip: '给冷战设一个上限：超过 24 小时必须见一次面。'
        },
        replay: {
          title: '这一次，又僵住了',
          text: '每一步都在等对方先动，灰色的老习惯走位和你几乎重叠——冷战就是这样熬出来的。',
          tip: '只改一件事：明天先发一句不带问题的话。'
        }
      }
    },

    appease: {
      name: '讨好—复发循环',
      tone: 'risk',
      setup: '又一次争执。你习惯性地先说「算了，我的错」，两分钟后你们就不吵了。',
      start: { me: 32, ta: 74 },
      flow: ['b1', 'b2', 'b3', 'b4'],
      beats: {
        b1: {
          title: '第一幕 · 道歉之后',
          line: '「我的错」说出口了，你胸口还是有点闷。',
          options: [
            {
              kind: 'new', label: '把「我的错」改成「这块我不认」',
              say: '其他我道歉，这一块我不认。',
              ta: '……哪块？',
              dMe: 0, dTa: -8, taPose: 'open',
              note: '带边界的让步，才会被认真对待。'
            },
            {
              kind: 'push', label: '加倍道歉求快点和好',
              say: '都是我的问题，你别生气了。',
              ta: '行吧。',
              dMe: 8, dTa: 4, taPose: 'cross',
              note: '你越急着收场，越像在说你的感受不重要——这个信息 TA 收到了。'
            },
            {
              kind: 'pause', label: '不说话了，等 TA 消气',
              say: '（沉默）',
              ta: '（沉默）',
              dMe: -8, dTa: 10, taPose: 'turn',
              note: '你以为安静是温柔，TA 读成冷处理。'
            }
          ]
        },
        b2: {
          title: '第二幕 · 和好后五分钟',
          line: 'TA 已经点开一集剧了，你还在原地。',
          options: [
            {
              kind: 'new', label: '现在就说一个小需求',
              say: '我有件小事想让你知道。',
              ta: '你说。',
              dMe: 0, dTa: -10, taPose: 'open',
              note: '委屈说在当天，就不用攒到爆发那天。'
            },
            {
              kind: 'push', label: '算了，说了又要吵',
              say: '没事。',
              ta: '哦。',
              dMe: -6, dTa: 8, taPose: 'turn',
              note: '「算了」两个字，就是这条循环的发动机。'
            },
            {
              kind: 'pause', label: '写进备忘录，找机会再说',
              say: '（打了一行字存起来）',
              ta: '（没有注意）',
              dMe: -2, dTa: 2, taPose: 'cross',
              note: '存起来的话需要到期提醒，不然会变成定时炸弹。'
            }
          ]
        },
        b3: {
          title: '第三幕 · 两周后同一件事',
          line: '同一件事又出现了。你发现这次的火气比上次更大。',
          options: [
            {
              kind: 'new', label: '把攒着的那件说出来',
              say: '上次我没讲，其实我一直记着。',
              ta: '……我以为你已经好了。',
              dMe: 0, dTa: -12, taPose: 'open',
              note: '把旧账说成「我的未处理」，而不是「你的历史问题」。'
            },
            {
              kind: 'push', label: '这次直接爆发',
              say: '你从来就不在乎我！',
              ta: '又来了，你上次不是说不介意？',
              dMe: 10, dTa: 14, taPose: 'turn',
              note: '攒了很久的委屈一旦爆发，看起来就像无理取闹。'
            },
            {
              kind: 'pause', label: '这次再忍一次',
              say: '没事没事。',
              ta: '嗯。',
              dMe: -8, dTa: 12, taPose: 'cross',
              note: '忍第二次，成本翻倍。'
            }
          ]
        },
        b4: {
          title: '第四幕 · TA 终于问你',
          line: 'TA 察觉了不对，问你「你是不是有想法」。',
          options: [
            {
              kind: 'new', label: '一次只说一件，说完就停',
              say: '就一件事：我希望你先问问我意见。',
              ta: '好，我记住了。',
              dMe: 0, dTa: -12, taPose: 'open',
              note: '具体、一件、可执行——让步换来的和平才留得住。'
            },
            {
              kind: 'push', label: '全部倒出来',
              say: '我从三个月前就不满意了。',
              ta: '……那我到底做错多少。',
              dMe: 6, dTa: 10, taPose: 'turn',
              note: '一次性倒完，对方只记得自己有多糟。'
            },
            {
              kind: 'pause', label: '说「没有，你多想了」',
              say: '没，你想多了。',
              ta: '哦。',
              dMe: -6, dTa: 8, taPose: 'cross',
              note: '被否认的需求不会消失，只会换个身体回来。'
            }
          ]
        }
      },
      endings: {
        snap: {
          title: '这一次，委屈没有再攒利息',
          text: '你在和好后真的开口了一次。讨好—复发循环的开关不是「别再退让」，而是退让时带上一句自己的真实需要。',
          tip: '记一句万能开场：「我可以退一步，但我也想让你知道……」'
        },
        loosen: {
          title: '你第一次把需求说出了口',
          text: '有几步你没再说「没事」。表面的和好开始有了内容，虽然还不稳。',
          tip: '把需求说小：用「我有点」代替「我早就」。'
        },
        hold: {
          title: '和平保住了，代价还在记',
          text: '新做法出现得太少，多数时候你还是先退。循环慢了一点，没有停。',
          tip: '设一条底线：同一件事不允许忍过第二次。'
        },
        replay: {
          title: '又和好了，又攒上了',
          text: '每一步都选最快的平静，走位和灰色的老习惯线重合。下一次爆发会比这次更早。',
          tip: '先练一幕就够：和好后五分钟，说一句真实需要。'
        }
      }
    },

    repair: {
      name: '沟通—修复循环',
      tone: 'growth',
      setup: '这次没吵起来。你们上次真的把话说开了，但今天你感觉有点不对，一切看起来又都很好。',
      start: { me: 34, ta: 64 },
      flow: ['b1', 'b2', 'b3', 'b4'],
      beats: {
        b1: {
          title: '第一幕 · 苗头',
          line: 'TA 回消息短了一点。你心里咯噔一下。',
          options: [
            {
              kind: 'new', label: '当天就说，说小不说大',
              say: '今天感觉你有点累，是我多想了吗？',
              ta: '被你发现了，项目崩了。',
              dMe: 0, dTa: -8, taPose: 'open',
              note: '正向循环最怕的就是「小事不说，等它自己长大」。'
            },
            {
              kind: 'push', label: '先忍着，观察 TA 表现',
              say: '（默默观察）',
              ta: '（毫无察觉）',
              dMe: -4, dTa: 8, taPose: 'turn',
              note: '沉默观察会把你变成侦探，把 TA 变成嫌疑人。'
            },
            {
              kind: 'pause', label: '直接下结论',
              say: '你最近对我果然淡了。',
              ta: '……我又怎么了。',
              dMe: 6, dTa: 10, taPose: 'cross',
              note: '把猜测当结论说出口，好事也会变成一次误会。'
            }
          ]
        },
        b2: {
          title: '第二幕 · TA 说了原因',
          line: 'TA 说是自己的事，跟你无关。你信不信？',
          options: [
            {
              kind: 'new', label: '接住，也补一句自己的安排',
              say: '那这周我少打扰你，我手上也有点事。',
              ta: '好，谢谢你。',
              dMe: -2, dTa: -8, taPose: 'open',
              note: '两个人各自有生活，是修复型关系最容易被忽略的护城河。'
            },
            {
              kind: 'push', label: '继续确认到底是不是真的',
              say: '真的不是因为我？',
              ta: '真的。',
              dMe: 8, dTa: 6, taPose: 'cross',
              note: '同一个问题问三遍，等于在说：我不信你。'
            },
            {
              kind: 'pause', label: '嘴上说好的，心里存疑',
              say: '嗯，好的。',
              ta: '（松了一口气）',
              dMe: -2, dTa: 4, taPose: 'turn',
              note: '没说出口的怀疑，会在下次同样的位置冒出来。'
            }
          ]
        },
        b3: {
          title: '第三幕 · 一周之后',
          line: '一周里你们各自很忙，没吵架，也没认真聊过。',
          options: [
            {
              kind: 'new', label: '主动约一次不带目的的聊天',
              say: '今晚散步十分钟？不谈事，就聊聊。',
              ta: '好啊。',
              dMe: 0, dTa: -12, taPose: 'open',
              note: '修复型循环不是靠不吵架维持的，是靠定期接通。'
            },
            {
              kind: 'push', label: '把「没吵架」当成一切都好',
              say: '（继续各忙各的）',
              ta: '（继续各忙各的）',
              dMe: -4, dTa: 6, taPose: 'turn',
              note: '不吵架是及格，不是优秀。'
            },
            {
              kind: 'pause', label: '等 TA 来约',
              say: '（等）',
              ta: '（等）',
              dMe: -6, dTa: 8, taPose: 'cross',
              note: '双方都等，就会变成「谁都不主动」的新默认。'
            }
          ]
        },
        b4: {
          title: '第四幕 · 又一次小摩擦',
          line: '第二次摩擦来了。这次你们手里已经有一套有效的办法。',
          options: [
            {
              kind: 'new', label: '把上次的办法复制过来',
              say: '像上次那样：我先讲感受，你不用急着解释。',
              ta: '好，我听着。',
              dMe: 0, dTa: -10, taPose: 'open',
              note: '把一次成功变成可复制的流程，才是正向循环真正的加固。'
            },
            {
              kind: 'push', label: '觉得对方应该自动记得',
              say: '你上次不是答应过我？',
              ta: '我哪有答应。',
              dMe: 6, dTa: 10, taPose: 'cross',
              note: '没写下来的默契，一半是记忆偏差。'
            },
            {
              kind: 'pause', label: '这次懒得聊了',
              say: '算了，也不重要。',
              ta: '……好吧。',
              dMe: -6, dTa: 8, taPose: 'turn',
              note: '「懒得聊」用满三次，修复通道就开始生锈。'
            }
          ]
        }
      },
      endings: {
        snap: {
          title: '你们的修复通道又加深了一层',
          text: '每一步你都在把「说开」往前推。好的关系不是不吵架，是把同一套办法用了很多次。',
          tip: '把你们有效的那套写成一句话，存进共同备忘录。'
        },
        loosen: {
          title: '通道还在，只是有点窄',
          text: '大部分时候你选了老动作，但仍有几步把话说开了。通道要靠重复维持。',
          tip: '下次摩擦的第一句，直接引用上次成功的那句。'
        },
        hold: {
          title: '通道开始生锈',
          text: '这一场里你更依赖「不吵架」而不是「会修」。修复能力会用进则退。',
          tip: '定一个固定的接通时间，比如每周一次十分钟。'
        },
        replay: {
          title: '小心：这次你把它弄丢了一点点',
          text: '正向循环不是安全垫。每一步都选省事的做法，灰色的老习惯线和你的线会重合。',
          tip: '从今天开始记：哪一次说开了、当时第一句说了什么。'
        }
      }
    },

    probe: {
      name: '试探—观望循环',
      tone: 'neutral',
      setup: '凌晨一点，聊到「如果你喜欢一个人会怎样」。你知道这是在互相试探。',
      start: { me: 36, ta: 70 },
      flow: ['b1', 'b2', 'b3', 'b4'],
      beats: {
        b1: {
          title: '第一幕 · 玩笑的入口',
          line: 'TA 用玩笑口气问你最近和谁走得近。',
          options: [
            {
              kind: 'new', label: '把玩笑换成一句真话',
              say: '我不是对谁都这样，我是对你不一样。',
              ta: '……你认真的？',
              dMe: 0, dTa: -10, taPose: 'open',
              note: '底牌亮出一角，对方才敢往前一步。'
            },
            {
              kind: 'push', label: '反问试探回去',
              say: '你先说你最近跟谁聊到这么晚。',
              ta: '随便聊聊。',
              dMe: 4, dTa: 8, taPose: 'cross',
              note: '两个都在试探的人，只会把话题越聊越安全。'
            },
            {
              kind: 'pause', label: '打个哈哈过去',
              say: '哈哈哈你猜。',
              ta: '哦。',
              dMe: -6, dTa: 8, taPose: 'turn',
              note: '玩笑接玩笑，关系就停在原地打转。'
            }
          ]
        },
        b2: {
          title: '第二幕 · 那三秒空白',
          line: 'TA 没接话。你在心里把这三秒过完了一部电影。',
          options: [
            {
              kind: 'new', label: '不等 TA 救场，自己补一句',
              say: '我说这个不是要你回答，只是不想再猜了。',
              ta: '我知道。其实我也……',
              dMe: 0, dTa: -12, taPose: 'open',
              note: '允许对话有三秒空白，是试探里最难也最有效的一步。'
            },
            {
              kind: 'push', label: '立刻打圆场',
              say: '我瞎说的啦，别介意。',
              ta: '嗯嗯。',
              dMe: -2, dTa: 10, taPose: 'cross',
              note: '你自己把真话收了回去，TA 就更不敢说真的。'
            },
            {
              kind: 'pause', label: '也跟着沉默',
              say: '……',
              ta: '……',
              dMe: -6, dTa: 12, taPose: 'turn',
              note: '两份沉默叠加，很容易变成误会的开头。'
            }
          ]
        },
        b3: {
          title: '第三幕 · 第二天见面',
          line: '第二天你们见面，昨晚那句话还在空气里。',
          options: [
            {
              kind: 'new', label: '挑个具体时刻问清楚',
              say: '我们这样，算什么？',
              ta: '我一直在等你问这句。',
              dMe: 0, dTa: -14, taPose: 'open',
              note: '答案也许不完美，但猜测先结束了。'
            },
            {
              kind: 'push', label: '旁敲侧击地问',
              say: '你上次说你朋友都脱单了。',
              ta: '哦，是吗。',
              dMe: 4, dTa: 8, taPose: 'cross',
              note: '绕三个弯的问题，很容易被当成闲聊。'
            },
            {
              kind: 'pause', label: '再等等看',
              say: '（不提）',
              ta: '（不提）',
              dMe: -4, dTa: 8, taPose: 'turn',
              note: '你们已经等了两周，「再等等」是最贵的策略。'
            }
          ]
        },
        b4: {
          title: '第四幕 · 得到回应之后',
          line: '关系被说开了，接下来的每一步都是新的。',
          options: [
            {
              kind: 'new', label: '把节奏说在前面',
              say: '我们可以慢一点，但别再用暗示了。',
              ta: '同意。',
              dMe: 0, dTa: -8, taPose: 'open',
              note: '试探结束不等于沟通开始，规则要提前讲。'
            },
            {
              kind: 'push', label: '立刻确认名分和细节',
              say: '那你现在算我什么？',
              ta: '……我还没准备好。',
              dMe: 8, dTa: 10, taPose: 'turn',
              note: '刚松开就推进，容易把 TA 推回去。'
            },
            {
              kind: 'pause', label: '先不说，自己高兴就行',
              say: '（笑了一下）',
              ta: '（笑了一下）',
              dMe: -2, dTa: 4, taPose: 'cross',
              note: '不说出口的高兴，会在下一次试探里被消耗掉。'
            }
          ]
        }
      },
      endings: {
        snap: {
          title: '你们不再隔着玩笑猜了',
          text: '试探—观望循环靠「谁都不先亮底牌」维持。你认真说了几次，猜测就结束了。',
          tip: '把「我们算什么」这类问题约在具体的时间，而不是深夜。'
        },
        loosen: {
          title: '底牌露出了一角',
          text: '有几步你从暗示换成了直说。关系开始有方向，虽然还没有名字。',
          tip: '下一句真话不需要结论，只需要一个具体感受。'
        },
        hold: {
          title: '还在观望',
          text: '认真和打哈哈各一半，TA 也很难判断你到底什么意思。',
          tip: '挑一次玩笑，原封不动换成真心话再说一遍。'
        },
        replay: {
          title: '两个人还在原地绕',
          text: '每一步都留在安全区，走位线和灰色的老习惯线重合。关系没坏，只是不动。',
          tip: '设定一个期限：两周后如果还在暗示，就直接问一次。'
        }
      }
    }
  };

  /* 每条剧本共用同一套「TA 反应基调」：只改变距离变化的幅度与旁白 */
  var TA_STYLES = {
    avoidant: {
      name: '偏回避',
      desc: '被追问时会先退，需要时间消化才肯开口。',
      think: '「我不想吵，只想自己先消化完再说。」',
      mult: { push: 1.25, pause: 1.1, new: 0.85 }
    },
    anxious: {
      name: '偏焦虑',
      desc: '对沉默最敏感，你不说清楚 TA 会往最坏处想。',
      think: '「你不说清楚，我就当你不在乎我了。」',
      mult: { push: 0.9, pause: 1.35, new: 1.1 }
    },
    secure: {
      name: '偏稳',
      desc: '能接住情绪，也能说出自己的需要。',
      think: '「先听你说完，再讲我怎么想。」',
      mult: { push: 0.7, pause: 0.7, new: 0.8 }
    }
  };

  var MAP = {
    chase: 'chase', chaseSoft: 'chase', coldWar: 'coldWar', appease: 'appease',
    repair: 'repair', repairSoft: 'repair', probe: 'probe', unknown: 'chase'
  };

  function keyFromName(name) {
    if (!name) return '';
    if (name.indexOf('追') !== -1 && name.indexOf('逃') !== -1) return 'chase';
    if (name.indexOf('冷战') !== -1) return 'coldWar';
    if (name.indexOf('讨好') !== -1) return 'appease';
    if (name.indexOf('修复') !== -1) return 'repair';
    if (name.indexOf('试探') !== -1) return 'probe';
    return '';
  }

  /* ---------------------------------------------------------------- 小工具 */

  function $(id) { return document.getElementById(id); }

  function setText(id, value) {
    var node = $(id);
    if (node) node.textContent = value;
  }

  function beep(name) {
    if (window.LoveSFX && window.LoveSFX.play) {
      try { window.LoveSFX.play(name || 'tap'); } catch (error) { /* 忽略 */ }
    }
  }

  function clamp(value, min, max) {
    return value < min ? min : (value > max ? max : value);
  }

  /* ---------------------------------------------------------------- 状态 */

  var state = {
    scriptKey: 'chase',
    taStyle: 'avoidant',
    beatIds: [],
    index: 0,
    me: 0,
    ta: 0,
    score: 0,
    pressure: 0,
    loosen: 0,
    path: [],
    picks: [],
    firstNewBeat: -1,
    done: false
  };

  var lastRunKey = 'theater:last-v1';

  function readLastRun() {
    try {
      var raw = localStorage.getItem(lastRunKey);
      return raw ? JSON.parse(raw) : null;
    } catch (error) { return null; }
  }

  function saveLastRun(run) {
    try { localStorage.setItem(lastRunKey, JSON.stringify(run)); } catch (error) { /* 忽略 */ }
  }

  function script() { return SCRIPTS[state.scriptKey]; }

  function beatById(id) { return script().beats[id]; }

  /* 根据前面的选择决定分支走向：压力更大走爆点，松动更多走转折 */
  function resolveBeatId(id) {
    if (id !== '@pick3') return id;
    if (state.pressure >= 2) return 'b3hard';
    if (state.loosen >= 2) return 'b3soft';
    return 'b3mid';
  }

  function flowAt(i) {
    var id = script().flow[i];
    return id ? resolveBeatId(id) : '';
  }

  /* 预先算出完整走位（含分支），供距离上下限与「老习惯」对照使用 */
  function simulate(rule) {
    var s = script();
    var st = { pressure: 0, loosen: 0, score: 0 };
    var me = s.start.me;
    var ta = s.start.ta;
    var pts = [{ me: me, ta: ta, label: '开场' }];
    var ids = [];
    for (var i = 0; i < s.flow.length; i++) {
      var id = i === 2 && s.flow[i].charAt(0) === '@'
        ? (st.pressure >= 2 ? 'b3hard' : (st.loosen >= 2 ? 'b3soft' : 'b3mid'))
        : s.flow[i];
      ids.push(id);
      var beat = s.beats[id];
      if (!beat) continue;
      var opt = pickOption(beat, rule, st);
      if (!opt) continue;
      me = clamp(me + opt.dMe, 10, 58);
      ta = clamp(ta + opt.dTa, 42, 90);
      st.score += opt.kind === 'new' ? 1 : -1;
      if (opt.kind === 'new') st.loosen++;
      else st.pressure += (opt.kind === 'push' ? 1 : 0.5);
      pts.push({ me: me, ta: ta, label: '第 ' + (i + 1) + ' 幕' });
    }
    return { points: pts, score: st.score, ids: ids };
  }

  function pickOption(beat, rule, st) {
    var opts = beat.options;
    if (rule === 'habit') {
      for (var i = 0; i < opts.length; i++) {
        if (opts[i].kind === 'push') return opts[i];
      }
      for (var j = 0; j < opts.length; j++) {
        if (opts[j].kind === 'pause') return opts[j];
      }
      return opts[0];
    }
    if (rule === 'best') {
      for (var k = 0; k < opts.length; k++) {
        if (opts[k].kind === 'new') return opts[k];
      }
      return opts[0];
    }
    return opts[0];
  }

  /* ---------------------------------------------------------------- 舞台渲染 */

  var FIGURE = '<svg class="fig-svg" viewBox="0 0 120 164" aria-hidden="true" focusable="false">' +
    '<ellipse class="fig-shadow" cx="60" cy="156" rx="27" ry="5"></ellipse>' +
    '<g class="fig-body">' +
    '<path class="fig-suit" d="M60 74c-15 0-25 9-27 24l-4 46h62l-4-46c-2-15-12-24-27-24z"></path>' +
    '<rect class="fig-arm fig-arm-l" x="22" y="84" width="11" height="38" rx="5.5"></rect>' +
    '<rect class="fig-arm fig-arm-r" x="87" y="84" width="11" height="38" rx="5.5"></rect>' +
    '<circle class="fig-head" cx="60" cy="46" r="25"></circle>' +
    '<path class="fig-hair" d="M60 19c-15 0-26 11-26 26 0 4 1 7 2 10-1-11 5-17 12-18 3 5 9 7 16 7 5 0 9-3 11-7 6 2 9 8 8 18 1-3 3-6 3-10 0-15-11-26-26-26z"></path>' +
    '<g class="fig-face">' +
    '<ellipse class="fig-eye" cx="51" cy="48" rx="2.6" ry="3.4"></ellipse>' +
    '<ellipse class="fig-eye" cx="69" cy="48" rx="2.6" ry="3.4"></ellipse>' +
    '<path class="fig-mouth" d="M55 58c3 3 7 3 10 0" ></path>' +
    '<ellipse class="fig-blush fig-blush-l" cx="45" cy="55" rx="4.5" ry="2.6"></ellipse>' +
    '<ellipse class="fig-blush fig-blush-r" cx="75" cy="55" rx="4.5" ry="2.6"></ellipse>' +
    '</g>' +
    '<path class="fig-scarf" d="M45 72c5 5 25 5 30 0l3 6c-9 6-27 6-36 0z"></path>' +
    '</g></svg>';

  function mountFigures() {
    var me = $('fig-me');
    var ta = $('fig-ta');
    if (me && !me.querySelector('.fig-svg')) me.insertAdjacentHTML('afterbegin', FIGURE);
    if (ta && !ta.querySelector('.fig-svg')) ta.insertAdjacentHTML('afterbegin', FIGURE);
  }

  function place() {
    var me = $('fig-me');
    var ta = $('fig-ta');
    if (me) me.style.left = state.me + '%';
    if (ta) ta.style.left = state.ta + '%';
    var gap = $('gap-value');
    if (gap) gap.textContent = String(Math.round(state.ta - state.me));
  }

  function setPose(el, pose) {
    if (!el) return;
    el.classList.remove('pose-lean', 'pose-open', 'pose-cross', 'pose-turn');
    el.classList.add('pose-' + (pose || 'open'));
  }

  function sayText(el, text) {
    if (!el) return;
    el.textContent = text;
    var holder = el.closest('.fig');
    if (holder) {
      holder.classList.remove('talking');
      /* 重新触发一次入场动画 */
      void holder.offsetWidth;
      holder.classList.add('talking');
    }
  }

  /* ---------------------------------------------------------------- 走位图 */

  var TRACE_W = 100;
  var TRACE_H = 46;

  function xAt(i, total) {
    if (total <= 1) return TRACE_W / 2;
    return 6 + i * ((TRACE_W - 12) / (total - 1));
  }

  function yAt(pos) {
    return 8 + (pos / 100) * 30;
  }

  function pointsToPath(points, total) {
    var n = total || points.length;
    var d = '';
    for (var i = 0; i < points.length; i++) {
      d += (i ? ' L' : 'M') + xAt(i, n).toFixed(2) + ' ' + yAt(points[i].me).toFixed(2);
    }
    return d;
  }

  function pointsToPathTa(points, total) {
    var n = total || points.length;
    var d = '';
    for (var i = 0; i < points.length; i++) {
      d += (i ? ' L' : 'M') + xAt(i, n).toFixed(2) + ' ' + yAt(points[i].ta).toFixed(2);
    }
    return d;
  }

  function bandPath(points, total) {
    if (points.length < 2) return '';
    var n = total || points.length;
    var up = pointsToPath(points, n);
    var down = '';
    for (var i = points.length - 1; i >= 0; i--) {
      down += ' L' + xAt(i, n).toFixed(2) + ' ' + yAt(points[i].ta).toFixed(2);
    }
    return up + down + ' Z';
  }

  function renderTrace() {
    var svg = $('trace');
    if (!svg) return;
    var total = script().flow.length + 1;
    var habit = cachedHabit;
    var last = readLastRun();
    var out = '';

    out += '<line class="trace-axis" x1="0" y1="' + (TRACE_H - 7) + '" x2="' + TRACE_W + '" y2="' + (TRACE_H - 7) + '"></line>';
    for (var g = 0; g < total; g++) {
      out += '<line class="trace-grid" x1="' + xAt(g, total).toFixed(2) + '" y1="5" x2="' + xAt(g, total).toFixed(2) + '" y2="' + (TRACE_H - 7) + '"></line>';
    }

    if (showHabit && habit && habit.points.length > 1) {
      out += '<path class="trace-habit-band" d="' + bandPath(habit.points, total) + '"></path>';
      out += '<path class="trace-habit" d="' + pointsToPath(habit.points, total) + '"></path>';
      out += '<path class="trace-habit" d="' + pointsToPathTa(habit.points, total) + '"></path>';
    }

    if (last && showLast && last.script === state.scriptKey && last.points && last.points.length > 1) {
      out += '<path class="trace-last" d="' + pointsToPath(last.points, total) + '"></path>';
      out += '<path class="trace-last" d="' + pointsToPathTa(last.points, total) + '"></path>';
    }

    if (state.path.length > 1) {
      out += '<path class="trace-band" d="' + bandPath(state.path, total) + '"></path>';
      out += '<path class="trace-line trace-line-me" d="' + pointsToPath(state.path, total) + '"></path>';
      out += '<path class="trace-line trace-line-ta" d="' + pointsToPathTa(state.path, total) + '"></path>';
    }
    for (var i = 0; i < state.path.length; i++) {
      var x = xAt(i, total);
      out += '<circle class="trace-dot trace-dot-me" cx="' + x.toFixed(2) + '" cy="' + yAt(state.path[i].me).toFixed(2) + '" r="1.9"></circle>';
      out += '<circle class="trace-dot trace-dot-ta" cx="' + x.toFixed(2) + '" cy="' + yAt(state.path[i].ta).toFixed(2) + '" r="1.9"></circle>';
    }

    svg.setAttribute('viewBox', '0 0 ' + TRACE_W + ' ' + TRACE_H);
    svg.innerHTML = out;

    var labels = $('trace-acts');
    if (labels) {
      var names = ['开场'];
      for (var n = 0; n < script().flow.length; n++) names.push('第 ' + (n + 1) + ' 幕');
      labels.innerHTML = '';
      names.forEach(function (name) {
        var span = document.createElement('span');
        span.textContent = name;
        labels.appendChild(span);
      });
    }
    setText('trace-distance', describeGap(state.path));
  }

  function describeGap(points) {
    if (points.length < 2) return '还没有走位，先做一次选择。';
    var first = points[0].ta - points[0].me;
    var last = points[points.length - 1].ta - points[points.length - 1].me;
    var diff = Math.round(last - first);
    if (diff <= -6) return '距离比开场近了 ' + Math.abs(diff) + ' 格——线在收拢。';
    if (diff >= 6) return '距离比开场远了 ' + diff + ' 格——线在张开。';
    return '距离和开场差不多（' + (diff >= 0 ? '+' : '') + diff + ' 格）。';
  }

  /* ---------------------------------------------------------------- 选项渲染 */

  var showHabit = false;
  var showLast = true;
  var cachedHabit = null;

  function kindLabel(kind) {
    if (kind === 'new') return '新做法';
    if (kind === 'push') return '往前追';
    return '往后退';
  }

  function renderBeat() {
    var id = state.beatIds[state.index];
    var beat = beatById(id);
    if (!beat) return;
    setText('act-title', beat.title);
    setText('act-line', beat.line);

    var box = $('options');
    if (!box) return;
    box.innerHTML = '';
    box.setAttribute('aria-label', beat.title + '：选择你接下来做的动作');
    beat.options.forEach(function (opt, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'act-option kind-' + opt.kind;
      btn.setAttribute('data-index', String(i));
      var key = document.createElement('kbd');
      key.className = 'opt-key';
      key.textContent = String(i + 1);
      var label = document.createElement('span');
      label.className = 'opt-label';
      label.textContent = opt.label;
      var tag = document.createElement('span');
      tag.className = 'opt-tag';
      tag.textContent = kindLabel(opt.kind);
      btn.appendChild(key);
      btn.appendChild(label);
      btn.appendChild(tag);
      btn.addEventListener('click', function () { choose(i); });
      box.appendChild(btn);
    });

    var dots = $('dots');
    if (dots) {
      dots.innerHTML = '';
      state.beatIds.forEach(function (bid, i) {
        var dot = document.createElement('span');
        dot.className = 'dot' + (i < state.index ? ' is-done' : (i === state.index ? ' is-now' : ''));
        dot.textContent = String(i + 1);
        if (i === state.index) dot.setAttribute('aria-current', 'step');
        var b = beatById(bid);
        dot.title = b ? b.title : '';
        dots.appendChild(dot);
      });
    }
  }

  function modTa(opt) {
    var mult = TA_STYLES[state.taStyle].mult[opt.kind] || 1;
    return Math.round(opt.dTa * mult);
  }

  function choose(i) {
    if (state.done) return;
    var beat = beatById(state.beatIds[state.index]);
    var opt = beat.options[i];
    if (!opt) return;

    var meEl = $('fig-me');
    var taEl = $('fig-ta');

    state.me = clamp(state.me + opt.dMe, 10, 58);
    state.ta = clamp(state.ta + modTa(opt), 42, 90);
    state.score += opt.kind === 'new' ? 1 : -1;
    if (opt.kind === 'new') {
      state.loosen++;
      if (state.firstNewBeat < 0) state.firstNewBeat = state.index;
    } else {
      state.pressure += (opt.kind === 'push' ? 1 : 0.5);
    }
    state.picks.push({ beat: state.index, label: opt.label, kind: opt.kind, say: opt.say });
    state.path.push({ me: state.me, ta: state.ta, label: '' });

    setPose(meEl, opt.kind === 'new' ? 'open' : (opt.kind === 'push' ? 'lean' : 'cross'));
    setPose(taEl, opt.taPose);
    sayText($('bubble-me'), opt.say);
    sayText($('bubble-ta'), opt.ta);
    place();
    renderTrace();
    beep('tap');

    setText('act-note', opt.note);
    var note = $('act-note');
    if (note) {
      note.classList.remove('is-flash');
      void note.offsetWidth;
      note.classList.add('is-flash');
    }
    var verdict = $('verdict-line');
    if (verdict) {
      verdict.textContent = (opt.kind === 'new' ? '这一步，距离缩短了。' : '这一步，你们更远了。') +
        ' 当前间隔 ' + Math.round(state.ta - state.me) + ' 格。';
      verdict.className = 'verdict-line kind-' + opt.kind;
    }

    if (state.index >= state.beatIds.length - 1) {
      finish();
      return;
    }
    state.index++;
    /* 下一幕的标题可能落在分支上，需要按当前压力/松动重建走位 */
    ensureBeatIds();
    renderBeat();
    var act = $('act-scene');
    if (act) {
      act.classList.remove('is-in');
      void act.offsetWidth;
      act.classList.add('is-in');
    }
  }

  function ensureBeatIds() {
    var ids = [];
    var s = script();
    for (var i = 0; i < s.flow.length; i++) {
      var id = s.flow[i];
      if (id.charAt(0) === '@') {
        id = state.pressure >= 2 ? 'b3hard' : (state.loosen >= 2 ? 'b3soft' : 'b3mid');
      }
      ids.push(id);
    }
    state.beatIds = ids;
  }

  /* ---------------------------------------------------------------- 结局 */

  function bandFor(score) {
    var ratio = score / script().flow.length;
    if (ratio >= 0.6) return 'snap';
    if (ratio >= 0.25) return 'loosen';
    if (ratio >= -0.05) return 'hold';
    return 'replay';
  }

  function finish() {
    state.done = true;
    var band = bandFor(state.score);
    var ending = script().endings[band];
    var box = $('result');
    if (!box) return;
    box.hidden = false;
    box.setAttribute('data-band', band);
    setText('result-title', ending.title);
    setText('result-text', ending.text);
    setText('result-tip', '明天可以做的一件小事：' + ending.tip);

    var startGap = script().start.ta - script().start.me;
    var endGap = Math.round(state.ta - state.me);
    var stats = $('result-stats');
    if (stats) {
      stats.innerHTML = '';
      var items = [
        { k: '开场间隔', v: startGap + ' 格' },
        { k: '现在间隔', v: endGap + ' 格' },
        { k: '变化', v: (endGap - startGap >= 0 ? '+' : '') + (endGap - startGap) + ' 格' },
        { k: '新做法', v: state.loosen + ' / ' + script().flow.length + ' 步' }
      ];
      items.forEach(function (item) {
        var cell = document.createElement('div');
        cell.className = 'rstat';
        var b = document.createElement('b');
        b.textContent = item.v;
        var s = document.createElement('span');
        s.textContent = item.k;
        cell.appendChild(b);
        cell.appendChild(s);
        stats.appendChild(cell);
      });
    }

    var change = $('result-change');
    if (change) {
      if (state.firstNewBeat >= 0) {
        var pick = state.picks.filter(function (p) { return p.beat === state.firstNewBeat; })[0];
        var beat = beatById(state.beatIds[state.firstNewBeat]);
        var old = pickOption(beat, 'habit');
        change.textContent = '你在「' + (beat ? beat.title : '') + '」把「' +
          (old ? old.label : '') + '」换成了「' + pick.label + '」——就是这一步，两条线开始分叉。';
      } else {
        change.textContent = '这一场你一次都没有换做法。换一幕试试，走位会立刻不一样。';
      }
    }

    var stage = $('stage');
    if (stage) {
      stage.classList.remove('is-snap', 'is-replay');
      if (band === 'snap') stage.classList.add('is-snap');
      if (band === 'replay') stage.classList.add('is-replay');
    }
    setLoopBadge(band);
    saveLastRun({ script: state.scriptKey, points: state.path, band: band, at: Date.now() });
    renderTrace();
    if (box.scrollIntoView) box.scrollIntoView({ block: 'nearest' });
    var focusTarget = $('result-title');
    if (focusTarget) {
      focusTarget.setAttribute('tabindex', '-1');
      focusTarget.focus();
    }
  }

  function setLoopBadge(band) {
    var badge = $('loop-badge');
    if (!badge) return;
    var names = {
      snap: '循环断开了',
      loosen: '循环松了一道缝',
      hold: '循环暂停中',
      replay: '循环完整重演'
    };
    badge.textContent = names[band] || script().name;
    badge.setAttribute('data-band', band || 'live');
  }

  /* ---------------------------------------------------------------- 复位 */

  function reset(keepSource) {
    var s = script();
    state.beatIds = [];
    state.index = 0;
    state.me = s.start.me;
    state.ta = s.start.ta;
    state.score = 0;
    state.pressure = 0;
    state.loosen = 0;
    state.path = [{ me: s.start.me, ta: s.start.ta, label: '开场' }];
    state.picks = [];
    state.firstNewBeat = -1;
    state.done = false;
    ensureBeatIds();
    cachedHabit = simulate('habit');
    var box = $('result');
    if (box) { box.hidden = true; box.removeAttribute('data-band'); }
    var stage = $('stage');
    if (stage) stage.classList.remove('is-snap', 'is-replay');
    var note = $('act-note');
    if (note) note.textContent = s.setup;
    var verdict = $('verdict-line');
    if (verdict) { verdict.textContent = ''; verdict.className = 'verdict-line'; }
    sayText($('bubble-me'), '');
    sayText($('bubble-ta'), '');
    setPose($('fig-me'), 'lean');
    setPose($('fig-ta'), 'turn');
    place();
    setLoopBadge('');
    var badge = $('loop-badge');
    if (badge && !state.done) badge.textContent = s.name;
    renderTrace();
    renderBeat();
    if (!keepSource) renderSource();
  }

  /* ---------------------------------------------------------------- 数据来源 */

  var sourceNote = { persona: '', loop: '', demo: true };

  function detectSource() {
    var pattern = null;
    var personality = null;
    try {
      /* 剧场剧本写的是恋爱里的追—逃，所以只取「恋人」那一格；家人/挚友画像不参与 */
      pattern = (window.LoveStore.getPatternByContext && window.LoveStore.getPatternByContext('lover')) ||
        (window.LoveStore.getPattern ? window.LoveStore.getPattern() : null);
      personality = (window.LoveStore.getPersonalityByContext && window.LoveStore.getPersonalityByContext('lover')) ||
        (window.LoveStore.getPersonality ? window.LoveStore.getPersonality() : null);
      if (pattern && pattern.context && pattern.context !== 'lover') pattern = null;
      if (personality && personality.context && personality.context !== 'lover') personality = null;
    } catch (error) { /* 忽略 */ }

    sourceNote.persona = personality && personality.personaName ? personality.personaName : '';
    var forced = '';
    var forcedTa = '';
    try {
      var params = new URLSearchParams(window.location.search);
      forced = MAP[params.get('loop')] || '';
      forcedTa = TA_STYLES[params.get('ta')] ? params.get('ta') : '';
    } catch (error) { /* 忽略 */ }
    if (forcedTa) state.taStyle = forcedTa;
    var rawKey = pattern && pattern.loopKey ? pattern.loopKey : (pattern ? keyFromName(pattern.loopName) : '');
    var mapped = rawKey ? MAP[rawKey] : '';
    if (forced) {
      sourceNote.loop = SCRIPTS[forced].name;
      sourceNote.demo = !mapped;
      sourceNote.fromLink = !!mapped && forced !== mapped;
      state.scriptKey = forced;
    } else if (mapped) {
      sourceNote.loop = (pattern.loopName || SCRIPTS[mapped].name);
      sourceNote.demo = false;
      sourceNote.fromLink = false;
      state.scriptKey = mapped;
    } else {
      sourceNote.loop = '';
      sourceNote.demo = true;
      sourceNote.fromLink = false;
      state.scriptKey = 'chase';
    }
  }

  function renderSource() {
    var node = $('src-note');
    if (!node) return;
    node.innerHTML = '';
    if (sourceNote.demo) {
      var p = document.createElement('p');
      p.className = 'src-demo';
      p.textContent = '这一场用的是示例剧本。做完规律分析或人格测试，剧场会自动换成你那条循环的剧本。';
      node.appendChild(p);
      return;
    }
    var row = document.createElement('p');
    row.className = 'src-real';
    var strong = document.createElement('strong');
    strong.textContent = sourceNote.loop;
    row.appendChild(document.createTextNode(sourceNote.fromLink ? '你在报告里点开的那一幕 ' : '本场剧本来自你的规律分析 '));
    row.appendChild(strong);
    if (sourceNote.persona) {
      row.appendChild(document.createTextNode(' · 你的画像：' + sourceNote.persona));
    }
    node.appendChild(row);
    var hint = document.createElement('p');
    hint.className = 'src-hint';
    hint.textContent = '剧场里所有台词都是产品写的示例，不会读取、也不会显示你填写过的任何片段内容。';
    node.appendChild(hint);
  }

  function renderChips() {
    var box = $('script-chips');
    if (!box) return;
    box.innerHTML = '';
    ['chase', 'coldWar', 'appease', 'repair', 'probe'].forEach(function (key) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip' + (key === state.scriptKey ? ' is-on' : '');
      btn.textContent = SCRIPTS[key].name;
      btn.setAttribute('aria-pressed', key === state.scriptKey ? 'true' : 'false');
      btn.addEventListener('click', function () {
        state.scriptKey = key;
        renderChips();
        renderTaChips();
        reset(true);
        var act = $('act-scene');
        if (act) {
          act.classList.remove('is-in');
          void act.offsetWidth;
          act.classList.add('is-in');
        }
      });
      box.appendChild(btn);
    });
  }

  function renderTaChips() {
    var box = $('ta-chips');
    if (!box) return;
    box.innerHTML = '';
    Object.keys(TA_STYLES).forEach(function (key) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip chip-sm' + (key === state.taStyle ? ' is-on' : '');
      btn.textContent = TA_STYLES[key].name;
      btn.setAttribute('aria-pressed', key === state.taStyle ? 'true' : 'false');
      btn.title = TA_STYLES[key].desc;
      btn.addEventListener('click', function () {
        state.taStyle = key;
        renderTaChips();
        renderThink();
        toastShort('TA 的基调换成了「' + TA_STYLES[key].name + '」，正在演的这一幕会重新摆位。');
        reset(true);
      });
      box.appendChild(btn);
    });
    renderThink();
  }

  function renderThink() {
    var node = $('ta-think');
    if (node) node.textContent = TA_STYLES[state.taStyle].think;
    var desc = $('ta-desc');
    if (desc) desc.textContent = TA_STYLES[state.taStyle].desc;
  }

  function toastShort(message) {
    if (window.toast) window.toast(message);
  }

  /* ---------------------------------------------------------------- 分享文案（只含产品定义标签） */

  function buildShareText() {
    var s = script();
    var lines = ['【关系棱镜 · 循环剧场】'];
    lines.push('循环：' + s.name);
    lines.push('TA 的基调：' + TA_STYLES[state.taStyle].name);
    if (sourceNote.persona) lines.push('我的画像：' + sourceNote.persona);
    var startGap = s.start.ta - s.start.me;
    var endGap = Math.round(state.ta - state.me);
    if (state.done) {
      lines.push('这一场的间隔变化：' + startGap + ' → ' + endGap + ' 格');
      lines.push('新做法步数：' + state.loosen + ' / ' + s.flow.length);
    } else {
      lines.push('我把同一幕换了三次做法，走位完全不同。');
    }
    lines.push('先看清自己，再看懂关系。');
    lines.push('—— 关系棱镜 · 2026 Qoder 高校创造力大赛 · LifeHack');
    var pageUrl = window.location.origin && window.location.origin.indexOf('http') === 0
      ? window.location.origin + '/theater.html'
      : 'https://relationship-prism-lc1fbaicwy9.qoder.zone/theater.html';
    lines.push(pageUrl);
    return lines.join('\n');
  }

  /* ---------------------------------------------------------------- 绑定 */

  function bind() {
    var restart = $('btn-restart');
    if (restart) restart.addEventListener('click', function () { reset(true); toastShort('已复位，再来一次。'); });

    var copy = $('btn-copy');
    if (copy) copy.addEventListener('click', function () {
      if (window.copyText) window.copyText(buildShareText(), '已复制剧场走位卡（只有标签，没有你的填写内容）');
    });

    var habit = $('btn-habit');
    if (habit) habit.addEventListener('click', function () {
      showHabit = !showHabit;
      habit.setAttribute('aria-pressed', showHabit ? 'true' : 'false');
      habit.textContent = showHabit ? '隐藏老习惯走位' : '看看老习惯会走到哪';
      renderTrace();
      if (showHabit && cachedHabit) {
        var g0 = cachedHabit.points[0];
        var g1 = cachedHabit.points[cachedHabit.points.length - 1];
        toastShort('灰色虚线 = 每步都按惯性走，最后间隔 ' + Math.round(g1.ta - g1.me) + ' 格。');
      }
    });

    var last = $('btn-last');
    if (last) last.addEventListener('click', function () {
      showLast = !showLast;
      last.setAttribute('aria-pressed', showLast ? 'true' : 'false');
      last.textContent = showLast ? '隐藏上一次' : '显示上一次';
      renderTrace();
    });

    document.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      var num = parseInt(e.key, 10);
      if (num >= 1 && num <= 4) {
        var btns = $('options') ? $('options').querySelectorAll('button') : [];
        if (btns[num - 1]) { e.preventDefault(); btns[num - 1].click(); }
      } else if (e.key === 'r' || e.key === 'R') {
        if (!$('stage')) return;
        e.preventDefault();
        reset(true);
        toastShort('已复位，再来一次。');
      }
    });
  }

  /* ---------------------------------------------------------------- 启动 */

  function init() {
    if (!$('stage')) return;
    detectSource();
    mountFigures();
    renderChips();
    renderTaChips();
    bind();
    reset(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
