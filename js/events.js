// 生涯随机事件库（28+ 分支事件）与比赛突发事件模板、赛后体育媒体标题生成

export const CAREER_EVENTS = [
  // ============ 家庭出身专属事件 ============
  {
    id: 'rich_kid_doubts',
    minAge: 15, maxAge: 23, weight: 20, once: true,
    condition: (s) => s.player.familyId === 'tycoon',
    tag: '出身风波',
    title: '媒体冷嘲：“富二代赞助进的梯队？”',
    desc: () => `一篇流量报道把你写成“砸钱抢首发的关系户”，球迷评论区吵翻了天，队友看你的眼神也变得微妙……`,
    choices: [
      {
        text: '沉默苦练，用场上数据狠狠打脸',
        sub: '自律 +10，经验 +14000，大心脏 +2',
        effect: { xp: 14000, stats: { bigGames: 2, composure: 1 }, personality: { discipline: 10, clutch: 6 }, fame: 8, morale: 10 },
        result: '你拒绝了所有公关洗白，接下来一个月加练到全场最晚。教练公开盛赞：“他比谁都配得上这件球衣！”',
      },
      {
        text: '自掏腰包捐建俱乐部社区草坪',
        sub: '花 12万，口碑彻底反转 + 名气/粉丝暴涨',
        effect: { cash: -120000, fame: 18, followers: 26000, personality: { commercial: 6, teamwork: 8 }, morale: 12 },
        result: '“有钱还愿意为足球花钱、踢得又拼！”全城媒体连夜改口叫你“少爷战士”。',
      },
    ],
  },
  {
    id: 'football_dynasty_book',
    minAge: 15, maxAge: 24, weight: 20, once: true,
    condition: (s) => s.player.familyId === 'dynasty',
    tag: '世家传承',
    title: '父亲递来泛黄的球员战术笔记',
    desc: () => `休假回家，父亲从箱底拿出他二十年前在职业联赛记录的跑位图和训练秘籍：“这几页，够你少走三年弯路。”`,
    choices: [
      {
        text: '通宵吃透笔记，转化比赛绝技',
        sub: '核心潜力 +2 + 技能点 +1 + 执教声望↑',
        effect: { potential: 2, skillPts: 1, xp: 8000, coachBonus: 12, personality: { discipline: 6, loyalty: 6 } },
        result: '你仿佛跨时空和巅峰期的父亲并肩作战！视野与阅读比赛的能力突飞猛进。',
      },
      {
        text: '请父亲联系昔日老队友推荐球探',
        sub: '球探热度 +22 + 经验 +6000',
        effect: { scoutHeat: 22, xp: 6000, fame: 6, personality: { ambition: 6 } },
        result: '父亲打了个电话，下周就有两家高一级联赛的球探要飞过来看你踢球！',
      },
    ],
  },
  {
    id: 'poor_boots_gift',
    minAge: 15, maxAge: 20, weight: 22, once: true,
    condition: (s) => s.player.familyId === 'humble' || s.player.familyId === 'single_parent' || s.player.familyId === 'working',
    tag: '寒门温情',
    title: '战靴鞋底开胶，你偷偷用胶带缠了三圈',
    desc: () => `训练中一记变向急停，旧球鞋彻底张开了口。你正准备光脚去场边找胶带，却发现储物柜里多了一双崭新的战靴……`,
    choices: [
      {
        text: '查出是队友凑钱送的，请全队喝汽水铭记',
        sub: '团队/忠诚暴涨 + 士气拉满 + 经验 +10000',
        effect: { xp: 10000, morale: 16, personality: { teamwork: 10, loyalty: 10 }, stats: { dribbling: 1, agility: 1 } },
        result: '更衣室瞬间暖爆！你发誓一定要踢出名堂回报这帮兄弟和家里人。',
      },
      {
        text: '咬牙在心里立誓：以后要拿球鞋代言！',
        sub: '潜力 +1 + 大心脏 +2 + 商业感↑',
        effect: { potential: 1, stats: { bigGames: 2 }, personality: { ambition: 10, clutch: 6, commercial: 4 }, xp: 9000 },
        result: '这份倔强让你在训练赛里疯狂冲刺连进两球，场边助教默默多看了你两眼。',
      },
    ],
  },
  {
    id: 'buy_parents_home',
    minAge: 18, maxAge: 32, weight: 18, once: true,
    condition: (s) => s.player.familyId !== 'tycoon' && s.player.cash >= 220000,
    tag: '衣锦还乡',
    title: '存够第一桶金，给爸妈买套新房？',
    desc: () => `看着银行卡里的余额，你想起家里那间漏风的老房子和父母鬓角的白发……`,
    choices: [
      {
        text: '立刻全款买下带阳台的新房子！',
        sub: '花 18万，士气拉满 + 粉丝/名气暴涨 + 忠诚 +12',
        effect: { cash: -180000, morale: 22, fame: 14, followers: 28000, personality: { loyalty: 12, discipline: 4 }, stats: { composure: 1 } },
        result: '父母接过钥匙时激动得说不出话，这段暖心故事被媒体报道后，无数路人被你圈粉！',
      },
      {
        text: '先给爸妈一笔安家费，其余投入理财',
        sub: '花 5万，兼顾孝心与资产规划',
        effect: { cash: -50000, morale: 12, personality: { loyalty: 6, commercial: 6 }, fame: 4 },
        result: '家里减轻了负担，你也保留了充足的理财与升级训练师的资金。',
      },
    ],
  },

  // ============ 青训期（15–18岁） ============
  {
    id: 'midnight_legend',
    minAge: 15, maxAge: 21, weight: 12, once: true,
    tag: '奇遇 · 突破',
    title: '深夜球场的神秘白发老头',
    desc: (s) => `你在${s.club.name}加练到晚上十点，场边却站着一位戴鸭舌帽的退役名宿。他默默看了你二十分钟，招手叫你过去……`,
    choices: [
      {
        text: '虚心请教射门/停球细节',
        sub: '大幅获得经验 + 潜力上限提升 + 技能点',
        effect: { xp: 16000, potential: 3, skillPts: 1, personality: { discipline: 6, teamwork: 3 }, morale: 8 },
        result: '老头指出了你支撑脚的细微偏差，点拨你领悟了新的发力诀窍！潜力上限 +3，技能点 +1！',
      },
      {
        text: '邀请他来场 1v1 较量',
        sub: '高额盘带/大心脏成长 + 粉丝小幅增长',
        effect: { stats: { dribbling: 2, bigGames: 2 }, personality: { ambition: 6, clutch: 5 }, fame: 4, followers: 1800, xp: 8000 },
        result: '虽然被他老辣的假动作晃了两回，但他大笑着夸你有杀手气质！视频被路人拍上网小火了一把。',
      },
      {
        text: '礼貌道谢后按时回去休息',
        sub: '稳健抗伤 + 体能 + 自律',
        effect: { stats: { injuryRes: 2, stamina: 1 }, personality: { discipline: 5 }, morale: 4, xp: 6000 },
        result: '充足的睡眠让你第二天训练状态爆棚，教练表扬了你的职业作息。',
      },
    ],
  },
  {
    id: 'academy_bully',
    minAge: 15, maxAge: 18, weight: 11, once: true,
    tag: '更衣室风波',
    title: '队霸老资格的“下马威”',
    desc: (s) => `梯队里的主力学长把训练背心扔给你，阴阳怪气地说：“新人就该多捡球，别抢我的首发。”`,
    choices: [
      {
        text: '训练赛里用表现正面打脸',
        sub: '涨野心/大心脏，士气大涨（可能小幅降低团队）',
        effect: { xp: 9000, stats: { composure: 2, bigGames: 1 }, personality: { ambition: 7, clutch: 5, teamwork: -2 }, morale: 10 },
        result: '你在对抗赛里连过他两次破门，场边助教连连点头，从此没人敢小瞧你。',
      },
      {
        text: '笑着接过背心，靠情商化解',
        sub: '团队 +8，教练好感上升',
        effect: { stats: { teamwork: 2 }, personality: { teamwork: 8, loyalty: 4 }, morale: 5, xp: 7500 },
        result: '几周后他主动请你喝冰饮并教你如何适应主帅要求，你在更衣室彻底站稳脚跟。',
      },
      {
        text: '向主帅直接反映情况',
        sub: '获得公平机会，但可能引发小摩擦',
        effect: { xp: 6000, personality: { discipline: 4, teamwork: -4 }, morale: -2, scoutHeat: 4 },
        result: '主帅整顿了队内纪律，但少数老队员看你的眼神多了几分疏离。',
      },
    ],
  },
  {
    id: 'first_team_call',
    minAge: 16, maxAge: 19, weight: 14, once: false,
    tag: '晋升契机',
    title: '一线队主帅临时抽调跟训！',
    desc: (s) => `一线队有多人感冒缺席，主帅指着名单点到了你的名字：“明天上午九点，去一号场地跟大哥哥们练！”`,
    choices: [
      {
        text: '拼命冲刺抢断，全力展现饥饿感',
        sub: '经验暴涨 + 球探热度↑ + 轻微受伤风险',
        effect: { xp: 14000, scoutHeat: 12, fame: 5, followers: 2500, morale: 10, injuryRisk: 0.14 },
        result: '你在对抗中敢拼敢做，一线队队长拍着你的肩膀说：“这小子以后绝对行！”',
      },
      {
        text: '稳健传接，严格执行战术纪律',
        sub: '稳涨短传/决断/团队',
        effect: { xp: 10500, stats: { shortPass: 1, decisions: 1, teamwork: 1 }, personality: { discipline: 5, teamwork: 4 }, scoutHeat: 7 },
        result: '你几乎没有失误，主帅在笔记上给你的名字画了个星号。',
      },
    ],
  },
  {
    id: 'study_vs_train',
    minAge: 15, maxAge: 18, weight: 9, once: true,
    tag: '成长抉择',
    title: '文化课考试 vs 额外技术特训',
    desc: () => `下周既是重要文化考试，也是青训营名额有限的外教小班特训，两者时间撞车了。`,
    choices: [
      {
        text: '全身心投入外教特训',
        sub: '属性经验 +12000，野心↑',
        effect: { xp: 12000, potential: 1, personality: { ambition: 6, discipline: 2 } },
        result: '外教手把手纠正了你的无球跑位，球场灵性明显提升！',
      },
      {
        text: '兼顾学业并考出好成绩',
        sub: '精神属性提升 + 语言能力增强（商业/决断↑）',
        effect: { stats: { decisions: 2, vision: 1 }, personality: { discipline: 6, commercial: 4 }, cash: 8000, morale: 5 },
        result: '高情商与外语天赋让你赢得了奖学金，以后留洋沟通毫无障碍！',
      },
    ],
  },
  {
    id: 'shady_agent',
    minAge: 16, maxAge: 23, weight: 10, once: false,
    tag: '商业与诱惑',
    title: '油头经纪人递来厚厚名片',
    desc: () => `一位西装革履的经纪人在基地外截住你：“签约我，我保证给你谈签字费，还能帮你安排网红联动涨粉！”`,
    choices: [
      {
        text: '签下他，先赚快钱与流量',
        sub: '现金大涨 + 粉丝暴涨，但可能影响自律与口碑',
        effect: { cash: 45000, followers: 8500, fame: 8, personality: { commercial: 9, discipline: -4, loyalty: -3 } },
        result: '你的社交媒体突然涌入大批粉丝，银行卡也鼓了一圈，但教练提醒你别忘了足球本质。',
      },
      {
        text: '拒绝画大饼，专注踢球',
        sub: '自律 +7，士气与潜力↑',
        effect: { personality: { discipline: 7, loyalty: 4 }, xp: 9000, potential: 1, morale: 6 },
        result: '俱乐部高层赞赏你的定力，承诺会在下赛季给你更多出场机会。',
      },
    ],
  },
  {
    id: 'homesick',
    minAge: 15, maxAge: 20, weight: 9, once: false,
    tag: '心态考验',
    title: '异国雨夜，想家了',
    desc: () => `连续一周的冷雨和语言隔阂让你心情跌到谷底，训练场上也频频出现低级失误。`,
    choices: [
      {
        text: '和家人长视频，倾诉后重新出发',
        sub: '士气大幅恢复 + 抗压提升',
        effect: { morale: 16, stats: { composure: 1 }, personality: { loyalty: 4, clutch: 3 } },
        result: '听到家里人的叮嘱，你眼眶微红却充满力量，第二天训练直接拿下队内测试第一。',
      },
      {
        text: '把思乡化作汗水，狂练任意球',
        sub: '经验 + 任意球 +2，士气略降',
        effect: { xp: 9500, stats: { freeKick: 2 }, morale: -4, personality: { discipline: 6 } },
        result: '脚背磨破了一层皮，但你的电梯球弧线越来越妖异！',
      },
    ],
  },

  // ============ 上升期 / 巅峰期（18–32岁） ============
  {
    id: 'scout_watching',
    minAge: 17, maxAge: 26, weight: 14, once: false,
    tag: '球探降临',
    title: '看台 VIP 席出现豪门首席球探',
    desc: () => `赛前热身时你听到消息：几家高一级联赛的球探正举着平板盯着你记录数据！`,
    choices: [
      {
        text: '放手一搏，主动要求多要球权',
        sub: '球探热度大幅上升 + 大心脏成长',
        effect: { scoutHeat: 18, stats: { bigGames: 1 }, fame: 6, followers: 4000, xp: 8000, personality: { ambition: 6, clutch: 4 } },
        result: '你在场上极具侵略性，球探合上笔记本时露出了满意的微笑！',
      },
      {
        text: '用团队串联展现高球商',
        sub: '团队 + 视野 + 稳定涨热度',
        effect: { scoutHeat: 12, stats: { vision: 1, teamwork: 1 }, xp: 9500, personality: { teamwork: 5 } },
        result: '球探报告上写着：“超越年龄的阅读比赛能力，值得重点追踪。”',
      },
    ],
  },
  {
    id: 'viral_video',
    minAge: 16, maxAge: 34, weight: 10, once: false,
    tag: '舆论焦点',
    title: '训练神仙球视频全网爆火！',
    desc: () => `你训练中随手兜出的零度角破门被队友发到网上，一夜播放量突破 800 万！`,
    choices: [
      {
        text: '顺势开直播与球迷互动',
        sub: '粉丝暴涨 + 现金打赏 + 名气↑',
        effect: { followers: 22000, fame: 10, cash: 32000, personality: { commercial: 7, discipline: -2 } },
        result: '直播间瞬间挤爆，球迷给你起了个响亮的新外号！',
      },
      {
        text: '低调回复：“比赛里进球才算数”',
        sub: '名气↑ + 自律/冷静↑ + 教练狂喜',
        effect: { followers: 12000, fame: 8, stats: { composure: 1 }, personality: { discipline: 6, clutch: 3 }, morale: 8 },
        result: '主流体育媒体盛赞你的清醒，路人缘飙升！',
      },
    ],
  },
  {
    id: 'nightclub_tempt',
    minAge: 18, maxAge: 29, weight: 8, once: false,
    tag: '自律危机',
    title: '周末派对邀约，有狗仔潜伏',
    desc: () => `队友夺冠后相约去高档夜店狂欢，但距离下轮关键战只剩 72 小时。`,
    choices: [
      {
        text: '礼貌拒绝，独自冰浴加练恢复',
        sub: '体能/自律提升，状态拉满',
        effect: { stats: { stamina: 1, injuryRes: 1 }, personality: { discipline: 8 }, xp: 10000, morale: 5 },
        result: '三天后队友跑不动时，你像满血战神一样统治了下半场！',
      },
      {
        text: '只去坐一小时，喝苏打水早回',
        sub: '团队关系 +5，小幅粉丝互动',
        effect: { personality: { teamwork: 5, commercial: 2 }, morale: 6, followers: 3000 },
        result: '既给了队友面子又守住了底线，大家直呼你懂分寸。',
      },
      {
        text: '通宵嗨翻天！',
        sub: '士气暴涨但有狗仔曝光与状态下滑风险',
        effect: { morale: 14, cash: -12000, fame: -4, xp: -4000, personality: { discipline: -8, commercial: 4 } },
        result: '次日头版头条刊登了你凌晨出门的照片，主帅在新闻发布会上黑着脸。',
      },
    ],
  },
  {
    id: 'derby_trash_talk',
    minAge: 17, maxAge: 35, weight: 10, once: false,
    tag: '焦点德比',
    title: '德比对手队长赛前嘲讽你',
    desc: () => `对方队长在采访时轻蔑地表示：“根本没听说过这小子，明天让他知道什么是成年人的防守。”`,
    choices: [
      {
        text: '霸气回怼：“明天记分牌见”',
        sub: '名气与关注度暴涨 + 大心脏↑，但士气波动',
        effect: { fame: 12, followers: 16000, stats: { bigGames: 2 }, personality: { ambition: 6, clutch: 6 }, morale: 8 },
        result: '火药味拉满！全城都在等待这场宿命对决！',
      },
      {
        text: '冷笑一声，闭关研究对手录像',
        sub: '经验与预判大幅提升',
        effect: { xp: 13000, stats: { anticipation: 2, positioning: 1 }, personality: { discipline: 5 } },
        result: '你记住了对方右后卫转身慢的致命习惯，准备给他致命一击。',
      },
    ],
  },
  {
    id: 'injury_scare',
    minAge: 17, maxAge: 36, weight: 9, once: false,
    tag: '伤病预警',
    title: '肌肉紧绷发沉，队医建议轮休',
    desc: () => `高密度赛程让你大腿后侧隐隐作痛，队医警告继续硬顶可能拉伤缺阵数周。`,
    choices: [
      {
        text: '听从科学建议，做理疗彻底康复',
        sub: '抗伤提升 + 避免重伤，小幅休息',
        effect: { stats: { injuryRes: 1 }, personality: { discipline: 5 }, morale: 4 },
        result: '科学保护让你躲过了一次可能毁掉半个赛季的肌肉撕裂！',
      },
      {
        text: '打封闭坚持出战硬仗',
        sub: '团队与铁血名气↑，但有受伤风险',
        effect: { fame: 9, personality: { clutch: 6, loyalty: 5 }, morale: 6, injuryRisk: 0.35 },
        result: '球迷高呼你的名字称你为铁血战士，但膝盖与肌肉需要更小心呵护。',
      },
    ],
  },
  {
    id: 'big_salary_offer',
    minAge: 23, maxAge: 34, weight: 9, once: false,
    tag: '天价诱惑',
    title: '金元联赛开出翻倍免税肥约',
    desc: () => `一家海外土豪俱乐部秘密联系你，报价令人心跳加速，只要点头就能立刻实现几代人的财富自由。`,
    choices: [
      {
        text: '婉拒高薪，留守主流联赛冲荣誉',
        sub: '潜力/名气/忠诚暴涨，保持巅峰竞争',
        effect: { fame: 14, potential: 1, personality: { ambition: 7, loyalty: 6 }, morale: 10 },
        result: '媒体称你为“拒绝金元的追梦者”，金球与欧冠的梦想仍在燃烧！',
      },
      {
        text: '接受一笔商业合作而非离队',
        sub: '折中赚取丰厚推广费 + 商业↑',
        effect: { cash: 320000, fame: 6, personality: { commercial: 8 } },
        result: '既保住了顶级联赛竞技状态，又顺便签下了一份超值地区形象约！',
      },
    ],
  },
  {
    id: 'captain_armband',
    minAge: 22, maxAge: 36, weight: 10, once: false,
    tag: '荣誉时刻',
    title: '主帅考虑授予你球队副队长/队长',
    desc: () => `随着你在队内声望攀升，主帅把你叫进办公室：“球队需要一位能在逆境站出来的领袖。”`,
    choices: [
      {
        text: '欣然扛起袖标责任',
        sub: '精神属性全面↑ + 名气↑ + 粉丝↑ + 成为更衣室领袖',
        effect: { stats: { bigGames: 2, teamwork: 2, decisions: 1 }, fame: 15, followers: 18000, personality: { teamwork: 8, loyalty: 6 }, morale: 12, setCaptain: true },
        result: '当你把队长袖标系在左臂走上球场，全场掌声雷动！',
      },
      {
        text: '谦让给资历更老的队友',
        sub: '团队 +10，队内氛围融洽',
        effect: { personality: { teamwork: 10, loyalty: 5 }, morale: 8, xp: 9000 },
        result: '老队长感动地拥抱了你，全队为你卖命跑动！',
      },
    ],
  },
  {
    id: 'fan_charity',
    minAge: 18, maxAge: 38, weight: 9, once: false,
    tag: '场外温暖',
    title: '小球迷在医院画了你的球衣',
    desc: () => `一位重病小球迷在社交平台许愿想见你一面，他最喜欢模仿你的庆祝动作。`,
    choices: [
      {
        text: '亲自带签名球衣去病房探望',
        sub: '小额花销，换来巨额粉丝口碑与士气',
        effect: { cash: -8000, fame: 14, followers: 28000, morale: 16, personality: { loyalty: 6, teamwork: 5 } },
        result: '合影感动了无数网友！他悄悄祝你下场一定梅开二度。',
      },
      {
        text: '捐款并录一段加油视频',
        sub: '粉丝与名气稳定增长',
        effect: { cash: -15000, fame: 8, followers: 12000, morale: 8 },
        result: '温暖的举动收获一片点赞，你也被粉丝称作“场外MVP”。',
      },
    ],
  },
  {
    id: 'skill_epiphany',
    minAge: 16, maxAge: 33, weight: 11, once: false,
    tag: '灵感迸发',
    title: '看了一晚欧冠录像，突然顿悟！',
    desc: () => `你反复慢放顶级球星的处理球习惯，脑海里忽然打通了一个卡了很久的技术瓶颈。`,
    choices: [
      {
        text: '立刻转化为技能点储备',
        sub: '技能点 +1 + 经验 +8000',
        effect: { skillPts: 1, xp: 8000, morale: 6 },
        result: '获得 1 个宝贵的【技能点】！快去「属性 → 技能」升级比赛绝技吧。',
      },
      {
        text: '专项打磨身体与射门节奏',
        sub: '经验 +18000',
        effect: { xp: 18000, morale: 5 },
        result: '整整 18000 经验入池，是时候给关键属性加点了！',
      },
    ],
  },
  {
    id: 'investment_tip',
    minAge: 20, maxAge: 37, weight: 8, once: false,
    tag: '财富风云',
    title: '队友拉你合伙开网红足球酒吧',
    desc: () => `队里最会搞副业的边卫神秘兮兮地拿出企划书：“投十万，咱们球星联名，绝对排队排到街口！”`,
    choices: [
      {
        text: '小投一笔试试水',
        sub: '风险与高回报并存（随机赚/亏）',
        effect: { gambleCash: { cost: 60000, winChance: 0.62, winReturn: 155000, loseReturn: 25000 }, personality: { commercial: 5 } },
        result: '', // 动态生成
      },
      {
        text: '专心踢球，不碰复杂副业',
        sub: '自律 +5，稳健成长',
        effect: { personality: { discipline: 5 }, xp: 7500 },
        result: '你把钱稳稳留在理财账户，心态无比轻松。',
      },
    ],
  },
  {
    id: 'national_youth_camp',
    minAge: 16, maxAge: 22, weight: 10, once: false,
    tag: '国字号观察',
    title: '国字号集训队来函考察',
    desc: (s) => `${s.nat.name}国字号教练组正在全球搜罗新星，要求你提交近期比赛集锦并参加战术评估。`,
    choices: [
      {
        text: '认真制作分析集锦并积极配合',
        sub: '国家队表现加成 + 名气↑',
        effect: { fame: 7, followers: 8000, stats: { teamwork: 1, bigGames: 1 }, personality: { loyalty: 6 }, xp: 9000 },
        result: '教练组对你赞不绝口，你的国家队顺位大幅提前！',
      },
    ],
  },

  // ============ 教练执照 & 暮年期（27–39岁，为未来足球经理模式铺垫！） ============
  {
    id: 'uefa_license_exam',
    minAge: 26, maxAge: 39, weight: 14, once: false,
    tag: '执教之路 · 彩蛋',
    title: '休赛期开设教练执照培训班！',
    desc: (s) => `足协通知本期教练班开放报名，你目前执照：【${s.coachProfile.licenseLevel === 0 ? '未考取' : 'Lv.' + s.coachProfile.licenseLevel}】。提前拿证，退役后就能直接转型当主帅！`,
    choices: [
      {
        text: '报名深造并考取下一级执照',
        sub: '花费 3万，执教执照 +1 + 决断/视野提升',
        effect: { cash: -30000, upgradeLicense: true, stats: { decisions: 2, vision: 1 }, personality: { discipline: 6, teamwork: 4 } },
        result: '你以高分通过战术板与临场指挥考核！退役后执教大门正为你敞开。',
      },
      {
        text: '暂时专注球员生涯，以后再说',
        sub: '多留体力与假期恢复士气',
        effect: { morale: 10, xp: 6000 },
        result: '你在海边充分充电，感觉双腿又年轻了两岁。',
      },
    ],
  },
  {
    id: 'veteran_mentor',
    minAge: 30, maxAge: 39, weight: 13, once: false,
    tag: '老将传承',
    title: '18岁天才少年抢走你部分首发时间',
    desc: () => `俱乐部提拔了一名和你位置相同、速度飞快的新星。媒体开始讨论：“时代要交接了吗？”`,
    choices: [
      {
        text: '倾囊相授，转型团队大脑',
        sub: '视野/团队/冷静提升 + 执教声望暴涨',
        effect: { stats: { vision: 2, composure: 2, teamwork: 2 }, fame: 10, personality: { teamwork: 8, loyalty: 6 }, coachBonus: 10 },
        result: '你把自己的无球秘诀教给了他，主帅感慨：“你天生就是块当主教练的料！”',
      },
      {
        text: '拼命加练死守首发王座！',
        sub: '爆发经验 + 潜力短暂突破 + 大心脏↑',
        effect: { xp: 16000, stats: { bigGames: 2 }, personality: { ambition: 8, clutch: 6 }, morale: 8 },
        result: '你用梅开二度堵住了所有质疑者的嘴：“想抢我的位置，再练两年！”',
      },
    ],
  },
  {
    id: 'retirement_tour',
    minAge: 33, maxAge: 40, weight: 12, once: true,
    tag: '传奇尾声',
    title: '球迷发起“致敬传奇”横幅应援',
    desc: () => `主场比赛开球前，整座看台缓缓拉开印有你背影的巨型 Tifo，全场齐声高唱你的名字整整三分钟。`,
    choices: [
      {
        text: '向四面看台深深鞠躬致意',
        sub: '粉丝暴涨 + 士气拉满 + 传奇度↑',
        effect: { fame: 25, followers: 40000, morale: 25, personality: { loyalty: 10 }, coachBonus: 8 },
        result: '无数老球迷热泪盈眶，这一刻超越了胜负与奖杯。',
      },
    ],
  },

  // ============ 真实足球圈名场面 / 更衣室喜剧 / 舆论风暴（丰富生涯体验！） ============
  {
    id: 'here_we_go_leak',
    minAge: 18, maxAge: 35, weight: 11, once: false,
    tag: '转会流言',
    title: '名记半夜突然发出你的“Here We Go!”',
    desc: (s) => `醒来手机直接被 99+ 消息炸屏！权威转会名记在凌晨 3 点爆料豪门正在秘密报价你，而${s.club.name}高层还没给你打过电话。`,
    choices: [
      {
        text: '手滑给这条动态点个赞，直接拉满热度！',
        sub: '粉丝暴涨 + 名气↑，但俱乐部态度变微妙',
        effect: { fame: 12, followers: 32000, morale: 6, personality: { ambition: 8, loyalty: -4, commercial: 5 } },
        result: '你这一下点赞引爆全球社媒！经纪人连夜接到三家俱乐部的新询价。',
      },
      {
        text: '火速发文辟谣：“专注当下球队。”',
        sub: '忠诚 +9，主帅和球迷好感暴涨',
        effect: { morale: 10, fame: 6, followers: 12000, personality: { loyalty: 9, teamwork: 5 } },
        result: '球迷疯狂刷屏“真男人！”主帅在早训前特意拍了拍你的肩膀。',
      },
      {
        text: '不回应也不否认，拿着截图顺势谈涨薪',
        sub: '经验 +9000 + 商业头脑↑',
        effect: { xp: 9000, fame: 5, personality: { commercial: 7, ambition: 4 } },
        result: '这波沉默让俱乐部总监坐立不安，你的续约筹码肉眼可见地厚了。',
      },
    ],
  },
  {
    id: 'hairdresser_cursed',
    minAge: 16, maxAge: 34, weight: 10, once: false,
    tag: '更衣室喜剧',
    title: '焦点战前夕，理发师把你发型彻底剪毁了！',
    desc: () => `明天就是全国直播大战，结果你一照镜子——两边推成了歪楼梯，队友在更衣室笑到趴在战术板上喘不过气。`,
    choices: [
      {
        text: '狠心直接推成光头致敬传奇光头大师！',
        sub: '冷静/大心脏 +1 + 全网热搜涨粉',
        effect: { stats: { composure: 1, bigGames: 1 }, fame: 8, followers: 22000, morale: 8 },
        result: '解说员惊呼：“剃光头后他眼神像换了个人！”全网疯传你的“封印解除”表情包。',
      },
      {
        text: '戴上骚气发带硬着头皮上场',
        sub: '商业 +5 + 粉丝 +15000',
        effect: { fame: 5, followers: 15000, personality: { commercial: 5 }, xp: 6500 },
        result: '没想到同款发带一夜卖断货，品牌方连夜问你能不能拍个联名！',
      },
      {
        text: '闭嘴加练两小时，用进球转移全网视线',
        sub: '经验 +14000 + 自律 +5',
        effect: { xp: 14000, personality: { discipline: 5 } },
        result: '训练场汗水拉满：“只要我进得够多，就没人盯着我头发笑！”',
      },
    ],
  },
  {
    id: 'var_robbery_rage',
    minAge: 18, maxAge: 38, weight: 10, once: false,
    tag: '裁判争议',
    title: 'VAR 把你的绝杀越位线画成了“波浪线”',
    desc: () => `你那脚完美的反越位破门被 VAR 看了整整 6 分钟，最后划出一根连几何老师都看傻的歪线吹掉——赛后全网都在等你发声！`,
    choices: [
      {
        text: '发一张尺子表情包直接开喷足协！',
        sub: '罚款 1.5万，但粉丝 +35000、名气暴涨！',
        effect: { cash: -15000, fame: 15, followers: 35000, morale: 10, personality: { ambition: 6, clutch: 4 } },
        result: '足协光速开了张小额罚单，但全世界球迷都在替你喊冤，话题度直接登顶热搜！',
      },
      {
        text: '深吸一口气，微笑着把怒火留到下一场',
        sub: '自律 +7 + 经验 +12000',
        effect: { xp: 12000, stats: { composure: 1 }, personality: { discipline: 7 } },
        result: '你的冷静风度赢得名宿一致夸赞：“真正的巨星不会被裁判带偏节奏。”',
      },
    ],
  },
  {
    id: 'teammate_playstation',
    minAge: 16, maxAge: 32, weight: 10, once: false,
    tag: '客场日常',
    title: '欧战/客场酒店凌晨 2 点，隔壁还在喊“快传啊！”',
    desc: () => `你被隔壁房间震耳欲聋的足球游戏手柄声吵醒——几个主力队友居然偷偷搞起了凌晨杯赛锦标赛！`,
    choices: [
      {
        text: '推门杀入，直接打穿全队夺下酒店总冠军！',
        sub: '团队 +6 + 士气 +10 + 经验 +6000',
        effect: { morale: 10, xp: 6000, personality: { teamwork: 6 } },
        result: '你用 5-0 横扫更衣室游戏王，全队秒变小迷弟，场上默契瞬间拉满！',
      },
      {
        text: '戴上降噪耳机坚持早睡恢复体能',
        sub: '自律 +6 + 经验 +9500',
        effect: { xp: 9500, morale: 4, personality: { discipline: 6 } },
        result: '第二天全队只有你神清气爽，助教直呼职业典范！',
      },
    ],
  },
  {
    id: 'penalty_steal_drama',
    minAge: 17, maxAge: 38, weight: 9, once: false,
    tag: '球权博弈',
    title: '队内大哥硬要抢罚你刚造的点球！',
    desc: () => `你凭一己之力杀入禁区被放倒，裁判果断指向点球点——结果队内老资格前锋二话不说把球抱进了怀里。`,
    choices: [
      {
        text: '一把抢回来霸气主罚：“我造的，我来！”',
        sub: '大心脏 +1 / 射门 +1，野心↑（团队微降）',
        effect: { stats: { finishing: 1, bigGames: 1 }, fame: 8, personality: { ambition: 8, clutch: 5, teamwork: -4 } },
        result: '你稳稳推射死角命中！赛后媒体都在讨论更衣室的话语权已经悄悄易主。',
      },
      {
        text: '笑着拍拍大哥：“交给你，稳稳打进！”',
        sub: '团队 +10 + 士气 +10 + 忠诚↑',
        effect: { morale: 10, fame: 5, xp: 8000, personality: { teamwork: 10, loyalty: 5 } },
        result: '队友激动地搂着你庆祝，赛后在更衣室主动为你讲了好话！',
      },
    ],
  },
  {
    id: 'sponsor_weird_ad',
    minAge: 18, maxAge: 38, weight: 9, once: false,
    tag: '商业奇遇',
    title: '金主爸爸非要你跳一段魔性洗脑庆祝舞拍广告',
    desc: () => `赞助商开出离谱高价，唯一条件是你得穿上荧光粉配绿边的球鞋，在镜头前认真跳 15 秒滑稽舞蹈。`,
    choices: [
      {
        text: '豁出去了！给得太多实在无法拒绝',
        sub: '存款 +8万 + 粉丝 +38000 + 商业 +8',
        effect: { cash: 80000, fame: 10, followers: 38000, personality: { commercial: 8 } },
        result: '广告播出 3 小时被剪成 10 万条鬼畜，你边捂脸笑边看着银行卡余额爽翻！',
      },
      {
        text: '保住高冷球星人设，只肯酷酷站着摆造型',
        sub: '存款 +3万 + 自律 +4',
        effect: { cash: 30000, fame: 4, personality: { discipline: 4 } },
        result: '成片帅到像电影海报，就是少了点鬼畜流量。',
      },
    ],
  },
  {
    id: 'german_training_clock',
    minAge: 16, maxAge: 39, weight: 12, once: false,
    tag: '效率名场面',
    condition: (s) => s.nat?.code === 'DE' || s.player?.secondNatCode === 'DE' || s.secondNatCode === 'DE' || (Array.isArray(s.player?.extraNatCodes) && s.player.extraNatCodes.includes('DE')) || /德甲|德乙/.test(s.club?.league || '') || /拜仁|多特|勒沃库森|莱比锡/.test(s.club?.name || '') || Boolean(s.noMercyUnlocked),
    title: '德国助教拿着秒表规定：吃午饭不准超过 18 分 30 秒',
    desc: () => `你刚想多夹一块薯条，助教眼神像激光扫描仪一样盯了过来：“效率！精确！多嚼两口会拖慢 0.3% 的消化恢复节奏。”`,
    choices: [
      {
        text: '彻底化身无情效率机器，严格按秒表执行！',
        sub: '自律 +10 + 决断/视野 +1 + 经验 +12000',
        effect: { xp: 12000, stats: { decisions: 1, vision: 1 }, personality: { discipline: 10 } },
        result: '连队友都看傻了：“他现在连庆祝都要计算有没有浪费补时秒数！”',
      },
      {
        text: '等他转身偷偷藏一块披萨当个快乐人类',
        sub: '士气 +15 + 经验 +6000',
        effect: { morale: 15, xp: 6000 },
        result: '碳水的快乐瞬间治愈灵魂，你感觉下午训练脚步轻盈得能飞起来！',
      },
    ],
  },
  {
    id: 'celebration_banned',
    minAge: 18, maxAge: 36, weight: 9, once: false,
    tag: '爆红名场面',
    title: '你的招牌庆祝动作火遍全球，联盟却发函提醒克制',
    desc: () => `从街头野球场到欧美职业赛场，无数孩子进球后都在模仿你的标志性动作——结果裁判委员会觉得“有点过于嚣张”。`,
    choices: [
      {
        text: '把动作注册成个人 IP，顺手出联名潮牌！',
        sub: '存款 +12万 + 商业 +10 + 粉丝 +25000',
        effect: { cash: 120000, fame: 10, followers: 25000, personality: { commercial: 10 } },
        result: '印着你剪影的卫衣首发当日直接卖爆，躺着就把钱赚了！',
      },
      {
        text: '下场进球变本加厉来个升级版！',
        sub: '罚款 1万，粉丝 +45000 + 大心脏 +2',
        effect: { cash: -10000, stats: { bigGames: 2 }, fame: 16, followers: 45000, personality: { ambition: 7, clutch: 6 } },
        result: '镜头给到你冷酷的眼神，全场沸腾——足坛又多了一个载入史册的名场面！',
      },
    ],
  },
  {
    id: 'ballon_dor_dinner',
    minAge: 20, maxAge: 32, weight: 10, once: true,
    tag: '巅峰对话',
    title: '颁奖晚宴上，足坛名宿问你：“金球奖还是世界杯？”',
    desc: () => `灯光昏暗的酒会露台上，那位手握无数冠军的传奇前辈端起杯子，微笑着看向你的眼睛。`,
    choices: [
      {
        text: '“小孩子才做选择——我全都要！”',
        sub: '核心潜力 +1 + 大心脏 +2 + 野心拉满',
        effect: { potential: 1, stats: { bigGames: 2 }, fame: 14, personality: { ambition: 10, clutch: 6 } },
        result: '名宿哈哈大笑：“好狂的小子，我就喜欢你这股劲！”',
      },
      {
        text: '“世界杯。那代表整个国家的眼泪与荣耀。”',
        sub: '忠诚 +10 + 决断 +2 + 名气↑',
        effect: { stats: { decisions: 2 }, fame: 12, followers: 20000, personality: { loyalty: 10, teamwork: 6 } },
        result: '名宿微微点头：“扛得起国家期待的球员，终究会站在世界之巅。”',
      },
      {
        text: '“金球奖。它证明我把个人技艺推到了极限。”',
        sub: '射术 +1 + 盘带 +1 + 粉丝 +22000',
        effect: { stats: { finishing: 1, dribbling: 1 }, fame: 10, followers: 22000, personality: { ambition: 8 } },
        result: '名宿举杯致意：“那就用每一场进球让所有评委闭嘴吧！”',
      },
    ],
  },
  {
    id: 'tunnel_jersey_swap',
    minAge: 19, maxAge: 38, weight: 10, once: false,
    tag: '场下温度',
    title: '球员通道里，对方头牌悄悄拉住你想换球衣',
    desc: () => `镜头刚移开，刚在场上跟你拼到抽筋的对方巨星笑着朝你努了努嘴：“待会儿终场哨响，能把你的球衣留给我吗？”`,
    choices: [
      {
        text: '爽快答应，赛后相拥互赞一波',
        sub: '名气 +10 + 粉丝 +18000 + 视野/冷静 +1',
        effect: { stats: { vision: 1, composure: 1 }, fame: 10, followers: 18000, morale: 10, personality: { teamwork: 6 } },
        result: '一张“英雄惜英雄”的通道合影刷爆全网，双方球迷罕见地在评论区握手言和。',
      },
      {
        text: '面无表情：“踢完 90 分钟再说，今天不留情面。”',
        sub: '大心脏 +2 + 自律 +5 + 经验 +8000',
        effect: { xp: 8000, stats: { bigGames: 2 }, personality: { discipline: 5, clutch: 4 } },
        result: '对方被你的压迫感愣了两秒——真正可怕的对手，永远在哨响前没有微笑！',
      },
    ],
  },
];

