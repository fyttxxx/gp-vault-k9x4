// 世界 10,000 人规模球员数据库（真实顶星 + 分国别写实随机球员，毫秒级生成、支持检索与世界排名）

import { REAL_PLAYER_RATINGS, CLUB_TIERS, resolveRealPlayerPos, calibrateRealPlayerOvr } from './config.js?b=93d997a463';
import { WORLD_CLUBS_FLAT } from './leagues.js?b=93d997a463';
import { REAL_SQUADS_FULL, EXTRA_REAL_PLAYERS_FULL } from './realPlayersData.js?b=93d997a463';
import { REAL_SQUADS_EXTRA } from './realPlayersDataMore.js?b=93d997a463';
import { REAL_SQUADS_BATCH3 } from './realPlayersDataBatch3.js?b=93d997a463';
import { REAL_SQUADS_BATCH4 } from './realPlayersDataBatch4.js?b=93d997a463';
import { REAL_SQUADS_COMPLETE_A } from './realPlayersDataCompleteA.js?b=93d997a463';
import { REAL_SQUADS_COMPLETE_B } from './realPlayersDataCompleteB.js?b=93d997a463';
import { REAL_SQUADS_WORLD_C } from './realPlayersDataWorldC.js?b=93d997a463';

// 各国写实姓名池（超大容量组合，确保 10,000 名全球球员自然无数字后缀！）
const POOLS = [
  { nat: '西班牙', first: ['卢卡斯', '马克', '阿尔瓦罗', '巴勃罗', '雨果', '塞尔希奥', '迭戈', '丹尼尔', '哈维', '伊克尔', '劳尔', '赫苏斯', '费兰', '奥斯卡', '亚历克斯', '阿德里安', '马科斯', '乌奈', '米克尔', '尼科', '耶雷米', '埃里克', '豪尔赫', '马里奥', '罗德里', '卡洛斯', '维克托', '塞尔吉', '伊万', '安赫尔'], last: ['加西亚', '马丁内斯', '洛佩斯', '冈萨雷斯', '桑切斯', '佩雷斯', '罗德里格斯', '费尔南德斯', '鲁伊斯', '莫雷诺', '迪亚斯', '纳瓦罗', '托雷斯', '希门尼斯', '巴尔加斯', '梅伦德斯', '奥尔莫', '索莱尔', '苏比门迪', '门德斯', '阿森西奥', '加亚', '莫拉塔', '卡瓦哈尔', '科凯', '拉莫斯', '伊涅斯塔', '法蒂', '罗梅罗', '瓦斯'] },
  { nat: '法国', first: ['基利安', '雨果', '泰奥', '卢卡', '恩佐', '朱利安', '安托万', '亚历山大', '巴蒂斯特', '奥雷利安', '马特奥', '伊桑', '诺阿', '加布里埃尔', '迈克尔', '奥斯曼', '马库斯', '本杰明', '保罗', '弗洛里安', '达约', '韦斯利', '瑞安', '卡里姆', '阿克塞尔', '洛伊克', '拉扬', '基利安', '沃伦', '凯夫伦'], last: ['莫兰', '洛朗', '勒费', '马丁', '贝尔纳', '杜邦', '托马', '理查德', '佩蒂特', '罗贝尔', '勒克莱尔', '福尔', '西蒙', '米歇尔', '萨利巴', '科纳特', '楚阿梅尼', '卡马文加', '图拉姆', '科曼', '福法纳', '拉比奥', '巴尔科拉', '帕瓦尔', '梅尼亚', '杜埃', '谢尔基', '吉鲁', '帕耶', '波巴'] },
  { nat: '英格兰', first: ['杰克', '哈里', '奥利弗', '乔治', '查理', '梅森', '科尔', '亚当', '利奥', '阿尔菲', '诺亚', '詹姆斯', '汤姆', '里斯', '裘德', '菲尔', '德克兰', '特伦特', '马库斯', '贾罗德', '安东尼', '奥利', '本', '凯尔', '埃贝雷奇', '摩根', '刘易斯', '柯蒂斯', '哈维', '萨姆'], last: ['史密斯', '琼斯', '泰勒', '布朗', '威廉姆斯', '威尔逊', '约翰逊', '戴维斯', '怀特', '克拉克', '沃克', '哈里斯', '贝克', '埃文斯', '帕尔默', '戈登', '沃特金斯', '梅努', '埃利奥特', '琼斯', '斯通斯', '皮克福德', '格伊', '亨德森', '赖特', '特里皮尔', '格拉利什', '马杜埃凯', '罗杰斯', '希勒'] },
  { nat: '德国', first: ['弗洛里安', '约书亚', '莱昂', '尼克', '卢卡斯', '芬恩', '马茨', '菲利克斯', '保罗', '蒂姆', '扬', '马克斯', '大卫', '尤利安', '贾马尔', '凯', '勒鲁瓦', '尼科', '乔纳森', '塞尔日', '罗宾', '托马斯', '安东尼奥', '帕斯卡尔', '亚历山大', '马克西米利安', '汤姆', '卡里姆', '法比安', '贝恩德'], last: ['穆勒', '施密特', '施耐德', '费舍尔', '韦伯', '迈尔', '瓦格纳', '贝克尔', '舒尔茨', '霍夫曼', '科赫', '里希特', '克莱因', '沃尔夫', '哈弗茨', '维尔茨', '格纳布里', '格雷茨卡', '胡梅尔斯', '劳姆', '塔', '菲尔克鲁格', '布兰特', '阿德耶米', '拜尔', '恩梅查', '克罗斯', '施洛特', '迈耶', '魏格尔'] },
  { nat: '意大利', first: ['费德里科', '马泰奥', '洛伦佐', '亚历山德罗', '安德烈亚', '达维德', '尼科洛', '西蒙尼', '加布里埃莱', '马尔科', '里卡多', '托马索', '吉安路易吉', '桑德罗', '曼努埃尔', '贾科莫', '马蒂亚', '斯蒂法诺', '萨穆埃莱', '切萨雷', '达尼埃莱', '阿莱西奥', '莱昂纳多', '拉斐尔', '帕奥罗', '弗朗切斯科'], last: ['罗西', '鲁索', '法拉利', '埃斯波西托', '比安奇', '罗马诺', '科伦坡', '里奇', '马里诺', '格雷科', '布鲁诺', '加洛', '基耶萨', '托纳利', '斯卡马卡', '巴斯托尼', '卡拉菲奥里', '迪洛伦佐', '弗拉泰西', '佩莱格里尼', '拉斯帕多里', '扎卡尼', '雷特吉', '坎比亚索', '维卡里奥', '马尔蒂尼'] },
  { nat: '巴西', first: ['维尼修斯', '罗德里戈', '拉斐尔', '加布里埃尔', '佩德罗', '马修斯', '布鲁诺', '古斯塔沃', '卡洛斯', '若昂', '安德烈', '蒂亚戈', '内森', '卢卡斯', '达尼洛', '恩德里克', '埃斯特旺', '萨维奥', '道格拉斯', '马尔基', '卡塞米罗', '法比奥', '阿利松', '里沙利', '热苏斯', '菲利佩'], last: ['席尔瓦', '桑托斯', '奥利维拉', '索萨', '罗德里格斯', '费雷拉', '阿尔维斯', '佩雷拉', '利马', '戈麦斯', '科斯塔', '里贝罗', '帕奎塔', '吉马良斯', '库尼亚', '马丁内利', '拉菲尼亚', '米利唐', '马加良斯', '路易斯', '维埃拉', '巴博萨', '莫拉', '恩里克', '卡瓦略', '门德斯'] },
  { nat: '阿根廷', first: ['利昂内尔', '胡利安', '恩佐', '亚历克西斯', '劳塔罗', '圣地亚哥', '尼古拉斯', '蒂亚戈', '马蒂亚斯', '法昆多', '巴伦廷', '托马斯', '罗德里戈', '克里斯蒂安', '莱安德罗', '埃克塞基尔', '埃米利亚诺', '纳韦尔', '尼科', '胡安', '卢西亚诺', '阿莱杭德罗', '弗朗科', '卡洛斯', '迭戈'], last: ['费尔南德斯', '冈萨雷斯', '罗德里格斯', '戈麦斯', '罗梅罗', '阿尔瓦雷斯', '迪马里亚', '洛佩斯', '马丁内斯', '帕雷德斯', '阿库尼亚', '麦卡利斯特', '德保罗', '加纳乔', '马斯坦托诺', '奥塔门迪', '塔利亚菲科', '洛塞尔索', '莫利纳', '阿尔马达', '科雷亚', '帕斯', '巴尔科', '梅迪纳', '埃切维里'] },
  { nat: '葡萄牙', first: ['迪奥戈', '布鲁诺', '伯纳多', '努诺', '若昂', '鲁本', '拉斐尔', '贡萨洛', '蒂亚戈', '维蒂尼奥', '法比奥', '佩德罗', '弗朗西斯科', '若泽', '达尼洛', '安东尼奥', '马修斯', '雷纳托', '皮佩', '克里斯蒂亚诺', '安德烈', '托马斯'], last: ['席尔瓦', '费尔南德斯', '门德斯', '内维斯', '桑托斯', '佩雷拉', '科斯塔', '卡瓦略', '利马', '索萨', '奥利维拉', '莱奥', '菲利克斯', '坎塞洛', '帕利尼亚', '内托', '伊纳西奥', '孔塞桑', '拉莫斯', '达洛特', '格雷罗', '穆蒂尼奥'] },
  { nat: '荷兰', first: ['弗兰基', '维吉尔', '科迪', '哈维', '马泰斯', '丹泽尔', '尤里恩', '赖恩', '杰里米', '内森', '蒂贾尼', '布莱恩', '孟菲斯', '斯特凡', '约书亚', '米基', '特恩', '巴尔特', '伊恩', '昆廷', '乔伊', '诺阿'], last: ['范德芬', '德容', '德弗里', '巴克', '维瑟', '斯密特', '梅尔', '博斯', '范德贝克', '扬森', '德波尔', '加克波', '西蒙斯', '邓弗里斯', '弗林蓬', '赫拉芬贝赫', '赖因德斯', '阿克', '德里赫特', '库普梅纳斯', '费尔曼', '齐尔克泽'] },
  { nat: '中国', first: ['志远', '浩然', '宇航', '星辰', '天宇', '子墨', '俊熙', '明昊', '泽楷', '凌云', '启明', '逸尘', '若飞', '承泽', '家辉', '文博', '梓涵', '嘉诚', '明轩', '晨曦', '骏驰', '博远', '思源', '俊杰', '致远', '文浩', '翔宇', '昱翔', '泽宇', '正阳', '安然', '景行', '维新', '少华', '建国', '伟强', '东升', '海涛', '振华', '旭东', '凯旋', '晓东', '雨泽', '子豪', '一鸣'], last: ['王', '李', '张', '刘', '陈', '杨', '赵', '黄', '周', '吴', '徐', '孙', '胡', '朱', '高', '林', '何', '郭', '马', '罗', '郑', '梁', '谢', '宋', '唐', '许', '韩', '冯', '邓', '曹', '彭', '曾', '萧', '田', '董', '潘', '袁', '蔡', '蒋', '余', '于', '杜', '叶', '程', '魏'] },
  { nat: '日本', first: ['翔太', '大辉', '健太', '莲', '悠斗', '阳翔', '朝阳', '陆', '海斗', '拓海', '飒', '骏', '航', '悠真', '大和', '苍', '翼', '亮太', '智也', '修斗', '圭介', '真司', '航平', '和也', '雄大'], last: ['佐藤', '铃木', '高桥', '田中', '渡边', '伊藤', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐佐木', '山口', '松本', '井上', '木村', '林', '清水', '山崎', '远藤', '堂安', '南野', '板仓', '佐野'] },
  { nat: '韩国', first: ['珉载', '刚仁', '兴慜', '喜灿', '仁范', '英权', '圭成', '在城', '承佑', '太熙', '宇英', '贤宇', '知勋', '斗在', '相赫', '俊昊', '世荣', '恩宇', '东俊', '敏奎', '正勋', '泰焕'], last: ['金', '李', '朴', '崔', '郑', '姜', '赵', '尹', '张', '林', '孙', '黄', '吴', '韩', '申', '徐', '权', '安', '宋', '柳', '洪', '高'] },
];

const EXTRA_REAL_STARS = [
  { name: '梅西', nat: '阿根廷', club: '迈阿密国际', pos: 'RW', ovr: 88, pa: 88, age: 39 },
  { name: '苏亚雷斯', nat: '乌拉圭', club: '迈阿密国际', pos: 'ST', ovr: 82, pa: 82, age: 39 },
  { name: '布斯克茨', nat: '西班牙', club: '迈阿密国际', pos: 'CDM', ovr: 81, pa: 81, age: 38 },
  { name: '阿尔巴', nat: '西班牙', club: '迈阿密国际', pos: 'CB', ovr: 80, pa: 80, age: 37 },
  { name: 'C罗', nat: '葡萄牙', club: '利雅得胜利', pos: 'ST', ovr: 85, pa: 85, age: 41 },
  { name: '马内', nat: '塞内加尔', club: '利雅得胜利', pos: 'LW', ovr: 83, pa: 83, age: 34 },
  { name: '拉波尔特', nat: '西班牙', club: '利雅得胜利', pos: 'CB', ovr: 82, pa: 82, age: 32 },
  { name: '本泽马', nat: '法国', club: '吉达联合', pos: 'ST', ovr: 85, pa: 85, age: 38 },
  { name: '坎特', nat: '法国', club: '吉达联合', pos: 'CDM', ovr: 84, pa: 84, age: 35 },
  { name: '米特罗维奇', nat: '塞尔维亚', club: '利雅得新月', pos: 'ST', ovr: 83, pa: 83, age: 32 },
  { name: '鲁本内维斯', nat: '葡萄牙', club: '利雅得新月', pos: 'CM', ovr: 83, pa: 84, age: 29 },
  { name: '米林科维奇', nat: '塞尔维亚', club: '利雅得新月', pos: 'CM', ovr: 84, pa: 84, age: 31 },
  { name: '菲尔米诺', nat: '巴西', club: '吉达国民', pos: 'ST', ovr: 80, pa: 80, age: 35 },
  { name: '马赫雷斯', nat: '阿尔及利亚', club: '吉达国民', pos: 'RW', ovr: 82, pa: 82, age: 35 },
  { name: '内马尔', nat: '巴西', club: '桑托斯', pos: 'LW', ovr: 84, pa: 84, age: 34 },
  { name: '大迫勇也', nat: '日本', club: '神户胜利船', pos: 'ST', ovr: 76, pa: 76, age: 36 },
  { name: '武藤嘉纪', nat: '日本', club: '神户胜利船', pos: 'RW', ovr: 75, pa: 75, age: 34 },
  { name: '酒井高德', nat: '日本', club: '神户胜利船', pos: 'CB', ovr: 73, pa: 73, age: 35 },
  { name: '家长昭博', nat: '日本', club: '川崎前锋', pos: 'CAM', ovr: 73, pa: 73, age: 40 },
  { name: '宇佐美贵史', nat: '日本', club: '大阪钢巴', pos: 'CAM', ovr: 74, pa: 74, age: 34 },
  { name: '孙兴慜', nat: '韩国', club: '热刺', pos: 'LW', ovr: 86, pa: 86, age: 34 },
  { name: '久保建英', nat: '日本', club: '皇家社会', pos: 'RW', ovr: 83, pa: 88, age: 25 },
  { name: '三笘薰', nat: '日本', club: '布莱顿', pos: 'LW', ovr: 82, pa: 84, age: 29 },
  { name: '金玟哉', nat: '韩国', club: '拜仁慕尼黑', pos: 'CB', ovr: 83, pa: 85, age: 30 },
  { name: '李刚仁', nat: '韩国', club: '巴黎圣日耳曼', pos: 'CAM', ovr: 81, pa: 86, age: 25 },
  { name: '韦世豪', nat: '中国', club: '成都蓉城', pos: 'LW', ovr: 72, pa: 73, age: 31 },
  { name: '朱辰杰', nat: '中国', club: '上海申花', pos: 'CB', ovr: 73, pa: 79, age: 26 },
  { name: '谢文能', nat: '中国', club: '山东泰山', pos: 'RW', ovr: 70, pa: 78, age: 25 },
  { name: '拜合拉木', nat: '中国', club: '深圳新鹏城', pos: 'ST', ovr: 68, pa: 76, age: 23 },
];

const STAR_OVR_OVERRIDE = {
  '姆巴佩': 91, '哈兰德': 91, '维尼修斯': 90, '贝林厄姆': 90, '罗德里': 91,
  '凯恩': 90, '萨拉赫': 89, '亚马尔': 89, '德布劳内': 89, '范戴克': 89,
  '莱万多夫斯基': 88, '劳塔罗': 88, '萨卡': 88, '穆西亚拉': 88, '佩德里': 88,
  '福登': 88, '厄德高': 88, '赖斯': 87, '巴尔韦德': 88, '库尔图瓦': 89,
  '阿利松': 89, '特尔施特根': 88, '诺伊尔': 87, '拉菲尼亚': 87, '基米希': 87,
  '登贝莱': 86, '巴雷拉': 87, '萨利巴': 87, '武磊': 70, '王大雷': 68, '张玉宁': 68,
};

const POS_LIST = ['ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'CB', 'GK'];

let cachedDb = null;

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 懒加载生成 10,000 名唯一世界球员（确定性种子，约 12ms 完成）
export function getWorldPlayerDb() {
  if (cachedDb) return cachedDb;
  const rng = mulberry32(20261225);
  const allClubs = WORLD_CLUBS_FLAT.length ? WORLD_CLUBS_FLAT : CLUB_TIERS.flatMap((t) => t.clubs.map((c) => ({ name: c.name, tier: t.tier })));
  const db = [];
  const usedReal = new Set();

  // 1) 注入完整真实俱乐部阵容（含首发 + 替补席，165+ 家真实俱乐部共 1,880+ 位 FM 校准真实球员！）
  const ALL_REAL_SQUADS = { ...REAL_SQUADS_FULL, ...REAL_SQUADS_EXTRA, ...REAL_SQUADS_BATCH3, ...REAL_SQUADS_BATCH4, ...REAL_SQUADS_COMPLETE_A, ...REAL_SQUADS_COMPLETE_B, ...REAL_SQUADS_WORLD_C };
  Object.entries(ALL_REAL_SQUADS).forEach(([clubName, roster]) => {
    roster.forEach(([name, pos, age, ovr, pa, nat]) => {
      const key = `${name}_${clubName}`;
      if (usedReal.has(key)) return;
      usedReal.add(key);
      const cal = calibrateRealPlayerOvr(ovr, pa, nat);
      db.push({
        id: db.length + 1,
        name,
        nat,
        club: clubName,
        pos: resolveRealPlayerPos(name, pos),
        ovr: cal.ovr,
        pa: cal.pa,
        age,
        real: true,
      });
    });
  });

  // 2) 注入额外著名球星（日职联 / 沙特联 / 美职联 / 葡超 / 土超 / 中超妖人）
  EXTRA_REAL_PLAYERS_FULL.forEach(([name, club, pos, age, ovr, pa, nat]) => {
    const key = `${name}_${club}`;
    if (usedReal.has(key)) return;
    usedReal.add(key);
    const cal = calibrateRealPlayerOvr(ovr, pa, nat);
    db.push({
      id: db.length + 1,
      name,
      nat,
      club,
      pos,
      ovr: cal.ovr,
      pa: cal.pa,
      age,
      real: true,
    });
  });

  // 3) 确定性扩充至整整 10,000 名全球球员（彻底杜绝数字后缀！）
  // 虚拟球员严格定位为低级别联赛 / 预备队 / 青训底层陪衬，绝不抢真实球星榜单与豪门阵容！
  const fillerClubs = allClubs.filter((c) => !ALL_REAL_SQUADS[c.name]);
  const genClubPool = fillerClubs.length >= 20 ? fillerClubs : allClubs;
  const TARGET = 10000;
  const usedNames = new Set(db.map((p) => p.name));
  const midTokens = ['·德·', '·拉·', '·桑·', '·达·', '·范·', '·圣·'];
  let attempts = 0;
  while (db.length < TARGET) {
    attempts += 1;
    const pool = POOLS[Math.floor(rng() * POOLS.length)];
    const f = pool.first[Math.floor(rng() * pool.first.length)];
    const l = pool.last[Math.floor(rng() * pool.last.length)];
    let name = pool.nat === '中国' || pool.nat === '日本' || pool.nat === '韩国' ? `${l}${f}` : `${f}·${l}`;
    if (usedNames.has(name)) {
      if (pool.nat === '中国') {
        const extraChar = pool.first[Math.floor(rng() * pool.first.length)].slice(0, 1);
        name = `${l}${extraChar}${f.slice(-1)}`;
      } else if (pool.nat === '日本' || pool.nat === '韩国') {
        continue;
      } else {
        const mid = midTokens[Math.floor(rng() * midTokens.length)];
        name = `${f}${mid}${l}`;
      }
      if (usedNames.has(name) && attempts < 120000) continue;
    }
    usedNames.add(name);
    const clubObj = genClubPool[Math.floor(rng() * genClubPool.length)];
    const age = 15 + Math.floor(rng() * 24);
    // 写实钟形低中位分布（均集中在 45~65，极少数替补/边缘人最高 73，绝对不会压过真实球星！）
    const tierBase = clubObj.tier === 4 ? 62 : clubObj.tier === 3 ? 58 : clubObj.tier === 2 ? 53 : 46;
    const bell = (rng() + rng() - 1) * 10; // [-10, +10] 集中于 0
    const isRareGem = rng() < 0.012;
    const rawOvr = Math.round(tierBase + bell - (age < 19 ? 5 : 0) + (isRareGem ? 4 : 0));
    const ovr = Math.max(40, Math.min(isRareGem ? 73 : 69, rawOvr));
    const paCap = isRareGem ? 78 : 73;
    const pa = Math.min(paCap, ovr + (age <= 19 ? 4 + Math.floor(rng() * 7) : age <= 24 ? 1 + Math.floor(rng() * 5) : Math.floor(rng() * 2)));
    db.push({
      id: db.length + 1,
      name,
      nat: pool.nat,
      club: clubObj.name,
      pos: POS_LIST[Math.floor(rng() * POS_LIST.length)],
      ovr,
      pa,
      age,
      real: false,
    });
  }

  db.sort((a, b) => b.ovr - a.ovr || (b.real ? 1 : 0) - (a.real ? 1 : 0));
  db.forEach((p, idx) => { p.rank = idx + 1; });
  cachedDb = db;
  return cachedDb;
}

export function searchWorldPlayers({ query = '', pos = '', filter = 'top' } = {}, limit = 40) {
  const db = getWorldPlayerDb();
  const q = query.trim().toLowerCase();
  const results = [];
  for (let i = 0; i < db.length; i++) {
    const p = db[i];
    if (filter === 'real' && !p.real) continue;
    if (filter === 'wonderkid' && (p.age > 20 || p.ovr < 68)) continue;
    if (pos && p.pos !== pos) continue;
    const isCr7Q = /阿伟罗|cr7|ronaldo|克里斯蒂亚诺|总裁/.test(q);
    const isMessiQ = /messi|梅老板|里奥|球王/.test(q);
    if (q && !p.name.toLowerCase().includes(q) && !p.club.toLowerCase().includes(q) && !p.nat.toLowerCase().includes(q) && !(isCr7Q && p.name === 'C罗') && !(isMessiQ && p.name === '梅西')) continue;
    results.push(p);
    if (results.length >= limit) break;
  }
  return results;
}

export function getPlayerWorldRank(playerOvr) {
  const db = getWorldPlayerDb();
  let lo = 0;
  let hi = db.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (db[mid].ovr > playerOvr) lo = mid + 1;
    else hi = mid;
  }
  return { rank: lo + 1, total: db.length };
}
