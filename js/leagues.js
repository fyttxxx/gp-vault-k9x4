// 全球 30 大真实足球联赛图谱（涵盖欧洲、美洲、亚洲含日职联/沙特联/中超/K联、非洲、大洋洲）
// 包含真实球队数量、真实联赛轮次、代表性真实俱乐部与大洲归属

export const WORLD_LEAGUES = [
  // ============ 欧洲顶级与知名次级联赛（18） ============
  { id: 'laliga', name: '西班牙甲级联赛(西甲)', region: '欧洲', country: '西班牙', teams: 20, rounds: 38, tier: 4, sampleClubs: ['皇家马德里', '巴塞罗那', '马德里竞技', '塞维利亚', '皇家社会', '比利亚雷亚尔', '毕尔巴鄂', '瓦伦西亚', '皇家贝蒂斯', '西班牙人', '赫罗纳', '塞尔塔', '赫塔菲', '奥萨苏纳', '马洛卡', '巴列卡诺', '阿拉维斯', '拉斯帕尔马斯', '莱加内斯', '巴拉多利德'] },
  { id: 'epl', name: '英格兰超级联赛(英超)', region: '欧洲', country: '英格兰', teams: 20, rounds: 38, tier: 4, sampleClubs: ['曼彻斯特城', '利物浦', '阿森纳', '切尔西', '曼联', '热刺', '纽卡斯尔', '阿斯顿维拉', '布莱顿', '西汉姆', '埃弗顿', '富勒姆', '狼队', '布伦特福德', '水晶宫', '伯恩茅斯', '诺丁汉森林', '莱斯特城', '南安普顿', '伊普斯维奇'] },
  { id: 'seriea', name: '意大利甲级联赛(意甲)', region: '欧洲', country: '意大利', teams: 20, rounds: 38, tier: 4, sampleClubs: ['国际米兰', 'AC米兰', '尤文图斯', '那不勒斯', '亚特兰大', '罗马', '拉齐奥', '佛罗伦萨', '博洛尼亚', '都灵', '乌迪内斯', '热那亚', '蒙扎', '维罗纳', '恩波利', '莱切', '卡利亚里', '帕尔马', '科莫', '威尼斯'] },
  { id: 'bundesliga', name: '德国甲级联赛(德甲)', region: '欧洲', country: '德国', teams: 18, rounds: 34, tier: 4, sampleClubs: ['拜仁慕尼黑', '多特蒙德', '勒沃库森', '莱比锡红牛', '斯图加特', '法兰克福', '门兴', '沃尔夫斯堡', '弗赖堡', '霍芬海姆', '云达不来梅', '沙尔克04', '美因茨', '奥格斯堡', '柏林联合', '波鸿', '海登海姆', '圣保利'] },
  { id: 'ligue1', name: '法国甲级联赛(法甲)', region: '欧洲', country: '法国', teams: 18, rounds: 34, tier: 4, sampleClubs: ['巴黎圣日耳曼', '马赛', '里昂', '摩纳哥', '里尔', '尼斯', '朗斯', '雷恩', '图卢兹', '南特', '兰斯', '斯特拉斯堡', '布雷斯特', '蒙彼利埃', '昂热', '欧塞尔', '圣埃蒂安', '勒阿弗尔'] },
  { id: 'primeira', name: '葡萄牙超级联赛(葡超)', region: '欧洲', country: '葡萄牙', teams: 18, rounds: 34, tier: 3, sampleClubs: ['本菲卡', '波尔图', '葡萄牙体育', '布拉加', '吉马良斯', '博阿维斯塔', '法马利康', '吉尔维森特', '莫雷拉人', '里奥阿维'] },
  { id: 'eredivisie', name: '荷兰甲级联赛(荷甲)', region: '欧洲', country: '荷兰', teams: 18, rounds: 34, tier: 3, sampleClubs: ['阿贾克斯', '埃因霍温', '费耶诺德', '阿尔克马尔', '特温特', '乌得勒支', '海伦芬', '鹿特丹斯巴达', '前进之鹰'] },
  { id: 'belgian', name: '比利时甲级联赛(比甲)', region: '欧洲', country: '比利时', teams: 16, rounds: 30, tier: 3, sampleClubs: ['布鲁日', '安德莱赫特', '根特', '亨克', '安特卫普', '标准列日', '圣吉罗斯'] },
  { id: 'superlig', name: '土耳其超级联赛(土超)', region: '欧洲', country: '土耳其', teams: 19, rounds: 36, tier: 3, sampleClubs: ['加拉塔萨雷', '费内巴切', '贝西克塔斯', '特拉布宗体育', '巴萨克赛尔', '萨姆松体育'] },
  { id: 'scottish', name: '苏格兰超级联赛(苏超)', region: '欧洲', country: '苏格兰', teams: 12, rounds: 33, tier: 3, sampleClubs: ['凯尔特人', '流浪者', '阿伯丁', '哈茨', '希伯尼安', '邓迪联'] },
  { id: 'austrian', name: '奥地利超级联赛(奥超)', region: '欧洲', country: '奥地利', teams: 12, rounds: 32, tier: 3, sampleClubs: ['萨尔茨堡红牛', '格拉茨风暴', '维也纳快速', '林茨', '奥地利维也纳'] },
  { id: 'swiss', name: '瑞士超级联赛(瑞超)', region: '欧洲', country: '瑞士', teams: 12, rounds: 33, tier: 3, sampleClubs: ['年轻人', '巴塞尔', '苏黎世', '卢加诺', '塞尔维特'] },
  { id: 'championship', name: '英格兰冠军联赛(英冠)', region: '欧洲', country: '英格兰', teams: 24, rounds: 46, tier: 2, sampleClubs: ['利兹联', '伯恩利', '桑德兰', '谢菲联', '西布朗', '诺维奇', '米德尔斯堡', '考文垂', '沃特福德', '斯托克城'] },
  { id: 'segunda', name: '西班牙乙级联赛(西乙)', region: '欧洲', country: '西班牙', teams: 22, rounds: 42, tier: 2, sampleClubs: ['巴萨竞技', '皇马卡斯蒂利亚', '拉科鲁尼亚', '萨拉戈萨', '马拉加', '格拉纳达', '莱万特', '希洪竞技', '桑坦德竞技', '奥维耶多'] },
  { id: 'bundesliga2', name: '德国乙级联赛(德乙)', region: '欧洲', country: '德国', teams: 18, rounds: 34, tier: 2, sampleClubs: ['汉堡', '科隆', '柏林赫塔', '杜塞尔多夫', '汉诺威96', '凯泽斯劳滕', '纽伦堡'] },
  { id: 'serieb', name: '意大利乙级联赛(意乙)', region: '欧洲', country: '意大利', teams: 20, rounds: 38, tier: 2, sampleClubs: ['桑普多利亚', '巴勒莫', '比萨', '萨索洛', '斯佩齐亚', '布雷西亚', '克雷莫纳'] },
  { id: 'ligue2', name: '法国乙级联赛(法乙)', region: '欧洲', country: '法国', teams: 18, rounds: 34, tier: 2, sampleClubs: ['梅斯', '洛里昂', '巴黎FC', '卡昂', '巴斯蒂亚', '甘冈'] },
  { id: 'rpl', name: '俄罗斯超级联赛(俄超)', region: '欧洲', country: '俄罗斯', teams: 16, rounds: 30, tier: 2, sampleClubs: ['泽尼特', '莫斯科斯巴达', '莫斯科中央陆军', '莫斯科火车头', '克拉斯诺达尔'] },

  // ============ 亚洲顶级联赛（5：含日职联 / 沙特联 / K联 / 中超 / 澳超） ============
  { id: 'j1', name: '日本职业足球甲级联赛(日职联J1)', region: '亚洲', country: '日本', teams: 20, rounds: 38, tier: 3, sampleClubs: ['神户胜利船', '横滨水手', '川崎前锋', '浦和红钻', '大阪樱花', '鹿岛鹿角', '广岛三箭', 'FC东京', '大阪钢巴', '名古屋鲸八', '町田泽维亚', '柏太阳神', '东京绿茵', '京都不死鸟', '福冈黄蜂', '新潟天鹅', '湘南海洋', '清水心跳', '横滨FC', '冈山绿雉'] },
  { id: 'saudi', name: '沙特阿拉伯职业联赛(沙特联)', region: '亚洲', country: '沙特', teams: 18, rounds: 34, tier: 3, sampleClubs: ['利雅得新月', '利雅得胜利', '吉达联合', '吉达国民', '胡拜尔库迪西亚', '达曼协作', '利雅得青年', '布赖代合作', '赛哈特海湾', '费哈'] },
  { id: 'k1', name: '韩国K1联赛', region: '亚洲', country: '韩国', teams: 12, rounds: 33, tier: 2, sampleClubs: ['蔚山HD', '全北现代', '浦项铁人', '首尔FC', '江原FC', '金泉尚武', '光州FC', '仁川联', '大田市民'] },
  { id: 'csl', name: '中国足球超级联赛(中超)', region: '亚洲', country: '中国', teams: 16, rounds: 30, tier: 2, sampleClubs: ['上海海港', '上海申花', '山东泰山', '北京国安', '成都蓉城', '浙江FC', '天津津门虎', '河南FC', '武汉三镇', '青岛海牛', '梅州客家', '深圳新鹏城', '长春亚泰', '青岛西海岸', '沧州雄狮', '南通支云'] },
  { id: 'cl1', name: '中国足球甲级联赛(中甲)', region: '亚洲', country: '中国', teams: 16, rounds: 30, tier: 1, sampleClubs: ['大连英博', '云南玉昆', '广州队', '重庆铜梁龙', '石家庄功夫', '辽宁铁人', '广西平果哈嘹', '苏州东吴', '延边龙鼎', '南京城市', '佛山南狮', '青岛红狮', '黑龙江冰城', '上海嘉定汇龙', '江西庐山', '无锡吴钩'] },
  { id: 'aleague', name: '澳大利亚超级联赛(澳超)', region: '大洋洲/亚足联', country: '澳大利亚', teams: 13, rounds: 26, tier: 2, sampleClubs: ['墨尔本城', '悉尼FC', '墨尔本胜利', '中央海岸水手', '西悉尼流浪者', '阿德莱德联'] },

  // ============ 美洲顶级联赛（5） ============
  { id: 'brasileirao', name: '巴西足球甲级联赛(巴甲)', region: '南美', country: '巴西', teams: 20, rounds: 38, tier: 3, sampleClubs: ['弗拉门戈', '帕尔梅拉斯', '桑托斯', '科林蒂安', '圣保罗', '弗鲁米嫩塞', '格雷米奥', '博塔弗戈', '米内罗竞技', '巴西国际'] },
  { id: 'argentina', name: '阿根廷职业足球联赛(阿甲)', region: '南美', country: '阿根廷', teams: 28, rounds: 27, tier: 3, sampleClubs: ['河床', '博卡青年', '竞技俱乐部', '独立队', '圣洛伦索', '萨斯菲尔德', '拉普拉塔大学生', '罗萨里奥中央'] },
  { id: 'mls', name: '美国职业足球大联盟(MLS)', region: '北美', country: '美国', teams: 29, rounds: 34, tier: 2, sampleClubs: ['迈阿密国际', '洛杉矶银河', '洛杉矶FC', '哥伦布机员', '纽约城', '西雅图海湾人', '亚特兰大联', '国际迈阿密'] },
  { id: 'ligamx', name: '墨西哥足球超级联赛(墨超)', region: '北美', country: '墨西哥', teams: 18, rounds: 34, tier: 2, sampleClubs: ['墨西哥美洲', '蓝十字', '蒙特雷', '老虎大学', '瓜达拉哈拉', '帕丘卡', '托卢卡'] },
  { id: 'colombia', name: '哥伦比亚甲级联赛', region: '南美', country: '哥伦比亚', teams: 20, rounds: 38, tier: 2, sampleClubs: ['民族竞技', '百万富翁', '卡利美洲', '巴兰基亚青年', '麦德林独立'] },

  // ============ 非洲顶级联赛（2） ============
  { id: 'egypt', name: '埃及足球超级联赛', region: '非洲', country: '埃及', teams: 18, rounds: 34, tier: 2, sampleClubs: ['开罗国民', '扎马雷克', '金字塔FC', '马斯里', '伊斯梅利'] },
  { id: 'morocco', name: '摩洛哥职业足球联赛(博托拉)', region: '非洲', country: '摩洛哥', teams: 16, rounds: 30, tier: 2, sampleClubs: ['卡萨布兰卡维达德', '拉贾卡萨布兰卡', '拉巴特皇家军队', '贝尔坎文艺'] },
];