// 赛后 AI 风格趣味媒体标题模板（超多随机变体，杜绝重复读感！）
function pickLine(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function buildMediaHeadline({ playerName, oppName, myGoals, oppGoals, pGoals, pAssists, rating, isDerby, isWon, playerPos = '' }) {
  const safeRating = Number(rating ?? 6.5);
  if (playerPos === 'GK' && oppGoals === 0) {
    return pickLine([
      `零封叹息之墙！${playerName}全场高接低挡彻底锁死${oppName}，赛后高分${safeRating.toFixed(1)}！`,
      `一夫当关万夫莫开！${playerName}稳健零封${oppName}（${myGoals}-${oppGoals}），门前如同拉上铁闸！`,
      `金手套级统治力！${oppName}狂射无果，${playerName}赛后${safeRating.toFixed(1)}分带队零封！`,
    ]);
  }
  if (pGoals >= 3) {
    return pickLine([
      `封神之夜！${playerName}戴帽打穿${oppName}，评分${safeRating.toFixed(1)}震惊足坛！`,
      `把比赛用球带回家！${playerName}独造${pGoals + pAssists}球轰懵${oppName}，球迷连夜求雕像！`,
      `外星人降临？${playerName}面对${oppName}上演帽子戏法，对面门将赛后拒绝看录像！`,
    ]);
  }
  if (pGoals >= 2) {
    return pickLine([
      `无解杀手！${playerName}梅开二度，率队${myGoals}-${oppGoals}击溃${oppName}！`,
      `两记冷箭杀人诛心！${playerName}双响彻底摧毁${oppName}防线（${safeRating.toFixed(1)}分）！`,
      `赛后热搜第一：${playerName}两球弑敌，${oppName}主帅发布会脸色铁青！`,
    ]);
  }
  if (isWon && pGoals === 1 && myGoals - oppGoals === 1) {
    return pickLine([
      `大心脏绝杀！${playerName}一剑封喉，${oppName}遗憾吞下苦果！`,
      `关键先生上线！${playerName}致命一击拿下${oppName}，解说员喊破喉咙！`,
      `就是这一脚！${playerName}终结悬念，${myGoals}-${oppGoals}带走胜利！`,
    ]);
  }
  if (pAssists >= 2) {
    return pickLine([
      `传球大师！${playerName}助攻双响，把${oppName}防线撕成碎片！`,
      `球场指挥官！${playerName}两次手术刀直塞喂饼，评分高居${safeRating.toFixed(1)}！`,
      `眼睛长在脑后？${playerName}助攻梅开二度，队友排着队给他擦鞋！`,
    ]);
  }
  if (isDerby && isWon) {
    return pickLine([
      `德比之王！${playerName}闪耀全场，这座城市今晚属于我们！`,
      `死敌闭嘴！${playerName}助球队德比奏凯（${myGoals}-${oppGoals}），看台彻夜狂欢！`,
      `写进德比史册的一战！${playerName}赢下宿命对决，对手球迷提前退场！`,
    ]);
  }
  if (isWon) {
    return pickLine([
      `稳稳三分！${myGoals}-${oppGoals}拿下${oppName}，${playerName}赛后获${safeRating.toFixed(1)}分。`,
      `全取三分！${playerName}表现稳健（${safeRating.toFixed(1)}分），球队继续高歌猛进！`,
      `打卡下班！${myGoals}-${oppGoals}力克${oppName}，主帅赛后点名表扬${playerName}！`,
    ]);
  }
  if (myGoals === oppGoals) {
    return pickLine([
      `难分伯仲！与${oppName}激战成${myGoals}-${oppGoals}，${playerName}拼尽全力。`,
      `握手言和！${myGoals}-${oppGoals}战平${oppName}，${playerName}获评${safeRating.toFixed(1)}分。`,
    ]);
  }
  return pickLine([
    `遗憾落败！${myGoals}-${oppGoals}不敌${oppName}，${playerName}呼吁球队尽快重整旗鼓。`,
    `交学费之战：${myGoals}-${oppGoals}输给${oppName}，${playerName}赛后加练至深夜。`,
  ]);
}