// 自动将多级金字塔低级别联赛（英甲~英南北、西协甲/乙、德丙/地区、意丙/丁、法丙/丁、中甲/中乙/中冠、J2/J3、K2、巴乙/丙、阿乙、荷乙、葡甲、沙甲、土甲、比乙、苏冠）并入 WORLD_LEAGUES，供 FM 主帅模式全量共用！
import { EXTRA_REAL_LEAGUE_POOLS, LEAGUE_META_MAP } from './leaguePyramids.js?b=93d997a463';
const _existingIds = new Set(WORLD_LEAGUES.map((l) => l.id));
Object.entries(LEAGUE_META_MAP).forEach(([id, meta]) => {
  if (_existingIds.has(id)) return;
  const list = EXTRA_REAL_LEAGUE_POOLS[id] || [];
  if (!list.length) return;
  const clubs = list.map((c) => c.name);
  WORLD_LEAGUES.push({
    id,
    name: meta.name,
    region: meta.region,
    country: meta.country,
    teams: clubs.length,
    rounds: Math.max(22, (clubs.length - 1) * 2),
    tier: meta.tier || 1,
    sampleClubs: clubs,
  });
});

export const WORLD_CLUBS_FLAT = WORLD_LEAGUES.flatMap((lg) =>
  lg.sampleClubs.map((clubName) => ({ name: clubName, leagueId: lg.id, leagueName: lg.name, region: lg.region, country: lg.country, tier: lg.tier }))
);
