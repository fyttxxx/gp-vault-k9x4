// 核心游戏模拟引擎：球员创建、青训抽取、属性成长、俱乐部/赛程/转会/国家队/赛季结算/退役

import {
  ACADEMIES, FAMILY_BACKGROUNDS, BODY_TYPES, PREFERRED_FEET, INJURY_TRAITS, NIGHTLIFE_ITEMS,
  WEDDING_TIERS, PARTNER_TEMPERS, STAR_WAGS_POOL, AGENTS_POOL, ERA_RIVAL_POOL,
  PARTNER_NAMES, PARTNER_ROLES, BABY_NAMES_FIRST, REAL_CLUB_PLAYERS, REAL_PLAYER_RATINGS, REAL_STAR_POOL, SQUAD_LADDER, BOOTS_SHOP,
  PARTNER_CAREERS, FAMILY_PETS, FAMILY_EXPENSE_ITEMS, CHILD_FUND_ITEMS,
  RARITY_META, NATIONALITIES, POSITIONS, GK_PLAYSTYLES, ALL_STAT_KEYS,
  STAT_CATEGORIES, STAT_META, TRAIT_POOL, MATCH_SKILLS, SKILL_TIER_BY_LV, TRAINERS,
  CLUB_TIERS, ENDORSEMENTS, COMMERCIAL_GIGS, ASSETS, INVESTMENTS, EMPIRE_UPGRADES, PRO_SERVICES, FORMATIONS, resolveRealPlayerPos, calibrateRealPlayerOvr, GOAT_LEGENDS,
  CN_SURNAMES, CN_GIVEN, EURO_NAMES, OPPONENT_POOLS, LICENSE_LEVELS,
} from './config.js?b=93d997a463';
import { REAL_SQUADS_FULL } from './realPlayersData.js?b=93d997a463';
import { REAL_SQUADS_EXTRA } from './realPlayersDataMore.js?b=93d997a463';
import { REAL_SQUADS_BATCH3 } from './realPlayersDataBatch3.js?b=93d997a463';
import { REAL_SQUADS_BATCH4 } from './realPlayersDataBatch4.js?b=93d997a463';
import { REAL_SQUADS_COMPLETE_A } from './realPlayersDataCompleteA.js?b=93d997a463';
import { REAL_SQUADS_COMPLETE_B } from './realPlayersDataCompleteB.js?b=93d997a463';
import { REAL_SQUADS_WORLD_C } from './realPlayersDataWorldC.js?b=93d997a463';
import { getWorldPlayerDb } from './playerDb.js?b=93d997a463';
import { setCustomClubVisual } from './realAssets.js?b=93d997a463';
import {
  COUNTRY_PYRAMIDS, EXTRA_REAL_LEAGUE_POOLS, YOUTH_POOLS_BY_COUNTRY,
  ASIA_CONTINENTAL_POOL, SA_CONTINENTAL_POOL, LEAGUE_META_MAP, LOWER_CLUB_STRENGTH_MAP,
  REAL_YOUTH_LEAGUE_LABELS, REAL_YOUTH_CUP_NAMES, REAL_RESERVE_LEAGUE_CONFIG,
  getOfficialReserveClubName, getYouthPoolForLevel,
  getCountryPyramid, getPoolCommercialIdx, calcAcquireClubCost,
} from './leaguePyramids.js?b=93d997a463';

export { COUNTRY_PYRAMID_LIST_EXPORT };
const COUNTRY_PYRAMID_LIST_EXPORT = COUNTRY_PYRAMIDS;
export { COUNTRY_PYRAMIDS, LEAGUE_META_MAP, calcAcquireClubCost, getCountryPyramid, getPoolCommercialIdx };

const ALL_REAL_SQUADS = { ...REAL_SQUADS_FULL, ...REAL_SQUADS_EXTRA, ...REAL_SQUADS_BATCH3, ...REAL_SQUADS_BATCH4, ...REAL_SQUADS_COMPLETE_A, ...REAL_SQUADS_COMPLETE_B, ...REAL_SQUADS_WORLD_C };
import { CAREER_EVENTS, buildMediaHeadline } from './events.js?b=93d997a463';

export function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Fisher-Yates 真洗牌：保证每个赛季赛程顺序与对手排列完全不同
function shuffleArr(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// 欧战淘汰赛逐轮变强抽签（保留 12%–20% 黑马爆冷概率！）
function pickProgressiveEuroOpp(pool, stage, beatenNames = []) {
  const beatenSet = new Set(beatenNames || []);
  const fresh = pool.filter((o) => !beatenSet.has(o.name));
  const base = fresh.length ? fresh : pool;
  if (!base.length) return null;
  const withStr = base.map((o) => ({ ...o, _str: o.isOwnedClub ? (o.strength || 80) : getRealClubStrength(o.name, 79) }));
  const sortedAsc = [...withStr].sort((a, b) => a._str - b._str);
  const ownedCand = withStr.find((o) => o.isOwnedClub);
  if (ownedCand && Math.random() < 0.28) {
    return { name: ownedCand.name, short: ownedCand.short || ownedCand.name.slice(0, 4), strength: ownedCand._str, isDarkHorse: false, isOwnerDerby: true };
  }
  const n = sortedAsc.length;
  const sliceRange = (lowRatio, highRatio) => {
    const lo = Math.max(0, Math.floor(n * lowRatio));
    const hi = Math.max(lo + 1, Math.ceil(n * highRatio));
    return sortedAsc.slice(lo, hi);
  };
  const cfg = {
    playoff: { normal: [0.0, 0.55], darkHorseChance: 0.16, dark: [0.45, 0.78] },
    r16: { normal: [0.28, 0.76], darkHorseChance: 0.20, dark: [0.0, 0.35] },
    qf: { normal: [0.58, 0.90], darkHorseChance: 0.16, dark: [0.22, 0.58] },
    semi: { normal: [0.76, 1.0], darkHorseChance: 0.14, dark: [0.42, 0.74] },
    final: { normal: [0.82, 1.0], darkHorseChance: 0.12, dark: [0.52, 0.80] },
  }[stage] || { normal: [0.4, 0.9], darkHorseChance: 0.15, dark: [0.1, 0.5] };
  const isDarkHorse = Math.random() < cfg.darkHorseChance;
  const bucket = isDarkHorse ? sliceRange(cfg.dark[0], cfg.dark[1]) : sliceRange(cfg.normal[0], cfg.normal[1]);
  const chosen = pick(bucket.length ? bucket : sortedAsc);
  return { name: chosen.name, short: chosen.short || chosen.name.slice(0, 2), strength: chosen._str, isDarkHorse, isOwnerDerby: Boolean(chosen.isOwnedClub) };
}

const UCL_EXTRA_CLUBS = [
  { name: '拜仁慕尼黑', short: '拜仁' }, { name: '多特蒙德', short: '多特' },
  { name: '勒沃库森', short: '药厂' }, { name: '莱比锡红牛', short: '莱比锡' },
  { name: '曼彻斯特城', short: '曼城' }, { name: '利物浦', short: '利物浦' },
  { name: '阿森纳', short: '阿森纳' }, { name: '切尔西', short: '切尔西' },
  { name: '热刺', short: '热刺' }, { name: '曼联', short: '曼联' },
  { name: '皇家马德里', short: '皇马' }, { name: '巴塞罗那', short: '巴萨' },
  { name: '马德里竞技', short: '马竞' }, { name: '国际米兰', short: '国米' },
  { name: 'AC米兰', short: '米兰' }, { name: '尤文图斯', short: '尤文' },
  { name: '那不勒斯', short: '那不勒斯' }, { name: '亚特兰大', short: '亚特兰大' },
  { name: '巴黎圣日耳曼', short: '巴黎' }, { name: '摩纳哥', short: '摩纳哥' },
  { name: '本菲卡', short: '本菲卡' }, { name: '波尔图', short: '波尔图' },
  { name: '葡萄牙体育', short: '葡体' }, { name: '阿贾克斯', short: '阿贾克斯' },
  { name: '埃因霍温', short: 'PSV' }, { name: '费耶诺德', short: '费耶诺德' },
  { name: '凯尔特人', short: '凯尔特人', pot: 3 }, { name: '布鲁日', short: '布鲁日', pot: 3 },
  { name: '加拉塔萨雷', short: '加拉塔', pot: 3 }, { name: '费内巴切', short: '费内巴切', pot: 3 },
  { name: '萨尔茨堡红牛', short: '萨堡', pot: 3 }, { name: '顿涅茨克矿工', short: '矿工', pot: 3 },
  { name: '奥林匹亚科斯', short: '奥林', pot: 3 },
  { name: '哥本哈根', short: '哥本', pot: 4 }, { name: '博德闪耀', short: '博德', pot: 4 },
  { name: '贝尔格莱德红星', short: '红星', pot: 4 }, { name: '萨格勒布迪纳摩', short: '迪纳摩', pot: 4 },
  { name: '布拉格斯巴达', short: '斯巴达', pot: 4 }, { name: '中日德兰', short: '中日德兰', pot: 4 },
  { name: '格拉茨风暴', short: '格拉茨', pot: 4 }, { name: '年轻人', short: '年轻人', pot: 4 },
  { name: '马尔默', short: '马尔默', pot: 4 }, { name: '费伦茨瓦罗斯', short: '费伦茨', pot: 4 },
  { name: '卡拉巴赫', short: '卡拉巴赫', pot: 4 }, { name: '卢多戈雷茨', short: '卢多', pot: 4 },
  { name: '布拉迪斯拉发', short: '布拉迪', pot: 4 }, { name: '帕福斯', short: '帕福斯', pot: 4 },
  { name: '谢里夫', short: '谢里夫', pot: 4 }, { name: '阿拉木图凯拉特', short: '凯拉特', pot: 4 },
];

function getExpandedEuroPool(clubName, domesticSet) {
  const merged = new Map();
  [...OPPONENT_POOLS.pro, ...UCL_EXTRA_CLUBS].forEach((o) => {
    if (o.name !== clubName && !domesticSet.has(o.name) && !merged.has(o.name)) {
      merged.set(o.name, o);
    }
  });
  const foreign = [...merged.values()];
  return foreign.length >= 8 ? foreign : [...OPPONENT_POOLS.pro, ...UCL_EXTRA_CLUBS].filter((o) => o.name !== clubName);
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function formatMoney(n) {
  const num = Number(n || 0);
  if (Math.abs(num) >= 100000000) return `${(num / 100000000).toFixed(2)}亿`;
  if (Math.abs(num) >= 10000) return `${(num / 10000).toFixed(1)}万`;
  return `${Math.round(num).toLocaleString('zh-CN')}`;
}

export function formatXp(n) {
  const num = Math.round(Number(n || 0));
  if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
  return `${num}`;
}

export function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${y}年${m}月${d}日`;
}

export function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function randomPlayerName(natCode = 'CN') {
  if (natCode === 'CN') return pick(CN_SURNAMES) + pick(CN_GIVEN);
  if (natCode === 'JP' && REGEN_NAME_POOLS?.日本) {
    return pick(REGEN_NAME_POOLS.日本.surnames) + pick(REGEN_NAME_POOLS.日本.given);
  }
  if (natCode === 'KR' && REGEN_NAME_POOLS?.韩国) {
    return pick(REGEN_NAME_POOLS.韩国.surnames) + pick(REGEN_NAME_POOLS.韩国.given);
  }
  const bankMap = {
    ES: 'ES', AR: 'ES', UY: 'ES', CO: 'ES', CL: 'ES',
    EN: 'EN', US: 'EN',
    DE: 'DE', AT: 'DE', CH: 'DE', NL: 'DE', DK: 'DE', SE: 'DE', NO: 'DE', PL: 'DE', UA: 'DE', HR: 'DE', RS: 'DE', TR: 'DE',
    FR: 'FR', BE: 'FR', MA: 'FR', SN: 'FR', CI: 'FR', NG: 'FR',
    IT: 'IT', PT: 'PT', BR: 'PT',
  };
  const bk = bankMap[natCode] && YOUTH_NAME_BANKS?.[bankMap[natCode]];
  if (bk && bk.f?.length && bk.l?.length) return `${pick(bk.f)}·${pick(bk.l)}`;
  return pick(EURO_NAMES);
}

// 青训学院概率抽取（SSR 8% / SR 20% / R 36% / N 36%）
export function rollAcademy(guaranteedRare = false) {
  const r = Math.random() * 100;
  let rarity = 'N';
  if (guaranteedRare) {
    rarity = r < 24 ? 'SSR' : 'SR';
  } else if (r < 8) {
    rarity = 'SSR';
  } else if (r < 28) {
    rarity = 'SR';
  } else if (r < 64) {
    rarity = 'R';
  }
  const pool = ACADEMIES.filter((a) => a.rarity === rarity);
  return pick(pool);
}

// 家庭出身概率抽取（按权重抽取）
export function rollFamily() {
  const total = FAMILY_BACKGROUNDS.reduce((sum, f) => sum + f.weight, 0);
  let r = Math.random() * total;
  for (const f of FAMILY_BACKGROUNDS) {
    r -= f.weight;
    if (r <= 0) return f;
  }
  return FAMILY_BACKGROUNDS[2];
}

// 按位置偏好抽取真实身体天赋（身高体型、精确身高体重、惯用脚、伤病体质）
export function rollPhysical(position = 'ST') {
  let body;
  const r = Math.random();
  if (position === 'CB' || position === 'LB' || position === 'RB' || position === 'GK') {
    body = r < 0.35 ? BODY_TYPES[3] : r < 0.78 ? BODY_TYPES[2] : BODY_TYPES[1];
  } else if (position === 'LW' || position === 'RW' || position === 'CAM') {
    body = r < 0.42 ? BODY_TYPES[0] : r < 0.85 ? BODY_TYPES[1] : BODY_TYPES[2];
  } else if (position === 'ST') {
    body = r < 0.2 ? BODY_TYPES[0] : r < 0.55 ? BODY_TYPES[1] : r < 0.85 ? BODY_TYPES[2] : BODY_TYPES[3];
  } else {
    body = r < 0.25 ? BODY_TYPES[0] : r < 0.72 ? BODY_TYPES[1] : BODY_TYPES[2];
  }
  const heightCm = randInt(body.heightRange[0], body.heightRange[1]);
  const weightKg = randInt(body.weightRange[0], body.weightRange[1]);

  const pickWeighted = (list) => {
    const total = list.reduce((sum, x) => sum + x.weight, 0);
    let roll = Math.random() * total;
    for (const item of list) {
      roll -= item.weight;
      if (roll <= 0) return item;
    }
    return list[0];
  };

  const foot = pickWeighted(PREFERRED_FEET);
  const injuryTrait = pickWeighted(INJURY_TRAITS);
  return {
    bodyTypeId: body.id,
    bodyTypeName: body.name,
    heightCm,
    weightKg,
    preferredFootId: foot.id,
    preferredFootName: foot.name,
    footChanceBonus: foot.chanceBonus,
    injuryTraitId: injuryTrait.id,
    injuryTraitName: injuryTrait.name,
    injuryTraitRarity: injuryTrait.rarity,
    injuryMult: injuryTrait.injuryMult,
    bodyDesc: body.desc,
    footDesc: foot.desc,
    injuryDesc: injuryTrait.desc,
  };
}

// ==================== 球员模式：实时冲刺目标钩子 & 联赛金靴竞逐 ====================
export function buildPlayerGoals(state) {
  const goals = [];
  const p = state.player;
  const ovr = calcOvr(p);
  const ss = state.seasonStats || { apps: 0, goals: 0, assists: 0, mvps: 0 };
  const curLadder = SQUAD_LADDER.find((l) => l.id === state.club.squadLevel);
  if (curLadder?.nextId) {
    const nxt = SQUAD_LADDER.find((l) => l.id === curLadder.nextId);
    if (nxt) {
      goals.push({
        label: `晋升【${nxt.label}】门槛`,
        cur: ovr,
        target: nxt.minOvr,
        text: ovr >= nxt.minOvr ? '✅ 已达标！季末自动升级' : `${ovr}/${nxt.minOvr} OVR（差 ${nxt.minOvr - ovr}）`,
        pct: clamp(Math.round((ovr / Math.max(1, nxt.minOvr)) * 100), 5, 100),
      });
    }
  }
  const isGk = p.position === 'GK';
  if (isGk) {
    const csNow = ss.cleanSheets || 0;
    const csTarget = csNow < 5 ? 5 : csNow < 10 ? 10 : csNow < 15 ? 15 : csNow < 20 ? 20 : Math.ceil((csNow + 1) / 5) * 5;
    goals.push({
      label: `本季 ${csTarget} 场零封冲刺`,
      cur: csNow,
      target: csTarget,
      text: `${csNow}/${csTarget} 零封`,
      pct: clamp(Math.round((csNow / csTarget) * 100), 2, 100),
    });
  } else {
    const gTarget = ss.goals < 10 ? 10 : ss.goals < 20 ? 20 : ss.goals < 30 ? 30 : Math.ceil((ss.goals + 1) / 10) * 10;
    goals.push({
      label: `本季 ${gTarget} 球冲刺`,
      cur: ss.goals,
      target: gTarget,
      text: `${ss.goals}/${gTarget} 球`,
      pct: clamp(Math.round((ss.goals / gTarget) * 100), 2, 100),
    });
  }
  const hs = state.hotStreak || 0;
  goals.push({
    label: hs >= 3 ? '🌋 延续封神连场纪录' : '🔥 冲击 3 场封神脚感',
    cur: hs,
    target: Math.max(3, hs + 1),
    text: hs >= 3 ? `已连续 ${hs} 场爆发！` : `已连火 ${hs}/3 场`,
    pct: clamp(Math.round((hs / Math.max(3, hs)) * 100), 5, 100),
  });
  return goals.slice(0, 3);
}

export function getPlayerGoldenBootRace(state) {
  const ss = state.seasonStats || { apps: 0, goals: 0, cleanSheets: 0 };
  const lg = String(state.club?.league || '');
  const apps = Math.max(1, ss.apps || 1);
  if (state.player?.position === 'GK') {
    const gkRivalsMap = {
      西甲: [['库尔图瓦', '皇马', 0.44], ['奥布拉克', '马竞', 0.46], ['特尔施特根', '巴萨', 0.42], ['乌奈·西蒙', '毕巴', 0.36]],
      英超: [['拉亚', '阿森纳', 0.45], ['阿利松', '利物浦', 0.42], ['埃德森', '曼城', 0.40], ['大马丁', '维拉', 0.34]],
      德甲: [['诺伊尔', '拜仁', 0.44], ['科贝尔', '多特', 0.36], ['赫拉德茨基', '药厂', 0.38], ['古拉奇', '莱比锡', 0.34]],
      意甲: [['索默', '国米', 0.48], ['迈尼昂', '米兰', 0.40], ['梅雷特', '那不勒斯', 0.42], ['迪格雷戈里奥', '尤文', 0.44]],
      法甲: [['多纳鲁马', '巴黎', 0.42], ['舍瓦利耶', '里尔', 0.38], ['鲁利', '马赛', 0.32], ['布尔卡', '尼斯', 0.36]],
      中超: [['颜骏凌', '海港', 0.42], ['王大雷', '泰山', 0.38], ['侯森', '国安', 0.34], ['刘殿座', '三镇', 0.34]],
    };
    const key = Object.keys(gkRivalsMap).find((k) => lg.includes(k));
    const rivals = (gkRivalsMap[key] || gkRivalsMap['西甲']).filter(([n]) => n !== state.player.name);
    const rows = [
      { name: state.player.name, club: state.club.shortName || state.club.name, goals: ss.cleanSheets || 0, cleanSheets: ss.cleanSheets || 0, isGlove: true, isMe: true },
      ...rivals.map(([name, club, rate], idx) => {
        const cs = Math.max(0, Math.round(apps * rate + Math.sin((state.seasonYear || 2026) * 3 + idx * 7) * 1.1));
        return { name, club, goals: cs, cleanSheets: cs, isGlove: true, isMe: false };
      }),
    ];
    return rows.sort((a, b) => b.cleanSheets - a.cleanSheets || Number(b.isMe) - Number(a.isMe));
  }
  const rivalsMap = {
    西甲: [['姆巴佩', '皇马', 0.86], ['莱万多夫斯基', '巴萨', 0.78], ['维尼修斯', '皇马', 0.58], ['格列兹曼', '马竞', 0.52]],
    英超: [['哈兰德', '曼城', 0.92], ['萨拉赫', '利物浦', 0.74], ['伊萨克', '纽卡', 0.62], ['帕尔默', '切尔西', 0.58]],
    德甲: [['凯恩', '拜仁', 0.90], ['吉拉西', '多特', 0.66], ['穆西亚拉', '拜仁', 0.48], ['博尼费斯', '药厂', 0.55]],
    意甲: [['劳塔罗', '国米', 0.72], ['弗拉霍维奇', '尤文', 0.60], ['卢卡库', '那不勒斯', 0.58], ['莱奥', '米兰', 0.48]],
    法甲: [['登贝莱', '巴黎', 0.62], ['巴尔科拉', '巴黎', 0.56], ['格林伍德', '马赛', 0.55], ['戴维', '里尔', 0.60]],
    中超: [['武磊', '海港', 0.82], ['克雷桑', '泰山', 0.66], ['法比奥', '国安', 0.62], ['莱昂纳多', '浙江', 0.58]],
  };
  const key = Object.keys(rivalsMap).find((k) => lg.includes(k));
  const rivals = (rivalsMap[key] || rivalsMap['西甲']).filter(([n]) => n !== state.player.name);
  const rows = [
    { name: state.player.name, club: state.club.shortName || state.club.name, goals: ss.goals || 0, isMe: true },
    ...rivals.map(([name, club, rate], idx) => ({
      name,
      club,
      goals: Math.max(0, Math.round(apps * rate + Math.sin((state.seasonYear || 2026) * 3 + idx * 7) * 1.6)),
      isMe: false,
    })),
  ];
  return rows.sort((a, b) => b.goals - a.goals || Number(b.isMe) - Number(a.isMe));
}

// 获取门将当前风格配置（默认传统门线型，可选出球型/清道夫门卫）
export function getGkStyleConfig(player, styleOverride = null) {
  const sid = styleOverride || player?.gkStyle || 'shot_stopper';
  return GK_PLAYSTYLES[sid] || GK_PLAYSTYLES.shot_stopper;
}

// 切换门将风格并同步放宽该风格新增计分属性的潜力上限
export function setGkStyle(state, styleId) {
  if (!state?.player || state.player.position !== 'GK') {
    return { ok: false, reason: '仅门将位置可切换门将风格' };
  }
  const styleCfg = GK_PLAYSTYLES[styleId];
  if (!styleCfg) return { ok: false, reason: '未知门将风格' };
  state.player.gkStyle = styleCfg.id;
  if (!state.player.caps) state.player.caps = {};
  const st = state.player.stats || {};
  const gkKeys = ['gkReflexes', 'gkDiving', 'gkHandling', 'gkPositioning', 'gkKicking'];
  const gkCapRef = Math.max(84, Math.round(gkKeys.reduce((s, k) => s + (state.player.caps[k] || 84), 0) / gkKeys.length));
  Object.keys(styleCfg.weights).forEach((k) => {
    state.player.caps[k] = clamp(Math.max(state.player.caps[k] || 78, (st[k] || 50) + 8, gkCapRef - 2), 45, 99);
  });
  refreshSquadRole(state);
  const ovr = calcOvr(state.player);
  addLog(state, `${styleCfg.icon} 已切换门将风格为【${styleCfg.name}】（参考：${styleCfg.refs}），当前 OVR ${ovr}！`);
  return { ok: true, style: styleCfg, ovr };
}

// 实况比例现代门将总评拆解（支持门线型 / 出球型 / 清道夫门卫三种风格实时计算与预览）
export function calcGkOvrBreakdown(player, styleOverride = null) {
  const styleCfg = getGkStyleConfig(player, styleOverride);
  const weights = styleCfg.weights;
  const stats = player?.stats || {};
  const groupDefs = styleCfg.groups;
  let base = 0;
  const terms = [];
  const groups = groupDefs.map((g) => {
    let gWeight = 0;
    let gContrib = 0;
    const gTerms = g.keys.map((key) => {
      const w = weights[key] || 0;
      const val = stats[key] ?? 40;
      const contrib = val * w;
      base += contrib;
      gWeight += w;
      gContrib += contrib;
      const term = {
        key,
        name: STAT_META[key]?.name || key,
        val,
        weight: w,
        weightPct: Math.round(w * 100),
        contrib: Number(contrib.toFixed(1)),
        groupId: g.id,
      };
      terms.push(term);
      return term;
    });
    return {
      id: g.id,
      label: g.label,
      weightPct: Math.round(gWeight * 100),
      contrib: Number(gContrib.toFixed(1)),
      terms: gTerms,
    };
  });
  const fam = player?.posFamiliarity?.GK ?? 50;
  // 门将专精修正：外场客串守门（熟练 < 50）惩罚 -4，专职门将 ≥80 奖励 +1.5
  const famMod = fam >= 80 ? 1.5 : fam >= 50 ? 0 : -4;
  return {
    base: Number(base.toFixed(1)),
    fam,
    famMod,
    ovr: clamp(Math.round(base + famMod), 35, 99),
    styleId: styleCfg.id,
    styleName: styleCfg.name,
    terms,
    groups,
  };
}

// 按指定位置独立计算球员在该位置的真实总评（门将副位踢前锋严格按前锋属性计算，绝不沿用门将总评！）
export function calcOvrAtPosition(player, posCode = player?.position) {
  const code = POSITIONS[posCode] ? posCode : (player?.position || 'ST');
  if (code === 'GK') {
    return calcGkOvrBreakdown(player).ovr;
  }
  const pos = POSITIONS[code] || POSITIONS.ST;
  let weighted = 0;
  let wSum = 0;
  for (const [k, w] of Object.entries(pos.weights)) {
    weighted += (player?.stats?.[k] || 40) * w;
    wSum += w;
  }
  const base = wSum > 0 ? weighted / wSum : 50;
  // 位置熟练度对总评有微小加成/惩罚
  const fam = player?.posFamiliarity?.[code] ?? 35;
  const famMod = fam >= 80 ? 1.5 : fam >= 50 ? 0 : -2;
  return clamp(Math.round(base + famMod), 35, 99);
}

// 计算综合评分 OVR（默认取当前主打位置）
export function calcOvr(player) {
  return calcOvrAtPosition(player, player?.position || 'ST');
}

// 升级所需总经验（阶梯递增）
export function xpForNextLevel(level) {
  return Math.round(60000 + (level - 1) * 28000);
}

// 计算单点属性升级实价（严格对齐参考图：★核心半价、非核心x1.6、80+ x2 / 90+ x4 / 96+ x8）
export function getStatUpgradeInfo(player, statKey) {
  const meta = STAT_META[statKey];
  const pos = POSITIONS[player.position] || POSITIONS.ST;
  const isGkPos = player.position === 'GK';
  const gkCfg = isGkPos ? getGkStyleConfig(player) : null;
  const isCore = isGkPos ? gkCfg.core.includes(statKey) : pos.core.includes(statKey);
  const isGkWeightedSub = isGkPos && !isCore && Boolean(gkCfg.weights[statKey]);
  const current = player.stats[statKey];
  const cap = player.caps[statKey];

  // 同类守恒规则：外场按组内最低值+15；门将仅限制「门将五维」组内均衡，绝不因射术/任意球/盘带锁死门将冷静/长传/控球/弹跳！
  const cat = STAT_CATEGORIES.find((c) => c.id === meta.category);
  const catMin = Math.min(...cat.stats.map((s) => player.stats[s.key]));
  const blockedByBalance = (isGkPos && meta.category !== 'goalkeeping') ? false : current >= catMin + 15;
  const atCap = current >= cap;

  let tierMult = 1;
  if (current >= 96) tierMult = 8;
  else if (current >= 90) tierMult = 4;
  else if (current >= 80) tierMult = 2;

  const base = 15000;
  // 门将成长节奏平衡：8 项核心 ×0.65（告别旧版纯5维半价秒满），7 项关联 ×0.85，纯外场 ×1.6
  const roleMult = isGkPos
    ? (isCore ? 0.65 : isGkWeightedSub ? 0.85 : 1.6)
    : (isCore ? 0.5 : 1.6);
  const cost = Math.round(base * roleMult * tierMult);

  return {
    current,
    cap,
    isCore,
    isGkWeightedSub,
    roleMult,
    cost,
    catMin,
    blockedByBalance,
    atCap,
    canAfford: player.xpPool >= cost && !atCap && !blockedByBalance,
  };
}

// 估算当前球员身价（写实转会市场标尺：60≈200万 / 70≈1200万 / 80≈5500万 / 85≈1亿 / 90≈1.7亿 / 94≈2.4亿！）
export function calcMarketValue(state, opts = {}) {
  const { player, club } = state;
  const ovr = calcOvr(player);
  const ageFactor = player.age <= 20 ? 1.38 : player.age <= 24 ? 1.48 : player.age <= 28 ? 1.25 : player.age <= 31 ? 0.85 : player.age <= 34 ? 0.5 : 0.28;
  // 市场身价会随剩余合同年限自然波动；而计算违约金基数时传 ignoreContractYears 避免合同期违约金逐年缩水！
  const contractFactor = opts.ignoreContractYears
    ? 1.14
    : (0.72 + Math.min(4, club.contractYears || 1) * 0.14);
  const formVal = state.recentRatings.length
    ? state.recentRatings.reduce((a, b) => a + b, 0) / state.recentRatings.length
    : 6.5;
  const formFactor = 0.78 + (formVal - 5.5) * 0.15;
  const baseScale = ovr >= 60
    ? Math.pow(ovr - 48, 2.85) * 2450
    : Math.pow(Math.max(ovr - 30, 8), 2.15) * 1800;
  const raw = baseScale * ageFactor * contractFactor * formFactor;
  return Math.max(300000, Math.round(raw / 100000) * 100000);
}

// 写实违约金 / 买断费计算（参考真实足坛：西甲豪门新星/顶星普遍 5亿~10亿，T4 豪门 3.5x~5x 身价！）
export function calcRealisticReleaseClause(state, opts = {}) {
  const ovr = opts.ovr ?? calcOvr(state.player);
  const age = opts.age ?? state.player.age;
  const mv = opts.mv ?? calcMarketValue(state, { ignoreContractYears: true });
  const tier = opts.tier ?? state.club.tier ?? 1;
  const league = opts.league ?? state.club.league ?? '';
  const clubName = opts.clubName ?? state.club.name ?? '';
  const isYouth = /(U15|U17|U19)/.test(clubName);
  const isLaLiga = /西甲/.test(league) || /巴塞罗那|皇家马德里|马德里竞技/.test(clubName);

  if (isYouth) {
    if (isLaLiga || tier >= 4) return ovr >= 68 ? 100000000 : 50000000;
    return Math.max(5000000, Math.round((mv * 3.0) / 1000000) * 1000000);
  }
  if (isLaLiga && tier >= 4) {
    if (ovr >= 85 || (age <= 22 && ovr >= 80)) return 1000000000; // 10亿欧“防挖角条款”
    if (ovr >= 79) return 500000000; // 5亿欧
    if (ovr >= 73) return 250000000; // 2.5亿欧
    return 100000000; // 1亿欧
  }
  if (tier >= 4) {
    const mult = ovr >= 85 ? 5.0 : ovr >= 78 ? 4.2 : 3.5;
    const floor = ovr >= 84 ? 300000000 : ovr >= 78 ? 180000000 : 120000000;
    return Math.min(1000000000, Math.max(floor, Math.round((mv * mult) / 1000000) * 1000000));
  }
  if (tier === 3) {
    return Math.min(500000000, Math.max(40000000, Math.round((mv * 3.2) / 1000000) * 1000000));
  }
  if (tier === 2) {
    return Math.min(150000000, Math.max(10000000, Math.round((mv * 2.8) / 500000) * 500000));
  }
  return Math.max(3000000, Math.round((mv * 2.4) / 500000) * 500000);
}

// 计算日常训练单次入池经验
export function calcDailyTrainXp(state) {
  const academy = ACADEMIES.find((a) => a.id === state.player.academyId) || ACADEMIES[ACADEMIES.length - 1];
  const rMeta = RARITY_META[academy.rarity];
  const fitnessLv = state.trainers.fitness || 0;
  const discipline = state.personality.discipline || 50;
  const moraleFactor = 0.82 + (state.player.morale / 100) * 0.36;
  const discFactor = 0.88 + (discipline / 100) * 0.28;
  const trainerFactor = 1 + fitnessLv * 0.1;
  const gymBonus = state.assets.includes('gym') ? 1.18 : 1;
  const campLv = state.empire?.levels?.personal_camp || 0;
  const campBonus = 1 + campLv * 0.15;
  const familyBonus = state.player.familyXpMult || 1;
  const injuryFactor = state.player.injuryDays > 0 ? 0.45 : 1;
  const ageFactor = state.player.age <= 21 ? 1.18 : state.player.age <= 27 ? 1.0 : state.player.age <= 31 ? 0.85 : 0.65;

  return Math.round(2400 * rMeta.xpMult * familyBonus * moraleFactor * discFactor * trainerFactor * gymBonus * campBonus * injuryFactor * ageFactor);
}

// 生成完整俱乐部阵容（11首发 + 替补席/轮换球员！优先读取 350+ 真实 FM 名单！）
function buildSquad(clubName, teamStrength, formation, playerPos, playerName, playerOvr) {
  const slots = FORMATIONS[formation] || FORMATIONS['4-3-3'];
  const fullKey = Object.keys(ALL_REAL_SQUADS).find((k) => clubName === k || (clubName.includes(k) && !/(U15|U17|U19|B队|二队)/.test(clubName)));
  const fullRoster = fullKey ? ALL_REAL_SQUADS[fullKey] : null;
  const isCn = /中国|足校|泰山|申花|海港|国安|浙江|星海|江州|南城/.test(clubName);
  const used = new Set();

  const squad = slots.map((slot, idx) => {
    let name, ovr, pa, age = randInt(17, 31);
    if (fullRoster && fullRoster[idx]) {
      const [rName, , rAge, rOvr, rPa, rNat] = fullRoster[idx];
      const cal = calibrateRealPlayerOvr(rOvr, rPa, rNat);
      name = rName; age = rAge; ovr = cal.ovr; pa = cal.pa;
    } else {
      do {
        name = isCn ? pick(CN_SURNAMES) + pick(CN_GIVEN) : pick(EURO_NAMES);
      } while (used.has(name));
      const realRating = REAL_PLAYER_RATINGS[name];
      ovr = realRating ? realRating.ovr : clamp(teamStrength + randInt(-6, 4), 44, 88);
      pa = realRating ? realRating.pa : Math.min(93, ovr + randInt(2, 10));
    }
    used.add(name);
    return {
      id: `tm_${idx}`,
      slotIndex: idx,
      role: slot.role,
      label: slot.label,
      x: slot.x,
      y: slot.y,
      name,
      age,
      ovr,
      pa,
      affinity: randInt(48, 72),
      isOutOfPos: false,
      isMe: false,
    };
  });

  // 构建真实替补席与轮换阵容（无论真实名单多少人，统一用符合当地风格的随机球员补齐到 22 人健康大名单！）
  const bench = [];
  if (fullRoster && fullRoster.length > 11) {
    fullRoster.slice(11).forEach(([rName, rPos, rAge, rOvr, rPa, rNat], bIdx) => {
      const mappedPos = resolveRealPlayerPos(rName, rPos);
      const cal = calibrateRealPlayerOvr(rOvr, rPa, rNat);
      bench.push({
        id: `bn_${bIdx}`,
        name: rName,
        role: mappedPos,
        label: POSITIONS[mappedPos]?.short || mappedPos,
        age: rAge,
        ovr: cal.ovr,
        pa: cal.pa,
        affinity: randInt(48, 72),
        isMe: false,
      });
    });
  }

  const assigned = assignPlayerToSquad(squad, playerPos, playerName, playerOvr, 50);
  syncDisplacedStarterToBench({ name: clubName, squad: assigned.squad, bench }, playerName, []);
  fillMissingBenchPlayers({ name: clubName, strength: teamStrength, squad: assigned.squad, bench }, playerName);
  return { ...assigned, bench };
}

function genLocalSquadFillerName(clubName, country, used) {
  const isCn = country === '中国' || /中国|足校|泰山|申花|海港|国安|浙江|蓉城|津门虎|沧州|南通|河南|三镇|海牛|梅州|新鹏城|亚泰|西海岸|大连|陕西|苏州|无锡|玉昆|铁人|铜梁龙|延边|星海|江州|南城|重庆|深圳|武汉|青岛|长春|广州|北京|上海|天津|山东|成都|南京|昆明|辽宁|河北|石家庄|佛山|广西/.test(clubName || '');
  const bankKey = country === '西班牙' || country === '阿根廷' ? 'ES'
    : country === '英格兰' ? 'EN'
    : country === '德国' ? 'DE'
    : country === '法国' ? 'FR'
    : country === '意大利' ? 'IT'
    : country === '葡萄牙' || country === '巴西' ? 'PT'
    : null;
  const bank = bankKey ? YOUTH_NAME_BANKS[bankKey] : null;
  const fallbackBanks = Object.values(YOUTH_NAME_BANKS).filter(Boolean);
  for (let t = 0; t < 24; t += 1) {
    let name;
    if (isCn) {
      name = pick(CN_SURNAMES) + pick(CN_GIVEN);
    } else if (bank && Math.random() < 0.8) {
      name = `${pick(bank.f)}·${pick(bank.l)}`;
    } else if (t < 12) {
      name = pick(EURO_NAMES);
    } else {
      const fb = pick(fallbackBanks);
      name = `${pick(fb.f)}·${pick(fb.l)}`;
    }
    if (name && !used.has(name) && !isRealPlayerName(name)) return name;
  }
  const fb = pick(fallbackBanks);
  for (let t = 0; t < 16; t += 1) {
    const cand = isCn
      ? `${pick(CN_SURNAMES)}${pick(CN_GIVEN)}${pick(['明', '宇', '晨', '杰'])}`
      : `${pick(fb.f)}·${pick(fb.l)}·${pick(['迪', '卡', '洛', '托'])}`;
    if (!used.has(cand) && !isRealPlayerName(cand)) return cand;
  }
  return isCn
    ? `${pick(CN_SURNAMES)}${pick(CN_GIVEN)}明`
    : `${pick(fb.f)}·${pick(fb.l)}·迪`;
}

// 弱队/缺编俱乐部自动签入符合所在国风格的随机轮换球员，保底补足 22 人大名单（青年梯队 20 人）
export function fillMissingBenchPlayers(club, playerName = '', minBench = null) {
  if (!club || !Array.isArray(club.squad)) return 0;
  if (!Array.isArray(club.bench)) club.bench = [];
  const isYouth = ['U15', 'U17', 'U19'].includes(club.squadLevel) || /(U15|U17|U19)/.test(club.name || '');
  const targetBench = minBench ?? (isYouth ? 9 : 11);
  if (club.bench.length >= targetBench) return 0;

  const country = inferClubCountry(club);
  const baseStr = clamp(Number(club.strength || 65), 40, 90);
  const used = new Set();
  if (playerName) used.add(playerName);
  club.squad.forEach((p) => {
    if (!p) return;
    if (p.name) used.add(p.name);
    if (p.origName) used.add(p.origName);
  });
  club.bench.forEach((b) => {
    if (!b) return;
    if (b.name) used.add(b.name);
    if (b.origName) used.add(b.origName);
  });

  const preferredRoles = ['GK', 'CB', 'LB', 'RB', 'CB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];
  let added = 0;
  while (club.bench.length < targetBench) {
    const roleCounts = {};
    club.bench.forEach((b) => { if (b?.role) roleCounts[b.role] = (roleCounts[b.role] || 0) + 1; });
    let role;
    if ((roleCounts.GK || 0) === 0) {
      role = 'GK';
    } else {
      role = [...preferredRoles].sort((a, b) => (roleCounts[a] || 0) - (roleCounts[b] || 0))[0] || 'CM';
    }
    const name = genLocalSquadFillerName(club.name, country, used);
    used.add(name);
    const age = isYouth ? randInt(15, 19) : randInt(17, 29);
    const ovr = clamp(baseStr + randInt(-10, -2), 38, 82);
    const pa = clamp(ovr + (age <= 21 ? randInt(6, 15) : randInt(1, 6)), ovr, Math.min(89, baseStr + 9));
    club.bench.push({
      id: `bn_fill_${Date.now().toString(36)}_${club.bench.length}_${Math.floor(Math.random() * 999)}`,
      name,
      origName: name,
      role,
      label: POSITIONS[role]?.short || role,
      age,
      ovr,
      origOvr: ovr,
      pa,
      affinity: randInt(48, 72),
      injuryDays: 0,
      isMe: false,
      isRandomFill: true,
    });
    added += 1;
  }
  return added;
}

function findRealPlayerBaseMeta(clubName, playerName) {
  if (!playerName) return null;
  const fullKey = clubName ? Object.keys(ALL_REAL_SQUADS).find((k) => clubName === k || (clubName.includes(k) && !/(U15|U17|U19|B队|二队)/.test(clubName))) : null;
  if (fullKey && Array.isArray(ALL_REAL_SQUADS[fullKey])) {
    const row = ALL_REAL_SQUADS[fullKey].find((r) => r && r[0] === playerName);
    if (row) {
      const [rName, rPos, rAge, rOvr, rPa, rNat] = row;
      const cal = calibrateRealPlayerOvr(rOvr, rPa, rNat);
      return { role: resolveRealPlayerPos(rName, rPos), age: rAge, ovr: cal.ovr, pa: cal.pa };
    }
  }
  const rr = REAL_PLAYER_RATINGS[playerName];
  if (rr) return { ovr: rr.ovr, pa: rr.pa };
  return null;
}

// 同步被主角挤下首发的原主力（如多纳鲁马）到替补席，绝不让他从阵容里人间蒸发；若原主力重回首发则自动从替补席移出避免分身！
export function syncDisplacedStarterToBench(club, playerName, clubTransfers = []) {
  if (!club || !Array.isArray(club.squad)) return;
  if (!Array.isArray(club.bench)) club.bench = [];
  const activeStarterNames = new Set();
  club.squad.forEach((p) => {
    if (!p || p.isMe) return;
    activeStarterNames.add(p.origName || p.name);
  });
  const latestByName = new Map();
  (Array.isArray(clubTransfers) ? clubTransfers : []).forEach((t) => {
    if (t?.name && !latestByName.has(t.name)) latestByName.set(t.name, t);
  });
  const soldOutNames = new Set();
  latestByName.forEach((t, name) => {
    if (t.dir === 'out') soldOutNames.add(name);
  });

  // 先移除已重回首发 11 人的替补席重复项（例如主角切到其他位置后原主力归位）
  club.bench = club.bench.filter((b) => {
    if (!b || b.isMe) return false;
    const base = b.origName || b.name;
    if (activeStarterNames.has(base)) return false;
    return true;
  });

  const meSlot = club.squad.find((p) => p && p.isMe);
  if (!meSlot) return;
  const dispName = meSlot.origName;
  if (!dispName || dispName === playerName || activeStarterNames.has(dispName) || soldOutNames.has(dispName)) return;

  const existing = club.bench.find((b) => (b.origName || b.name) === dispName);
  if (existing) {
    existing.isDisplacedStarter = true;
    // 把替补席上随赛季演化过的真实年龄/能力回写给 meSlot 备份字段，切位置归位时不回退成旧数据
    meSlot.origOvr = existing.ovr ?? meSlot.origOvr;
    meSlot.origPa = existing.pa ?? meSlot.origPa;
    meSlot.origAge = existing.age ?? meSlot.origAge;
    meSlot.origAffinity = existing.affinity ?? meSlot.origAffinity;
    return;
  }

  const meta = findRealPlayerBaseMeta(club.name, dispName);
  const dispOvr = meSlot.origOvr ?? meta?.ovr ?? meSlot.ovr ?? 70;
  const dispPa = meSlot.origPa ?? meta?.pa ?? Math.max(dispOvr, meSlot.pa || dispOvr);
  const dispAge = meSlot.origAge ?? meta?.age ?? (meSlot.age && meSlot.age !== 16 ? meSlot.age : 26);
  const dispRole = meSlot.role || meta?.role || 'GK';
  const dispLabel = meSlot.label || POSITIONS[dispRole]?.short || dispRole;
  meSlot.origOvr = dispOvr;
  meSlot.origPa = dispPa;
  meSlot.origAge = dispAge;
  if (meSlot.origAffinity === undefined && meSlot.affinity !== undefined) meSlot.origAffinity = meSlot.affinity;

  club.bench.unshift({
    id: `bn_disp_${meSlot.id || dispRole}_${dispName}`,
    name: dispName,
    origName: dispName,
    role: dispRole,
    label: dispLabel,
    age: dispAge,
    ovr: dispOvr,
    origOvr: dispOvr,
    pa: dispPa,
    affinity: meSlot.origAffinity ?? meSlot.affinity ?? 60,
    injuryDays: meSlot.origInjuryDays ?? 0,
    isMe: false,
    isDisplacedStarter: true,
  });
}

export function assignPlayerToSquad(squad, playerPos, playerName, playerOvr, familiarity, secondaryPositions = [], posFamiliarity = null, playerObj = null) {
  // 先彻底还原之前被主角顶替的原始队友姓名/OVR，绝不出现“一个人克隆成三个人”的 Bug！
  const clean = squad.map((p) => {
    const rawName = String(p.name || '').replace(/^客串·/, '').replace(/^★\s*/, '');
    const safeOrigName = p.origName && p.origName !== playerName ? p.origName : undefined;
    const baseName = safeOrigName || rawName;
    const baseOvr = p.origOvr ?? p.ovr;
    const isStaleClone = p.isMe || rawName === playerName || p.origName === playerName;
    return {
      ...p,
      name: isStaleClone && safeOrigName ? safeOrigName : baseName,
      ovr: isStaleClone && p.origOvr !== undefined ? p.origOvr : baseOvr,
      age: isStaleClone && p.origAge !== undefined ? p.origAge : p.age,
      pa: isStaleClone && p.origPa !== undefined ? p.origPa : p.pa,
      affinity: isStaleClone && p.origAffinity !== undefined ? p.origAffinity : p.affinity,
      injuryDays: isStaleClone && p.origInjuryDays !== undefined ? p.origInjuryDays : p.injuryDays,
      origName: safeOrigName || (baseName !== playerName ? baseName : undefined),
      origOvr: p.origOvr ?? (baseName !== playerName ? baseOvr : undefined),
      isMe: false,
      isOutOfPos: false,
    };
  });
  const eligible = [playerPos, ...(Array.isArray(secondaryPositions) ? secondaryPositions : [])].filter((c, i, arr) => POSITIONS[c] && arr.indexOf(c) === i);

  // 在主位置与副1/副2/副3位置中按「该位置真实独立评分」参与首发竞争（门将副位踢前锋绝不冒用门将 90 分！）
  let bestSlot = null;
  eligible.forEach((posCode, idx) => {
    const matches = clean.filter((p) => p.role === posCode);
    if (!matches.length) return;
    matches.sort((a, b) => {
      // 伤缺对手让位，你更容易上位抢首发！
      const aInj = (a.injuryDays || 0) > 0 ? -99 : 0;
      const bInj = (b.injuryDays || 0) > 0 ? -99 : 0;
      return (a.ovr + aInj) - (b.ovr + bInj);
    });
    const cand = matches[0];
    const famVal = posFamiliarity ? (posFamiliarity[posCode] ?? (idx === 0 ? familiarity : 40)) : (idx === 0 ? familiarity : 40);
    const slotOvr = playerObj ? calcOvrAtPosition(playerObj, posCode) : playerOvr;
    const effOvr = slotOvr + (famVal >= 75 ? 1 : famVal < 35 ? -2 : 0) - (idx > 0 ? 1 : 0);
    const candEff = (cand.injuryDays || 0) > 0 ? 0 : cand.ovr;
    const margin = effOvr - (candEff - 4);
    if (!bestSlot || margin > bestSlot.margin) {
      bestSlot = { posCode, rival: cand, slotOvr, effOvr, margin, threshold: candEff - 4 };
    }
  });

  if (!bestSlot) {
    const fallback = [...clean].sort((a, b) => a.ovr - b.ovr)[0];
    const slotOvr = playerObj ? calcOvrAtPosition(playerObj, playerPos) : playerOvr;
    const effOvr = slotOvr + (familiarity >= 75 ? 1 : 0);
    bestSlot = { posCode: playerPos, rival: fallback, slotOvr, effOvr, margin: effOvr - (fallback ? fallback.ovr - 4 : 99), threshold: fallback ? fallback.ovr - 4 : 99 };
  }

  const { rival, effOvr, threshold, slotOvr } = bestSlot;
  const isStarter = rival && effOvr >= threshold;

  return {
    squad: clean.map((p) =>
      isStarter && p.id === rival.id
        ? {
            ...p,
            origName: p.origName || p.name,
            origOvr: p.origOvr ?? p.ovr,
            origAge: p.origAge ?? p.age,
            origPa: p.origPa ?? p.pa,
            origAffinity: p.origAffinity ?? p.affinity,
            origInjuryDays: p.origInjuryDays ?? p.injuryDays ?? 0,
            name: playerName,
            ovr: slotOvr,
            isMe: true,
            isOutOfPos: p.role !== playerPos,
          }
        : p
    ),
    roleStatus: isStarter ? 'starter' : effOvr >= threshold - 5 ? 'sub' : 'reserve',
    rival,
    assignedPos: bestSlot.posCode,
    assignedOvr: slotOvr,
  };
}

// 按俱乐部国家匹配国内杯赛与超级杯真实名称（确保巴萨/皇马等欧冠豪门绝不误判为欧联！）
const ELITE_UCL_RE = /巴塞|皇家马德里|皇马|曼彻斯特城|曼城|利物浦|阿森纳|拜仁|巴黎|国际米兰|国米/;

function getCupPackNames(club, nat) {
  const name = club.name || '';
  const lv = club.squadLevel || '一线队';
  const country = inferClubCountry(club, nat);
  const cp = getCountryPyramid(country);
  const isTopOrElite = club.tier >= 4 || (lv === '一线队' && ELITE_UCL_RE.test(name));
  const intl = nat?.label === '欧洲' ? '欧洲杯' : nat?.label === '亚洲' ? '亚洲杯' : '美洲杯';
  // 真实青年梯队专属杯赛（U15/U17/U19 不再踢成年足协杯/国王杯/足总杯！）
  if (lv === 'U15' || lv === 'U17' || lv === 'U19') {
    const yc = REAL_YOUTH_CUP_NAMES[country] || `${country}青年杯`;
    return {
      domesticCup: `${lv}${yc}`,
      superCup: cp.superCup,
      continental: cp.region === '欧洲' ? '青年欧冠' : cp.continental,
      youthCup: cp.youthCup,
      intl,
    };
  }
  // 真实 B队 / U21 预备队专属杯赛（杜绝巴萨竞技/泰山B/曼城U21 踢成年足协杯撞上自家母队！）
  if (lv === '二队/B队') {
    const rc = REAL_RESERVE_LEAGUE_CONFIG[country];
    return {
      domesticCup: rc?.cupName || `${country}预备队杯`,
      superCup: cp.superCup,
      continental: cp.region === '欧洲' ? '欧联杯' : cp.continental,
      youthCup: cp.youthCup,
      intl,
    };
  }
  if (cp.region === '欧洲') {
    return {
      domesticCup: cp.domesticCup,
      superCup: cp.superCup,
      continental: isTopOrElite ? '欧冠' : '欧联杯',
      youthCup: '青年欧冠',
      intl,
    };
  }
  return {
    domesticCup: cp.domesticCup,
    superCup: cp.superCup,
    continental: cp.continental,
    youthCup: cp.youthCup,
    intl,
  };
}

// 各大真实联赛完整国内对手池（西甲/英超/意甲 20队38轮，德甲/法甲 18队34轮，中超 16队30轮！）
const REAL_LEAGUE_POOLS = {
  laliga: [
    { name: '皇家马德里', short: '皇马' }, { name: '巴塞罗那', short: '巴萨' },
    { name: '马德里竞技', short: '马竞' }, { name: '塞维利亚', short: '塞维' },
    { name: '皇家社会', short: '皇社' }, { name: '比利亚雷亚尔', short: '黄潜' },
    { name: '毕尔巴鄂', short: '毕巴' }, { name: '瓦伦西亚', short: '瓦伦' },
    { name: '皇家贝蒂斯', short: '贝蒂斯' }, { name: '西班牙人', short: '西人' },
    { name: '塞尔塔', short: '塞尔塔' }, { name: '赫塔菲', short: '赫塔菲' },
    { name: '奥萨苏纳', short: '奥萨苏纳' }, { name: '马洛卡', short: '马洛卡' },
    { name: '赫罗纳', short: '赫罗纳' }, { name: '巴列卡诺', short: '巴列卡诺' },
    { name: '阿拉维斯', short: '阿拉维斯' }, { name: '拉斯帕尔马斯', short: '拉斯帕尔马斯' },
    { name: '莱加内斯', short: '莱加内斯' }, { name: '巴拉多利德', short: '巴拉多利德' },
  ],
  epl: [
    { name: '曼彻斯特城', short: '曼城' }, { name: '利物浦', short: '利物浦' },
    { name: '阿森纳', short: '枪手' }, { name: '切尔西', short: '切尔西' },
    { name: '曼联', short: '曼联' }, { name: '热刺', short: '热刺' },
    { name: '纽卡斯尔', short: '纽卡' }, { name: '阿斯顿维拉', short: '维拉' },
    { name: '布莱顿', short: '海鸥' }, { name: '西汉姆', short: '铁锤' },
    { name: '埃弗顿', short: '埃弗顿' }, { name: '富勒姆', short: '富勒姆' },
    { name: '狼队', short: '狼队' }, { name: '布伦特福德', short: '蜜蜂' },
    { name: '水晶宫', short: '水晶宫' }, { name: '伯恩茅斯', short: '樱桃' },
    { name: '诺丁汉森林', short: '森林' }, { name: '莱斯特城', short: '狐狸' },
    { name: '南安普顿', short: '圣徒' }, { name: '伊普斯维奇', short: '伊普斯维奇' },
  ],
  bundesliga: [
    { name: '拜仁慕尼黑', short: '拜仁' }, { name: '多特蒙德', short: '多特' },
    { name: '勒沃库森', short: '药厂' }, { name: '莱比锡红牛', short: '莱比锡' },
    { name: '斯图加特', short: '斯图加特' }, { name: '法兰克福', short: '法兰克福' },
    { name: '门兴', short: '门兴' }, { name: '沃尔夫斯堡', short: '狼堡' },
    { name: '弗赖堡', short: '弗赖堡' }, { name: '霍芬海姆', short: '霍村' },
    { name: '云达不来梅', short: '不来梅' }, { name: '沙尔克04', short: '沙尔克' },
    { name: '美因茨', short: '美因茨' }, { name: '奥格斯堡', short: '奥格斯堡' },
    { name: '柏林联合', short: '柏林联' }, { name: '波鸿', short: '波鸿' },
    { name: '海登海姆', short: '海登海姆' }, { name: '圣保利', short: '圣保利' },
  ],
  seriea: [
    { name: '国际米兰', short: '国米' }, { name: 'AC米兰', short: '米兰' },
    { name: '尤文图斯', short: '尤文' }, { name: '那不勒斯', short: '那不勒斯' },
    { name: '亚特兰大', short: '亚特兰大' }, { name: '罗马', short: '罗马' },
    { name: '拉齐奥', short: '拉齐奥' }, { name: '佛罗伦萨', short: '佛罗伦萨' },
    { name: '博洛尼亚', short: '博洛尼亚' }, { name: '都灵', short: '都灵' },
    { name: '乌迪内斯', short: '乌迪内斯' }, { name: '热那亚', short: '热那亚' },
    { name: '蒙扎', short: '蒙扎' }, { name: '维罗纳', short: '维罗纳' },
    { name: '恩波利', short: '恩波利' }, { name: '莱切', short: '莱切' },
    { name: '卡利亚里', short: '卡利亚里' }, { name: '帕尔马', short: '帕尔马' },
    { name: '科莫', short: '科莫' }, { name: '威尼斯', short: '威尼斯' },
  ],
  ligue1: [
    { name: '巴黎圣日耳曼', short: '巴黎' }, { name: '马赛', short: '马赛' },
    { name: '里昂', short: '里昂' }, { name: '摩纳哥', short: '摩纳哥' },
    { name: '里尔', short: '里尔' }, { name: '尼斯', short: '尼斯' },
    { name: '朗斯', short: '朗斯' }, { name: '雷恩', short: '雷恩' },
    { name: '图卢兹', short: '图卢兹' }, { name: '南特', short: '南特' },
    { name: '兰斯', short: '兰斯' }, { name: '斯特拉斯堡', short: '斯特拉斯堡' },
    { name: '布雷斯特', short: '布雷斯特' }, { name: '蒙彼利埃', short: '蒙彼利埃' },
    { name: '昂热', short: '昂热' }, { name: '欧塞尔', short: '欧塞尔' },
    { name: '圣埃蒂安', short: '圣埃蒂安' }, { name: '勒阿弗尔', short: '勒阿弗尔' },
  ],
  csl: [
    { name: '上海海港', short: '海港' }, { name: '上海申花', short: '申花' },
    { name: '山东泰山', short: '泰山' }, { name: '北京国安', short: '国安' },
    { name: '成都蓉城', short: '蓉城' }, { name: '浙江FC', short: '浙江' },
    { name: '天津津门虎', short: '津门' }, { name: '河南FC', short: '河南' },
    { name: '武汉三镇', short: '三镇' }, { name: '青岛海牛', short: '海牛' },
    { name: '梅州客家', short: '梅州' }, { name: '深圳新鹏城', short: '新鹏' },
    { name: '长春亚泰', short: '亚泰' }, { name: '青岛西海岸', short: '西海' },
    { name: '沧州雄狮', short: '沧州' }, { name: '南通支云', short: '南通' },
  ],
  // 次级联赛对手池（供球员模式真实升降级使用：西乙/英冠/德乙/意乙/法乙/中甲！）
  segunda: [
    { name: '拉科鲁尼亚', short: '拉科' }, { name: '萨拉戈萨', short: '萨拉' },
    { name: '马拉加', short: '马拉' }, { name: '格拉纳达', short: '格拉' },
    { name: '莱万特', short: '莱万' }, { name: '希洪竞技', short: '希洪' },
    { name: '桑坦德竞技', short: '桑坦' }, { name: '奥维耶多', short: '奥维' },
    { name: '阿尔梅里亚', short: '阿尔' }, { name: '加的斯', short: '加的' },
    { name: '埃瓦尔', short: '埃瓦' }, { name: '特内里费', short: '特内' },
    { name: '韦斯卡', short: '韦斯' }, { name: '布尔戈斯', short: '布尔' },
    { name: '阿尔巴塞特', short: '阿塞' }, { name: '米兰德斯', short: '米兰' },
    { name: '卡斯蒂利亚', short: '皇B' }, { name: '巴萨竞技', short: '巴B' },
  ],
  championship: [
    { name: '利兹联', short: '利兹' }, { name: '伯恩利', short: '伯恩' },
    { name: '桑德兰', short: '桑德' }, { name: '谢菲联', short: '谢菲' },
    { name: '西布朗', short: '西布' }, { name: '诺维奇', short: '诺维' },
    { name: '米德尔斯堡', short: '米堡' }, { name: '考文垂', short: '考文' },
    { name: '沃特福德', short: '沃特' }, { name: '斯托克城', short: '斯托' },
    { name: '卡迪夫城', short: '卡迪' }, { name: '斯旺西', short: '斯旺' },
    { name: '布莱克本', short: '布莱' }, { name: '卢顿', short: '卢顿' },
    { name: '米尔沃尔', short: '米尔' }, { name: '普雷斯顿', short: '普雷' },
    { name: '赫尔城', short: '赫尔' }, { name: '德比郡', short: '德比' },
  ],
  bundesliga2: [
    { name: '汉堡', short: '汉堡' }, { name: '科隆', short: '科隆' },
    { name: '柏林赫塔', short: '赫塔' }, { name: '杜塞尔多夫', short: '杜塞' },
    { name: '汉诺威96', short: '汉诺' }, { name: '凯泽斯劳滕', short: '凯泽' },
    { name: '纽伦堡', short: '纽伦' }, { name: '卡尔斯鲁厄', short: '卡尔' },
    { name: '马格德堡', short: '马格' }, { name: '帕德博恩', short: '帕德' },
    { name: '达姆施塔特', short: '达姆' }, { name: '菲尔特', short: '菲尔' },
    { name: '布伦瑞克', short: '布伦' }, { name: '埃弗斯堡', short: '埃弗' },
    { name: '乌尔姆', short: '乌尔' }, { name: '雷根斯堡', short: '雷根' },
  ],
  serieb: [
    { name: '桑普多利亚', short: '桑普' }, { name: '巴勒莫', short: '巴勒' },
    { name: '比萨', short: '比萨' }, { name: '萨索洛', short: '萨索' },
    { name: '斯佩齐亚', short: '斯佩' }, { name: '布雷西亚', short: '布雷' },
    { name: '克雷莫纳', short: '克雷' }, { name: '弗罗西诺内', short: '弗罗' },
    { name: '萨勒尼塔纳', short: '萨勒' }, { name: '摩德纳', short: '摩德' },
    { name: '雷吉亚纳', short: '雷吉' }, { name: '巴里', short: '巴里' },
    { name: '切塞纳', short: '切塞' }, { name: '卡坦扎罗', short: '卡坦' },
    { name: '南蒂罗尔', short: '南蒂' }, { name: '奇塔代拉', short: '奇塔' },
  ],
  ligue2: [
    { name: '梅斯', short: '梅斯' }, { name: '洛里昂', short: '洛里' },
    { name: '巴黎FC', short: '巴FC' }, { name: '卡昂', short: '卡昂' },
    { name: '巴斯蒂亚', short: '巴斯' }, { name: '甘冈', short: '甘冈' },
    { name: '特鲁瓦', short: '特鲁' }, { name: '亚眠', short: '亚眠' },
    { name: '拉瓦勒', short: '拉瓦' }, { name: '格勒诺布尔', short: '格勒' },
    { name: '波城', short: '波城' }, { name: '克莱蒙', short: '克莱' },
    { name: '罗德兹', short: '罗德' }, { name: '红星', short: '红星' },
    { name: '敦刻尔克', short: '敦刻' }, { name: '阿雅克肖', short: '阿雅' },
  ],
  cl1: [
    { name: '大连英博', short: '大连' }, { name: '云南玉昆', short: '云南' },
    { name: '广州队', short: '广州' }, { name: '重庆铜梁龙', short: '重庆' },
    { name: '石家庄功夫', short: '石家' }, { name: '辽宁铁人', short: '辽宁' },
    { name: '广西平果哈嘹', short: '广西' }, { name: '苏州东吴', short: '苏州' },
    { name: '延边龙鼎', short: '延边' }, { name: '南京城市', short: '南京' },
    { name: '佛山南狮', short: '佛山' }, { name: '青岛红狮', short: '红狮' },
    { name: '黑龙江冰城', short: '黑龙' }, { name: '上海嘉定汇龙', short: '嘉定' },
    { name: '江西庐山', short: '江西' }, { name: '无锡吴钩', short: '无锡' },
  ],
  ...EXTRA_REAL_LEAGUE_POOLS,
};

// 全球 31 个真实多级联赛升降级金字塔映射（支持 2/3/4 级连续升降级！）
export const LEAGUE_PYRAMID = LEAGUE_META_MAP;

export function getClubPyramidMeta(club) {
  const info = getRealLeagueInfo(club || {});
  return { ...info, pyramid: LEAGUE_PYRAMID[info.pool] || null };
}

// 真实世界德比与宿敌映射（仅匹配真实德比！绝不随机乱贴「德比战」！）
function getRealDerbyLabel(clubName, oppName, squadLevel = '一线队') {
  const c = (clubName || '').replace(/(U15|U17|U19|二队|B队|竞技（B队）|卡斯蒂利亚（B队）)$/g, '').trim();
  const o = (oppName || '').replace(/(U15|U17|U19|二队|B队)$/g, '').trim();
  const pair = (a, b) => (c.includes(a) && o.includes(b)) || (c.includes(b) && o.includes(a));
  const prefix = (squadLevel === 'U15' || squadLevel === 'U17' || squadLevel === 'U19') ? '青年' : '';

  if (pair('巴塞罗那', '皇家马德里')) return `${prefix}国家德比`;
  if (pair('巴塞罗那', '西班牙人')) return `${prefix}加泰德比`;
  if (pair('皇家马德里', '马德里竞技')) return `${prefix}马德里德比`;
  if (pair('塞维利亚', '皇家贝蒂斯')) return `${prefix}塞维德比`;
  if (pair('曼彻斯特城', '曼联')) return '曼市德比';
  if (pair('利物浦', '曼联')) return '双红会';
  if (pair('利物浦', '埃弗顿')) return '默西塞德德比';
  if (pair('阿森纳', '热刺')) return '北伦敦德比';
  if (pair('阿森纳', '切尔西')) return '伦敦德比';
  if (pair('国际米兰', 'AC米兰')) return '米兰德比';
  if (pair('国际米兰', '尤文图斯')) return '意大利国家德比';
  if (pair('罗马', '拉齐奥')) return '罗马德比';
  if (pair('拜仁慕尼黑', '多特蒙德')) return '德国国家德比';
  if (pair('多特蒙德', '沙尔克04')) return '鲁尔德比';
  if (pair('巴黎圣日耳曼', '马赛')) return '法国国家德比';
  if (pair('上海海港', '上海申花')) return '上海德比';
  if (pair('山东泰山', '北京国安')) return '京鲁大战';
  if (pair('北京国安', '上海申花')) return '京沪大战';
  return null;
}

// 根据俱乐部所在国家与梯队解析真实联赛名称与对应级别对手池
// 获取实时生效的联赛球队池（优先读取已发生过真实升降级的存档动态池 state.worldLeaguePools）
function getEffectiveLeaguePool(poolKey, worldLeaguePools = null) {
  if (!poolKey) return null;
  const live = worldLeaguePools?.[poolKey];
  if (Array.isArray(live) && live.length >= 6) return live;
  return REAL_LEAGUE_POOLS[poolKey] || null;
}

// 赛季末真实持久化 AI 升降级（彻底修复「热刺倒数第一却下赛季原地复活回英超」的假升降级 bug！）
function applyAiLeaguePromoRelegation(state, curPool, sortedStandings, pyr) {
  if (!state || !curPool || !pyr || !Array.isArray(sortedStandings) || sortedStandings.length < 8) {
    return { promotedTeams: [], relegatedTeams: [], upFromDown: [], downFromUp: [] };
  }
  const baseCur = getEffectiveLeaguePool(curPool, state.worldLeaguePools);
  if (!baseCur) {
    const promotedTeams = pyr.up ? sortedStandings.slice(0, 3).map((x) => x.name) : [];
    const relegatedTeams = pyr.down ? sortedStandings.slice(-3).map((x) => x.name) : [];
    return { promotedTeams, relegatedTeams, upFromDown: [], downFromUp: [] };
  }
  if (!state.worldLeaguePools) state.worldLeaguePools = {};
  const clonePool = (k) => {
    if (!k) return null;
    if (!Array.isArray(state.worldLeaguePools[k])) {
      const src = REAL_LEAGUE_POOLS[k];
      if (!Array.isArray(src)) return null;
      state.worldLeaguePools[k] = src.map((x) => ({ name: x.name, short: x.short }));
    }
    return state.worldLeaguePools[k];
  };
  const makeEntry = (row) => ({ name: row.name, short: row.short || String(row.name || '').slice(0, 2) });
  const dedupePush = (arr, item) => {
    if (!item?.name || arr.some((x) => x.name === item.name)) return;
    arr.push(item);
  };

  const curArr = clonePool(curPool);
  const myClubName = state.club?.name || '';
  const swapCount = Math.min(3, Math.floor(sortedStandings.length / 4));
  let promotedTeams = [];
  let relegatedTeams = [];
  let upFromDown = [];
  let downFromUp = [];

  // 1) 降级换血：本联赛后 3 名真正跌入次级联赛（pyr.down），次级联赛前 3 名实力较强的 AI 球队真正升入本联赛！
  if (pyr.down && REAL_LEAGUE_POOLS[pyr.down]) {
    const downArr = clonePool(pyr.down);
    const downRows = sortedStandings.slice(-swapCount);
    const nDown = downArr ? Math.min(downRows.length, downArr.length) : downRows.length;
    const realDown = downRows.slice(0, nDown);
    relegatedTeams = realDown.map((x) => x.name);
    if (downArr && curArr) {
      const downSet = new Set(relegatedTeams);
      const curRemainingNames = new Set(curArr.filter((x) => !downSet.has(x.name)).map((x) => x.name));
      const promoteCands = downArr
        .filter((x) => x.name && x.name !== myClubName && !curRemainingNames.has(x.name) && !downSet.has(x.name))
        .map((x) => ({ x, score: getRealClubStrength(x.name, 65) + Math.random() * 14 }))
        .sort((a, b) => b.score - a.score)
        .slice(0, nDown)
        .map((c) => c.x);
      const upSet = new Set(promoteCands.map((x) => x.name));
      upFromDown = promoteCands.map((x) => x.name);
      state.worldLeaguePools[curPool] = curArr.filter((x) => !downSet.has(x.name) && !upSet.has(x.name));
      promoteCands.forEach((it) => dedupePush(state.worldLeaguePools[curPool], { name: it.name, short: it.short }));
      state.worldLeaguePools[pyr.down] = downArr.filter((x) => !upSet.has(x.name) && !downSet.has(x.name));
      realDown.forEach((r) => dedupePush(state.worldLeaguePools[pyr.down], makeEntry(r)));
    }
  }

  // 2) 升级换血（玩家处于次级联赛如英冠/西乙时）：本联赛前 3 名真正升入上级联赛（pyr.up），上级联赛末 3 名 AI 球队真正降下来！
  if (pyr.up && REAL_LEAGUE_POOLS[pyr.up]) {
    const upArr = clonePool(pyr.up);
    const curArrNow = clonePool(curPool);
    const upRows = sortedStandings.slice(0, swapCount);
    const nUp = upArr ? Math.min(upRows.length, upArr.length) : upRows.length;
    const realUp = upRows.slice(0, nUp);
    promotedTeams = realUp.map((x) => x.name);
    if (upArr && curArrNow) {
      const upSet = new Set(promotedTeams);
      const curRemainingNames = new Set(curArrNow.filter((x) => !upSet.has(x.name)).map((x) => x.name));
      const relCands = upArr
        .filter((x) => x.name && x.name !== myClubName && !curRemainingNames.has(x.name) && !upSet.has(x.name))
        .map((x) => ({ x, score: getRealClubStrength(x.name, 75) - Math.random() * 14 }))
        .sort((a, b) => a.score - b.score)
        .slice(0, nUp)
        .map((c) => c.x);
      const relSet = new Set(relCands.map((x) => x.name));
      downFromUp = relCands.map((x) => x.name);
      state.worldLeaguePools[curPool] = curArrNow.filter((x) => !upSet.has(x.name) && !relSet.has(x.name));
      relCands.forEach((it) => dedupePush(state.worldLeaguePools[curPool], { name: it.name, short: it.short }));
      state.worldLeaguePools[pyr.up] = upArr.filter((x) => !relSet.has(x.name) && !upSet.has(x.name));
      realUp.forEach((r) => dedupePush(state.worldLeaguePools[pyr.up], makeEntry(r)));
    }
  }

  if (!Array.isArray(state.lastRelegationHistory)) state.lastRelegationHistory = [];
  if (promotedTeams.length || relegatedTeams.length) {
    state.lastRelegationHistory.unshift({
      season: Number(state.seasonYear) - 1,
      league: pyr.name || curPool,
      promoted: promotedTeams,
      relegated: relegatedTeams,
      upFromDown,
      downFromUp,
    });
    if (state.lastRelegationHistory.length > 20) state.lastRelegationHistory.length = 20;
  }
  return { promotedTeams, relegatedTeams, upFromDown, downFromUp };
}

function getRealLeagueInfo(club, nat = null, worldLeaguePools = null) {
  const lv = club.squadLevel || '一线队';
  const isYouth = lv === 'U15' || lv === 'U17' || lv === 'U19';
  const isB = lv === '二队/B队';
  const country = inferClubCountry(club, nat);
  const cp = getCountryPyramid(country);

  if (isYouth) {
    const yLabels = REAL_YOUTH_LEAGUE_LABELS[country];
    return {
      league: yLabels?.[lv] || `${country}${lv}青年联赛`,
      pool: `youth_${country}_${lv}`,
      youthCountry: country,
      youthLevel: lv,
      isYouthPool: true,
      country,
      tier: 1,
    };
  }
  if (isB) {
    const rc = REAL_RESERVE_LEAGUE_CONFIG[country];
    if (rc?.kind === 'standalone') {
      // 英格兰 PL2 U21、日本 J-Elite U21、阿根廷预备队等独立梯队联赛（严禁错误塞进英甲等 EFL 成年联赛！）
      return {
        league: rc.leagueName,
        pool: `reserve_${country}`,
        youthCountry: country,
        youthLevel: '二队/B队',
        isYouthPool: true,
        isReserveLeague: true,
        isReserveStandalone: true,
        country,
        tier: 2,
      };
    }
    const bp = rc?.poolKey || cp.bTeamPool || 'bteam';
    const bMeta = LEAGUE_META_MAP[bp];
    return {
      league: rc?.leagueName || (bMeta ? `${bMeta.name}(预备/B队)` : `${country}职业预备队联赛`),
      pool: REAL_LEAGUE_POOLS[bp] ? bp : 'bteam',
      isReserveLeague: true,
      country,
      tier: bMeta?.tier || 1,
    };
  }
  if (club.leaguePoolOverride && LEAGUE_PYRAMID[club.leaguePoolOverride]) {
    const pm = LEAGUE_PYRAMID[club.leaguePoolOverride];
    return {
      league: pm.name,
      pool: club.leaguePoolOverride,
      country: pm.country,
      tier: pm.tierRank === 1 ? Math.max(club.tier || pm.tier, pm.tier === 4 ? 3 : 2) : pm.tier,
    };
  }
  // 匹配俱乐部当前真实所属联赛池（优先读持久化升降级后的 worldLeaguePools，确保降级后的热刺真的在英冠！）
  const cleanName = String(club.baseName || club.name || '').replace(/(U15|U17|U19|二队|B队)$/g, '').trim();
  if (worldLeaguePools && typeof worldLeaguePools === 'object') {
    for (const [poolKey, list] of Object.entries(worldLeaguePools)) {
      const pm = LEAGUE_META_MAP[poolKey];
      if (!pm || !Array.isArray(list)) continue;
      if (list.some((o) => o && cleanName === o.name)) {
        return {
          league: pm.name,
          pool: poolKey,
          country: pm.country,
          tier: pm.tierRank === 1 ? Math.max(club.tier || pm.tier, pm.tier === 4 ? 3 : 2) : pm.tier,
        };
      }
    }
  }
  for (const [poolKey, list] of Object.entries(REAL_LEAGUE_POOLS)) {
    const pm = LEAGUE_META_MAP[poolKey];
    if (!pm || !Array.isArray(list)) continue;
    if (list.some((o) => cleanName === o.name)) {
      return {
        league: pm.name,
        pool: poolKey,
        country: pm.country,
        tier: pm.tierRank === 1 ? Math.max(club.tier || pm.tier, pm.tier === 4 ? 3 : 2) : pm.tier,
      };
    }
  }
  const topPool = cp.chain[cp.chain.length - 1];
  const topMeta = LEAGUE_META_MAP[topPool];
  return {
    league: topMeta ? topMeta.name : (club.league || `${country}职业联赛`),
    pool: topMeta ? topPool : (club.tier >= 3 ? 'pro' : 'bteam'),
    country,
    tier: topMeta ? (club.tier || topMeta.tier) : club.tier,
  };
}

const BTEAM_OPPONENTS = [
  { name: '西班牙人B队', short: '西人B' },
  { name: '塞维利亚B队', short: '塞维B' },
  { name: '皇家社会B队', short: '皇社B' },
  { name: '拉科鲁尼亚', short: '拉科' },
  { name: '萨拉戈萨', short: '萨拉' },
  { name: '马拉加', short: '马拉' },
  { name: '莱万特', short: '莱万' },
  { name: '桑坦德竞技', short: '桑坦' },
  { name: '希洪竞技', short: '希洪' },
  { name: '格拉纳达', short: '格拉' },
  { name: '多特蒙德二队', short: '多特B' },
  { name: '拜仁慕尼黑二队', short: '拜仁B' },
];

// 冷门联赛冠军 / 欧战小联赛黑马真实实力表（杜绝误按默认 79 计算！）
const MINOR_EURO_CLUB_STRENGTHS = {
  萨尔茨堡红牛: 75, 顿涅茨克矿工: 75, 奥林匹亚科斯: 75, 凯尔特人: 74, 布鲁日: 74,
  哥本哈根: 72, 博德闪耀: 72, 贝尔格莱德红星: 71, 萨格勒布迪纳摩: 71, 布拉格斯巴达: 71,
  中日德兰: 70, 格拉茨风暴: 69, 年轻人: 69, 马尔默: 68, 费伦茨瓦罗斯: 68, 卡拉巴赫: 68,
  卢多戈雷茨: 67, 布拉迪斯拉发: 66, 帕福斯: 65, 谢里夫: 64, 阿拉木图凯拉特: 63,
};

// 从真实俱乐部 FM 阵容或逐队校准表计算真实实力（优先精确查低级别表，绝不再把阿森纳萨兰迪误配成85分！）
export function getRealClubStrength(clubName, fallback = 74) {
  if (LOWER_CLUB_STRENGTH_MAP[clubName] !== undefined) {
    return LOWER_CLUB_STRENGTH_MAP[clubName];
  }
  if (MINOR_EURO_CLUB_STRENGTHS[clubName] !== undefined) {
    return MINOR_EURO_CLUB_STRENGTHS[clubName];
  }
  const exact = ALL_REAL_SQUADS[clubName];
  if (exact?.length) {
    const cas = exact.map((p) => p[3]).sort((a, b) => b - a).slice(0, 11);
    const avg = cas.reduce((s, v) => s + v, 0) / cas.length;
    return clamp(Math.round(avg), 48, 89);
  }
  const isResOrVariant = /(U15|U17|U19|B队|二队|B$|FC$|SC$|萨兰迪|青年)/.test(clubName || '');
  if (!isResOrVariant) {
    const key = Object.keys(ALL_REAL_SQUADS).find((k) => clubName === k || (k.length >= 2 && clubName.includes(k)));
    if (key && ALL_REAL_SQUADS[key]?.length) {
      const cas = ALL_REAL_SQUADS[key].map((p) => p[3]).sort((a, b) => b - a).slice(0, 11);
      const avg = cas.reduce((s, v) => s + v, 0) / cas.length;
      return clamp(Math.round(avg), 55, 89);
    }
  }
  const lvMod = clubName.includes('U15') ? -24 : clubName.includes('U17') ? -18 : clubName.includes('U19') ? -12 : /(B队|二队|U23)/.test(clubName) ? -7 : 0;
  return clamp(fallback + lvMod, 43, 86);
}

// 真实国家队大赛对手池（按赛事区分，含 FM 校准强度）
const OLYMPIC_HOSTS = {
  2024: '巴黎',
  2028: '洛杉矶',
  2032: '布里斯班',
  2036: '多哈',
  2040: '上海',
  2044: '慕尼黑',
};

const ASIAN_GAMES_HOSTS = {
  2026: '名古屋',
  2030: '多哈',
  2034: '利雅得',
  2038: '釜山',
};

export function getAsianGamesHostCity(year) {
  return ASIAN_GAMES_HOSTS[year] || '亚运之城';
}

export function getNatCampKeyForFixture(fixture) {
  if (!fixture) return '';
  if (['intl_group', 'intl', 'olympic_group', 'olympic', 'youth_nat_group', 'youth_nat'].includes(fixture.cupGroup)) {
    return `tour_${fixture.tourYear || ''}_${fixture.cupLabel || 'intl'}`;
  }
  return `win_${(fixture.date || '').slice(0, 7)}`;
}

function isLeagueMatchType(fixture) {
  if (!fixture || fixture.isCallUp) return false;
  const t = fixture.type || '';
  return t === '联赛' || t.includes('德比') || t === '双红会' || t === '京鲁大战' || t === '京沪大战' || t === '争冠冲刺' || t === '提前夺冠·轮休';
}

export function checkLeagueTitleClinched(state) {
  if (!state || !Array.isArray(state.standings) || state.standings.length < 2) return false;
  const sorted = [...state.standings].sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
  const meIdx = sorted.findIndex((r) => r.isMe);
  if (meIdx < 0) return false;
  const meRow = sorted[meIdx];
  const unplayedLeague = (state.fixtures || []).filter((f) => !f.played && isLeagueMatchType(f));
  const rem = unplayedLeague.length;
  if (rem === 0) return Boolean(state.leagueTitleClinched);

  // 1) 若已彻底无缘争冠且无保级压力，把最后 3 轮的「争冠冲刺」降回普通联赛，避免误标关键战
  if (meIdx > 0 && meRow.p >= 12) {
    const leader = sorted[0];
    const myMax = meRow.pts + rem * 3;
    const safeFromRel = meIdx < Math.max(4, sorted.length - 4);
    if (myMax < leader.pts && safeFromRel) {
      unplayedLeague.forEach((f) => {
        if (f.type === '争冠冲刺') {
          f.type = '联赛';
          f.isKey = false;
        }
      });
    }
    return false;
  }

  // 2) 若已数学锁定联赛冠军（算上第 2 名少赛的补赛场次仍不可能追平！）
  const runnerUp = sorted[1];
  const gamesInHand = Math.max(0, (meRow.p || 0) - (runnerUp.p || 0));
  const runnerUpMax = runnerUp.pts + (rem + gamesInHand) * 3;
  if (meIdx === 0 && meRow.p >= 10 && meRow.pts > runnerUpMax) {
    const wasClinched = Boolean(state.leagueTitleClinched);
    state.leagueTitleClinched = true;
    let downgraded = 0;
    unplayedLeague.forEach((f) => {
      if (f.isKey || !f.skipped || f.type === '争冠冲刺') {
        f.isKey = false;
        f.skipped = true;
        if (f.type === '联赛' || f.type === '争冠冲刺') {
          f.type = '提前夺冠·轮休';
        }
        downgraded += 1;
      }
    });
    if (!wasClinched) {
      addHighlight(state, '提前夺冠', `提前 ${rem} 轮数学锁定联赛冠军！余下联赛自动转为轮休跳过，全力冲刺杯赛/欧战！`);
      addLog(state, `🎉 【提前 ${rem} 轮夺冠！】积分领先第 2 名已无法被追上，剩余 ${downgraded} 场联赛已取消「★关键战」并默认跳过轮休（仍可在赛程页手动取消跳过）。`);
    }
    return true;
  }
  return Boolean(state.leagueTitleClinched);
}

// 模拟俱乐部队友在缺少主角情况下的比赛（真实更新联赛积分榜，绝不给主角记出场/进球/助攻/经验/伤病！）
function simulateClubMatchWithoutPlayer(state, fixture, campLabel) {
  const myStr = state.club?.strength || 75;
  const oppStr = fixture.oppStrength || 75;
  const diff = (myStr + (fixture.isHome ? 2.5 : -1.5)) - oppStr;
  const myGoals = Math.max(0, Math.round(Math.max(0, 1.25 + diff * 0.13) + (Math.random() - 0.42) * 1.9));
  const oppGoals = Math.max(0, Math.round(Math.max(0, 1.2 - diff * 0.12) + (Math.random() - 0.40) * 1.9));
  const isWon = myGoals > oppGoals;
  const isDraw = myGoals === oppGoals;

  fixture.played = true;
  fixture.skipped = true;
  fixture.absentForNat = true;
  fixture.absentLabel = campLabel || '国家队';
  fixture.result = { myGoals, oppGoals, pGoals: 0, pAssists: 0, rating: 0, isWon, isDraw };

  const isLeagueFixture = isLeagueMatchType(fixture);
  if (isLeagueFixture && Array.isArray(state.standings)) {
    const meRow = state.standings.find((r) => r.isMe);
    const oppRow = state.standings.find((r) => r.name === fixture.oppName);
    if (meRow) {
      meRow.p += 1; meRow.gf += myGoals; meRow.ga += oppGoals;
      if (isWon) { meRow.w += 1; meRow.pts += 3; }
      else if (isDraw) { meRow.d += 1; meRow.pts += 1; }
      else { meRow.l += 1; }
    }
    if (oppRow) {
      oppRow.p += 1; oppRow.gf += oppGoals; oppRow.ga += myGoals;
      if (!isWon && !isDraw) { oppRow.w += 1; oppRow.pts += 3; }
      else if (isDraw) { oppRow.d += 1; oppRow.pts += 1; }
      else { oppRow.l += 1; }
    }
    state.standings.forEach((r) => {
      if (r.isMe || (oppRow && r.name === oppRow.name)) return;
      const g1 = Math.max(0, Math.round(Math.random() * 2.5));
      const g2 = Math.max(0, Math.round(Math.random() * 2.5));
      r.p += 1; r.gf += g1; r.ga += g2;
      if (g1 > g2) { r.w += 1; r.pts += 3; }
      else if (g1 === g2) { r.d += 1; r.pts += 1; }
      else { r.l += 1; }
    });
  }
  if (fixture.cupGroup === 'euro' && fixture.leg === 1) {
    const leg2 = state.fixtures.find((f) => f.id === fixture.leg2Id || (fixture.tieId && f.tieId === fixture.tieId && f.leg === 2));
    if (leg2) { leg2.firstLegMy = myGoals; leg2.firstLegOpp = oppGoals; }
  }
  addLog(state, `✈️ 【为国缺阵 · ${fixture.absentLabel}】你正在随队出征，${state.club.name} 在缺少你的情况下 ${myGoals}-${oppGoals} vs ${fixture.oppName}（不计个人出场与数据）。`);
  return { myGoals, oppGoals };
}

export function skipClubMatchesForNatCamp(state) {
  const camp = state?.activeNatCamp;
  if (!camp) return [];
  const sameCampPending = (state.fixtures || []).filter(
    (f) => !f.played && f.isNationalMatch && getNatCampKeyForFixture(f) === camp.campKey
  );
  if (!sameCampPending.length) {
    clearNatCampIfDone(state);
    return [];
  }
  const latestFixDate = sameCampPending.reduce((mx, f) => (f.date > mx ? f.date : mx), camp.endDate || '');
  if (latestFixDate && latestFixDate > camp.endDate) camp.endDate = addDays(latestFixDate, 1);

  const skipped = [];
  (state.fixtures || []).forEach((f) => {
    if (f.played || f.isNationalMatch || f.isYouthShowcase) return;
    if (f.date >= camp.startDate && f.date <= camp.endDate) {
      const res = simulateClubMatchWithoutPlayer(state, f, camp.label);
      skipped.push({ fixture: f, ...res });
    }
  });
  return skipped;
}

export function enterNatCamp(state, fixture) {
  if (!state || !fixture?.isNationalMatch) return null;
  const campKey = getNatCampKeyForFixture(fixture);
  const peers = (state.fixtures || []).filter(
    (f) => !f.played && f.isNationalMatch && getNatCampKeyForFixture(f) === campKey
  );
  const minDt = peers.reduce((mn, f) => (f.date < mn ? f.date : mn), fixture.date);
  const maxDt = peers.reduce((mx, f) => (f.date > mx ? f.date : mx), fixture.date);
  const startDt = addDays(minDt, -1) < state.date ? addDays(minDt, -1) : minDt;
  const label = fixture.cupLabel || (fixture.type || `${state.nat?.name || ''}国家队`).replace(/小组第\d+轮|第\d+轮/, '');
  state.activeNatCamp = {
    campKey,
    label,
    startDate: startDt,
    endDate: addDays(maxDt, 1),
    isYouth: Boolean(fixture.isYouthNatMatch),
    isOlympic: Boolean(fixture.isOlympic),
    isAsianGames: Boolean(fixture.isAsianGames),
  };
  if (!state.acceptedNatCamps) state.acceptedNatCamps = [];
  if (campKey && !state.acceptedNatCamps.includes(campKey)) state.acceptedNatCamps.push(campKey);
  skipClubMatchesForNatCamp(state);
  return state.activeNatCamp;
}

export function extendNatCamp(state, newFixture) {
  const camp = state?.activeNatCamp;
  if (!camp || !newFixture?.isNationalMatch) return;
  if (getNatCampKeyForFixture(newFixture) !== camp.campKey) return;
  const needEnd = addDays(newFixture.date, 1);
  if (needEnd > camp.endDate) camp.endDate = needEnd;
  skipClubMatchesForNatCamp(state);
}

export function clearNatCampIfDone(state) {
  const camp = state?.activeNatCamp;
  if (!camp) return false;
  const hasMore = (state.fixtures || []).some(
    (f) => !f.played && f.isNationalMatch && getNatCampKeyForFixture(f) === camp.campKey
  );
  if (hasMore) return false;
  const oldLabel = camp.label;
  state.activeNatCamp = null;
  addLog(state, `🛬 【${oldLabel}】征程结束！你已归队【${state.club?.name || '俱乐部'}】，恢复俱乐部赛事出战资格！`);
  return true;
}

const OLYMPIC_OVERAGE_STARS = {
  中国: ['武磊', '颜骏凌', '张玉宁', '韦世豪', '蒋光太'],
  西班牙: ['罗德里', '卡瓦哈尔', '奥尔莫', '乌奈·西蒙'],
  法国: ['姆巴佩', '拉卡泽特', '迈尼昂', '琼阿梅尼'],
  阿根廷: ['阿尔瓦雷斯', '奥塔门迪', '劳塔罗', '德保罗'],
  巴西: ['维尼修斯', '马尔基尼奥斯', '阿利松', '罗德里戈'],
  英格兰: ['凯恩', '赖斯', '斯通斯', '皮克福德'],
  德国: ['基米希', '吕迪格', '特尔施特根', '萨内'],
  葡萄牙: ['B费', 'B席', '鲁本·迪亚斯', '坎塞洛'],
  日本: ['远藤航', '久保建英', '三笘薰', '富安健洋'],
  韩国: ['孙兴慜', '金玟哉', '李刚仁', '黄喜灿'],
  意大利: ['巴雷拉', '巴斯托尼', '多纳鲁马', '基耶萨'],
  荷兰: ['范戴克', '德容', '加克波', '阿克'],
};

const OLYMPIC_U23_POOL = [
  { name: '西班牙国奥U23', short: '西U23', strength: 77 },
  { name: '法国国奥U23', short: '法U23', strength: 77 },
  { name: '阿根廷国奥U23', short: '阿U23', strength: 76 },
  { name: '巴西国奥U23', short: '巴U23', strength: 76 },
  { name: '摩洛哥国奥U23', short: '摩U23', strength: 73 },
  { name: '日本国奥U23', short: '日U23', strength: 72 },
  { name: '美国国奥U23', short: '美U23', strength: 71 },
  { name: '埃及国奥U23', short: '埃U23', strength: 70 },
  { name: '韩国国奥U23', short: '韩U23', strength: 70 },
  { name: '巴拉圭国奥U23', short: '巴拉圭', strength: 71 },
  { name: '乌兹别克国奥U23', short: '乌兹U23', strength: 68 },
  { name: '伊拉克国奥U23', short: '伊拉U23', strength: 67 },
  { name: '马里国奥U23', short: '马里U23', strength: 68 },
  { name: '中国国奥U23', short: '中U23', strength: 64 },
];

export function getOlympicHostCity(year) {
  return OLYMPIC_HOSTS[year] || '奥运之城';
}

export function ensureYouthNatState(state) {
  if (!state.nat) return null;
  if (!state.nat.youthStats) {
    state.nat.youthStats = {
      u17Caps: 0, u17Goals: 0,
      u20Caps: 0, u20Goals: 0,
      u23Caps: 0, u23Goals: 0,
      olympicApps: 0, olympicGoals: 0,
      medals: [],
    };
  }
  if (!Array.isArray(state.nat.youthStats.medals)) state.nat.youthStats.medals = [];
  return state.nat.youthStats;
}

export function getNatLadderInfo(state) {
  const age = state?.player?.age || 16;
  const ovr = state?.player ? calcOvr(state.player) : 60;
  const fame = state?.player?.fame || 0;
  const curYear = Number(String(state?.date || '').slice(0, 4)) || (state?.seasonYear || 2026);
  const curMonth = Number(String(state?.date || '').slice(5, 7)) || 8;
  const nextYear = (state?.seasonYear || 2026) + 1;
  // 真实奥运赛季：nextYear % 4 === 0（如 2027/28 季的 2028-07-24），或当前正值奥运年 7~8 月
  const isOlympicWindow = (nextYear % 4 === 0) || (curYear % 4 === 0 && curMonth <= 8);
  const olympicYear = (curYear % 4 === 0 && curMonth <= 8)
    ? curYear
    : (nextYear % 4 === 0 ? nextYear : (Math.ceil(nextYear / 4) * 4));
  // 真实亚运窗口：2026/2030/2034… 9 月（落在当年 8–9 月，即 2026/27、2030/31、2034/35 赛季初，绝不提前塞进 2033/34！）
  const isAsianGamesWindow = (curYear % 4 === 2 && curMonth <= 9);
  const asianGamesYear = isAsianGamesWindow
    ? curYear
    : (curYear + ((2 - (curYear % 4) + 4) % 4 || 4));
  let tierId = 'senior';
  let tierLabel = '成年国家队';
  let badge = 'pill-gold';
  if (age <= 16) { tierId = 'u17'; tierLabel = 'U17 国少队'; badge = 'pill-soft'; }
  else if (age <= 19) { tierId = 'u20'; tierLabel = 'U20 国青队'; badge = 'pill-diamond'; }
  else if (age <= 23) { tierId = 'u23'; tierLabel = 'U23 国奥队'; badge = 'pill-green'; }
  const isOverageEligible = age >= 24 && (ovr >= 78 || fame >= 75 || Boolean(state?.godMode));
  const olympicRole = age >= 18 && age <= 23 ? 'u23' : isOverageEligible ? 'overage' : (age < 18 ? 'too_young' : 'need_fame');
  return {
    tierId,
    tierLabel,
    badge,
    isOlympicYear: isOlympicWindow,
    olympicYear,
    hostCity: getOlympicHostCity(olympicYear),
    isAsianGamesYear: isAsianGamesWindow,
    asianGamesYear,
    asianGamesHost: getAsianGamesHostCity(asianGamesYear),
    olympicRole,
    isOverageEligible,
    canPlayU20: age >= 16 && age <= 20,
    canPlayU23: age >= 18 && age <= 23,
    canPlayOlympic: isOlympicWindow && age >= 18 && (age <= 23 || isOverageEligible),
    canPlayAsianGames: isAsianGamesWindow && age >= 18 && (age <= 23 || (ovr >= 76 || fame >= 60 || Boolean(state?.godMode))),
  };
}

export function pickOverageTeammates(state, includeMe = false) {
  const natName = state?.nat?.name || '中国';
  const needOthers = includeMe && state?.player?.name ? 2 : 3;
  let picked = [];
  if (state?.nat) {
    // 严格从当前实时现役国家队大名单中遴选 ≥24 岁超龄国脚（自动剔除已退役老将！）
    const sq = getNationalTeamSquad(state);
    const overageCands = (sq.players || [])
      .filter((pl) => pl && !pl.isMe && (pl.age || 0) >= 24)
      .sort((a, b) => (b.ovr || 0) - (a.ovr || 0) || (b.real ? 1 : 0) - (a.real ? 1 : 0));
    const chosen = [];
    const used = new Set();
    const takeFirst = (pred) => {
      const hit = overageCands.find((pl) => !used.has(pl.name) && pred(pl));
      if (hit) { chosen.push(hit); used.add(hit.name); }
    };
    // 位置互补：优先带 1 名经验丰富的门将/后卫 + 1 名中前场核心，再按最高 OVR 补齐
    takeFirst((pl) => pl.line === 'GK' || pl.line === 'DEF');
    takeFirst((pl) => pl.line === 'ATT' || pl.line === 'MID');
    while (chosen.length < needOthers) {
      const next = overageCands.find((pl) => !used.has(pl.name));
      if (!next) break;
      chosen.push(next);
      used.add(next.name);
    }
    const roleTagOf = (pl, idx) => {
      if (idx === 0 && !includeMe) return '超龄队长';
      if (pl.line === 'GK') return '超龄门神';
      if (pl.line === 'DEF') return '超龄铁闸';
      if (pl.line === 'MID') return '超龄中场';
      return '超龄锋霸';
    };
    picked = chosen.map((pl, idx) => ({
      name: pl.name,
      age: pl.age,
      ovr: pl.ovr,
      pos: pl.pos,
      isMe: false,
      tag: roleTagOf(pl, idx),
    }));
  }
  // 极端小国无足够现役 ≥24 岁候补时才用兜底称谓（绝不再拉已退役静态名单）
  if (picked.length < needOthers) {
    const fb = [`${natName}队长`, `${natName}锋霸`, `${natName}门神`];
    for (const nm of fb) {
      if (picked.length >= needOthers) break;
      if (picked.some((x) => x.name === nm)) continue;
      picked.push({ name: nm, isMe: false, tag: picked.length === 0 ? '超龄队长' : '超龄名将' });
    }
  }
  if (includeMe && state?.player?.name) {
    return [
      { name: state.player.name, age: state.player.age, ovr: calcOvr(state.player), pos: state.player.position, isMe: true, tag: '超龄核心' },
      ...picked.slice(0, 2),
    ];
  }
  return picked.slice(0, 3);
}

function getSquadLineGroup(pos = 'CM') {
  const p = String(pos || 'CM').toUpperCase();
  if (p === 'GK') return 'GK';
  if (/^(CB|LB|RB|LWB|RWB)$/.test(p)) return 'DEF';
  if (/^(CDM|CM|CAM|LM|RM)$/.test(p)) return 'MID';
  return 'ATT';
}

// 确定性哈希（保证同一球员每年年龄/成长/退役年龄 100% 稳定可复现，绝不刷新抖动）
function stablePlayerHash(str = '') {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getWorldRetireAge(wp = {}) {
  const nm = String(wp.name || '');
  const h = stablePlayerHash(`${nm}_${wp.nat || ''}`);
  // 真实足坛常青树专属退役年龄（避免开局就把梅西 39、C罗 41、三浦知良等误判已退役）
  if (/三浦知良|Miura/i.test(nm)) return 58;
  if (/布冯|Buffon/i.test(nm)) return 44;
  if (/阿伟罗|C罗|克里斯蒂亚诺|Cristiano/i.test(nm)) return 43; // 43 岁挂靴（2026-2028 三季可并肩作战）
  if (/梅西|梅老板|Messi/i.test(nm)) return 42; // 42 岁挂靴（2026-2029 四季可与偶像并肩作战）
  if (/莫德里奇|Modric/i.test(nm)) return 40 + (h % 2); // 40~41 岁
  if (/莱万|Lewandowski|蒂亚戈·席尔瓦|拉莫斯|佩佩|哲科|苏亚雷斯/i.test(nm)) return 39 + (h % 2);
  const isGk = String(wp.pos || wp.role || '').toUpperCase() === 'GK';
  const peak = Math.max(Number(wp.pa || 0), Number(wp.ovr || 0), 70);
  if (isGk) {
    // 门将阶梯式退役：多数 37~42 岁，约 8% 常青门神战至 43~44 岁
    if (h % 100 < 8) return 43 + (h % 2);
    return 37 + (h % 6);
  }
  // 约 2% 罕见“足坛常青树”外场老妖（43~46 岁，类似三浦知良/伊布式特例）
  if (h % 100 < 2) return 43 + (h % 4);
  if (peak >= 90) {
    // 顶流传奇外场：多数 37~40，约 25% 延至 41~42
    return (h % 4 === 0) ? (41 + (h % 2)) : (37 + (h % 4));
  }
  if (peak >= 84) {
    // 一流球星外场：错落分布 35~40
    return 35 + (h % 6);
  }
  // 普通外场：错落分布 33~39，避免一股脑同年集体挂靴
  return 33 + (h % 7);
}

// 世界球员跨年确定性成长 / 衰老 / 退役推演（2026 开局保持 100% 真实原值）
function simulateWorldPlayerAtYear(wp, baseYear = 2026, targetYear = 2026) {
  const baseAge = Number(wp.age) || 25;
  const baseOvr = Number(wp.ovr) || 70;
  const pa = Math.max(baseOvr, Number(wp.pa) || baseOvr);
  const retireAge = getWorldRetireAge({ ...wp, pa });
  const elapsed = Math.max(0, Math.round((Number(targetYear) || 2026) - (Number(baseYear) || 2026)));
  if (elapsed <= 0) {
    return {
      age: baseAge,
      ovr: baseOvr,
      pa,
      retireAge,
      retired: baseAge > retireAge,
      nearRetire: baseAge >= retireAge - 1 && baseAge <= retireAge,
    };
  }
  const h = stablePlayerHash(`${wp.name || ''}_${wp.pos || ''}`);
  const isGk = String(wp.pos || '').toUpperCase() === 'GK';
  let curOvr = baseOvr;
  for (let y = 1; y <= elapsed; y += 1) {
    const curAge = baseAge + y;
    const gap = pa - curOvr;
    if (curAge <= 21 && gap > 0) {
      const gain = Math.min(gap, curAge <= 20 ? ((h + y) % 3 === 0 ? 3 : 2) : 2);
      curOvr += gain;
    } else if (curAge <= 24 && gap > 0) {
      curOvr += Math.min(gap, (h + y * 3) % 2 === 0 ? 2 : 1);
    } else if (curAge <= 27 && gap > 0 && (h + y) % 2 === 0) {
      curOvr += 1;
    } else if (!isGk) {
      if (curAge >= 35) curOvr = Math.max(52, curOvr - ((h + y) % 3 === 0 ? 3 : 2));
      else if (curAge >= 33) curOvr = Math.max(54, curOvr - ((h + y) % 2 === 0 ? 2 : 1));
      else if (curAge >= 31 && (h + y) % 2 === 0) curOvr = Math.max(56, curOvr - 1);
    } else {
      if (curAge >= 38) curOvr = Math.max(54, curOvr - ((h + y) % 3 === 0 ? 3 : 2));
      else if (curAge >= 36) curOvr = Math.max(56, curOvr - ((h + y) % 2 === 0 ? 2 : 1));
      else if (curAge >= 34 && (h + y) % 2 === 0) curOvr = Math.max(58, curOvr - 1);
    }
  }
  const finalAge = baseAge + elapsed;
  const isEvergreen = retireAge >= 42;
  const retired = finalAge > retireAge || (!isEvergreen && finalAge >= 36 && curOvr <= 56);
  return {
    age: finalAge,
    ovr: curOvr,
    pa: Math.max(curOvr, pa),
    retireAge,
    retired,
    nearRetire: !retired && finalAge >= retireAge - 1,
  };
}

// 随赛季年份确定性涌现新一代本土青训国脚（regen），接班退役老将，无数字后缀！
const REGEN_NAME_POOLS = {
  中国: {
    surnames: ['林', '陈', '张', '王', '李', '周', '吴', '徐', '孙', '杨', '郑', '赵', '黄', '刘', '何', '朱', '马', '罗', '梁', '胡'],
    given: ['浩然', '宇轩', '子墨', '泽楷', '明昊', '逸尘', '俊熙', '承泽', '若飞', '启明', '景行', '凌云', '铭泽', '博远', '思齐', '嘉豪', '致远', '振宇', '卓然', '星宇'],
    clubs: ['上海海港', '山东泰山', '上海申花', '北京国安', '浙江FC', '成都蓉城', '青岛西海岸', '河南FC', '天津津门虎'],
    league: '中超',
  },
  日本: {
    surnames: ['佐藤', '田中', '伊藤', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐佐木', '山口', '松本', '井上', '木村', '林', '清水'],
    given: ['翔太', '大辉', '悠斗', '陆', '翼', '海斗', '莲', '飒太', '阳翔', '律', '拓海', '健太', '大和', '苍汰', '悠马'],
    clubs: ['川崎前锋', '横滨水手', '神户胜利船', '广岛三箭', '鹿岛鹿角', '浦和红钻', '大阪钢巴', 'FC东京'],
    league: 'J1联赛',
  },
  韩国: {
    surnames: ['金', '李', '朴', '崔', '郑', '姜', '赵', '尹', '张', '林', '韩', '吴', '徐', '申'],
    given: ['民宰', '智勋', '俊昊', '炫宇', '度勋', '世勋', '在贤', '承佑', '泰熙', '宇振', '敏俊', '道贤', '志强'],
    clubs: ['蔚山HD', '全北现代', 'FC首尔', '浦项铁人', '仁川联', '江原FC'],
    league: 'K1联赛',
  },
  沙特: {
    surnames: ['萨德·', '法瓦兹·', '图尔基·', '费萨尔·', '纳瓦夫·', '苏尔坦·', '阿卜杜拉·', '马吉德·', '拉伊德·', '艾曼·', '巴德尔·', '齐亚德·', '塔米姆·', '哈马德·'],
    given: ['哈比卜', '达乌德', '马利克', '哈尔比', '奥泰比', '扎赫拉尼', '加姆迪', '阿西里', '苏莱曼', '曼苏尔', '纳赛尔', '哈桑', '拉赫曼', '卡赫塔尼'],
    clubs: ['利雅得新月', '利雅得胜利', '吉达联合', '吉达国民', '利雅得青年', '达曼协作'],
    league: '沙特联',
  },
};
const REGEN_CLUB_FALLBACK = {
  西班牙: { bank: 'ES', clubs: ['巴塞罗那', '皇家马德里', '马德里竞技', '皇家社会', '毕尔巴鄂', '塞维利亚', '瓦伦西亚', '比利亚雷亚尔'], league: '西甲' },
  英格兰: { bank: 'EN', clubs: ['阿森纳', '曼彻斯特城', '利物浦', '切尔西', '曼联', '热刺', '纽卡斯尔', '阿斯顿维拉', '布莱顿'], league: '英超' },
  德国: { bank: 'DE', clubs: ['拜仁慕尼黑', '多特蒙德', '勒沃库森', '莱比锡', '斯图加特', '法兰克福', '门兴'], league: '德甲' },
  法国: { bank: 'FR', clubs: ['巴黎圣日耳曼', '摩纳哥', '里昂', '马赛', '里尔', '雷恩', '尼斯'], league: '法甲' },
  意大利: { bank: 'IT', clubs: ['国际米兰', 'AC米兰', '尤文图斯', '那不勒斯', '亚特兰大', '罗马', '拉齐奥'], league: '意甲' },
  葡萄牙: { bank: 'PT', clubs: ['本菲卡', '波尔图', '葡萄牙体育', '布拉加'], league: '葡超' },
  荷兰: { bank: 'DE', clubs: ['阿贾克斯', '埃因霍温', '费耶诺德', '阿尔克马尔', '特温特'], league: '荷甲' },
  比利时: { bank: 'FR', clubs: ['布鲁日', '安德莱赫特', '亨克', '圣吉罗斯', '安特卫普'], league: '比甲' },
  乌拉圭: { bank: 'ES', clubs: ['佩纳罗尔', '民族队', '防卫者体育', '河床(乌拉圭)'], league: '乌甲' },
  巴西: { bank: 'PT', clubs: ['弗拉门戈', '帕尔梅拉斯', '圣保罗', '桑托斯', '科林蒂安', '格雷米奥'], league: '巴甲' },
  阿根廷: { bank: 'ES', clubs: ['河床', '博卡青年', '竞技俱乐部', '圣洛伦索', '拉普拉塔大学生'], league: '阿甲' },
  沙特: { bank: 'EN', clubs: ['利雅得新月', '利雅得胜利', '吉达联合', '吉达国民', '利雅得青年'], league: '沙特联' },
  克罗地亚: { bank: 'DE', clubs: ['萨格勒布迪纳摩', '哈伊杜克', '里耶卡', '奥西耶克'], league: '克甲' },
  瑞士: { bank: 'DE', clubs: ['伯尔尼年轻人', '巴塞尔', '苏黎世', '卢加诺'], league: '瑞士超' },
  丹麦: { bank: 'DE', clubs: ['哥本哈根', '中日德兰', '布隆德比', '北西兰'], league: '丹超' },
  奥地利: { bank: 'DE', clubs: ['萨尔茨堡红牛', '格拉茨风暴', '维也纳快速', '林茨'], league: '奥甲' },
  乌克兰: { bank: 'DE', clubs: ['顿涅茨克矿工', '基辅迪纳摩', '第聂伯罗', '索尔亚'], league: '乌超' },
  土耳其: { bank: 'IT', clubs: ['加拉塔萨雷', '费内巴切', '贝西克塔斯', '特拉布宗体育'], league: '土超' },
  瑞典: { bank: 'DE', clubs: ['马尔默', '佐加顿斯', '索尔纳', '赫根'], league: '瑞超' },
  波兰: { bank: 'DE', clubs: ['华沙莱吉亚', '波兹南莱赫', '琴斯托霍瓦', '雅盖隆尼亚'], league: '波超' },
  塞尔维亚: { bank: 'IT', clubs: ['贝尔格莱德红星', '贝尔格莱德游击', '楚卡瑞奇基'], league: '塞超' },
  挪威: { bank: 'EN', clubs: ['博德闪耀', '莫尔德', '罗森博格', '布兰'], league: '挪超' },
  哥伦比亚: { bank: 'ES', clubs: ['国民竞技', '百万富翁', '巴兰基亚青年', '卡利美洲'], league: '哥甲' },
  智利: { bank: 'ES', clubs: ['科洛科洛', '智利大学', '天主教大学', '帕莱斯蒂诺'], league: '智甲' },
  美国: { bank: 'EN', clubs: ['迈阿密国际', '洛杉矶FC', '洛杉矶银河', '纽约城', '西雅图海湾人'], league: '美职联' },
  摩洛哥: { bank: 'FR', clubs: ['卡萨布兰卡维达德', '拉贾卡萨布兰卡', '拉巴特皇家武装', '贝尔坎文艺'], league: '摩超' },
  塞内加尔: { bank: 'FR', clubs: ['迪亚拉夫', '皮基内', '热内拉西翁', '特恩格斯'], league: '塞甲' },
  尼日利亚: { bank: 'EN', clubs: ['恩耶姆巴', '里弗斯联', '卡诺支柱', '雷莫之星'], league: '尼超' },
  科特迪瓦: { bank: 'FR', clubs: ['ASEC米莫萨', '非洲体育', '阿比让竞赛'], league: '科甲' },
};

function generateNatRegenPool(natName, targetYear, natCfgBaseOvr = 66, existingNames = new Set()) {
  const maxYears = Math.min(20, Math.max(0, (Number(targetYear) || 2026) - 2026));
  if (maxYears <= 0) return [];
  const regens = [];
  const used = new Set(existingNames);
  const posOrder = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];
  const asiaPool = REGEN_NAME_POOLS[natName];
  const euroPool = REGEN_CLUB_FALLBACK[natName] || { bank: 'ES', clubs: [`${natName}顶级俱乐部`], league: `${natName}联赛` };
  const bk = YOUTH_NAME_BANKS[euroPool.bank] || YOUTH_NAME_BANKS.ES;
  for (let yr = 2027; yr <= 2026 + maxYears; yr += 1) {
    // 每年确定性涌现 4 名覆盖四线的新生代国脚（固定轮换位置确保门将/防线/中场/锋线不断档）
    for (let i = 0; i < 4; i += 1) {
      const h = stablePlayerHash(`${natName}_regen_${yr}_${i}`);
      const pos = posOrder[(yr * 3 + i * 3 + (i === 0 ? 0 : 1)) % posOrder.length];
      let name = '';
      for (let t = 0; t < 16; t += 1) {
        if (asiaPool) {
          const sn = asiaPool.surnames[(h + t * 5) % asiaPool.surnames.length];
          const gv = asiaPool.given[(h + t * 7 + i * 3) % asiaPool.given.length];
          name = `${sn}${gv}`;
        } else {
          const f = bk.f[(h + t * 3) % bk.f.length];
          const l = bk.l[(h + t * 5 + i * 2) % bk.l.length];
          name = `${f}·${l}`;
        }
        if (!used.has(name)) break;
      }
      if (!name || used.has(name)) continue;
      used.add(name);
      const spawnAge = 17 + (h % 4); // 17~20 岁出道
      const baseOvr = clamp(Math.round(natCfgBaseOvr - 10 + (h % 8)), 52, 75);
      const pa = clamp(Math.round(natCfgBaseOvr - 3 + (h % 9)), baseOvr + 6, 92);
      const clubList = asiaPool ? asiaPool.clubs : euroPool.clubs;
      const raw = {
        name,
        pos,
        age: spawnAge,
        ovr: baseOvr,
        pa,
        nat: natName,
        club: clubList[h % clubList.length],
        league: asiaPool ? asiaPool.league : euroPool.league,
        real: false,
        isRegen: true,
        spawnYear: yr,
      };
      const sim = simulateWorldPlayerAtYear(raw, yr, targetYear);
      if (sim.retired) continue;
      regens.push({
        ...raw,
        age: sim.age,
        ovr: sim.ovr,
        pa: sim.pa,
        retireAge: sim.retireAge,
        retired: false,
        nearRetire: sim.nearRetire,
      });
    }
  }
  return regens;
}

// 生成全球跨赛季新生代/随机球员池（2027 年起每年按各大足球强国确定性涌现，接班衰老退役的真人球星！）
const GLOBAL_REGEN_NATIONS = ['西班牙', '英格兰', '法国', '德国', '意大利', '葡萄牙', '巴西', '阿根廷', '荷兰', '中国'];

export function generateGlobalRegenPool(targetYear, extraNatName = '', existingNames = new Set()) {
  const maxYears = Math.min(20, Math.max(0, (Number(targetYear) || 2026) - 2026));
  if (maxYears <= 0) return [];
  const nations = [...GLOBAL_REGEN_NATIONS];
  if (extraNatName && !nations.includes(extraNatName)) nations.push(extraNatName);
  const used = new Set(existingNames);
  const posOrder = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];
  const out = [];
  for (let yr = 2027; yr <= 2026 + maxYears; yr += 1) {
    // 每年全球涌现 10 名跨国新生代（涵盖门将/防线/中场/锋线与 74~95 潜力档）
    nations.forEach((natName, nIdx) => {
      const h = stablePlayerHash(`global_regen_${natName}_${yr}_${nIdx}`);
      const asiaPool = REGEN_NAME_POOLS[natName];
      const euroPool = REGEN_CLUB_FALLBACK[natName] || { bank: 'ES', clubs: [`${natName}竞技`], league: `${natName}联赛` };
      const bk = YOUTH_NAME_BANKS[euroPool.bank] || YOUTH_NAME_BANKS.ES;
      let name = '';
      for (let t = 0; t < 18; t += 1) {
        if (asiaPool) {
          const sn = asiaPool.surnames[(h + t * 5) % asiaPool.surnames.length];
          const gv = asiaPool.given[(h + t * 7 + nIdx * 3) % asiaPool.given.length];
          name = `${sn}${gv}`;
        } else {
          const f = bk.f[(h + t * 3) % bk.f.length];
          const l = bk.l[(h + t * 5 + nIdx * 2) % bk.l.length];
          name = `${f}·${l}`;
        }
        if (!used.has(name)) break;
      }
      if (!name || used.has(name)) return;
      used.add(name);
      const pos = posOrder[(yr * 3 + nIdx * 2 + (h % 5)) % posOrder.length];
      const spawnAge = 16 + (h % 4); // 16~19 岁冒头
      const rollTier = h % 100;
      // 约 25% 顶级妖人(88~95)，45% 主力档(80~87)，30% 轮换档(74~79)
      const pa = rollTier < 25 ? 88 + (h % 8) : rollTier < 70 ? 80 + (h % 8) : 74 + (h % 6);
      const baseOvr = clamp(pa - 14 - (h % 6), 58, 76);
      const clubs = asiaPool ? asiaPool.clubs : euroPool.clubs;
      const raw = {
        name,
        pos,
        age: spawnAge,
        ovr: baseOvr,
        pa,
        nat: natName,
        club: clubs[h % clubs.length],
        league: asiaPool ? asiaPool.league : euroPool.league,
        real: false,
        isRegen: true,
        spawnYear: yr,
      };
      const sim = simulateWorldPlayerAtYear(raw, yr, targetYear);
      if (sim.retired) return;
      out.push({
        ...raw,
        age: sim.age,
        ovr: sim.ovr,
        pa: sim.pa,
        retireAge: sim.retireAge,
        retired: false,
        nearRetire: sim.nearRetire,
      });
    });
  }
  return out;
}

// 统一获取当前存档的全球新生代随机人池（使用稳定全量真人库重名集合，确保搜索展示与购买查找 100% 一致！）
export function getGlobalRegenPoolForState(state) {
  const seasonYear = Number(state?.seasonYear) || 2026;
  const existingNames = new Set(getWorldPlayerDb().map((p) => p.name));
  const moves = state?.worldRosterMoves || {};
  return generateGlobalRegenPool(seasonYear, state?.nat?.name || '', existingNames)
    .map((rg) => {
      const mv = moves[rg.name];
      if (!mv) return rg;
      return { ...rg, club: mv.club || rg.club, ovr: mv.ovr || rg.ovr, pa: Math.max(rg.pa || 0, mv.pa || 0) };
    });
}

// 统一实时转会市场 / 球员库检索（同步真实年龄/退役演化 + 2027+ 全球新生代随机人自然涌现！）
export function searchLiveMarketPlayers(state, { query = '', pos = '', filter = 'wonderkid', excludeNames = null } = {}, limit = 16) {
  const seasonYear = Number(state?.seasonYear) || 2026;
  const q = String(query || '').trim().toLowerCase();
  const baseDb = getWorldPlayerDb();
  const liveReal = baseDb
    .map((wp) => getLiveWorldPlayer(state, wp))
    .filter((wp) => wp && !wp.retired);
  // 注意：generateGlobalRegenPool 已按 spawnYear -> seasonYear 完成真实成长模拟，切勿再过 getLiveWorldPlayer 重复 +age！
  const regens = getGlobalRegenPoolForState(state);

  let pool = [...liveReal, ...regens];
  if (filter === 'real') {
    pool = liveReal.filter((p) => p.real);
  } else if (filter === 'regen') {
    pool = regens;
  } else if (filter === 'wonderkid') {
    pool = pool.filter((p) => p.age <= 20 && (p.pa || p.ovr) >= 74 && p.ovr >= 58);
  }

  if (pos) pool = pool.filter((p) => p.pos === pos);
  if (q) {
    const isCr7Q = /阿伟罗|cr7|ronaldo|克里斯蒂亚诺|总裁/.test(q);
    const isMessiQ = /messi|梅老板|里奥|球王/.test(q);
    pool = pool.filter((p) =>
      String(p.name || '').toLowerCase().includes(q)
      || String(p.club || '').toLowerCase().includes(q)
      || String(p.nat || '').toLowerCase().includes(q)
      || (isCr7Q && p.name === 'C罗')
      || (isMessiQ && p.name === '梅西')
    );
  } else if (excludeNames && excludeNames.size > 0) {
    pool = pool.filter((p) => !excludeNames.has(p.name));
  }

  // 确定性排序：让新生代妖人随着年份推进自然混入推荐前排，而不是永远卡死同一批老真人！
  if (filter === 'wonderkid') {
    const pickKey = (p) => {
      const h = stablePlayerHash(`${p.name}_${seasonYear}`);
      // 2027 年起给予新生代随机人适度曝光加权，让榜单同时出现真人妖人与新生代！
      const regenBoost = p.isRegen ? 3.5 : 0;
      return (p.pa || p.ovr) * 0.72 + (p.ovr || 60) * 0.28 + regenBoost + (h % 9) * 0.65;
    };
    pool.sort((a, b) => pickKey(b) - pickKey(a));
  } else if (filter === 'regen') {
    pool.sort((a, b) => (b.pa || b.ovr) - (a.pa || a.ovr) || (b.ovr || 0) - (a.ovr || 0));
  } else {
    pool.sort((a, b) => (b.ovr || 0) - (a.ovr || 0) || (b.pa || 0) - (a.pa || 0));
  }

  return pool.slice(0, limit);
}

// 真实球员 2026 基准年龄映射（确保任何年份/老存档/转会账本中真实球星年龄严格等于 2026年龄 + (当前年份-2026)！）
let _realBaseAgeMap = null;
function ensureRealBaseAgeMap() {
  if (!_realBaseAgeMap) {
    _realBaseAgeMap = new Map();
    getWorldPlayerDb().forEach((p) => {
      if (p && p.real && p.name && typeof p.age === 'number') {
        if (!_realBaseAgeMap.has(p.name)) _realBaseAgeMap.set(p.name, p.age);
        if (p.nat && !_realBaseAgeMap.has(`${p.name}__${p.nat}`)) _realBaseAgeMap.set(`${p.name}__${p.nat}`, p.age);
      }
    });
  }
  return _realBaseAgeMap;
}
function isRealPlayerName(name) {
  return Boolean(name && ensureRealBaseAgeMap().has(name));
}
function getCanonicalRealAge(name, fallbackAge = 25, seasonYear = 2026, nat = '') {
  if (!name) return fallbackAge;
  const map = ensureRealBaseAgeMap();
  const base = (nat && map.has(`${name}__${nat}`)) ? map.get(`${name}__${nat}`) : map.get(name);
  if (typeof base !== 'number') return fallbackAge;
  return base + Math.max(0, Math.round((Number(seasonYear) || 2026) - 2026));
}

// 实时解析球员当前效力俱乐部/年龄/基础评分（优先：现效力俱乐部 → 名下私人俱乐部 → 世界转会账本 → 老存档转会日志兜底 → 静态球员库）
export function resolveLiveWorldPlayer(state, wp) {
  if (!wp || !wp.name) return null;
  const name = wp.name;
  const myName = state?.player?.name || '';
  const curYear = Number(state?.seasonYear) || 2026;
  const isRealPlayer = Boolean(wp.real);
  const canonAge = (fallback) => (isRealPlayer ? getCanonicalRealAge(name, fallback, curYear, wp.nat || '') : fallback);
  // 1) 当前玩家效力的俱乐部（首发/替补）
  const curClubName = state?.club?.name || '';
  const inCur = [...(state?.club?.squad || []), ...(state?.club?.bench || [])]
    .find((tm) => tm && !tm.isMe && tm.name !== myName && ((tm.origName || tm.name) === name));
  if (inCur && curClubName) {
    return {
      club: curClubName,
      league: state?.club?.league || '',
      age: canonAge(inCur.age || wp.age || 25),
      ovr: inCur.ovr || wp.ovr || 70,
      pa: Math.max(inCur.ovr || wp.ovr || 70, inCur.pa || wp.pa || 70),
      source: 'cur_club',
      isOwnedClubMate: false,
      isClubMate: true,
    };
  }
  // 2) 玩家名下全部私人俱乐部（ownedClubs[]）
  const ownedClubs = (state?.empire?.ownedClubs || (state?.empire?.ownedClub ? [state.empire.ownedClub] : [])).filter(Boolean);
  for (const oc of ownedClubs) {
    const rp = (oc.roster || []).find((r) => r && !r.isMe && r.name === name);
    if (rp) {
      return {
        club: oc.name,
        league: getOwnedClubLeagueLabel(oc),
        age: canonAge(rp.age || wp.age || 25),
        ovr: rp.ovr || wp.ovr || 70,
        pa: Math.max(rp.ovr || wp.ovr || 70, rp.pa || wp.pa || 70),
        source: 'owned_club',
        isOwnedClubMate: true,
        isClubMate: curClubName === oc.name,
      };
    }
  }
  // 3) 兼容旧存档：若 transferLog 记录了被 AI/手动卖掉，优先采纳最新的去向
  const ownedNames = new Set(ownedClubs.map((c) => c.name));
  let latestLogOut = null;
  for (const oc of ownedClubs) {
    for (const rec of (oc.transferLog || [])) {
      if (rec && rec.dir === 'out' && rec.name === name && rec.otherClub) {
        if (!latestLogOut || String(rec.date || '') >= String(latestLogOut.date || '')) {
          latestLogOut = { club: rec.otherClub, date: rec.date || '', ovr: rec.ovr };
        }
      }
    }
  }
  const move = state?.worldRosterMoves?.[name];
  if (latestLogOut && (!move || !move.club || (ownedNames.has(move.club) && String(latestLogOut.date) >= String(move.date || '')))) {
    const logYr = Number(String(latestLogOut.date || '').slice(0, 4)) || curYear;
    const baseA = move?.age ? (move.age + Math.max(0, curYear - (Number(move.seasonYear) || logYr))) : (wp.age || 25);
    return {
      club: latestLogOut.club,
      league: '',
      age: canonAge(baseA),
      ovr: latestLogOut.ovr || move?.ovr || wp.ovr || 70,
      pa: Math.max(wp.pa || wp.ovr || 70, move?.pa || 70),
      source: 'owned_sold',
      isOwnedClubMate: false,
      isClubMate: curClubName === latestLogOut.club,
    };
  }
  // 4) 世界转会实时账本（含玩家买人/卖人/AI转会/背景世界转会）
  if (move && move.club) {
    // 旧版 sellOwnedClubPlayer 没写 transferLog/worldRosterMoves，导致账本仍残留已售出的自家俱乐部名
    if (ownedNames.has(move.club)) {
      const logSold = (state?.logs || []).some((l) => {
        const txt = String(l?.text || '');
        return txt.includes(`出售【${name}】`) || txt.includes(`AI出售】${name}`);
      });
      if (logSold) {
        const mvYr = Number(move.seasonYear) || Number(String(move.date || '').slice(0, 4)) || curYear;
        return {
          club: '已转出（外部俱乐部）',
          league: '',
          age: canonAge((move.age || wp.age || 25) + Math.max(0, curYear - mvYr)),
          ovr: move.ovr || wp.ovr || 70,
          pa: Math.max(wp.pa || wp.ovr || 70, move.pa || 70),
          source: 'sold_unknown',
          isOwnedClubMate: false,
          isClubMate: false,
        };
      }
    }
    const moveYr = Number(move.seasonYear) || Number(String(move.date || '').slice(0, 4)) || curYear;
    const baseMoveAge = isRealPlayer ? getCanonicalRealAge(name, move.age || wp.age || 25, moveYr) : (move.age || wp.age || 25);
    const simMove = simulateWorldPlayerAtYear({
      name,
      pos: move.pos || wp.pos,
      nat: wp.nat,
      age: baseMoveAge,
      ovr: move.ovr || wp.ovr || 70,
      pa: Math.max(move.ovr || wp.ovr || 70, move.pa || wp.pa || 70),
    }, moveYr, curYear);
    return {
      club: move.club,
      league: move.club === curClubName ? (state?.club?.league || '') : '',
      age: canonAge(simMove.age),
      ovr: simMove.ovr,
      pa: simMove.pa,
      retireAge: simMove.retireAge,
      retired: simMove.retired,
      nearRetire: simMove.nearRetire,
      source: 'world_move',
      isOwnedClubMate: ownedNames.has(move.club),
      isClubMate: curClubName === move.club,
    };
  }
  // 5) 静态球员库保底：按赛季年份确定性执行真实成长 / 衰老 / 自动退役（消灭 43 岁颜骏凌 / 45 岁王大雷！）
  const simDb = simulateWorldPlayerAtYear(wp, 2026, curYear);
  return {
    club: wp.club || '',
    league: wp.league || '',
    age: simDb.age,
    ovr: simDb.ovr,
    pa: simDb.pa,
    retireAge: simDb.retireAge,
    retired: simDb.retired,
    nearRetire: simDb.nearRetire,
    source: 'db',
    isOwnedClubMate: false,
    isClubMate: false,
  };
}

// 返回合并实时俱乐部 / 年龄 / OVR / PA / 退役状态后的世界球员对象（全站市场、榜单、买人单源一致！）
export function getLiveWorldPlayer(state, wp) {
  if (!wp) return null;
  const live = resolveLiveWorldPlayer(state, wp);
  if (!live) return wp;
  return {
    ...wp,
    club: live.club || wp.club,
    league: live.league || wp.league || '',
    age: live.age || wp.age,
    ovr: live.ovr || wp.ovr,
    pa: Math.max(live.ovr || wp.ovr, live.pa || wp.pa || wp.ovr),
    retireAge: live.retireAge || getWorldRetireAge(wp),
    retired: Boolean(live.retired),
    nearRetire: Boolean(live.nearRetire),
    isOwnedClubMate: Boolean(live.isOwnedClubMate),
    isClubMate: Boolean(live.isClubMate),
    liveSource: live.source,
  };
}

// 同步玩家所效力母队与对应私队阵容：以当前效力俱乐部（squad + bench）为唯一真理源全量镜像！
// 彻底消除「名单人数不同、买人/卖人/青训提拔不同步、队友页与私队页年龄/OVR/PA 不一致」两张皮！
export function syncOwnedHomeClubRoster(state, oc) {
  if (!state?.club || !oc || !isPlayingForOwnedClub(state, oc)) return new Set();
  if (!Array.isArray(oc.roster)) oc.roster = [];
  const prevMeta = new Map();
  oc.roster.forEach((rp) => {
    if (rp && rp.name && !prevMeta.has(rp.name)) prevMeta.set(rp.name, rp);
  });
  const myName = state.player?.name || '';
  const myOvr = state.player ? calcOvr(state.player) : 70;
  const curYear = Number(state.seasonYear) || 2026;
  const seen = new Set();
  const rebuilt = [];
  const pushFromClub = (tm) => {
    if (!tm) return;
    if (tm.isMe || tm.name === myName) {
      if (seen.has(myName)) return;
      seen.add(myName);
      const old = prevMeta.get(myName);
      rebuilt.push({
        ...(old || {}),
        name: myName,
        pos: state.player.position || tm.role || 'ST',
        age: state.player.age || tm.age || 18,
        ovr: myOvr,
        pa: Math.max(old?.pa || 0, myOvr, state.player.pa || myOvr),
        nat: state.nat?.name || old?.nat || '',
        originClub: state.club.name,
        real: false,
        isMe: true,
        locked: true,
        buyPrice: old?.buyPrice || 0,
        signedDate: old?.signedDate || '本人现役',
      });
      return;
    }
    const key = tm.origName || tm.name;
    if (!key || seen.has(key)) return;
    seen.add(key);
    const old = prevMeta.get(key) || prevMeta.get(tm.name);
    const liveAge = getCanonicalRealAge(key, tm.age || old?.age || 25, curYear);
    const liveOvr = Number(tm.ovr) || Number(old?.ovr) || 70;
    const livePa = Math.max(liveOvr, Number(tm.pa) || Number(old?.pa) || liveOvr);
    const livePos = tm.role || tm.pos || old?.pos || 'CM';
    const isReal = Boolean(old?.real || _realBaseAgeMap?.has(key));
    rebuilt.push({
      ...(old || {}),
      name: key,
      pos: livePos,
      age: liveAge,
      ovr: liveOvr,
      pa: livePa,
      nat: old?.nat || tm.nat || inferClubCountry(state.club, state.nat),
      originClub: old?.originClub || state.club.name,
      real: isReal,
      isMe: false,
      isRegen: Boolean(old?.isRegen || tm.isRegen),
      isLocal: Boolean(old?.isLocal || tm.isYouthPromo),
      isAiSigned: Boolean(old?.isAiSigned || (tm.isNewSigning && !old)),
      locked: Boolean(old?.locked),
      buyPrice: old?.buyPrice || 0,
      signedDate: old?.signedDate || (tm.isYouthPromo ? '梯队提拔' : tm.isNewSigning ? '新援加盟' : '原队班底'),
    });
  };
  (state.club.squad || []).forEach(pushFromClub);
  (state.club.bench || []).forEach(pushFromClub);
  // 若主角暂居替补/轮换不在首发 11 人中，同样补入自身词条（标明本人现役）
  if (myName && !seen.has(myName)) {
    const oldMe = prevMeta.get(myName);
    rebuilt.unshift({
      ...(oldMe || {}),
      name: myName,
      pos: state.player.position || 'ST',
      age: state.player.age || 18,
      ovr: myOvr,
      pa: Math.max(oldMe?.pa || 0, myOvr, state.player.pa || myOvr),
      nat: state.nat?.name || oldMe?.nat || '',
      originClub: state.club.name,
      real: false,
      isMe: true,
      locked: true,
      buyPrice: oldMe?.buyPrice || 0,
      signedDate: oldMe?.signedDate || '本人现役',
    });
  }
  if (rebuilt.length > 0) {
    oc.roster = rebuilt;
  }
  return seen;
}

// 同步玩家所效力母队的真实联赛积分榜与近期比赛战绩到对应私人俱乐部（彻底杜绝「两套假战绩」）
export function syncOwnedHomeClubRecords(state, oc) {
  if (!state || !oc || !isPlayingForOwnedClub(state, oc)) return false;
  if (Array.isArray(state.standings) && state.standings.length >= 2) {
    const sorted = [...state.standings].sort((a, b) => (b.pts || 0) - (a.pts || 0) || ((b.gf || 0) - (b.ga || 0)) - ((a.gf || 0) - (a.ga || 0)) || (b.gf || 0) - (a.gf || 0));
    const idx = sorted.findIndex((r) => r.isMe);
    const meRow = idx >= 0 ? sorted[idx] : null;
    if (meRow) {
      oc.played = Number(meRow.p) || 0;
      oc.wins = Number(meRow.w) || 0;
      oc.draws = Number(meRow.d) || 0;
      oc.losses = Number(meRow.l) || 0;
      oc.pts = Number(meRow.pts) || 0;
      oc.estRank = idx + 1;
    }
  }
  const doneFixtures = (state.fixtures || [])
    .filter((f) => f && f.played && f.result && !f.isNationalMatch && !f.isYouthNatMatch && !f.isOlympicMatch && !f.isAsianGamesMatch)
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  if (doneFixtures.length) {
    oc.recentMatches = doneFixtures.slice(0, 6).map((f) => {
      const res = f.result || {};
      const gf = Number(res.myGoals) || 0;
      const ga = Number(res.oppGoals) || 0;
      const tag = res.isWon || gf > ga ? '胜' : (res.isDraw || gf === ga ? '平' : '负');
      const pg = Number(res.pGoals) || 0;
      return {
        date: f.date || state.date,
        comp: f.type || '联赛',
        opp: f.oppName || '对手',
        score: `${gf}-${ga}`,
        tag,
        scorer: pg > 0 ? `${state.player?.name || '你'}${pg > 1 ? `×${pg}` : ''}` : '',
      };
    });
  } else {
    oc.recentMatches = [];
  }
  return true;
}

// 已在现实中官宣退出国家队（或长期淡出）的球员名单：保留其俱乐部活跃状态，但不再错召进国家队大名单
const NT_RETIRED_BY_NAT = {
  法国: new Set(['格列兹曼', '洛里斯', '吉鲁', '瓦拉内', '本泽马', '帕耶', '波巴']),
  德国: new Set(['京多安', '胡梅尔斯', '诺伊尔', '托马斯·穆勒', '穆勒', '克罗斯']),
  阿根廷: new Set(['迪马利亚', '伊卡尔迪']),
  中国: new Set(['吴曦', '张琳芃', '郑智', '于大宝', '艾克森', '费南多', '阿兰']),
  英格兰: new Set(['特里皮尔', '亨德森', '斯特林']),
  巴西: new Set(['蒂亚戈·席尔瓦', '马塞洛', '阿尔维斯', '菲尔米诺']),
  乌拉圭: new Set(['苏亚雷斯', '卡瓦尼', '穆斯莱拉']),
  比利时: new Set(['阿扎尔', '维尔通亨', '维特塞尔', '梅尔滕斯', '阿尔德韦雷尔德']),
  葡萄牙: new Set(['佩佩', '穆蒂尼奥']),
  日本: new Set(['大迫勇也', '酒井高德', '家长昭博', '武藤嘉纪', '宇佐美贵史', '长友佑都', '吉田麻也', '长谷部诚']),
  意大利: new Set(['博努奇', '基耶利尼', '因西涅', '维拉蒂', '因莫比莱', '阿切尔比']),
  荷兰: new Set(['布林德', '维纳尔杜姆', '斯特罗曼']),
  西班牙: new Set(['布斯克茨', '阿尔巴', '拉莫斯', '纳瓦斯', '皮克']),
  韩国: new Set(['郑成龙', '金镇铉', '寄诚庸', '具滋哲', '孙准浩']),
};

// 获取当前（或指定预览国籍）国家队 23 人大名单（真实/数据库同国籍现役国脚 + 位置均衡 + 剔除已退出国家队老将）
export function getNationalTeamSquad(state, natOverride = null) {
  ensureFriendMeta(state);
  const overrideObj = natOverride
    ? (typeof natOverride === 'string'
      ? NATIONALITIES.find((x) => x.code === natOverride || x.name === natOverride) || { name: natOverride, code: '' }
      : natOverride)
    : null;
  const isPreview = Boolean(overrideObj && overrideObj.name && overrideObj.name !== state?.nat?.name);
  const natName = overrideObj?.name || state?.nat?.name || '中国';
  const natCode = overrideObj?.code || state?.nat?.code || '';
  const ntRetiredSet = NT_RETIRED_BY_NAT[natName] || null;
  const myName = state?.player?.name || '我';
  const myPos = state?.player?.position || 'ST';
  const myOvr = state?.player ? calcOvr(state.player) : 70;
  const myClubName = state?.club?.name || '现效力俱乐部';
  const myClubCountry = state?.club?.country || inferClubCountry(state?.club || {}, state?.nat);
  const friendships = state?.friendships || {};
  const clubMateNames = new Set();
  [...(state?.club?.squad || []), ...(state?.club?.bench || [])].forEach((tm) => {
    if (!tm || tm.isMe) return;
    if (tm.origName && tm.origName !== myName) clubMateNames.add(tm.origName);
    if (tm.name && tm.name !== myName) clubMateNames.add(tm.name);
  });

  const db = getWorldPlayerDb();
  const dedup = new Map();
  const curSeasonYear = Number(state?.seasonYear) || 2026;
  const natCfgRef = NATIONALITIES.find((x) => (natCode && x.code === natCode) || x.name === natName);
  const pushCand = (wp) => {
    if (!wp || !wp.name || (!isPreview && wp.name === myName)) return;
    // 剔除现实中已退出该国家队的老将（俱乐部赛仍正常活跃！）
    if (ntRetiredSet && ntRetiredSet.has(wp.name)) return;
    // 先套用实时俱乐部、成长/衰老与退役判定：已挂靴老将自动退出国家队！
    const live = resolveLiveWorldPlayer(state, wp);
    if (live?.retired) return;
    const cand = {
      ...wp,
      club: live?.club || wp.club,
      league: live?.league || wp.league || '',
      age: live?.age || wp.age,
      ovr: live?.ovr || wp.ovr,
      pa: Math.max(live?.ovr || wp.ovr, live?.pa || wp.pa || wp.ovr),
      retireAge: live?.retireAge || getWorldRetireAge(wp),
      nearRetire: Boolean(live?.nearRetire),
      isOwnedClubMate: Boolean(live?.isOwnedClubMate),
      isClubMate: Boolean(live?.isClubMate),
      isRegen: false,
      inDb: true,
    };
    const prev = dedup.get(cand.name);
    if (!prev || (cand.ovr || 0) > (prev.ovr || 0) || ((cand.ovr || 0) === (prev.ovr || 0) && cand.real && !prev.real)) {
      dedup.set(cand.name, cand);
    }
  };
  db.forEach((wp) => {
    if (wp && wp.nat === natName) pushCand(wp);
  });
  if (dedup.size < 22) {
    db.forEach((wp) => {
      if (wp && wp.nat && (wp.nat.includes(natName) || natName.includes(wp.nat))) pushCand(wp);
    });
  }
  // 1) 优先并入全球新生代池（getGlobalRegenPoolForState，含你在市场里看到的 78/93 中国妖人李振宇、周致远等！）
  const globalRegens = getGlobalRegenPoolForState(state).filter((rg) => rg && rg.nat === natName && rg.name !== myName);
  globalRegens.forEach((rg) => {
    if (dedup.has(rg.name)) return;
    const liveRg = resolveLiveWorldPlayer(state, { ...rg, real: false });
    if (liveRg?.retired) return;
    dedup.set(rg.name, {
      ...rg,
      club: liveRg?.club || rg.club,
      league: liveRg?.league || rg.league || '',
      age: liveRg?.age || rg.age,
      ovr: liveRg?.ovr || rg.ovr,
      pa: Math.max(liveRg?.ovr || rg.ovr, liveRg?.pa || rg.pa || rg.ovr),
      inDb: false,
      isRegen: true,
      isClubMate: Boolean(liveRg?.isClubMate),
      isOwnedClubMate: Boolean(liveRg?.isOwnedClubMate),
    });
  });
  // 2) 同步并入本国本土青训 regen（保障 2030/2034/2040 阵容常青，接班退役老将！）
  const existingNamesForRegen = new Set([myName, ...dedup.keys(), ...db.filter((x) => x && x.real && x.name).map((x) => x.name)]);
  const regens = generateNatRegenPool(natName, curSeasonYear, Number(natCfgRef?.baseOvr ?? state?.nat?.baseOvr ?? 66), existingNamesForRegen);
  regens.forEach((rg) => {
    if (!dedup.has(rg.name)) {
      dedup.set(rg.name, { ...rg, inDb: false, isClubMate: false, isOwnedClubMate: false });
    }
  });
  // 3) 若玩家已把同国籍的新生代签进自己效力的俱乐部或私人俱乐部，也同步纳管其最新成长数据
  const ownedList = (state?.empire?.ownedClubs || (state?.empire?.ownedClub ? [state.empire.ownedClub] : [])).filter(Boolean);
  [...(state?.club?.squad || []), ...(state?.club?.bench || [])].forEach((tm) => {
    if (!tm || tm.isMe || tm.name === myName || dedup.has(tm.origName || tm.name)) return;
    if (tm.nat === natName && (tm.isRegen || tm.isYouthPromo)) {
      dedup.set(tm.name, {
        name: tm.name, pos: tm.role || tm.pos || 'CM', age: tm.age || 19, ovr: tm.ovr || 70, pa: tm.pa || tm.ovr || 75,
        nat: natName, club: myClubName, league: state?.club?.league || '', real: false, isRegen: true, inDb: false, isClubMate: true, isOwnedClubMate: false,
      });
    }
  });
  ownedList.forEach((oc) => {
    (oc.roster || []).forEach((rp) => {
      if (!rp || rp.isMe || rp.name === myName || rp.nat !== natName || dedup.has(rp.name)) return;
      if (rp.isRegen || !rp.real) {
        dedup.set(rp.name, {
          name: rp.name, pos: rp.pos || 'CM', age: rp.age || 19, ovr: rp.ovr || 70, pa: rp.pa || rp.ovr || 75,
          nat: natName, club: oc.name, league: getOwnedClubLeagueLabel(oc), real: false, isRegen: true, inDb: false,
          isClubMate: myClubName === oc.name, isOwnedClubMate: true,
        });
      }
    });
  });

  const allCands = [...dedup.values()].sort((a, b) => {
    const ar = a.real ? 1 : 0;
    const br = b.real ? 1 : 0;
    // 真实国脚仅在差距 < 2 分时优先；实力明显高出 ≥ 2 分的新生代妖人凭硬实力直接入选国家队！
    if (ar !== br && Math.abs((b.ovr || 0) - (a.ovr || 0)) < 2) return br - ar;
    return (b.ovr || 0) - (a.ovr || 0) || br - ar;
  });
  const pools = { GK: [], DEF: [], MID: [], ATT: [] };
  allCands.forEach((wp) => {
    pools[getSquadLineGroup(wp.pos)].push(wp);
  });

  const myLine = getSquadLineGroup(myPos);
  const quotas = { GK: 3, DEF: 7, MID: 7, ATT: 6 };
  if (!isPreview) quotas[myLine] = Math.max(0, quotas[myLine] - 1);

  const selected = [];
  const usedNames = new Set(isPreview ? [] : [myName]);
  const pickOne = (wp, line) => {
    if (!wp || usedNames.has(wp.name)) return false;
    usedNames.add(wp.name);
    selected.push({ wp, line, inDb: wp.inDb !== false });
    return true;
  };
  // 位置子角色均衡：防线优先保证左右边后卫，锋线优先保证中锋+边锋，杜绝 7 中卫或 5 右边锋！
  ['GK', 'DEF', 'MID', 'ATT'].forEach((line) => {
    const quota = quotas[line];
    const linePool = pools[line];
    if (line === 'DEF' && quota >= 3) {
      const lb = linePool.find((p) => p.pos === 'LB');
      const rb = linePool.find((p) => p.pos === 'RB');
      if (lb) pickOne(lb, line);
      if (rb && selected.filter((x) => x.line === line).length < quota) pickOne(rb, line);
    } else if (line === 'ATT' && quota >= 2) {
      const st = linePool.find((p) => p.pos === 'ST');
      const lw = linePool.find((p) => p.pos === 'LW');
      const rw = linePool.find((p) => p.pos === 'RW');
      if (st) pickOne(st, line);
      if (lw && selected.filter((x) => x.line === line).length < quota) pickOne(lw, line);
      if (rw && selected.filter((x) => x.line === line).length < quota) pickOne(rw, line);
    }
    for (const wp of linePool) {
      if (selected.filter((x) => x.line === line).length >= quota) break;
      pickOne(wp, line);
    }
  });
  // 若某个位置人数不足，按最高 OVR 补满至 22（预览模式 23）名真实球员
  const targetTeammates = isPreview ? 23 : 22;
  for (const wp of allCands) {
    if (selected.length >= targetTeammates) break;
    pickOne(wp, getSquadLineGroup(wp.pos));
  }
  // 极端小国数据库不足时，用本土风格候补球员平滑补齐
  const baseOvr = Math.round(Number(natCfgRef?.baseOvr ?? (isPreview ? 70 : (state?.nat?.baseOvr ?? state?.nat?.strength ?? 66))));
  const fillDef = [
    ['GK', 'GK'], ['DEF', 'CB'], ['DEF', 'LB'], ['DEF', 'RB'],
    ['MID', 'CDM'], ['MID', 'CM'], ['MID', 'CAM'], ['ATT', 'LW'], ['ATT', 'ST'], ['ATT', 'RW'],
  ];
  let fillIdx = 0;
  const foreignPool = Object.values(YOUTH_NAME_BANKS).filter(Boolean);
  while (selected.length < targetTeammates && fillIdx < 80) {
    const isCn = natName === '中国';
    let fakeName;
    if (isCn) {
      fakeName = `${CN_SURNAMES[(fillIdx * 3) % CN_SURNAMES.length]}${CN_GIVEN[(fillIdx * 5) % CN_GIVEN.length]}`;
    } else if (fillIdx < EURO_NAMES.length) {
      fakeName = EURO_NAMES[fillIdx];
    } else {
      const bk = foreignPool[fillIdx % foreignPool.length];
      fakeName = `${bk.f[(fillIdx * 3) % bk.f.length]}·${bk.l[(fillIdx * 5) % bk.l.length]}`;
    }
    fillIdx += 1;
    if (usedNames.has(fakeName)) continue;
    usedNames.add(fakeName);
    const [line, pos] = fillDef[(fillIdx - 1) % fillDef.length];
    selected.push({
      wp: {
        name: fakeName,
        pos,
        age: 20 + ((fillIdx * 3) % 10),
        ovr: clamp(baseOvr - 4 + (fillIdx % 7), 50, 88),
        pa: clamp(baseOvr + 2 + (fillIdx % 6), 55, 92),
        club: `${natName}联赛俱乐部`,
        league: `${natName}联赛`,
        real: false,
      },
      line,
      inDb: false,
    });
  }

  const domesticHintMap = {
    中国: /中超|中甲|中乙|亚冠/,
    西班牙: /西甲|西乙/,
    英格兰: /英超|英冠|英甲|英乙/,
    意大利: /意甲|意乙/,
    德国: /德甲|德乙/,
    法国: /法甲|法乙/,
    葡萄牙: /葡超/,
    荷兰: /荷甲/,
    巴西: /巴甲/,
    阿根廷: /阿甲/,
    日本: /日职|J1|J2|J联赛/,
    韩国: /K1|K2|K联赛/,
    沙特: /沙特/,
    土耳其: /土超/,
    比利时: /比甲/,
    苏格兰: /苏超/,
  };
  const domRe = domesticHintMap[natName] || null;
  const checkAbroad = (wp) => {
    const lg = String(wp.league || '');
    const club = String(wp.club || '');
    if (!club || club.includes(`${natName}联赛`)) return false;
    if (domRe && lg) return !domRe.test(lg);
    const clubC = inferClubCountry({ name: club }, null);
    if (clubC === '西班牙' && natName !== '西班牙' && !/巴塞|皇家马德里|皇马|马竞|塞维|皇家社会|比利亚雷亚尔|毕尔|瓦伦|贝蒂|西班牙人|塞尔塔|赫塔菲|奥萨苏纳/.test(club)) {
      return false;
    }
    return clubC !== natName;
  };

  const natCfg = NATIONALITIES.find((x) => (natCode && x.code === natCode) || x.name === natName);
  const rawNatBase = Number(natCfg?.baseOvr ?? (isPreview ? 70 : (state?.nat?.rawBaseOvr ?? 66)));
  let investBonus = 0;
  if (!isPreview) {
    if (typeof state?.nat?.investOvrBonus === 'number' && Number.isFinite(state.nat.investOvrBonus)) {
      investBonus = clamp(state.nat.investOvrBonus, 0, 22);
    } else if ((state?.nat?.investmentTotal || 0) > 0 || (state?.empire?.homeAcademyLv || 0) > 0) {
      investBonus = clamp(Number(((state?.nat?.baseOvr ?? rawNatBase) - rawNatBase).toFixed(2)), 0, 22);
    }
  }
  const intBoost = Math.round(investBonus);

  const formatEntry = (wp, line, inDb) => {
    const liveClub = wp.club || `${natName}联赛俱乐部`;
    const liveLeague = wp.league || '';
    const liveAge = wp.age || 25;
    const baseOvrVal = wp.ovr || baseOvr;
    const ovr = clamp(baseOvrVal + intBoost, 40, 99);
    const aff = friendships[wp.name] || 0;
    const meetCost = Math.round((baseOvrVal >= 88 ? 120000 : baseOvrVal >= 82 ? 60000 : baseOvrVal >= 76 ? 30000 : 12000) / 1000) * 1000;
    return {
      name: wp.name,
      pos: wp.pos || 'CM',
      line,
      age: liveAge,
      baseOvr: baseOvrVal,
      ovr,
      boost: ovr - baseOvrVal,
      pa: Math.max(ovr, wp.pa || baseOvrVal + 2),
      club: liveClub,
      league: liveLeague,
      real: Boolean(wp.real),
      isRegen: Boolean(wp.isRegen),
      nearRetire: Boolean(wp.nearRetire),
      retireAge: wp.retireAge || 37,
      inDb,
      isMe: false,
      isOwnedClubMate: Boolean(wp.isOwnedClubMate),
      isClubMate: Boolean(inDb && (wp.isClubMate || clubMateNames.has(wp.name))),
      isAbroad: (inDb || wp.isRegen) ? checkAbroad({ club: liveClub, league: liveLeague }) : false,
      affinity: aff,
      isFriend: aff >= 65,
      meetCost,
    };
  };

  const meEntry = {
    name: myName,
    pos: myPos,
    line: myLine,
    age: state?.player?.age || 18,
    baseOvr: myOvr,
    ovr: myOvr,
    boost: 0,
    pa: state?.player?.pa || Math.max(myOvr, 85),
    club: myClubName,
    league: state?.club?.league || '',
    real: false,
    inDb: false,
    isMe: true,
    isClubMate: false,
    isAbroad: myClubCountry !== natName,
    affinity: 100,
    isFriend: false,
    meetCost: 0,
  };

  const players = isPreview
    ? selected.map((s) => formatEntry(s.wp, s.line, s.inDb))
    : [meEntry, ...selected.map((s) => formatEntry(s.wp, s.line, s.inDb))];
  const groups = { GK: [], DEF: [], MID: [], ATT: [] };
  players.forEach((pl) => {
    groups[pl.line].push(pl);
  });
  Object.values(groups).forEach((arr) => {
    arr.sort((a, b) => b.ovr - a.ovr || (b.isMe ? 1 : 0) - (a.isMe ? 1 : 0) || (b.real ? 1 : 0) - (a.real ? 1 : 0));
  });
  const ordered = [...groups.GK, ...groups.DEF, ...groups.MID, ...groups.ATT];
  const nonMe = ordered.filter((x) => !x.isMe);
  const avgOvr = ordered.length ? Math.round((ordered.reduce((s, x) => s + (x.ovr || 0), 0) / ordered.length) * 10) / 10 : myOvr;
  const teammateAvgOvr = nonMe.length ? Math.round((nonMe.reduce((s, x) => s + (x.ovr || 0), 0) / nonMe.length) * 10) / 10 : myOvr;
  // 主力 11 人（按真实 4-3-3：1门将 + 4后卫 + 3中场 + 3前锋），综合强度 = 主力65% + 阵容厚度35%
  const xi = [...groups.GK.slice(0, 1), ...groups.DEF.slice(0, 4), ...groups.MID.slice(0, 3), ...groups.ATT.slice(0, 3)];
  const starterAvgOvr = xi.length ? Math.round((xi.reduce((s, x) => s + (x.ovr || 0), 0) / xi.length) * 10) / 10 : avgOvr;
  const derivedStrength = clamp(Math.round(starterAvgOvr * 0.65 + avgOvr * 0.35), 40, 99);
  return {
    natName,
    players: ordered,
    groups,
    avgOvr,
    teammateAvgOvr,
    starterAvgOvr,
    derivedStrength,
    investBonus: Number(investBonus.toFixed(1)),
    abroadCount: ordered.filter((x) => x.isAbroad).length,
    friendCount: ordered.filter((x) => !x.isMe && x.isFriend).length,
    clubMateCount: ordered.filter((x) => x.isClubMate).length,
    realCount: ordered.filter((x) => x.real).length,
  };
}

// 实时同步国家队 23 人大名单的均评、主力11人均评与综合强度到 state.nat（单源一致！）
export function syncNationalTeamMetrics(state) {
  if (!state?.nat) return null;
  const sq = getNationalTeamSquad(state);
  if (typeof state.nat.investOvrBonus !== 'number' || !Number.isFinite(state.nat.investOvrBonus)) {
    state.nat.investOvrBonus = sq.investBonus || 0;
  }
  state.nat.baseOvr = sq.avgOvr;
  state.nat.starterOvr = sq.starterAvgOvr;
  state.nat.strength = sq.derivedStrength;
  return sq;
}

function getConfedCupName(label) {
  if (label === '亚洲') return '亚洲杯';
  if (label === '南美') return '美洲杯';
  if (label === '非洲') return '非洲杯';
  if (label === '北美') return '金杯赛';
  return '欧洲杯';
}

function getYouthNatOppPool(nat, tier = 'u20') {
  if (tier === 'olympic') {
    return OLYMPIC_U23_POOL.filter((o) => !nat || !o.name.includes(nat.name));
  }
  const base = tier === 'u23'
    ? (INTL_TOURNAMENT_POOLS[getConfedCupName(nat?.label)] || INTL_TOURNAMENT_POOLS.欧洲杯)
    : INTL_TOURNAMENT_POOLS.世界杯;
  const tag = tier === 'u23' ? 'U23' : 'U20';
  const delta = tier === 'u23' ? 8 : 13;
  return base
    .filter((o) => !nat || !o.name.includes(nat.name))
    .map((o) => ({ name: `${o.name.replace('国家队', '')}${tag}`, short: `${o.short.slice(0, 2)}${tag}`, strength: Math.max(54, o.strength - delta) }));
}

export function scheduleOlympicGroupStage(state, tourYear, baseDate = null, isOverage = false) {
  const host = getOlympicHostCity(tourYear);
  const label = `${host}奥运男足`;
  const pool = [...getYouthNatOppPool(state.nat, 'olympic')].sort(() => Math.random() - 0.5).slice(0, 3);
  const startDt = baseDate || `${tourYear}-07-24`;
  const overageSlots = pickOverageTeammates(state, isOverage);
  state.olympicCampaign = {
    year: tourYear,
    host,
    intlName: label,
    phase: 'group',
    isOverage,
    overageSlots,
    overageSyncedV2: true,
    groupPts: 0, groupPlayed: 0, groupGd: 0, groupWon: 0, groupDraw: 0, groupLoss: 0,
    beatenOpps: [],
  };
  const created = pool.map((opp, idx) => {
    const dt = addDays(startDt, idx * 3);
    const fix = {
      id: `fix_${tourYear}_oly_grp_${idx + 1}`,
      round: 430 + idx,
      date: dt,
      oppName: opp.name,
      oppShort: opp.short,
      oppStrength: opp.strength,
      isHome: idx % 2 === 0,
      type: `${label}小组第${idx + 1}轮`,
      isKey: true,
      cupGroup: 'olympic_group',
      cupStage: 'group',
      cupLabel: label,
      tourYear,
      isNationalMatch: true,
      isYouthNatMatch: true,
      isOlympic: true,
      isOverageCallUp: isOverage,
      youthTier: 'olympic',
      played: false,
      skipped: false,
      result: null,
    };
    state.fixtures.push(fix);
    return fix;
  });
  state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
  return created;
}

// 自愈旧存档中决赛已踢完或已出局、但仍卡在「淘汰赛激战中 / 附加赛激战中」的赛事阶段状态
export function syncCampaignPhaseFromFixtures(state, camp, cupGroups = [], matchLabel = '') {
  if (!state || !camp) return null;
  if (!['ko', 'playoff'].includes(camp.phase)) return camp.phase;
  const gSet = new Set(cupGroups);
  const related = (state.fixtures || []).filter((f) => {
    if (!f) return false;
    if (gSet.has(f.cupGroup)) {
      if (matchLabel && f.cupLabel && f.cupLabel !== matchLabel) return false;
      return true;
    }
    return false;
  });
  if (!related.length) return camp.phase;
  // 若仍有未踢完的比赛，保持当前状态
  if (related.some((f) => !f.played)) return camp.phase;
  const finalFix = related.find((f) => f.isCupFinal && !f.isBronzeMatch && f.played && f.result);
  if (finalFix) {
    const won = Boolean(finalFix.result.isWon || (finalFix.result.myGoals || 0) > (finalFix.result.oppGoals || 0));
    camp.phase = won ? 'champion' : (gSet.has('olympic') ? 'silver' : 'runner_up');
    return camp.phase;
  }
  const bronzeFix = related.find((f) => f.isBronzeMatch && f.played && f.result);
  if (bronzeFix) {
    const won = Boolean(bronzeFix.result.isWon || (bronzeFix.result.myGoals || 0) > (bronzeFix.result.oppGoals || 0));
    camp.phase = won ? 'bronze' : 'eliminated';
    return camp.phase;
  }
  // 没有决赛且全部已踢完，若淘汰赛场次输球则标记已止步
  const lastKo = related.filter((f) => f.played && f.result && !/group|league/.test(String(f.cupGroup || '')))
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
  if (lastKo && !(lastKo.result.isWon || (lastKo.result.myGoals || 0) > (lastKo.result.oppGoals || 0))) {
    camp.phase = 'eliminated';
  }
  return camp.phase;
}

// 国家队 / 国奥 / 国青 / 亚运 / 奥运大赛互斥锁 + 21 天赛后休整冷却期（彻底杜绝多大赛隔天交叉撞期！）
const NAT_TOURNAMENT_GROUPS = new Set(['intl_group', 'intl_ko', 'olympic_group', 'olympic', 'youth_nat_group', 'youth_nat']);

function isActiveNatTournamentFixture(f) {
  if (!f || f.played) return false;
  return Boolean(f.isYouthNatMatch || f.isOlympic || f.isAsianGames || NAT_TOURNAMENT_GROUPS.has(f.cupGroup));
}

function setNatTournamentCooldown(state, label = '国字号赛事', refDate = null, days = 21) {
  if (!state) return;
  const base = refDate && refDate > state.date ? refDate : (state.date || '2026-08-01');
  const until = addDays(base, days);
  if (!state.natTournamentCooldownUntil || until > state.natTournamentCooldownUntil) {
    state.natTournamentCooldownUntil = until;
    state.natTournamentCooldownLabel = label;
  }
}

export function getActiveNatTournamentLock(state) {
  if (!state) return { blocked: false, reason: null, activeLabel: null, lastDate: null, until: null, message: '' };
  const activeFixes = (state.fixtures || []).filter(isActiveNatTournamentFixture);
  if (activeFixes.length > 0) {
    activeFixes.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    const first = activeFixes[0];
    const last = activeFixes[activeFixes.length - 1];
    const activeLabel = first.cupLabel || first.type || '国字号大赛';
    return {
      blocked: true,
      reason: 'busy',
      activeLabel,
      lastDate: last.date || state.date,
      until: addDays(last.date || state.date, 21),
      message: `正在征战【${activeLabel}】（赛程至 ${last.date || state.date}），必须踢完全部比赛并休整后才能报名其他赛事！`,
    };
  }
  const cdUntil = state.natTournamentCooldownUntil || null;
  if (cdUntil && String(state.date || '') < cdUntil) {
    const cdLabel = state.natTournamentCooldownLabel || '上一项国字号赛事';
    return {
      blocked: true,
      reason: 'cooldown',
      activeLabel: cdLabel,
      lastDate: null,
      until: cdUntil,
      message: `刚结束【${cdLabel}】，处于赛后休整冷却期（至 ${cdUntil}），暂时不能连续报名！`,
    };
  }
  return { blocked: false, reason: null, activeLabel: null, lastDate: null, until: null, message: '' };
}

function getSafeNatStartDate(state, preferredDate) {
  const minAfterNow = addDays(state.date || '2026-08-01', 4);
  let floorDate = minAfterNow;
  if (state.natTournamentCooldownUntil && state.natTournamentCooldownUntil > floorDate) {
    floorDate = state.natTournamentCooldownUntil;
  }
  // 与任意已排期的国家队比赛至少拉开 14 天，杜绝隔一天踢两项国字号比赛！
  (state.fixtures || []).forEach((f) => {
    if (!f || f.played || !f.isNationalMatch || !f.date) return;
    const gapDate = addDays(f.date, 14);
    if (gapDate > floorDate) floorDate = gapDate;
  });
  return preferredDate && preferredDate > floorDate ? preferredDate : floorDate;
}

export function startYouthNatCampaign(state, tierId = 'u20_wc') {
  if (!state || state.retired) return { ok: false, reason: '生涯已结束' };
  ensureYouthNatState(state);
  // 强制互斥锁：同时只能踢一项国字号大赛，且上一项结束后须休整 21 天！
  const natLock = getActiveNatTournamentLock(state);
  if (natLock.blocked) {
    return { ok: false, reason: natLock.message };
  }
  const age = state.player.age;
  const ovr = calcOvr(state.player);
  const nextYear = state.seasonYear + 1;

  if (tierId === 'olympic') {
    const isOverage = age >= 24;
    if (age < 18) return { ok: false, reason: '需年满 18 岁方可随国奥出征奥运会男足！' };
    const ladNow = getNatLadderInfo(state);
    if (!ladNow.isOlympicYear) {
      return { ok: false, reason: `奥运会每 4 年夏季举办！下届为 ${ladNow.olympicYear}【${ladNow.hostCity}】奥运男足（${ladNow.olympicYear}-07-24 开赛），不能提前在 ${String(state.date || '').slice(0, 7)} 踢哦！` };
    }
    if (isOverage && ovr < 78 && (state.player.fame || 0) < 75 && !state.godMode) {
      return { ok: false, reason: `超龄名额竞争激烈：全队仅 3 个名额，需 OVR≥78 或名气≥75（当前 OVR ${ovr} / 名气 ${state.player.fame || 0}）` };
    }
    const olyYear = ladNow.olympicYear;
    if (state.lastOlympicJoinedYear === olyYear) {
      return { ok: false, reason: `你已开启 ${olyYear} 奥运男足征程，请先完成本届赛事！` };
    }
    if (state.fixtures.some((f) => !f.played && f.isOlympic && !f.isAsianGames)) {
      return { ok: false, reason: '赛程中已有待踢的奥运男足比赛！' };
    }
    const stdStart = `${olyYear}-07-24`;
    const baseDt = getSafeNatStartDate(state, stdStart);
    scheduleOlympicGroupStage(state, olyYear, baseDt, isOverage);
    state.lastOlympicJoinedYear = olyYear;
    const host = getOlympicHostCity(olyYear);
    const firstOly = state.fixtures.find((f) => !f.played && f.isOlympic && !f.isAsianGames);
    if (firstOly) enterNatCamp(state, firstOly);
    const overageNames = state.olympicCampaign.overageSlots.map((o) => o.name).join(' / ');
    if (isOverage) {
      addHighlight(state, '超龄出征', `以 3 名超龄球员之一的身份特邀率【${state.nat.name}国奥】出征 ${olyYear} ${host}奥运会（超龄三人组：${overageNames}）！`);
      addLog(state, `🏅 获颁超龄特邀函！你占用【${state.nat.name}国奥】3 个超龄名额之一出征 ${olyYear} ${host}奥运（${baseDt} 开赛，超龄组：${overageNames}）！`);
    } else {
      addLog(state, `🏅 入选【${state.nat.name}国奥U23】出征 ${olyYear} ${host}奥运男足（${baseDt} 开赛）！3 个超龄压阵队友：${overageNames}！`);
    }
    return { ok: true, label: `${host}奥运男足`, isOverage, firstDate: baseDt };
  }

  if (tierId === 'asian_games') {
    if (state.nat?.label !== '亚洲') return { ok: false, reason: '亚运会男足仅限亚洲国家/地区代表队参赛！' };
    const isOverage = age >= 24;
    if (age < 18) return { ok: false, reason: '需年满 18 岁方可入选亚运会男足大名单！' };
    const ladNow = getNatLadderInfo(state);
    if (!ladNow.isAsianGamesYear) {
      return { ok: false, reason: `亚运会每 4 年 9 月举办！下届为 ${ladNow.asianGamesYear}【${ladNow.asianGamesHost}】亚运男足（${ladNow.asianGamesYear}-09-19 开赛）！` };
    }
    if (isOverage && ovr < 76 && (state.player.fame || 0) < 60 && !state.godMode) {
      return { ok: false, reason: `亚运超龄名额仅 3 个，需 OVR≥76 或名气≥60（当前 OVR ${ovr} / 名气 ${state.player.fame || 0}）` };
    }
    const agYear = ladNow.asianGamesYear;
    if (state.lastAsianGamesSeason === agYear) {
      return { ok: false, reason: `你已出征过 ${agYear} 亚运会男足！` };
    }
    const host = getAsianGamesHostCity(agYear);
    const label = `${host}亚运男足`;
    const stdStart = `${agYear}-09-19`;
    const baseDt = getSafeNatStartDate(state, stdStart);
    const overageSlots = pickOverageTeammates(state, isOverage);
    state.olympicCampaign = {
      year: agYear,
      host,
      intlName: label,
      phase: 'group',
      isOverage,
      isAsianGames: true,
      overageSlots,
      overageSyncedV2: true,
      groupPts: 0, groupPlayed: 0, groupGd: 0, groupWon: 0, groupDraw: 0, groupLoss: 0,
      beatenOpps: [],
    };
    const agPool = getYouthNatOppPool(state.nat, 'u23').sort(() => Math.random() - 0.5).slice(0, 3);
    const created = agPool.map((opp, idx) => {
      const fix = {
        id: `fix_${agYear}_ag_grp_${idx + 1}`,
        round: 440 + idx,
        date: addDays(baseDt, idx * 3),
        oppName: opp.name,
        oppShort: opp.short,
        oppStrength: opp.strength,
        isHome: idx % 2 === 0,
        type: `${label}小组第${idx + 1}轮`,
        isKey: true,
        cupGroup: 'olympic_group',
        cupStage: 'group',
        cupLabel: label,
        tourYear: agYear,
        isNationalMatch: true,
        isYouthNatMatch: true,
        isOlympic: true,
        isAsianGames: true,
        isOverageCallUp: isOverage,
        youthTier: 'olympic',
        played: false,
        skipped: false,
        result: null,
      };
      state.fixtures.push(fix);
      return fix;
    });
    state.lastAsianGamesSeason = agYear;
    state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
    enterNatCamp(state, created[0]);
    const overageNames = overageSlots.map((o) => o.name).join(' / ');
    addLog(state, `🏮 入选【${state.nat.name}亚运队】出征 ${agYear}【${label}】（${baseDt} 开赛）！超龄组：${overageNames}；集训期间撞期俱乐部赛自动缺阵代踢！`);
    return { ok: true, label, isOverage, firstDate: baseDt };
  }

  const isU23 = tierId === 'u23_cup';
  if (!isU23 && (age < 16 || age > 20)) return { ok: false, reason: `U20 世青赛限 16–20 岁球员参赛（当前 ${age} 岁）` };
  if (isU23 && (age < 18 || age > 23)) return { ok: false, reason: `U23 国奥洲际杯限 18–23 岁球员参赛（当前 ${age} 岁）` };
  const flagKey = isU23 ? 'lastU23CupSeason' : 'lastU20WcSeason';
  if (state[flagKey] === state.seasonYear) {
    return { ok: false, reason: '本赛季已参加过该项青年国字号大赛，下赛季再来冲冠吧！' };
  }
  const label = isU23
    ? (state.nat.label === '亚洲' ? 'U23亚洲杯' : state.nat.label === '南美' ? '南美奥预赛' : 'U21欧青赛')
    : 'U20世青赛';
  const youthTier = isU23 ? 'u23' : 'u20';
  const pool = [...getYouthNatOppPool(state.nat, youthTier)].sort(() => Math.random() - 0.5).slice(0, 3);
  const startDt = getSafeNatStartDate(state, addDays(state.date, 4));
  state.youthNatCampaign = {
    year: state.seasonYear,
    tier: youthTier,
    intlName: label,
    phase: 'group',
    groupPts: 0, groupPlayed: 0, groupGd: 0, groupWon: 0, groupDraw: 0, groupLoss: 0,
    beatenOpps: [],
  };
  pool.forEach((opp, idx) => {
    state.fixtures.push({
      id: `fix_${state.seasonYear}_${youthTier}_grp_${idx + 1}`,
      round: 410 + idx,
      date: addDays(startDt, idx * 3),
      oppName: opp.name,
      oppShort: opp.short,
      oppStrength: opp.strength,
      isHome: idx % 2 === 0,
      type: `${label}小组第${idx + 1}轮`,
      isKey: true,
      cupGroup: 'youth_nat_group',
      cupStage: 'group',
      cupLabel: label,
      tourYear: state.seasonYear,
      isNationalMatch: true,
      isYouthNatMatch: true,
      youthTier,
      played: false,
      skipped: false,
      result: null,
    });
  });
  state[flagKey] = state.seasonYear;
  state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
  const firstYFix = state.fixtures.find((f) => !f.played && f.cupGroup === 'youth_nat_group' && f.cupLabel === label);
  if (firstYFix) enterNatCamp(state, firstYFix);
  addLog(state, `🌍 已入选【${state.nat.name}${isU23 ? '国奥' : '国青'}】出征【${label}】！3 场小组赛已排入赛程（集训期间撞期俱乐部赛自动缺阵，不锁死成年国籍）。`);
  return { ok: true, label, firstDate: startDt };
}

export function advanceYouthOrOlympicCampaign(state, fixture, myGoals, oppGoals) {
  const grp = fixture?.cupGroup;
  if (!['olympic_group', 'youth_nat_group'].includes(grp)) return null;
  const isOly = grp === 'olympic_group';
  const camp = isOly ? state.olympicCampaign : state.youthNatCampaign;
  if (!camp) return null;
  const isWon = myGoals > oppGoals;
  const isDraw = myGoals === oppGoals;
  camp.groupPlayed += 1;
  camp.groupPts += isWon ? 3 : isDraw ? 1 : 0;
  camp.groupGd += (myGoals - oppGoals);
  if (isWon) camp.groupWon += 1;
  else if (isDraw) camp.groupDraw += 1;
  else camp.groupLoss += 1;

  if (camp.groupPlayed >= 3 && camp.phase === 'group') {
    const passed = camp.groupPts >= 4 || (camp.groupPts === 3 && camp.groupGd >= 0) || Boolean(state.godMode);
    if (passed) {
      camp.phase = 'ko';
      const tier = isOly ? 'olympic' : (camp.tier || 'u20');
      const pool = getYouthNatOppPool(state.nat, tier).filter((o) => !camp.beatenOpps.includes(o.name));
      const opp = pick(pool.length ? pool : getYouthNatOppPool(state.nat, tier));
      const dt = addDays(fixture.date > state.date ? fixture.date : state.date, 3);
      const qfFix = {
        id: `fix_${camp.year}_${tier}_qf`,
        round: isOly ? 435 : 415,
        date: dt,
        oppName: opp.name,
        oppShort: opp.short,
        oppStrength: opp.strength,
        isHome: true,
        type: `${camp.intlName}8强`,
        isKey: true,
        cupGroup: isOly ? 'olympic' : 'youth_nat',
        cupStage: 'qf',
        cupLabel: camp.intlName,
        tourYear: camp.year,
        isNationalMatch: true,
        isYouthNatMatch: true,
        isOlympic: isOly,
        isAsianGames: Boolean(camp.isAsianGames),
        isOverageCallUp: Boolean(camp.isOverage),
        youthTier: tier,
        played: false,
        skipped: false,
        result: null,
      };
      state.fixtures.push(qfFix);
      state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
      extendNatCamp(state, qfFix);
      addLog(state, `🎉 【${camp.intlName}】小组出线（${camp.groupPts}分）！8 强对手：【${opp.name}】！`);
      return { event: 'group_pass', label: camp.intlName };
    }
    camp.phase = 'eliminated';
    clearNatCampIfDone(state);
    setNatTournamentCooldown(state, camp.intlName, fixture.date, 21);
    addLog(state, `💔 【${camp.intlName}】小组赛积 ${camp.groupPts} 分遗憾止步。`);
    return { event: 'group_out', label: camp.intlName };
  }
  return { event: 'group_step', label: camp.intlName, pts: camp.groupPts };
}

const INTL_TOURNAMENT_POOLS = {
  世界杯: [
    { name: '巴西国家队', short: '巴西', strength: 85 },
    { name: '阿根廷国家队', short: '阿根廷', strength: 84 },
    { name: '法国国家队', short: '法国', strength: 85 },
    { name: '西班牙国家队', short: '西班牙', strength: 85 },
    { name: '英格兰国家队', short: '英格兰', strength: 86 },
    { name: '德国国家队', short: '德国', strength: 85 },
    { name: '葡萄牙国家队', short: '葡萄牙', strength: 84 },
    { name: '荷兰国家队', short: '荷兰', strength: 83 },
    { name: '比利时国家队', short: '比利时', strength: 81 },
    { name: '克罗地亚国家队', short: '克罗地亚', strength: 80 },
    { name: '乌拉圭国家队', short: '乌拉圭', strength: 80 },
    { name: '日本国家队', short: '日本', strength: 77 },
    { name: '韩国国家队', short: '韩国', strength: 76 },
    { name: '摩洛哥国家队', short: '摩洛哥', strength: 79 },
    { name: '美国国家队', short: '美国', strength: 77 },
    { name: '墨西哥国家队', short: '墨西哥', strength: 75 },
  ],
  欧洲杯: [
    { name: '法国国家队', short: '法国', strength: 85 },
    { name: '西班牙国家队', short: '西班牙', strength: 85 },
    { name: '英格兰国家队', short: '英格兰', strength: 86 },
    { name: '德国国家队', short: '德国', strength: 85 },
    { name: '葡萄牙国家队', short: '葡萄牙', strength: 84 },
    { name: '荷兰国家队', short: '荷兰', strength: 83 },
    { name: '意大利国家队', short: '意大利', strength: 83 },
    { name: '比利时国家队', short: '比利时', strength: 81 },
    { name: '克罗地亚国家队', short: '克罗地亚', strength: 80 },
    { name: '丹麦国家队', short: '丹麦', strength: 77 },
    { name: '瑞士国家队', short: '瑞士', strength: 77 },
    { name: '奥地利国家队', short: '奥地利', strength: 76 },
  ],
  亚洲杯: [
    { name: '日本国家队', short: '日本', strength: 77 },
    { name: '韩国国家队', short: '韩国', strength: 76 },
    { name: '伊朗国家队', short: '伊朗', strength: 74 },
    { name: '澳大利亚国家队', short: '袋鼠', strength: 73 },
    { name: '沙特阿拉伯国家队', short: '沙特', strength: 72 },
    { name: '卡塔尔国家队', short: '卡塔尔', strength: 70 },
    { name: '乌兹别克斯坦国家队', short: '乌兹别克', strength: 69 },
    { name: '伊拉克国家队', short: '伊拉克', strength: 68 },
    { name: '阿联酋国家队', short: '阿联酋', strength: 66 },
    { name: '中国国家队', short: '国足', strength: 67 },
    { name: '约旦国家队', short: '约旦', strength: 66 },
    { name: '泰国国家队', short: '泰国', strength: 62 },
  ],
  美洲杯: [
    { name: '阿根廷国家队', short: '阿根廷', strength: 84 },
    { name: '巴西国家队', short: '巴西', strength: 85 },
    { name: '乌拉圭国家队', short: '乌拉圭', strength: 80 },
    { name: '哥伦比亚国家队', short: '哥伦比亚', strength: 78 },
    { name: '智利国家队', short: '智利', strength: 75 },
    { name: '厄瓜多尔国家队', short: '厄瓜多尔', strength: 76 },
    { name: '秘鲁国家队', short: '秘鲁', strength: 72 },
    { name: '巴拉圭国家队', short: '巴拉圭', strength: 73 },
    { name: '美国国家队', short: '美国', strength: 77 },
    { name: '墨西哥国家队', short: '墨西哥', strength: 75 },
    { name: '加拿大国家队', short: '加拿大', strength: 74 },
    { name: '委内瑞拉国家队', short: '委内瑞拉', strength: 72 },
  ],
  非洲杯: [
    { name: '摩洛哥国家队', short: '摩洛哥', strength: 79 },
    { name: '塞内加尔国家队', short: '塞内加尔', strength: 78 },
    { name: '尼日利亚国家队', short: '尼日利亚', strength: 78 },
    { name: '科特迪瓦国家队', short: '科特迪瓦', strength: 77 },
    { name: '埃及国家队', short: '埃及', strength: 75 },
    { name: '阿尔及利亚国家队', short: '阿尔及利亚', strength: 76 },
    { name: '喀麦隆国家队', short: '喀麦隆', strength: 75 },
    { name: '加纳国家队', short: '加纳', strength: 74 },
    { name: '突尼斯国家队', short: '突尼斯', strength: 73 },
    { name: '马里国家队', short: '马里', strength: 73 },
  ],
  金杯赛: [
    { name: '美国国家队', short: '美国', strength: 77 },
    { name: '墨西哥国家队', short: '墨西哥', strength: 75 },
    { name: '加拿大国家队', short: '加拿大', strength: 74 },
    { name: '巴拿马国家队', short: '巴拿马', strength: 71 },
    { name: '哥斯达黎加国家队', short: '哥斯达', strength: 70 },
    { name: '牙买加国家队', short: '牙买加', strength: 70 },
    { name: '洪都拉斯国家队', short: '洪都拉斯', strength: 68 },
  ],
};

function getIntlPoolExcluding(intlName, nat) {
  const base = INTL_TOURNAMENT_POOLS[intlName] || INTL_TOURNAMENT_POOLS.世界杯;
  const filtered = base.filter((o) => !nat || (!o.name.includes(nat.name) && !(nat.name === '中国' && o.short === '国足')));
  return filtered.length >= 4 ? filtered : base;
}

// 为国家队动态排入 3 场真实小组赛（第1/2/3轮）
export function scheduleIntlGroupStage(state, intlName, tourYear, baseDate = null) {
  const pool = [...getIntlPoolExcluding(intlName, state.nat)].sort(() => Math.random() - 0.5);
  const startDt = baseDate || `${tourYear}-06-14`;
  const picks = pool.slice(0, 3);
  const created = [];
  picks.forEach((opp, idx) => {
    const dt = addDays(startDt, idx * 4);
    const fix = {
      id: `fix_${tourYear}_intl_grp_${idx + 1}`,
      round: 380 + idx,
      date: dt,
      oppName: opp.name,
      oppShort: opp.short,
      oppStrength: opp.strength,
      isHome: idx % 2 === 0,
      type: `${intlName}小组赛第${idx + 1}轮`,
      isKey: true,
      cupGroup: 'intl_group',
      cupStage: 'group',
      groupRound: idx + 1,
      cupLabel: intlName,
      tourYear,
      isNationalMatch: true,
      played: false,
      skipped: false,
      result: null,
    };
    state.fixtures.push(fix);
    created.push(fix);
  });
  state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
  return created;
}

// 推进国家队预选赛 / 小组赛积分与出线判定（真实赛制：预选赛 → 小组赛 → 16强 → 8强 → 半决赛 → 决赛！）
export function advanceNatCampaign(state, fixture, myGoals, oppGoals) {
  if (!fixture?.cupGroup || (fixture.cupGroup !== 'intl_qual' && fixture.cupGroup !== 'intl_group')) return null;
  const isWon = myGoals > oppGoals;
  const isDraw = myGoals === oppGoals;
  const pts = isWon ? 3 : isDraw ? 1 : 0;
  const tourYear = fixture.tourYear || (state.seasonYear + 1);
  const intlName = fixture.cupLabel || (tourYear % 4 === 2 ? '世界杯' : (state.nat?.label === '欧洲' ? '欧洲杯' : state.nat?.label === '亚洲' ? '亚洲杯' : '美洲杯'));

  if (!state.natCampaign || state.natCampaign.year !== tourYear || state.natCampaign.intlName !== intlName) {
    state.natCampaign = {
      year: tourYear,
      intlName,
      phase: fixture.cupGroup === 'intl_qual' ? 'qual' : 'group',
      qualPts: 0, qualPlayed: 0, qualNeeded: 4, qualWon: 0, qualDraw: 0, qualLoss: 0,
      groupPts: 0, groupPlayed: 0, groupGd: 0, groupWon: 0, groupDraw: 0, groupLoss: 0,
      qualified: null,
      beatenOpps: [],
    };
  }
  const c = state.natCampaign;

  if (fixture.cupGroup === 'intl_qual') {
    c.qualPlayed += 1;
    c.qualPts += pts;
    if (isWon) c.qualWon += 1;
    else if (isDraw) c.qualDraw += 1;
    else c.qualLoss += 1;

    if (c.qualPlayed >= c.qualNeeded && c.phase === 'qual') {
      const strongSeed = (state.nat?.strength || 70) >= 78 && c.qualPts >= 4;
      const passed = c.qualPts >= 5 || strongSeed || Boolean(state.godMode);
      if (passed) {
        c.phase = 'group';
        c.qualified = true;
        const alreadyGroup = state.fixtures.some((f) => f.cupGroup === 'intl_group' && f.id.includes(`_${tourYear}_`));
        if (!alreadyGroup) {
          const baseDt = `${tourYear}-06-14` > state.date ? `${tourYear}-06-14` : addDays(state.date, 4);
          scheduleIntlGroupStage(state, intlName, tourYear, baseDt);
        }
        addHighlight(state, '大赛出线', `预选赛 ${c.qualWon}胜${c.qualDraw}平${c.qualLoss}负（${c.qualPts}分），率【${state.nat.name}】昂首杀入 ${tourYear}【${intlName}】决赛圈小组赛！`);
        addLog(state, `🎉 ${intlName}预选赛出线（${c.qualPts}分）！已自动排入今夏 3 场小组赛！`);
        return { event: 'qual_pass', intlName, pts: c.qualPts };
      } else {
        c.phase = 'eliminated';
        c.qualified = false;
        addLog(state, `💔 ${intlName}预选赛出局（4战仅积 ${c.qualPts} 分），无缘 ${tourYear} 决赛圈。`);
        return { event: 'qual_out', intlName, pts: c.qualPts };
      }
    }
    return { event: 'qual_step', intlName, pts: c.qualPts, played: c.qualPlayed };
  }

  if (fixture.cupGroup === 'intl_group') {
    c.groupPlayed += 1;
    c.groupPts += pts;
    c.groupGd += (myGoals - oppGoals);
    if (isWon) c.groupWon += 1;
    else if (isDraw) c.groupDraw += 1;
    else c.groupLoss += 1;

    if (c.groupPlayed >= 3 && c.phase === 'group') {
      const passed = c.groupPts >= 4 || (c.groupPts === 3 && c.groupGd >= 0) || Boolean(state.godMode);
      if (passed) {
        c.phase = 'ko';
        const firstKoStage = intlName === '美洲杯' ? 'qf' : 'r16';
        const firstKoLabel = intlName === '美洲杯' ? '1/4决赛' : '16强';
        const firstKoDateRaw = intlName === '美洲杯' ? `${tourYear}-07-03` : `${tourYear}-06-28`;
        const firstKoDate = firstKoDateRaw > state.date ? firstKoDateRaw : addDays(state.date, 4);
        const oppPool = getIntlPoolExcluding(intlName, state.nat).filter((o) => !c.beatenOpps.includes(o.name));
        const opp = pick(oppPool.length ? oppPool : getIntlPoolExcluding(intlName, state.nat));
        state.fixtures.push({
          id: `fix_${tourYear}_intl_${firstKoStage}`,
          round: firstKoStage === 'r16' ? 390 : 395,
          date: firstKoDate,
          oppName: opp.name,
          oppShort: opp.short,
          oppStrength: opp.strength,
          isHome: true,
          type: `${intlName}${firstKoLabel}`,
          isKey: true,
          cupGroup: 'intl',
          cupStage: firstKoStage,
          cupLabel: intlName,
          tourYear,
          isNationalMatch: true,
          played: false,
          skipped: false,
          result: null,
        });
        state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
        addLog(state, `🎉 ${intlName}小组出线（${c.groupPts}分 / 净胜球${c.groupGd >= 0 ? '+' : ''}${c.groupGd}）！抽签结果：${intlName}${firstKoLabel} vs【${opp.name}】！`);
        return { event: 'group_pass', intlName, pts: c.groupPts, nextLabel: `${intlName}${firstKoLabel}` };
      } else {
        c.phase = 'eliminated';
        addLog(state, `💔 ${intlName}小组赛遗憾出局（3战 ${c.groupPts} 分，净胜球 ${c.groupGd >= 0 ? '+' : ''}${c.groupGd}）。`);
        return { event: 'group_out', intlName, pts: c.groupPts };
      }
    }
    return { event: 'group_step', intlName, pts: c.groupPts, played: c.groupPlayed };
  }
  return null;
}

function getClubRegionByCountry(country) {
  return getCountryPyramid(country)?.region || '欧洲';
}

export function inferClubCountry(club = {}, nat = null) {
  if (club.country && COUNTRY_PYRAMIDS.some((c) => c.country === club.country)) return club.country;
  if (club.leaguePoolOverride && LEAGUE_META_MAP[club.leaguePoolOverride]) {
    return LEAGUE_META_MAP[club.leaguePoolOverride].country;
  }
  const name = String(club.baseName || club.name || '').trim();
  const cleanName = name.replace(/(U15|U17|U19|二队|B队|竞技（B队）|卡斯蒂利亚（B队）)$/g, '').trim();
  for (const [poolKey, list] of Object.entries(REAL_LEAGUE_POOLS)) {
    const meta = LEAGUE_META_MAP[poolKey];
    if (!meta || !Array.isArray(list)) continue;
    if (list.some((o) => cleanName === o.name || (o.name.length >= 2 && cleanName.includes(o.name)))) {
      return meta.country;
    }
  }
  if (/足校|泰山|海港|国安|申花|浙江|蓉城|津门|河南|三镇|海牛|梅州|亚泰|新鹏|西海|沧州|南通|广州|无锡|江州|星海|南城|鲁能|恒大|大连|陕西|廊坊|湖南|赣州|北理/.test(name)) return '中国';
  if (/樱花|神户|横滨|川崎|浦和|鹿岛|广岛|东京|钢巴|名古屋|町田|柏太|清水|长崎|仙台|山形|千叶|甲府|大宫|磐田/.test(name)) return '日本';
  if (/新月|胜利|吉达|达曼|库迪|布赖代|海湾|费哈|麦加|尼奥姆/.test(name)) return '沙特';
  if (/桑托斯|弗拉门戈|帕尔梅拉斯|科林蒂安|圣保罗|弗鲁米嫩塞|格雷米奥|博塔弗戈|米内罗|巴西国际|克鲁塞罗|达伽马/.test(name)) return '巴西';
  if (/河床|博卡|竞技俱乐部|独立队|圣洛伦索|萨斯菲尔德|拉普拉塔|罗萨里奥/.test(name)) return '阿根廷';
  if (/阿贾克斯|埃因霍温|费耶诺德|阿尔克马尔|特温特|乌得勒支|海伦芬|兹沃勒|德托克莫斯特/.test(name)) return '荷兰';
  if (/本菲卡|波尔图|葡萄牙体育|布拉加|吉马良斯|博阿维斯塔|塞沙尔|维泽拉/.test(name)) return '葡萄牙';
  if (/蔚山|全北|浦项|首尔|水原|仁川|江原|光州|大田|金泉/.test(name)) return '韩国';
  if (/加拉塔萨雷|费内巴切|贝西克塔斯|特拉布宗|巴萨克|萨姆松|安卡拉/.test(name)) return '土耳其';
  if (/布鲁日|圣吉罗斯|安德莱赫特|亨克|根特|安特卫普|标准列日/.test(name)) return '比利时';
  if (/凯尔特人|流浪者|阿伯丁|哈茨|希伯尼安|邓迪联|福尔柯克/.test(name)) return '苏格兰';
  if (/巴塞|皇家马德里|皇马|马竞|马德里竞技|塞维|皇家社会|皇社|比利亚雷亚尔|黄潜|毕尔|瓦伦|贝蒂|西班牙人|塞尔塔|赫塔菲|奥萨苏纳|卡斯蒂利亚|拉玛西亚/.test(name)) return '西班牙';
  if (/曼城|曼彻斯特|曼联|利物浦|阿森纳|切尔西|热刺|纽卡|维拉|布莱顿|西汉姆|埃弗顿|富勒姆|狼队|科巴姆|雷克瑟姆|伯明翰|利兹|桑德兰|温布尔登|索尔福德/.test(name)) return '英格兰';
  if (/拜仁|多特|勒沃|莱比|斯图加特|法兰克福|门兴|狼堡|弗赖堡|霍芬海姆|不来梅|沙尔克|汉堡|科隆|赫塔|德累斯顿|1860/.test(name)) return '德国';
  if (/国米|国际米兰|米兰|尤文|那不勒斯|亚特兰大|罗马|拉齐奥|佛罗伦萨|博洛尼亚|都灵|乌迪内斯|桑普|巴勒莫|帕尔马/.test(name)) return '意大利';
  if (/巴黎|马赛|里昂|摩纳哥|里尔|尼斯|朗斯|雷恩|图卢兹|南特|兰斯|克莱枫丹|梅斯|洛里昂|第戎|索肖/.test(name)) return '法国';
  if (nat?.name && COUNTRY_PYRAMIDS.some((c) => c.country === nat.name)) return nat.name;
  return '西班牙';
}

function getContinentalPoolForClub(club, nat, domesticSet = new Set(), ownedClub = null) {
  const country = inferClubCountry(club, nat);
  const region = getClubRegionByCountry(country);
  let base;
  if (region === '亚洲') {
    base = ASIA_CONTINENTAL_POOL.filter((o) => o.name !== club.name && !domesticSet.has(o.name));
  } else if (region === '南美') {
    base = SA_CONTINENTAL_POOL.filter((o) => o.name !== club.name && !domesticSet.has(o.name));
  } else {
    base = getExpandedEuroPool(club.name, domesticSet);
  }
  return injectOwnedClubIntoEuroPool(base, club.name, ownedClub, region);
}

function injectOwnedClubIntoEuroPool(pool, clubName, ownedClub, clubRegion = '欧洲') {
  if (!ownedClub || !ownedClub.name || ownedClub.name === clubName) return pool;
  const ocCountry = ownedClub.country || '西班牙';
  if (getClubRegionByCountry(ocCountry) !== clubRegion) return pool;
  const ovr = calcOwnedClubTeamOvr(ownedClub);
  if (!isOwnedClubInContinental(ownedClub)) return pool;
  if (pool.some((o) => o.name === ownedClub.name)) return pool;
  return [...pool, { name: ownedClub.name, short: ownedClub.name.slice(0, 4), strength: ovr, isOwnedClub: true }];
}

// 真实赛制区分：自然年制（3月-11月）vs 跨年制（8月-次年5月）
export const CALENDAR_YEAR_COUNTRIES = new Set(['中国', '日本', '韩国', '巴西', '阿根廷', '美国']);

export function getLeagueScheduleMeta(countryOrClub) {
  const country = typeof countryOrClub === 'string'
    ? countryOrClub
    : inferClubCountry(countryOrClub || {});
  const isCalendarYear = CALENDAR_YEAR_COUNTRIES.has(country);
  return isCalendarYear
    ? { country, isCalendarYear: true, startMonth: 3, endMonth: 11, label: '自然年制(3-11月)', shortLabel: '自然年 3-11月' }
    : { country, isCalendarYear: false, startMonth: 8, endMonth: 5, label: '跨年制(8-次年5月)', shortLabel: '跨年 8-5月' };
}

// 根据当前日期计算目标联赛此刻所处赛季年份与赛程进度（支持 1月中国→西班牙、7月西班牙→中国等半途转会！）
export function getActiveSeasonContext(dateStr, isCalendarYear = false) {
  const [y, m] = String(dateStr || '2026-08-01').split('-').map(Number);
  if (isCalendarYear) {
    if (m >= 3 && m <= 11) {
      const startDate = `${y}-03-01`;
      const endDate = `${y}-11-22`;
      const elapsed = Math.max(0, diffUtcDays(startDate, dateStr));
      return { seasonYear: y, inSeason: true, startDate, endDate, progress: clamp(elapsed / 266, 0, 0.96) };
    }
    const seasonYear = m === 12 ? y + 1 : y;
    return { seasonYear, inSeason: false, startDate: `${seasonYear}-03-01`, endDate: `${seasonYear}-11-22`, progress: 0 };
  }
  if (m >= 8) {
    const startDate = `${y}-08-18`;
    const endDate = `${y + 1}-05-19`;
    const elapsed = Math.max(0, diffUtcDays(startDate, dateStr));
    return { seasonYear: y, inSeason: true, startDate, endDate, progress: clamp(elapsed / 274, 0, 0.96) };
  }
  if (m <= 5) {
    const startDate = `${y - 1}-08-18`;
    const endDate = `${y}-05-19`;
    const elapsed = Math.max(0, diffUtcDays(startDate, dateStr));
    return { seasonYear: y - 1, inSeason: true, startDate, endDate, progress: clamp(elapsed / 274, 0, 0.96) };
  }
  return { seasonYear: y, inSeason: false, startDate: `${y}-08-18`, endDate: `${y + 1}-05-19`, progress: 0 };
}

// 半途加盟新联赛时，按球队真实实力预演已进行的轮次积分榜（杜绝踢一半从 0 轮重新开始！）
function seedMidSeasonStandings(standings, roundsPlayed) {
  const n = Math.max(0, Math.round(roundsPlayed || 0));
  if (!n || !Array.isArray(standings) || !standings.length) return;
  standings.forEach((row) => {
    const str = row.strength || 70;
    const winP = clamp(0.24 + (str - 60) * 0.015, 0.16, 0.72);
    const drawP = 0.24;
    let w = 0; let d = 0; let l = 0; let gf = 0; let ga = 0;
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      if (r < winP) {
        w += 1;
        const g1 = randInt(1, 3);
        gf += g1;
        ga += randInt(0, g1 - 1);
      } else if (r < winP + drawP) {
        d += 1;
        const g = randInt(0, 2);
        gf += g;
        ga += g;
      } else {
        l += 1;
        const g2 = randInt(1, 3);
        ga += g2;
        gf += randInt(0, g2 - 1);
      }
    }
    row.p = n;
    row.w = w;
    row.d = d;
    row.l = l;
    row.gf = gf;
    row.ga = ga;
    row.pts = w * 3 + d;
  });
  standings.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
}

// 判定国内超级杯资格（西超杯/意超杯为四强制：联赛前2或杯赛决赛；社区盾/德超/法超/中超超级杯等为联赛冠军或国内杯赛冠军）
function isDomesticSuperCupQualified(superCupName, prevQual, clubName) {
  if (!prevQual || prevQual.clubName !== clubName) return false;
  const isFinalFour = /西超杯|意超杯/.test(String(superCupName || ''));
  if (isFinalFour) {
    return Boolean(
      prevQual.wonLeague
      || (prevQual.leagueRank && prevQual.leagueRank <= 2)
      || prevQual.wonDomesticCup
      || prevQual.reachedDomCupFinal
    );
  }
  return Boolean(prevQual.wonLeague || prevQual.wonDomesticCup);
}

// 读取某支球队上赛季的真实杯赛资格（严格绑定 clubName 与上季年份，绝不把老东家冠军带到新东家！）
export function computeClubCupQualification(state, clubName, fallbackQual = null) {
  if (!clubName) return null;
  if (fallbackQual && fallbackQual.clubName === clubName) return fallbackQual;
  const curY = state?.seasonYear || 2026;
  const prevY = curY - 1;
  const saved = state?.lastSeasonQual;
  if (saved && saved.clubName === clubName && saved.seasonYear === prevY) {
    return saved;
  }
  const honors = Array.isArray(state?.honors) ? state.honors : [];
  const clubHonors = honors.filter((h) => {
    if (!h || h.club !== clubName) return false;
    if (h.seasonYear !== undefined) return h.seasonYear === prevY;
    return h.year === prevY || h.year === curY;
  });
  if (!clubHonors.length) return null;
  const wonLeague = clubHonors.some((h) => /(联赛|西甲|英超|意甲|德甲|法甲|中超|葡超|荷甲|俄超|土超|比甲|苏超|巴甲|阿甲|J联赛|K联赛).*冠军/.test(h.title || ''));
  const wonDomesticCup = clubHonors.some((h) => /(国王杯|足总杯|意大利杯|德国杯|法国杯|足协杯|联赛杯|国内杯|葡萄牙杯|荷兰杯|天皇杯)/.test(h.title || '') && /冠军/.test(h.title || ''));
  const wonUcl = clubHonors.some((h) => /欧冠.*冠军/.test(h.title || '') && !/青年欧冠/.test(h.title || ''));
  const wonUel = clubHonors.some((h) => /欧联.*冠军/.test(h.title || ''));
  const wonAcl = clubHonors.some((h) => /亚冠.*冠军/.test(h.title || ''));
  const wonLib = clubHonors.some((h) => /解放者杯.*冠军/.test(h.title || ''));
  return {
    clubName,
    seasonYear: prevY,
    leagueRank: wonLeague ? 1 : null,
    wonLeague,
    wonDomesticCup,
    reachedDomCupFinal: wonDomesticCup,
    wonUcl,
    wonUel,
    wonAcl,
    wonLib,
    wonContinental: wonUcl || wonAcl || wonLib,
  };
}

// 清洗老存档里不具备上季资格却被误排入赛程的未开赛杯赛（欧超杯 / 国内超级杯 / 社区盾 / 洲际杯）
export function pruneUnqualifiedCupFixtures(state) {
  if (!state?.club || !Array.isArray(state.fixtures) || !state.fixtures.length) return [];
  const clubName = state.club.name;
  const qual = computeClubCupQualification(state, clubName);
  const cupNames = getCupPackNames(state.club, state.nat);
  const removed = [];
  state.fixtures = state.fixtures.filter((f) => {
    if (!f || f.played) return true;
    const tp = String(f.type || '');
    const id = String(f.id || '');
    if (id.endsWith('_uefa_sc') || tp === '欧超杯决赛') {
      if (!(qual && (qual.wonUcl || qual.wonUel))) {
        removed.push(tp || '欧超杯决赛');
        return false;
      }
      return true;
    }
    if (id.endsWith('_supercup') || (/(西超杯|社区盾|意超杯|德超杯|法超杯|超级杯)决赛/.test(tp) && !tp.includes('欧超杯'))) {
      if (!isDomesticSuperCupQualified(cupNames.superCup, qual, clubName)) {
        removed.push(tp || `${cupNames.superCup}决赛`);
        return false;
      }
      return true;
    }
    if (id.endsWith('_ic_semi') || tp === '世俱杯(洲际)半决赛') {
      if (!(qual && qual.wonContinental)) {
        removed.push(tp || '世俱杯(洲际)半决赛');
        return false;
      }
      return true;
    }
    return true;
  });
  if (removed.length) {
    addLog(state, `🧹 【赛程资格校准】已移除不符合【${clubName}】上季夺冠/排名资格的未开赛杯赛：${[...new Set(removed)].join('、')}。`);
  }
  // 同步错开老存档中紧贴国家队比赛日（±3天内）的未开赛俱乐部赛，杜绝“昨天踢日本、今天踢德比”
  const natFixDates = state.fixtures.filter((f) => f && f.isNationalMatch && f.date).map((f) => f.date);
  if (natFixDates.length) {
    const used = new Set(state.fixtures.filter((f) => f && f.date).map((f) => f.date));
    const dayGap = (a, b) => Math.round((new Date(`${a}T00:00:00Z`) - new Date(`${b}T00:00:00Z`)) / 86400000);
    let moved = 0;
    state.fixtures.forEach((f) => {
      if (!f || f.played || f.isNationalMatch || !f.date) return;
      const clash = natFixDates.find((nd) => Math.abs(dayGap(f.date, nd)) <= 3);
      if (!clash) return;
      used.delete(f.date);
      let nextDt = addDays(clash, 4);
      let g = 0;
      while ((used.has(nextDt) || natFixDates.some((nd) => Math.abs(dayGap(nextDt, nd)) <= 3)) && g < 20) {
        nextDt = addDays(nextDt, 3);
        g += 1;
      }
      f.date = nextDt;
      used.add(nextDt);
      moved += 1;
    });
    if (moved > 0) state.fixtures.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  }
  return removed;
}

// 转会离队后清除所有非当前效力私人俱乐部阵容里的主角残留条目（彻底修复“已转会走仍显示我在巴萨”！）
export function detachPlayerFromOtherOwnedClubs(state) {
  if (!state?.player?.name) return 0;
  const pName = state.player.name;
  const seen = new Set();
  const list = [...(state.empire?.ownedClubs || []), state.empire?.ownedClub].filter((oc) => {
    if (!oc || seen.has(oc)) return false;
    seen.add(oc);
    return true;
  });
  let removed = 0;
  list.forEach((oc) => {
    if (!Array.isArray(oc.roster)) return;
    if (isPlayingForOwnedClub(state, oc)) return;
    const before = oc.roster.length;
    oc.roster = oc.roster.filter((rp) => rp && !rp.isMe && rp.name !== pName);
    removed += (before - oc.roster.length);
  });
  return removed;
}

// 生成 12/16/18/20 支联赛积分榜与完整赛季赛程（全部对手读取真实 FM 球队实力，按国家区分自然年/跨年赛历！）
function generateSeasonLeagueAndFixtures(club, year, playerAge = 18, nat = null, ownedClub = null, prevQual = null, worldLeaguePools = null) {
  const realInfo = getRealLeagueInfo(club, nat, worldLeaguePools);
  club.league = realInfo.league;
  club.country = realInfo.country || inferClubCountry(club, nat);
  const schedMeta = getLeagueScheduleMeta(club);
  const isCal = schedMeta.isCalendarYear;
  const youthList = realInfo.isYouthPool
    ? getYouthPoolForLevel(realInfo.youthCountry, realInfo.youthLevel || club.squadLevel)
    : null;
  const liveLeagueArr = !youthList ? getEffectiveLeaguePool(realInfo.pool, worldLeaguePools) : null;
  const oppSource = youthList
    ? youthList
    : liveLeagueArr
      ? liveLeagueArr
      : realInfo.pool === 'pro'
        ? OPPONENT_POOLS.pro
        : BTEAM_OPPONENTS;
  const cupNames = getCupPackNames(club, nat);
  const domesticSet = new Set(oppSource.map((o) => o.name));
  // 按真实所在大洲生成洲际杯对手池（中国/日本/沙特→亚冠精英，巴西/阿根廷→南美解放者杯，欧洲→欧冠/欧联！）
  const euroPool = getContinentalPoolForClub(club, nat, domesticSet, ownedClub);

  const maxOpps = youthList ? Math.min(13, youthList.length - 1) : liveLeagueArr ? liveLeagueArr.length - 1 : 11;
  // 每赛季洗牌打乱对手顺序，避免年年赛程雷同（过滤自身与母队同名防止B队打自家一队）！
  const parentBase = String(club.baseName || club.name || '').replace(/(U15|U17|U19|U21|U23|二队|B队|B|青年队)$/g, '').trim();
  const uniqueOpps = shuffleArr(oppSource.filter((o) => o.name !== club.name && (!realInfo.isReserveLeague || o.name !== parentBase)).slice(0, maxOpps));
  const isYouthLeague = Boolean(realInfo.isYouthPool);
  const isStandReserve = Boolean(realInfo.isReserveStandalone);
  const teams = [
    { name: club.name, short: club.shortName, strength: club.strength, isMe: true },
    ...uniqueOpps.map((o) => ({
      name: o.name,
      short: o.short,
      strength: isStandReserve
        ? clamp(club.strength + randInt(-6, 5), 54, 74)
        : isYouthLeague
          ? clamp(club.strength + randInt(-6, 5), 44, 72)
          : getRealClubStrength(o.name, clamp(club.strength + randInt(-6, 4), 50, 84)),
      isMe: false,
    })),
  ];

  const standings = teams.map((t) => ({
    name: t.name,
    short: t.short,
    strength: t.strength,
    isMe: t.isMe,
    p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0,
  }));

  const fixtures = [];
  const nextYear = year + 1;
  const tourYear = isCal ? year : nextYear;
  // 超级杯与国内杯赛对手每赛季随机抽取（优先本国强队，也可偶遇黑马）
  const domesticStrong = [...uniqueOpps].sort((a, b) => getRealClubStrength(b.name, 75) - getRealClubStrength(a.name, 75)).slice(0, Math.min(6, uniqueOpps.length));
  const domesticFinalOpp = pick(domesticStrong.length ? domesticStrong : uniqueOpps) || uniqueOpps[0];
  const domCupOpp = pick(uniqueOpps.filter((o) => o.name !== domesticFinalOpp?.name)) || uniqueOpps[1] || domesticFinalOpp;

  // 1) 超级杯揭幕战（严格校验上季真实资格！西超杯/意超杯四强制，社区盾/德超/法超/中超超级杯须夺冠）
  const qualNow = prevQual && prevQual.clubName === club.name ? prevQual : null;
  if (club.tier >= 3 && isDomesticSuperCupQualified(cupNames.superCup, qualNow, club.name)) {
    fixtures.push({
      id: `fix_${year}_supercup`,
      round: 0,
      date: isCal ? `${year}-02-24` : (cupNames.superCup === '西超杯' ? `${nextYear}-01-12` : `${year}-08-09`),
      oppName: domesticFinalOpp.name,
      oppShort: domesticFinalOpp.short,
      oppStrength: getRealClubStrength(domesticFinalOpp.name, club.strength),
      isHome: true,
      type: `${cupNames.superCup}决赛`,
      isKey: true,
      isCupFinal: true,
      trophyName: `${cupNames.superCup}冠军`,
      played: false,
      skipped: false,
      result: null,
    });
  }
  // 欧超杯真实规则：仅限上赛季欧冠冠军或欧联冠军（绝不再随便塞给未夺冠或刚转会的新俱乐部！）
  if (club.tier >= 3 && getClubRegionByCountry(club.country) === '欧洲' && qualNow && (qualNow.wonUcl || qualNow.wonUel)) {
    const ueOpp = pick(euroPool);
    fixtures.push({
      id: `fix_${year}_uefa_sc`,
      round: 0,
      date: `${year}-08-14`,
      oppName: ueOpp.name,
      oppShort: ueOpp.short,
      oppStrength: getRealClubStrength(ueOpp.name, 81),
      isHome: false,
      type: '欧超杯决赛',
      isKey: true,
      isCupFinal: true,
      trophyName: '🏆 欧洲超级杯(欧超杯)冠军',
      played: false,
      skipped: false,
      result: null,
    });
  }

  // 2) 真实联赛赛历（自然年制 3月1日—11月22日 / 跨年制 8月18日—次年5月19日），下半程严格主客反转！
  const totalRounds = uniqueOpps.length * 2;
  const roundGap = Math.max(6, Math.round((isCal ? 266 : 274) / Math.max(totalRounds, 1)));
  let leagueDate = isCal ? `${year}-03-01` : `${year}-08-18`;
  const flipHome = Math.random() < 0.5 ? 0 : 1;
  const firstHalfOrder = shuffleArr(uniqueOpps).map((opp, idx) => ({ opp, isHome: (idx + flipHome) % 2 === 0 }));
  const firstHalfHomeMap = new Map(firstHalfOrder.map((e) => [e.opp.name, e.isHome]));
  firstHalfOrder.forEach(({ opp, isHome }, idx) => {
    const derbyLabel = getRealDerbyLabel(club.name, opp.name, club.squadLevel);
    fixtures.push({
      id: `fix_${year}_a_${idx}`,
      round: idx + 1,
      date: leagueDate,
      oppName: opp.name,
      oppShort: opp.short,
      oppStrength: teams.find((t) => t.name === opp.name)?.strength || club.strength,
      isHome,
      type: derbyLabel || '联赛',
      isKey: Boolean(derbyLabel) || idx === 0,
      played: false,
      skipped: false,
      result: null,
    });
    leagueDate = addDays(leagueDate, roundGap);
  });

  shuffleArr(uniqueOpps).forEach((opp, idx) => {
    const isHome = !firstHalfHomeMap.get(opp.name);
    const isFinalStretch = idx >= uniqueOpps.length - 3;
    const derbyLabel = getRealDerbyLabel(club.name, opp.name, club.squadLevel);
    fixtures.push({
      id: `fix_${year}_b_${idx}`,
      round: uniqueOpps.length + 1 + idx,
      date: leagueDate,
      oppName: opp.name,
      oppShort: opp.short,
      oppStrength: teams.find((t) => t.name === opp.name)?.strength || club.strength,
      isHome,
      type: derbyLabel || (isFinalStretch ? '争冠冲刺' : '联赛'),
      isKey: Boolean(derbyLabel) || isFinalStretch,
      played: false,
      skipped: false,
      result: null,
    });
    leagueDate = addDays(leagueDate, roundGap);
  });

  // 3) 12 月中旬：年度版【洲际杯 / 老世俱杯】（严格限定上赛季大洲冠军：欧冠 / 亚冠 / 解放者杯！）
  if (club.tier >= 4 && qualNow && qualNow.wonContinental) {
    const myRegion = getClubRegionByCountry(inferClubCountry(club, nat));
    const cwcOpps = [
      { name: '弗拉门戈', short: '弗拉门戈', region: '南美' },
      { name: '利雅得新月', short: '利雅得新月', region: '亚洲' },
      { name: '帕尔梅拉斯', short: '帕尔梅拉斯', region: '南美' },
      { name: '河床', short: '河床', region: '南美' },
      { name: '博塔弗戈', short: '博塔弗戈', region: '南美' },
      { name: '浦和红钻', short: '浦和红钻', region: '亚洲' },
      { name: '阿尔阿赫利', short: '阿尔阿赫利', region: '非洲' },
      { name: '蒙特雷', short: '蒙特雷', region: '北美' },
    ].filter((o) => o.name !== club.name && o.region !== myRegion);
    const icSemi = pick(cwcOpps.length ? cwcOpps : [{ name: '利雅得新月', short: '利雅得新月' }]);
    fixtures.push({
      id: `fix_${year}_ic_semi`,
      round: 201,
      date: `${year}-12-14`,
      oppName: icSemi.name,
      oppShort: icSemi.short,
      oppStrength: getRealClubStrength(icSemi.name, 78),
      isHome: true,
      type: '世俱杯(洲际)半决赛',
      isKey: true,
      cupGroup: 'ic',
      cupStage: 'semi',
      nextCupDate: `${year}-12-19`,
      nextCupType: '世俱杯(洲际)决赛',
      nextTrophy: '🌍 世俱杯(洲际杯)冠军',
      played: false,
      skipped: false,
      result: null,
    });
  }

  // 4) 国内杯赛（仅预排 8 强！赢了才抽签生成决赛，输了直接出局！）
  fixtures.push({
    id: `fix_${year}_domcup_qf`,
    round: 101,
    date: isCal ? `${year}-08-22` : `${nextYear}-01-28`,
    oppName: domCupOpp.name,
    oppShort: domCupOpp.short,
    oppStrength: isYouthLeague ? clamp(club.strength, 48, 70) : getRealClubStrength(domCupOpp.name, 78),
    isHome: Math.random() < 0.55,
    type: `${cupNames.domesticCup}8强`,
    isKey: true,
    cupGroup: 'domestic',
    cupStage: 'qf',
    nextCupDate: isCal ? `${year}-11-28` : `${nextYear}-04-26`,
    nextCupType: `${cupNames.domesticCup}决赛`,
    nextTrophy: `🏆 ${cupNames.domesticCup}冠军`,
    played: false,
    skipped: false,
    result: null,
  });

  // 5) 欧冠 / 欧联（新赛制瑞士轮 8 场联赛阶段：若留队且有上季排名，严格按前4欧冠 / 5-6或杯赛欧联 / 7+无欧战！）
  const isYouthNowFix = club.squadLevel === 'U19' || club.squadLevel === 'U17' || club.squadLevel === 'U15';
  const hasPrevRank = Boolean(qualNow && qualNow.leagueRank);
  const euroQualified = !hasPrevRank
    || qualNow.wonUcl
    || qualNow.wonUel
    || qualNow.wonDomesticCup
    || qualNow.leagueRank <= 6;
  if (club.tier >= 3 && !isYouthNowFix && euroQualified) {
    const cName = (hasPrevRank && getClubRegionByCountry(club.country) === '欧洲')
      ? ((qualNow.leagueRank <= 4 || qualNow.wonUcl || qualNow.wonUel) ? '欧冠' : '欧联杯')
      : cupNames.continental;
    const withStr = euroPool.map((o) => ({ ...o, _str: getRealClubStrength(o.name, 79) }));
    const pot1 = withStr.filter((o) => o._str >= 83).sort(() => Math.random() - 0.5);
    const pot2 = withStr.filter((o) => o._str >= 78 && o._str < 83).sort(() => Math.random() - 0.5);
    const pot3 = withStr.filter((o) => o._str >= 73 && o._str < 78).sort(() => Math.random() - 0.5);
    const pot4 = withStr.filter((o) => o._str < 73).sort(() => Math.random() - 0.5);
    const chosen = [];
    const seen = new Set();
    const takeFrom = (arr, k) => {
      for (const item of arr) {
        if (k <= 0 || chosen.length >= 8) break;
        if (seen.has(item.name)) continue;
        seen.add(item.name);
        chosen.push(item);
        k -= 1;
      }
    };
    takeFrom(pot1, 2);
    takeFrom(pot2, 2);
    takeFrom(pot3, 2);
    takeFrom(pot4, 2);
    takeFrom([...withStr].sort(() => Math.random() - 0.5), 8 - chosen.length);
    const euroOpps8 = chosen.sort(() => Math.random() - 0.5);
    const swissDates = isCal
      ? [
        `${year}-03-18`,
        `${year}-04-08`,
        `${year}-04-29`,
        `${year}-05-20`,
        `${year}-09-16`,
        `${year}-10-01`,
        `${year}-10-22`,
        `${year}-11-05`,
      ]
      : [
        `${year}-09-18`,
        `${year}-10-01`,
        `${year}-10-22`,
        `${year}-11-05`,
        `${year}-11-26`,
        `${year}-12-10`,
        `${nextYear}-01-21`,
        `${nextYear}-01-29`,
      ];
    euroOpps8.forEach((opp, idx) => {
      fixtures.push({
        id: `fix_${year}_euro_lp_${idx + 1}`,
        round: 102 + idx,
        date: swissDates[idx],
        oppName: opp.name,
        oppShort: opp.short,
        oppStrength: opp._str ?? getRealClubStrength(opp.name, 79),
        isHome: idx % 2 === 0,
        type: `${cName}联赛阶段第${idx + 1}轮`,
        isKey: true,
        cupGroup: 'euro_league',
        cupStage: 'league',
        leagueRound: idx + 1,
        cupLabel: cName,
        played: false,
        skipped: false,
        result: null,
      });
    });
  } else if (club.squadLevel === 'U15' || club.squadLevel === 'U17' || club.squadLevel === 'U19') {
    const lv = club.squadLevel;
    const clubRegion = getClubRegionByCountry(club.country);
    const euroYouthGiants = [
      { name: '巴塞罗那', short: '巴萨', str: 69 }, { name: '皇家马德里', short: '皇马', str: 70 },
      { name: '马德里竞技', short: '马竞', str: 67 }, { name: '比利亚雷亚尔', short: '黄潜', str: 66 },
      { name: '西班牙人', short: '西人', str: 65 }, { name: '赫塔菲', short: '赫塔', str: 64 },
      { name: '瓦伦西亚', short: '瓦伦', str: 66 }, { name: '阿贾克斯', short: '阿贾', str: 68 },
      { name: '拜仁慕尼黑', short: '拜仁', str: 69 }, { name: '多特蒙德', short: '多特', str: 68 },
      { name: '曼城', short: '曼城', str: 69 }, { name: '巴黎圣日耳曼', short: '巴黎', str: 68 },
    ].filter((o) => !club.name.includes(o.name));
    const saYouthGiants = [
      { name: '河床', short: '河床', str: 67 }, { name: '博卡青年', short: '博卡', str: 66 },
      { name: '桑托斯', short: '桑托', str: 65 }, { name: '弗拉门戈', short: '弗拉', str: 67 },
      { name: '帕尔梅拉斯', short: '帕尔', str: 66 },
    ].filter((o) => !club.name.includes(o.name));
    const ageMod = lv === 'U15' ? -15 : lv === 'U17' ? -9 : -2;

    // 1) 国际青年邀请赛 / 董路足球小将海外拉练（2034杯 / Best Cup / MIC地中海杯 / 潍坊杯 / 上海明日之星 / NextGen）
    const showcaseLabel = clubRegion === '亚洲'
      ? (lv === 'U15' ? '2034杯·海外挑战赛' : lv === 'U17' ? (year % 2 === 0 ? '上海明日之星冠军杯' : '潍坊杯国际邀请赛') : 'Best Cup西班牙拉练')
      : clubRegion === '南美'
        ? (lv === 'U15' ? '南美少年挑战杯' : lv === 'U17' ? '圣保罗国际青年杯' : '南美U20解放者杯')
        : (lv === 'U15' ? 'MIC地中海杯' : lv === 'U17' ? 'NextGen青年冠军杯' : null);

    if (showcaseLabel) {
      const sPool = clubRegion === '南美' && lv === 'U19'
        ? saYouthGiants
        : (clubRegion === '亚洲' ? [...euroYouthGiants.slice(0, 8), ...saYouthGiants.slice(0, 2)] : [...euroYouthGiants, ...saYouthGiants.slice(0, 2)]);
      const sOpp = pick(sPool);
      const sName = `${sOpp.name}${lv}`;
      fixtures.push({
        id: `fix_${year}_youth_intl_sf`,
        round: 98,
        date: isCal ? `${year}-07-16` : `${nextYear}-05-12`,
        oppName: sName,
        oppShort: `${sOpp.short}${lv}`,
        oppStrength: clamp(sOpp.str + ageMod, 46, 72),
        isHome: clubRegion === '亚洲' && lv === 'U17',
        type: `${showcaseLabel}半决赛`,
        isKey: true,
        cupGroup: 'youth_intl',
        cupStage: 'semi',
        cupLabel: showcaseLabel,
        isYouthShowcase: true,
        showcaseLevel: lv,
        nextCupDate: isCal ? `${year}-07-22` : `${nextYear}-05-18`,
        nextCupType: `${showcaseLabel}决赛`,
        nextTrophy: `🏆 ${showcaseLabel}冠军`,
        played: false,
        skipped: false,
        result: null,
      });
    }

    // 2) U19 洲际青年正赛：欧洲升级为完整多轮两回合「青年欧冠 (UEFA Youth League)」！
    if (lv === 'U19') {
      const cName = clubRegion === '欧洲' ? '青年欧冠' : cupNames.youthCup;
      const ySrc = clubRegion === '亚洲'
        ? ASIA_CONTINENTAL_POOL.filter((o) => !domesticSet.has(o.name))
        : clubRegion === '南美'
          ? SA_CONTINENTAL_POOL.filter((o) => !domesticSet.has(o.name))
          : euroYouthGiants;
      const yRaw = pick(ySrc.length ? ySrc : euroYouthGiants);
      const yName = /U19$/.test(yRaw.name) ? yRaw.name : `${yRaw.name}U19`;
      const yStr = clamp((yRaw.str || getRealClubStrength(yRaw.name, 66)) - (clubRegion === '欧洲' ? 1 : 10), 52, 72);
      if (clubRegion === '欧洲') {
        pushEuroTwoLegTie({ fixtures }, {
          y: year, stage: 'r16', stageLabel: '16强', cName, round: 102,
          leg1Date: `${nextYear}-02-18`, leg2Date: `${nextYear}-02-25`,
          opp: { name: yName, short: yRaw.short || yRaw.name.slice(0, 3), strength: yStr },
          leg1Home: Math.random() < 0.5,
        });
      } else {
        fixtures.push({
          id: `fix_${year}_euro_r16`,
          round: 102,
          date: isCal ? `${year}-10-14` : `${nextYear}-02-18`,
          oppName: yName,
          oppShort: yRaw.short || yRaw.name.slice(0, 3),
          oppStrength: yStr,
          isHome: false,
          type: `${cName}16强`,
          isKey: true,
          cupGroup: 'euro',
          cupStage: 'r16',
          cupLabel: cName,
          played: false,
          skipped: false,
          result: null,
        });
      }
    }
  }

  // 5.5) 真实 FIFA 国家队比赛日——大赛年自动升级为预选赛！
  if (playerAge >= 16 && nat) {
    const isTourSeason = playerAge >= 17 && tourYear % 2 === 0;
    const isWorldCup = tourYear % 4 === 2;
    const intlName = isTourSeason
      ? (isWorldCup ? '世界杯' : getConfedCupName(nat.label))
      : null;
    // 预选赛/欧国联/大洲杯预选/U17预选严格锁定本大洲对手池（彻底杜绝法国跑来踢亚洲18强赛！）
    const qualPoolName = getConfedCupName(nat.label);
    const intPool = [...getIntlPoolExcluding(qualPoolName, nat)].sort(() => Math.random() - 0.5);
    const intlDates = isCal
      ? [`${year}-03-25`, `${year}-06-08`, `${year}-09-06`, `${year}-10-12`]
      : [`${year}-09-06`, `${year}-10-12`, `${year}-11-16`, `${nextYear}-03-25`];
    const isYouthInt = playerAge < 17;
    const qualPrefix = isYouthInt
      ? (nat.label === '亚洲' ? 'U17亚青赛预选' : nat.label === '非洲' ? 'U17非青赛预选' : nat.label === '北美' ? 'U17中北美预选' : 'U17欧青赛预选')
      : isTourSeason
        ? (isWorldCup
          ? (nat.label === '亚洲' ? '亚洲18强赛' : nat.label === '欧洲' ? '欧洲区世预赛' : nat.label === '非洲' ? '非洲区世预赛' : nat.label === '北美' ? '中北美世预赛' : '南美区世预赛')
          : `${intlName}预选赛`)
        : (nat.label === '欧洲' ? '欧国联' : nat.label === '亚洲' ? '18强赛/热身' : nat.label === '非洲' ? '非洲世预赛/热身' : nat.label === '北美' ? '中北美金杯/热身' : '南美世预赛');

    intlDates.forEach((dt, idx) => {
      const opp = intPool[idx % intPool.length] || { name: '巴西国家队', short: '巴西', strength: 84 };
      fixtures.push({
        id: `fix_${year}_intl_day_${idx}`,
        round: 500 + idx,
        date: dt,
        oppName: opp.name,
        oppShort: opp.short,
        oppStrength: opp.strength - (isYouthInt ? 14 : 0),
        isHome: idx % 2 === 0,
        type: `${qualPrefix}第${idx + 1}轮`,
        isKey: true,
        isNationalMatch: true,
        cupGroup: isTourSeason ? 'intl_qual' : undefined,
        cupStage: isTourSeason ? 'qual' : undefined,
        cupLabel: intlName || undefined,
        tourYear: isTourSeason ? tourYear : undefined,
        isYouthNatMatch: isYouthInt,
        youthTier: isYouthInt ? 'u17' : undefined,
        played: false,
        skipped: false,
        result: null,
      });
    });
  }

  // 5.6) 奥运男足年（2028/2032/2036/2040）：18–23 岁适龄球员自动入选国奥队踢奥运小组赛！
  if (playerAge >= 18 && playerAge <= 23 && nat && tourYear % 4 === 0) {
    const olyHost = getOlympicHostCity(tourYear);
    const olyPool = [...getYouthNatOppPool(nat, 'olympic')].sort(() => Math.random() - 0.5).slice(0, 3);
    olyPool.forEach((opp, idx) => {
      fixtures.push({
        id: `fix_${tourYear}_oly_grp_${idx + 1}`,
        round: 430 + idx,
        date: addDays(`${tourYear}-07-24`, idx * 3),
        oppName: opp.name,
        oppShort: opp.short,
        oppStrength: opp.strength,
        isHome: idx % 2 === 0,
        type: `${olyHost}奥运男足小组第${idx + 1}轮`,
        isKey: true,
        cupGroup: 'olympic_group',
        cupStage: 'group',
        cupLabel: `${olyHost}奥运男足`,
        tourYear,
        isNationalMatch: true,
        isYouthNatMatch: true,
        isOlympic: true,
        isOverageCallUp: false,
        youthTier: 'olympic',
        played: false,
        skipped: false,
        result: null,
      });
    });
  }

  // 6) 夏季 6–7 月顶级四年大赛轮换（32队超级大世俱杯 2029/2033…：完整小组赛 3 场 → 16强 → 8强 → 半决赛 → 决赛！）
  if (club.tier >= 4 && tourYear % 4 === 1) {
    fixtures.push(...buildMegaCwcGroupFixtures(tourYear, club.name));
  }

  // 全局赛程防撞车：国家队比赛日锁定（FIFA 国际比赛周前后 ±3 天不排俱乐部比赛！），杜绝“昨天踢日本、今天踢曼市德比”！
  const dateDiffDays = (a, b) => Math.round((new Date(`${a}T00:00:00Z`) - new Date(`${b}T00:00:00Z`)) / 86400000);
  const prio = (f) => (f.isNationalMatch || f.isCupFinal || f.cupGroup === 'mega_cwc_group') ? 0 : (f.cupGroup ? 1 : 2);
  fixtures.sort((a, b) => a.date.localeCompare(b.date) || prio(a) - prio(b));
  const natDates = fixtures.filter((f) => f.isNationalMatch && f.date).map((f) => f.date);
  const usedDates = new Set();
  fixtures.forEach((f) => {
    let dt = f.date;
    let guard = 0;
    while (guard < 30) {
      let clashNat = null;
      if (!f.isNationalMatch) {
        clashNat = natDates.find((nd) => Math.abs(dateDiffDays(dt, nd)) <= 3);
      }
      if (clashNat) {
        dt = addDays(clashNat, 4);
      } else if (usedDates.has(dt)) {
        dt = addDays(dt, prio(f) === 0 ? 1 : 3);
      } else {
        break;
      }
      guard += 1;
    }
    f.date = dt;
    usedDates.add(dt);
  });
  fixtures.sort((a, b) => a.date.localeCompare(b.date));
  return { standings, fixtures };
}

// 按主打位置抽取 4 个开局比赛技能（分青铜/白银/黄金/钻石等级）
// 严格判断某技能是否适配该球员位置（非门将绝对禁止门将专属技能！）
export function isSkillAllowedForPos(skill, mainPos, secondaryPositions = []) {
  if (!skill) return false;
  const posSet = new Set([mainPos, ...(Array.isArray(secondaryPositions) ? secondaryPositions : [])].filter(Boolean));
  if (!skill.positions || !skill.positions.length) return true;
  if (skill.positions.length === 1 && skill.positions[0] === 'GK' && !posSet.has('GK')) return false;
  return skill.positions.some((p) => posSet.has(p));
}

export function getSkillUpgradeCost(skill, curLv = 0) {
  if (curLv === 0) return skill.cost || 1;
  if (curLv >= 5) return 2; // 方案一平衡：升至 Lv.6 至尊需 2 点（原 3 点）
  return 1; // 方案一平衡：Lv.1–5 各只需 1 点（原 Lv.4–5 需 2 点），全位置均可顺畅成型！
}

// 按主打位置抽取 4 个开局比赛技能（严格位置硬隔离，绝不会给前锋抽两连扑！）
export function rollStartingSkills(position = 'ST', count = 4) {
  const fitPool = MATCH_SKILLS.filter((s) => isSkillAllowedForPos(s, position, []));
  const picked = [];
  const shuffledFit = [...fitPool].sort(() => Math.random() - 0.5);

  for (const s of shuffledFit) {
    if (picked.length >= count) break;
    const r = Math.random() * 100;
    let lv = 1;
    if (r < 8) lv = 4;
    else if (r < 28) lv = 3;
    else if (r < 62) lv = 2;
    const tier = SKILL_TIER_BY_LV[lv] || SKILL_TIER_BY_LV[1];
    picked.push({
      id: s.id,
      name: s.name,
      icon: s.icon,
      lv,
      tier: tier.tier,
      tierLabel: tier.label,
      tierCls: tier.cls,
      desc: s.desc,
    });
  }
  return picked;
}

// 为赛季末生成年度/隔年「3选1 技能突破 / 新技能获取」候选池（严格匹配主+副位置！）
export function buildSeasonSkillDraft(state) {
  const pos = state.player.position;
  const secs = state.player.secondaryPositions || [];
  const owned = state.player.skills || {};
  const isEvenYear = state.seasonIndex % 2 === 0;

  const fitAll = MATCH_SKILLS.filter((s) => isSkillAllowedForPos(s, pos, secs));
  const upgradable = fitAll.filter((s) => (owned[s.id] || 0) > 0 && owned[s.id] < s.maxLv);
  const lockedFit = fitAll.filter((s) => !(owned[s.id] > 0));

  const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
  const upPool = shuffle(upgradable);
  const newPool = shuffle(lockedFit);

  const options = [];
  const wantNew = isEvenYear ? 2 : 1;
  const wantUp = isEvenYear ? 1 : 2;

  for (const s of newPool.slice(0, wantNew)) {
    const startLv = Math.random() < 0.25 ? 2 : 1;
    const tier = SKILL_TIER_BY_LV[startLv] || SKILL_TIER_BY_LV[1];
    options.push({
      kind: 'new',
      id: s.id,
      name: s.name,
      icon: s.icon,
      targetLv: startLv,
      tierLabel: tier.label,
      tierCls: tier.cls,
      desc: s.desc,
    });
  }
  for (const s of upPool.slice(0, wantUp)) {
    const targetLv = owned[s.id] + 1;
    const tier = SKILL_TIER_BY_LV[targetLv] || SKILL_TIER_BY_LV[4];
    options.push({
      kind: 'upgrade',
      id: s.id,
      name: s.name,
      icon: s.icon,
      fromLv: owned[s.id],
      targetLv,
      tierLabel: tier.label,
      tierCls: tier.cls,
      desc: `升阶强化！成功率加成提升至 +${s.baseBonus + (targetLv - 1) * s.bonusPerLv}%`,
    });
  }
  for (const s of shuffle(fitAll)) {
    if (options.length >= 3) break;
    if (options.some((o) => o.id === s.id)) continue;
    const curLv = owned[s.id] || 0;
    if (curLv >= s.maxLv) continue;
    const targetLv = curLv + 1;
    const tier = SKILL_TIER_BY_LV[targetLv] || SKILL_TIER_BY_LV[4];
    options.push({
      kind: curLv === 0 ? 'new' : 'upgrade',
      id: s.id,
      name: s.name,
      icon: s.icon,
      fromLv: curLv,
      targetLv,
      tierLabel: tier.label,
      tierCls: tier.cls,
      desc: curLv === 0 ? s.desc : `升阶强化！成功率加成提升至 +${s.baseBonus + (targetLv - 1) * s.bonusPerLv}%`,
    });
  }

  return options.length ? { year: state.seasonYear - 1, options } : null;
}

export function applySeasonSkillDraft(state, skillId, targetLv) {
  const s = MATCH_SKILLS.find((x) => x.id === skillId);
  if (!s) return { ok: false };
  const prev = state.player.skills[skillId] || 0;
  state.player.skills[skillId] = clamp(targetLv, 1, s.maxLv);
  const tier = SKILL_TIER_BY_LV[state.player.skills[skillId]];
  addLog(state, `${prev === 0 ? '赛季领悟新技能' : '赛季技能升阶'}【${s.name} · ${tier.label} Lv.${state.player.skills[skillId]}】！`);
  addHighlight(state, '技能突破', `季末突破掌握【${s.name} · ${tier.label} Lv.${state.player.skills[skillId]}】！`);
  state.pendingSkillDraft = null;
  return { ok: true, skill: s, lv: state.player.skills[skillId], tierLabel: tier.label };
}

// 创建全新生涯存档
export function createNewCareer({ name, natCode, secondNatCode = '', extraNatCodes = [], position, secondaryPositions = [], academy, family, physical, startingSkills }) {
  const fam = family || FAMILY_BACKGROUNDS[2];
  const phy = physical || rollPhysical(position);
  const bodyObj = BODY_TYPES.find((b) => b.id === phy.bodyTypeId) || BODY_TYPES[1];
  const footObj = PREFERRED_FEET.find((f) => f.id === phy.preferredFootId) || PREFERRED_FEET[0];
  const injObj = INJURY_TRAITS.find((i) => i.id === phy.injuryTraitId) || INJURY_TRAITS[1];
  const nat = NATIONALITIES.find((n) => n.code === natCode) || NATIONALITIES[0];
  // 支持多国籍创角（向下兼容 secondNatCode，最多额外 12 本外国护照）
  const rawExtras = [
    ...(Array.isArray(extraNatCodes) ? extraNatCodes : []),
    ...(secondNatCode ? [secondNatCode] : []),
  ];
  const validExtras = [];
  rawExtras.forEach((c) => {
    if (!c || c === nat.code || validExtras.length >= 12) return;
    if (validExtras.some((x) => x.code === c)) return;
    const found = NATIONALITIES.find((n) => n.code === c);
    if (found) validExtras.push(found);
  });
  const secondNat = validExtras[0] || null;
  const rMeta = RARITY_META[academy.rarity];
  const posMeta = POSITIONS[position] || POSITIONS.ST;

  // 随机初始化属性 + 潜力上限（叠加家庭出身与真实身体天赋加成）
  const stats = {};
  const caps = {};
  ALL_STAT_KEYS.forEach((k) => {
    const isGkStat = k.startsWith('gk');
    if (isGkStat && position !== 'GK') {
      stats[k] = randInt(18, 32);
      caps[k] = randInt(42, 58);
      return;
    }
    const isCore = posMeta.core.includes(k);
    const isWeightedSub = Boolean(posMeta.weights?.[k]) && !isCore;
    const base = 44 + (isCore ? 5 : isWeightedSub ? 2 : 0) + rMeta.startingOvrBonus + randInt(-3, 4);
    const bonus = (academy.bonuses[k] || 0) + (fam.stats?.[k] || 0) + (bodyObj.stats?.[k] || 0) + (footObj.stats?.[k] || 0) + (injObj.stats?.[k] || 0);
    stats[k] = clamp(base + bonus, 30, 74);
    caps[k] = clamp(
      rMeta.basePotential + (fam.potentialBonus || 0) + (isCore ? randInt(1, 5) : isWeightedSub ? randInt(-2, 4) : randInt(-8, 1)) + (bonus > 0 ? 2 : 0),
      stats[k] + 10,
      99
    );
  });

  const skillsMap = {};
  const initSkills = Array.isArray(startingSkills) && startingSkills.length
    ? startingSkills
    : rollStartingSkills(position, 4);
  initSkills.forEach((sk) => {
    skillsMap[sk.id] = clamp(sk.lv || 1, 1, 4);
  });

  // 初始特质展示与所抽 4 大位置技能同步（保留原视觉徽章位置）
  const syncedTraits = initSkills.map((sk) => ({
    id: sk.id,
    name: sk.name,
    tier: sk.tier || (SKILL_TIER_BY_LV[sk.lv]?.tier ?? 'bronze'),
    desc: sk.desc,
  }));

  const cleanSecondary = (Array.isArray(secondaryPositions) ? secondaryPositions : [])
    .filter((c, i, arr) => POSITIONS[c] && c !== position && arr.indexOf(c) === i)
    .slice(0, 3);
  const posFamiliarity = {};
  Object.keys(POSITIONS).forEach((p) => {
    const secIdx = cleanSecondary.indexOf(p);
    posFamiliarity[p] = p === position ? 65 : secIdx === 0 ? 52 : secIdx === 1 ? 45 : secIdx === 2 ? 38 : 0;
  });

  const baseClubName = academy.clubName.replace(/U19$/, '');
  const club = {
    baseName: baseClubName,
    country: academy.country || nat.name || '中国',
    squadLevel: 'U15', // 从 U15 梯队起步，随年龄考核晋升 U17 → U19 → B队 → 一线队！
    name: `${baseClubName}U15`,
    shortName: academy.shortName,
    league: academy.league.replace(/U19|U18/, 'U15'),
    tier: 1,
    strength: clamp(academy.teamStrength - 10, 44, 78),
    formation: academy.formation,
    tacticNote: academy.tacticNote,
    wage: Math.max(400, Math.round(academy.startingWage * 0.5)),
    contractYears: 3,
    releaseClause: academy.rarity === 'SSR' ? 50000000 : academy.rarity === 'SR' ? 18000000 : 4000000,
    isCaptain: false,
    squad: [],
    roleStatus: 'starter',
  };

  const player = {
    name: name.trim() || randomPlayerName(natCode),
    jersey: position === 'GK' ? 1 : position === 'ST' ? 9 : position === 'CAM' ? 10 : randInt(7, 29),
    age: 15,
    natCode: nat.code,
    originNatCode: nat.code,
    secondNatCode: secondNat ? secondNat.code : '',
    secondNatName: secondNat ? secondNat.name : '',
    extraNatCodes: validExtras.map((x) => x.code),
    extraNatNames: validExtras.map((x) => x.name),
    capTied: false, // 一旦代表成年国家队出场正式比赛，按 FIFA 规则锁定唯一国家队！
    position,
    academyId: academy.id,
    academyName: academy.name,
    academyRarity: academy.rarity,
    familyId: fam.id,
    familyName: fam.name,
    familyIcon: fam.icon,
    familyRarity: fam.rarity,
    familyXpMult: fam.xpMult || 1,
    bodyTypeName: phy.bodyTypeName,
    heightCm: phy.heightCm,
    weightKg: phy.weightKg,
    preferredFootId: phy.preferredFootId,
    preferredFootName: phy.preferredFootName,
    footChanceBonus: phy.footChanceBonus || 0,
    injuryTraitName: phy.injuryTraitName,
    injuryTraitRarity: phy.injuryTraitRarity,
    injuryMult: phy.injuryMult || 1,
    level: 1,
    xpTotal: 0,
    xpToNext: xpForNextLevel(1),
    xpPool: 8500,
    skillPts: 1, // 开局送 1 技能点，让玩家马上体验点比赛绝技的爽感！
    morale: 74,
    stamina: 100,
    injuryDays: 0,
    cash: Math.max(0, academy.startingCash + (fam.cashDelta || 0)),
    fame: (academy.rarity === 'SSR' ? 10 : academy.rarity === 'SR' ? 5 : 1) + (fam.fameBonus || 0),
    followers: academy.rarity === 'SSR' ? 2800 : academy.rarity === 'SR' ? 1200 : 500,
    scoutHeat: clamp((academy.rarity === 'SSR' ? 32 : academy.rarity === 'SR' ? 20 : 10) + (fam.scoutHeatBonus || 0), 0, 100),
    stats,
    caps,
    secondaryPositions: cleanSecondary,
    posFamiliarity,
    trainingPos: null,
    traits: syncedTraits,
    skills: skillsMap, // { skillId: lv }
  };

  const playerOvr = calcOvr(player);
  const built = buildSquad(club.name, club.strength, club.formation, player.position, player.name, playerOvr);
  club.squad = built.squad;
  club.bench = built.bench;
  club.roleStatus = built.roleStatus;

  const year = 2026;
  const initSched = getLeagueScheduleMeta(club);
  const { standings, fixtures } = generateSeasonLeagueAndFixtures(club, year, player.age, nat);

  const state = {
    version: 1,
    screen: 'game',
    date: initSched.isCalendarYear ? `${year}-02-20` : `${year}-08-01`,
    seasonYear: year,
    seasonIndex: 1,
    activeTab: 'attr',
    subTabs: {
      attr: 'growth',
      club: 'squad',
      calendar: 'month',
      national: 'overview',
      profile: 'overview',
    },
    selectedStatCat: position === 'GK' ? 'goalkeeping' : 'passing',
    selectedMonth: initSched.isCalendarYear ? 2 : 8,
    player,
    club,
    standings,
    fixtures,
    nat: { ...nat, caps: 0, goals: 0, assists: 0, investmentTotal: 0, investOvrBonus: 0 },
    trainers: { fitness: 0, finishing: 0, physio: 0, analyst: 0, psychologist: 0 },
    personality: {
      discipline: clamp(54 + (fam.personality?.discipline || 0), 15, 95),
      ambition: clamp(56 + (fam.personality?.ambition || 0), 15, 95),
      teamwork: clamp(55 + (fam.personality?.teamwork || 0), 15, 95),
      clutch: clamp(52 + (fam.personality?.clutch || 0), 15, 95),
      commercial: clamp(46 + (fam.personality?.commercial || 0), 15, 95),
      loyalty: clamp(55 + (fam.personality?.loyalty || 0), 15, 95),
    },
    // New Star Soccer 灵感：四大核心关系条 + 战靴装备
    relations: { boss: 58, teammates: 60, fans: 52, sponsors: 50 },
    equippedBoots: 'basic',
    ownedBoots: ['basic'],
    seasonStats: { apps: 0, goals: 0, assists: 0, mvps: 0, ratingSum: 0, yellow: 0, red: 0, cleanSheets: 0 },
    careerStats: { apps: 0, goals: 0, assists: 0, mvps: 0, ratingSum: 0, yellow: 0, red: 0, cleanSheets: 0 },
    recentRatings: [],
    seasonHistory: [],
    highlights: [
      { date: `${year}-08-01`, tag: '起点', text: `出身【${fam.name}】，以【${RARITY_META[academy.rarity].label}】身份加入${academy.name}（${club.name}），开启绿茵追梦之旅！` },
    ],
    honors: [],
    endorsements: [],
    assets: [],
    investments: {}, // { id: investedCash }
    transferOffers: [],
    pendingTransfer: null,
    firedOnceEvents: [],
    logs: [
      { date: `${year}-08-01`, text: `签约${club.name}，初始评分 ${playerOvr}，获赠 1 技能点与 8.5k 经验池。` },
    ],
    retired: false,
    retirementSummary: null,
    // 预留给未来「足球经理模式」的教练档案接口
    // 国家队与归化追踪：记录在各国家联赛累计效力赛季数，满 2 季即可申请归化！
    leagueSeasonsByCountry: { [academy.country]: 1 },
    natMatchCooldownDate: null,
    lifeMode: 'train', // 'train' | 'hard' | 'rest' | 'social' | 'study'
    coachProfile: {
      licenseLevel: 0,
      coachingRep: 10 + (fam.coachRepBonus || 0),
      tacticalBonus: 0,
      preferredFormation: academy.formation,
      savedAt: null,
    },
    pendingEvent: null,
    pendingSeasonSummary: null,
    pendingSkillDraft: null,
    pendingFirstTeamCall: null, // 临时抽调/跨级征召（含救急单场与连续多场驰援）
    callUpState: {
      activeSpell: null, // { targetLevel, clubName, shortName, baseName, tiersSkipped, reason, reasonTag, roleType, tempStrength, tempBonus, matchesLeft, matchesTotal }
      upperTrust: {}, // { [targetLevel]: 0..100 }
      cooldownUntil: null,
      requestCooldownUntil: null,
      stats: { totalCalls: 0, apps: 0, goals: 0, assists: 0, bestRating: 0, accepted: 0, declined: 0 },
      history: [],
    },
    // 仇敌与恩怨系统（赛前狠话拉仇恨、死敌俱乐部、一生之敌宿命对手）
    rivals: {
      clubs: {}, // { [clubName]: { heat, wins, draws, losses, trashCount } }
      nemesis: null, // { name, clubName, position, ovr, grudge, myWins, myLosses, quote }
    },
    // 秘密彩蛋开关（连点标题/版本号 5 次解锁）
    secretUnlocked: false,
    godMode: false,
    nightlifeUnlocked: false,
    scandalLevel: 0,
    betHistory: [],
    partners: [], // [{ id, name, role, perk, affinity, status: '绯闻'|'女友'|'妻子' }]
    children: [], // [{ id, name, motherName, recognized: bool, supportPerYear, talent }]
    pendingDrama: null, // 意外怀孕/修罗场等高能场外事件弹窗
    matchBuff: 0, // 私生活心情好带来的短期比赛状态加成（+1~+3场）
  };

  return state;
}

export function addLog(state, text) {
  state.logs.unshift({ date: state.date, text });
  if (state.logs.length > 35) state.logs.pop();
}

export function addHighlight(state, tag, text) {
  state.highlights.unshift({ date: state.date, tag, text });
  if (state.highlights.length > 50) state.highlights.pop();
}

// 根据真实 FIFA 世界排名动态换算大洲排名（亚洲 / 欧洲 / 南美），避免出现世界升到 57、亚洲仍卡在 15 的 Bug
const CONFED_BENCHMARK_RANKS = {
  亚洲: [15, 19, 23, 25, 45, 53, 56, 59, 64, 68, 72, 75, 77, 81, 86, 92, 99],
  欧洲: [2, 3, 4, 6, 7, 8, 9, 10, 12, 14, 16, 18, 21, 24, 27, 30, 34, 39, 44, 49],
  南美: [1, 5, 11, 13, 28, 33, 38, 43, 52, 60],
  非洲: [14, 18, 26, 30, 36, 38, 41, 47, 51, 58, 63, 70],
  北美: [16, 19, 31, 45, 52, 61, 69, 76],
};

export function syncConfedRank(nat) {
  if (!nat) return 1;
  const peers = CONFED_BENCHMARK_RANKS[nat.label] || CONFED_BENCHMARK_RANKS.欧洲;
  const r = Number(nat.fifaRank || 50);
  nat.confedRank = Math.max(1, 1 + peers.filter((x) => x < r).length);
  return nat.confedRank;
}

// 依据真实 FIFA Elo 逻辑计算比赛赢球/夺冠排名跃升（绝不只靠氪金投资！）
export function applyNationalMatchRankUpdate(state, fixture, myGoals, oppGoals) {
  const n = state.nat;
  if (!n) return null;
  const oldRank = Number(n.fifaRank || 50);
  const oldConfed = Number(n.confedRank || syncConfedRank(n));
  const isWon = myGoals > oppGoals;
  const isDraw = myGoals === oppGoals;
  const type = fixture.type || '';
  const oppGap = Math.max(0, (fixture.oppStrength || 75) - (n.strength || 70));
  const upsetBonus = Math.floor(oppGap / 5) * 2;
  let climb = 0;

  if (isWon) {
    n.interest = clamp((n.interest || 50) + (type.includes('世界杯') ? 8 : 3), 0, 100);
    if (/世界杯决赛/.test(type)) {
      climb = 28 + upsetBonus;
      n.fifaRank = Math.min(8, Math.max(1, oldRank - climb));
      n.investOvrBonus = clamp(Number(((n.investOvrBonus || 0) + 3.0).toFixed(2)), 0, 22);
      n.regPlayers = Number(((n.regPlayers || 5) + 8.0).toFixed(1));
      n.interest = 100;
      syncNationalTeamMetrics(state);
    } else if (/世界杯半决赛/.test(type)) {
      climb = 12 + upsetBonus;
      n.fifaRank = Math.max(1, oldRank - climb);
    } else if (/世界杯(1\/4|16强)/.test(type)) {
      climb = 8 + upsetBonus;
      n.fifaRank = Math.max(1, oldRank - climb);
    } else if (/世界杯小组赛/.test(type)) {
      climb = 5 + upsetBonus;
      n.fifaRank = Math.max(1, oldRank - climb);
    } else if (/(欧洲杯|亚洲杯|美洲杯)决赛/.test(type)) {
      climb = 15 + upsetBonus;
      n.fifaRank = Math.max(1, oldRank - climb);
      n.investOvrBonus = clamp(Number(((n.investOvrBonus || 0) + 1.5).toFixed(2)), 0, 22);
      n.regPlayers = Number(((n.regPlayers || 5) + 3.5).toFixed(1));
      n.interest = clamp((n.interest || 50) + 15, 0, 100);
      syncNationalTeamMetrics(state);
    } else if (/(欧洲杯|亚洲杯|美洲杯)(半决赛|1\/4|16强)/.test(type)) {
      climb = 6 + upsetBonus;
      n.fifaRank = Math.max(1, oldRank - climb);
    } else if (/(世预赛|18强赛|预选赛|小组赛)/.test(type)) {
      climb = 3 + upsetBonus;
      n.fifaRank = Math.max(1, oldRank - climb);
    } else {
      climb = 2 + Math.min(3, upsetBonus);
      n.fifaRank = Math.max(1, oldRank - climb);
    }
  } else if (isDraw) {
    if (oppGap >= 8) {
      n.fifaRank = Math.max(1, oldRank - 1);
    }
  } else if (oppGoals - myGoals >= 2) {
    n.fifaRank = Math.min(180, oldRank + 2);
  } else {
    n.fifaRank = Math.min(180, oldRank + 1);
  }

  syncConfedRank(n);
  if (n.fifaRank !== oldRank) {
    const dir = n.fifaRank < oldRank ? `升至` : `降至`;
    addLog(state, `📈 ${n.name}国家队 FIFA 排名${dir}第 ${n.fifaRank} 位（原 #${oldRank} · ${n.label}第 ${n.confedRank} 位${oldConfed !== n.confedRank ? `，原 #${oldConfed}` : ''}）！`);
  }
  return { oldRank, newRank: n.fifaRank, confedRank: n.confedRank };
}

// 欧冠 / 欧联新赛制（36 队瑞士轮联赛阶段）积分与排名推进
export function estimateEuroRank(pts, gd, played) {
  if (!played) return 18;
  const ppg = pts / Math.max(1, played);
  const projPts = ppg * 8;
  const raw = 36 - projPts * 1.48 - gd * 0.28;
  return clamp(Math.round(raw), 1, 36);
}

// 生成欧冠/欧联两回合主客场淘汰赛（遵循现行欧足联规则：取消客场进球，总比分打平次回合加时+点球）
function pushEuroTwoLegTie(state, { y, stage, stageLabel, cName, round, leg1Date, leg2Date, opp, leg1Home }) {
  const derby = opp.isOwnerDerby ? '·老板德比' : '';
  const tieId = `euro_${y}_${stage}`;
  state.fixtures.push({
    id: `fix_${y}_euro_${stage}_l1`, round, date: leg1Date,
    oppName: opp.name, oppShort: opp.short, oppStrength: opp.strength,
    isHome: Boolean(leg1Home), type: `${cName}${stageLabel}首回合${derby}`, isKey: true,
    cupGroup: 'euro', cupStage: stage, cupLabel: cName,
    tieId, leg: 1, leg2Id: `fix_${y}_euro_${stage}_l2`,
    isOwnerDerby: Boolean(opp.isOwnerDerby),
    played: false, skipped: false, result: null,
  });
  state.fixtures.push({
    id: `fix_${y}_euro_${stage}_l2`, round: round + 0.5, date: leg2Date,
    oppName: opp.name, oppShort: opp.short, oppStrength: opp.strength,
    isHome: !leg1Home, type: `${cName}${stageLabel}次回合${derby}`, isKey: true,
    cupGroup: 'euro', cupStage: stage, cupLabel: cName,
    tieId, leg: 2, firstLegMy: 0, firstLegOpp: 0,
    isOwnerDerby: Boolean(opp.isOwnerDerby),
    played: false, skipped: false, result: null,
  });
}

export function advanceEuroCampaign(state, fixture, myGoals, oppGoals) {
  const cName = fixture.cupLabel || (state.club.tier >= 4 ? '欧冠' : '欧联杯');
  const y = state.seasonYear;
  const ny = y + 1;
  if (!state.euroCampaign || state.euroCampaign.year !== y || state.euroCampaign.cupLabel !== cName) {
    state.euroCampaign = {
      year: y, cupLabel: cName, phase: 'league',
      played: 0, won: 0, draw: 0, loss: 0, pts: 0, gf: 0, ga: 0, gd: 0,
      estRank: 18, beatenOpps: [],
    };
  }
  const c = state.euroCampaign;
  c.played += 1;
  c.gf += myGoals;
  c.ga += oppGoals;
  c.gd = c.gf - c.ga;
  if (myGoals > oppGoals) { c.won += 1; c.pts += 3; c.beatenOpps.push(fixture.oppName); }
  else if (myGoals === oppGoals) { c.draw += 1; c.pts += 1; }
  else { c.loss += 1; }
  c.estRank = estimateEuroRank(c.pts, c.gd, c.played);

  if (c.played >= 8 && c.phase === 'league') {
    const realInfo = getRealLeagueInfo(state.club, state.nat, state.worldLeaguePools);
    const oppSrc = getEffectiveLeaguePool(realInfo.pool, state.worldLeaguePools) || OPPONENT_POOLS.pro;
    const domSet = new Set(oppSrc.map((o) => o.name));
    const playingOc = (state.empire?.ownedClubs || [state.empire?.ownedClub]).filter(Boolean).find((oc) => isPlayingForOwnedClub(state, oc)) || null;
    const euroPool = getContinentalPoolForClub(state.club, state.nat, domSet, playingOc);

    if (c.pts >= 15 || (c.pts === 14 && c.gd >= 5) || state.godMode) {
      const nextOpp = pickProgressiveEuroOpp(euroPool, 'r16', c.beatenOpps);
      c.phase = 'ko';
      c.estRank = Math.min(c.estRank, 8);
      // 联赛阶段前 8 名种子队享先客后主（次回合主场！）
      pushEuroTwoLegTie(state, {
        y, stage: 'r16', stageLabel: '16强', cName, round: 112,
        leg1Date: `${ny}-03-04`, leg2Date: `${ny}-03-11`, opp: nextOpp, leg1Home: false,
      });
      addHighlight(state, `${cName}晋级`, `新赛制瑞士轮 8 轮积 ${c.pts} 分（第 ${c.estRank} 名），直通 ${cName} 16 强！`);
      addLog(state, `🎉 ${cName}联赛阶段第 ${c.estRank} 名直通 16 强（先客后主两回合）！对手：【${nextOpp.name}】${nextOpp.isOwnerDerby ? '（🔥老板德比！）' : nextOpp.isDarkHorse ? '（黑马球队！）' : ''}（实力 ${nextOpp.strength}）！`);
    } else if (c.pts >= 9 || c.estRank <= 24) {
      const nextOpp = pickProgressiveEuroOpp(euroPool, 'playoff', c.beatenOpps);
      c.phase = 'playoff';
      c.estRank = clamp(c.estRank, 9, 24);
      pushEuroTwoLegTie(state, {
        y, stage: 'playoff', stageLabel: '淘汰赛附加赛', cName, round: 111,
        leg1Date: `${ny}-02-18`, leg2Date: `${ny}-02-25`, opp: nextOpp, leg1Home: c.estRank > 16,
      });
      addLog(state, `⚔️ ${cName}联赛阶段第 ${c.estRank} 名（${c.pts}分），进入两回合淘汰赛附加赛 vs【${nextOpp.name}】${nextOpp.isOwnerDerby ? '（🔥老板德比！）' : ''}（实力 ${nextOpp.strength}）！`);
    } else {
      c.phase = 'eliminated';
      c.estRank = Math.max(c.estRank, 25);
      addLog(state, `💔 ${cName}瑞士轮 8 轮仅积 ${c.pts} 分（第 ${c.estRank} 名），遗憾止步联赛阶段！`);
    }
    state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
  }
  return c;
}

// ==================== 32队超级大世俱杯：完整小组赛（3场）→ 16强 → 8强 → 半决赛 → 决赛 ====================
const MEGA_CWC_POOL = [
  { name: '弗拉门戈', short: '弗拉', conf: '南美', str: 79 },
  { name: '帕尔梅拉斯', short: '帕尔', conf: '南美', str: 78 },
  { name: '博卡青年', short: '博卡', conf: '南美', str: 77 },
  { name: '河床', short: '河床', conf: '南美', str: 78 },
  { name: '博塔弗戈', short: '博塔', conf: '南美', str: 77 },
  { name: '弗鲁米嫩塞', short: '弗鲁', conf: '南美', str: 76 },
  { name: '利雅得新月', short: '新月', conf: '亚洲', str: 80 },
  { name: '利雅得胜利', short: '胜利', conf: '亚洲', str: 78 },
  { name: '浦和红钻', short: '浦和', conf: '亚洲', str: 72 },
  { name: '神户胜利船', short: '神户', conf: '亚洲', str: 74 },
  { name: '迈阿密国际', short: '迈阿', conf: '北美', str: 75 },
  { name: '曼彻斯特城', short: '曼城', conf: '欧洲', str: 86 },
  { name: '皇家马德里', short: '皇马', conf: '欧洲', str: 87 },
  { name: '巴塞罗那', short: '巴萨', conf: '欧洲', str: 86 },
  { name: '拜仁慕尼黑', short: '拜仁', conf: '欧洲', str: 85 },
  { name: '利物浦', short: '利物', conf: '欧洲', str: 85 },
  { name: '阿森纳', short: '阿森', conf: '欧洲', str: 84 },
  { name: '巴黎圣日耳曼', short: '巴黎', conf: '欧洲', str: 84 },
  { name: '国际米兰', short: '国米', conf: '欧洲', str: 84 },
  { name: 'AC米兰', short: '米兰', conf: '欧洲', str: 81 },
  { name: '多特蒙德', short: '多特', conf: '欧洲', str: 82 },
  { name: '切尔西', short: '切尔', conf: '欧洲', str: 82 },
  { name: '尤文图斯', short: '尤文', conf: '欧洲', str: 81 },
  { name: '马德里竞技', short: '马竞', conf: '欧洲', str: 82 },
  { name: '本菲卡', short: '本菲', conf: '欧洲', str: 78 },
  { name: '波尔图', short: '波尔', conf: '欧洲', str: 77 },
];

// 按淘汰赛轮次真实收敛对手档次：16强跨大洲碰撞 → 8强/半决赛/决赛主力为欧冠豪门（偶有黑马奇迹！）
function pickProgressiveMegaCwcOpp(stage, myClubName, excludedSet = new Set()) {
  const base = MEGA_CWC_POOL.filter((o) => o.name !== myClubName && !excludedSet.has(o.name));
  const pool = base.length ? base : MEGA_CWC_POOL.filter((o) => o.name !== myClubName);
  const euroElite = pool.filter((o) => o.conf === '欧洲' && getRealClubStrength(o.name, o.str) >= 82);
  const euroAll = pool.filter((o) => o.conf === '欧洲');
  const otherTop = pool.filter((o) => o.conf !== '欧洲' && getRealClubStrength(o.name, o.str) >= 77);
  const otherAll = pool.filter((o) => o.conf !== '欧洲');
  const r = Math.random();
  if (stage === 'final') {
    if (r < 0.92 && euroElite.length) return pick(euroElite);
    if (euroAll.length && r < 0.95) return pick(euroAll);
    return pick(otherTop.length ? otherTop : pool);
  }
  if (stage === 'semi') {
    if (r < 0.86 && euroElite.length) return pick(euroElite);
    if (euroAll.length && r < 0.90) return pick(euroAll);
    return pick(otherTop.length ? otherTop : pool);
  }
  if (stage === 'qf') {
    if (r < 0.72 && euroElite.length) return pick(euroElite);
    if (r < 0.80 && euroAll.length) return pick(euroAll);
    return pick(otherTop.length ? otherTop : pool);
  }
  // r16: 约 55% 欧冠强队 / 45% 南美亚洲北美劲旅
  if (r < 0.55 && euroAll.length) return pick(euroAll);
  return pick(otherAll.length ? otherAll : pool);
}

export function buildMegaCwcGroupFixtures(tourYear, myClubName = '') {
  const pool = MEGA_CWC_POOL.filter((o) => o.name !== myClubName);
  const pickOne = (list, used) => {
    const cand = list.filter((o) => !used.has(o.name));
    return pick(cand.length ? cand : pool.filter((o) => !used.has(o.name)));
  };
  const used = new Set();
  const opp1 = pickOne(pool.filter((o) => o.conf === '南美'), used); used.add(opp1.name);
  const opp2 = pickOne(pool.filter((o) => o.conf === '亚洲' || o.conf === '北美'), used); used.add(opp2.name);
  const opp3 = pickOne(pool.filter((o) => o.conf === '欧洲'), used); used.add(opp3.name);
  const chosen = [opp1, opp2, opp3];
  const dates = [`${tourYear}-06-15`, `${tourYear}-06-19`, `${tourYear}-06-23`];
  return chosen.map((o, idx) => ({
    id: `fix_${tourYear}_mega_cwc_g${idx + 1}`,
    round: 341 + idx,
    date: dates[idx],
    oppName: o.name,
    oppShort: o.short,
    oppStrength: getRealClubStrength(o.name, o.str),
    isHome: idx !== 1,
    type: `超级大世俱杯小组第${idx + 1}轮`,
    isKey: true,
    cupGroup: 'mega_cwc_group',
    cupStage: 'group',
    tourYear,
    played: false,
    skipped: false,
    result: null,
  }));
}

export function advanceMegaCwcCampaign(state, fixture, myGoals, oppGoals) {
  const ny = fixture.tourYear || (state.seasonYear + 1);
  if (!state.cwcCampaign || state.cwcCampaign.year !== ny) {
    state.cwcCampaign = {
      year: ny,
      group: pick(['A组', 'B组', 'C组', 'D组', 'E组', 'F组', 'G组', 'H组']),
      phase: 'group',
      played: 0, won: 0, draw: 0, loss: 0, pts: 0, gf: 0, ga: 0, gd: 0,
      beatenOpps: [],
    };
  }
  const c = state.cwcCampaign;
  c.played += 1;
  c.gf += myGoals;
  c.ga += oppGoals;
  c.gd = c.gf - c.ga;
  if (myGoals > oppGoals) { c.won += 1; c.pts += 3; c.beatenOpps.push(fixture.oppName); }
  else if (myGoals === oppGoals) { c.draw += 1; c.pts += 1; }
  else { c.loss += 1; }

  if (c.played >= 3 && c.phase === 'group') {
    const passed = c.pts >= 4 || (c.pts === 3 && c.gd >= 0) || Boolean(state.godMode);
    if (passed) {
      c.phase = 'ko';
      const used = new Set([state.club.name, ...c.beatenOpps]);
      const nextOpp = pickProgressiveMegaCwcOpp('r16', state.club.name, used);
      const dt = `${ny}-06-28` > state.date ? `${ny}-06-28` : addDays(state.date, 4);
      state.fixtures.push({
        id: `fix_${ny}_mega_cwc_r16`,
        round: 349,
        date: dt,
        oppName: nextOpp.name,
        oppShort: nextOpp.short,
        oppStrength: getRealClubStrength(nextOpp.name, nextOpp.str),
        isHome: true,
        type: '超级大世俱杯16强',
        isKey: true,
        cupGroup: 'mega_cwc',
        cupStage: 'r16',
        tourYear: ny,
        played: false,
        skipped: false,
        result: null,
      });
      addHighlight(state, '世俱杯出线', `超级大世俱杯 ${c.group} 积 ${c.pts} 分晋级 16 强！`);
      addLog(state, `🎉 超级大世俱杯 ${c.group} 小组出线（${c.pts}分）！16强抽签对手：【${nextOpp.name}】！`);
      state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
    } else {
      c.phase = 'eliminated';
      addLog(state, `💔 超级大世俱杯 ${c.group} 仅积 ${c.pts} 分（净胜球 ${c.gd}），遗憾小组出局！`);
    }
  }
  return c;
}

// 俱乐部经济实力评估（1~5：5=石油/超级豪门极难被迫卖人，4=传统豪门，3.5=资金略紧豪门如巴萨，3=欧战劲旅，1~2=中小/卖人俱乐部）
export function getClubFinanceTier(clubName = '', tier = 3) {
  const n = String(clubName || '');
  if (/曼彻斯特城|曼城|巴黎|皇家马德里|皇马|利雅得新月|利雅得胜利|吉达联合|纽卡/.test(n)) return 5;
  if (/拜仁|阿森纳|利物浦|切尔西|曼联|热刺/.test(n)) return 4;
  if (/巴塞罗那|巴萨/.test(n)) return 3.5; // 财政偏紧，偶有天价套现可能
  if (/国际米兰|国米|AC米兰|尤文|马德里竞技|马竞|多特|勒沃库森|莱比锡|那不勒斯|亚特兰大/.test(n)) return 3;
  if (/本菲卡|波尔图|葡萄牙体育|阿贾克斯|布莱顿|摩纳哥|罗马|塞维利亚|皇家社会/.test(n)) return 2.2;
  if (tier >= 4) return 4;
  if (tier === 3) return 2.5;
  if (tier === 2) return 1.8;
  return 1.2;
}

// 赛季末为俱乐部所有队友执行真实年龄增长、潜力兑现、老将衰退与退役！（绝不冻结在开局年份！）
export function evolveClubSquad(state) {
  const grown = [];
  const declined = [];
  const retired = [];

  const stepPlayer = (p) => {
    if (p.isMe) return true;
    const baseOvr = p.origOvr ?? p.ovr;
    const pa = Math.max(baseOvr, p.pa || (baseOvr + ((p.age || 25) <= 21 ? 9 : 2)));
    const age = getCanonicalRealAge(p.origName || p.name, (p.age || 25) + 1, state.seasonYear);
    let ovr = baseOvr;
    let delta = 0;

    if (age <= 20 && ovr < pa) {
      delta = Math.min(pa - ovr, randInt(1, 3));
    } else if (age <= 23 && ovr < pa) {
      delta = Math.min(pa - ovr, Math.random() < 0.78 ? randInt(1, 2) : 0);
    } else if (age <= 26 && ovr < pa) {
      delta = Math.random() < 0.45 ? 1 : 0;
    } else if (age <= 29) {
      delta = ovr < pa && Math.random() < 0.12 ? 1 : 0;
    } else if (age <= 32) {
      delta = Math.random() < 0.38 ? -1 : 0;
    } else if (age <= 35) {
      delta = Math.random() < 0.78 ? -randInt(1, 2) : 0;
    } else {
      delta = -randInt(2, 3);
    }
    ovr = clamp(ovr + delta, 48, 96);

    p.age = age;
    p.origOvr = ovr;
    p.ovr = ovr;
    p.pa = pa;
    p.evolved = true;
    if (p.origName) p.name = p.isMe ? p.name : p.origName;

    if (delta >= 2) grown.push(`${p.name}(${ovr - delta}→${ovr})`);
    else if (delta <= -2) declined.push(`${p.name}(${ovr - delta}→${ovr})`);

    // 按统一真实退役年龄挂靴（门将 37~40 / 传奇外场 37~39 / 普通外场 34~38，或 36 岁后实力跌破 74）
    const rAgeLimit = getWorldRetireAge({ name: p.origName || p.name, pos: p.role, pa, ovr });
    if (age > rAgeLimit || (age >= 36 && ovr <= 74 && Math.random() < 0.55)) {
      retired.push(p.origName || p.name);
      return false;
    }
    return true;
  };

  // 先结算替补席（退役者移出），再结算首发 11 人（严禁提拔已被主角顶替且仍挂在 meSlot.origName 上的球员，杜绝 ST亚马尔+RW亚马尔 双分身！）
  state.club.bench = (state.club.bench || []).filter((p) => stepPlayer(p));
  const usedNamesNow = new Set([
    state.player?.name,
    ...(state.club.squad || []).flatMap((x) => x ? [x.name, x.origName] : []),
  ].filter(Boolean));
  state.club.squad = (state.club.squad || []).map((p) => {
    if (stepPlayer(p)) return p;
    // 首发老将挂靴：优先从替补席提拔未被占用的同位置（或最高分）接班，排除 isDisplacedStarter/origName 避免双分身
    const cands = (state.club.bench || []).filter((b) => b && !b.isMe && !b.isDisplacedStarter && !usedNamesNow.has(b.origName || b.name));
    const sameRole = cands.filter((b) => b.role === p.role).sort((a, b) => (b.ovr || 0) - (a.ovr || 0));
    const bestSub = sameRole[0] || cands.sort((a, b) => (b.ovr || 0) - (a.ovr || 0))[0];
    if (bestSub) {
      state.club.bench = state.club.bench.filter((b) => b !== bestSub);
      usedNamesNow.add(bestSub.origName || bestSub.name);
      return {
        ...p,
        name: bestSub.name,
        origName: bestSub.origName || bestSub.name,
        age: bestSub.age || 23,
        ovr: bestSub.ovr || 70,
        origOvr: bestSub.ovr || 70,
        pa: bestSub.pa || bestSub.ovr || 76,
        affinity: bestSub.affinity ?? 60,
        injuryDays: bestSub.injuryDays || 0,
        evolved: true,
        isMe: false,
        isOutOfPos: bestSub.role !== p.role,
      };
    }
    const ctry = inferClubCountry(state.club, state.nat);
    const freshName = genLocalSquadFillerName(state.club.name, ctry, usedNamesNow);
    usedNamesNow.add(freshName);
    const freshOvr = clamp((state.club.strength || 70) + randInt(-6, 1), 50, 82);
    return {
      ...p,
      name: freshName,
      origName: freshName,
      age: randInt(17, 21),
      ovr: freshOvr,
      origOvr: freshOvr,
      pa: Math.min(90, freshOvr + randInt(7, 15)),
      affinity: randInt(52, 68),
      injuryDays: 0,
      evolved: true,
      isMe: false,
      isOutOfPos: false,
    };
  });

  // 重新按首发 11 人平均战力更新俱乐部真实强度（球队真的会随新星成长而变强、随老将衰退而下滑！）
  const realOvrs = (state.club.squad || []).map((p) => p.ovr);
  if (realOvrs.length >= 8) {
    state.club.strength = clamp(Math.round(realOvrs.reduce((s, v) => s + v, 0) / realOvrs.length), 48, 92);
    state.club.evolved = true;
  }

  if (grown.length) addLog(state, `📈 队友成长：${grown.slice(0, 4).join('、')}`);
  if (declined.length) addLog(state, `📉 老将衰退：${declined.slice(0, 3).join('、')}`);
  if (retired.length) addLog(state, `👋 队友挂靴退役：${retired.slice(0, 3).join('、')}`);
  return { grown, declined, retired };
}

// 记录全球球员转会流向（用于跨队重逢与世界级转会同步！）
function recordWorldMove(state, { name, fromClub, toClub, pos = 'CM', ovr = 74, pa = null, age = 24, tag = '转会', fee = 0 }) {
  if (!name || !toClub) return;
  if (!state.worldRosterMoves) state.worldRosterMoves = {};
  state.worldRosterMoves[name] = {
    name,
    fromClub: fromClub || '',
    club: toClub,
    pos,
    ovr,
    pa: pa || Math.max(ovr, ovr + 2),
    age: age || 24,
    tag,
    fee,
    date: state.date,
    seasonYear: Number(state.seasonYear) || 2026,
  };
}

// 背景世界转会：每夏窗让其他豪门/劲旅之间也发生 2~3 笔写实人员流动（整个足坛活起来！）
function runWorldBackgroundTransfers(state) {
  const clubNames = Object.keys(ALL_REAL_SQUADS).filter((c) => c !== state.club.name);
  if (clubNames.length < 4) return [];
  const moves = [];
  for (let i = 0; i < 3; i++) {
    const fromClub = pick(clubNames);
    const toClub = pick(clubNames.filter((c) => c !== fromClub));
    const roster = ALL_REAL_SQUADS[fromClub];
    if (!roster || roster.length < 6) continue;
    const cand = pick(roster.slice(Math.min(5, roster.length - 1)));
    const [name, pos, age, ovr, pa] = cand;
    if (name === state.player.name) continue;
    const live = getLiveWorldPlayer(state, { name, pos, age, ovr, pa, club: fromClub, real: true });
    if (!live || live.retired) continue;
    const fee = calcAiClubFee(live.ovr, live.age || 24, live.pa || live.ovr, fromClub);
    recordWorldMove(state, { name, fromClub, toClub, pos, ovr: live.ovr, pa: live.pa, age: live.age, tag: '世界转会', fee });
    moves.push({ name, fromClub, toClub, ovr: live.ovr, fee });
    addLog(state, `🌍 【世界转会】${name}(${live.ovr}·${live.age}岁) 自${fromClub}转会加盟${toClub}（${formatMoney(fee)}）。`);
  }
  return moves;
}

// 真实俱乐部 AI 与全局市场统一转会费标尺（2025/2026 Transfermarkt 写实校准）：
// 70≈520万 | 74≈1300万 | 78≈2800万 | 80≈3800万 | 84(24岁·潜89 巴黎努诺门德斯)≈8000万 | 86(18岁·潜95)≈1.4亿 | 88≈1.25亿 | 90+≈1.7亿+
function calcAiClubFee(ovr, age = 24, pa = ovr, sellerClub = '') {
  const safeOvr = Math.max(55, Number(ovr) || 70);
  const safeAge = Number(age) || 24;
  const safePa = Math.max(safeOvr, Number(pa) || safeOvr);
  let base;
  if (safeOvr >= 88) base = 105000000 + (safeOvr - 88) * 28000000;
  else if (safeOvr >= 84) base = 60000000 + (safeOvr - 84) * 11250000;
  else if (safeOvr >= 80) base = 33000000 + (safeOvr - 80) * 6750000;
  else if (safeOvr >= 75) base = 14000000 + (safeOvr - 75) * 3800000;
  else if (safeOvr >= 70) base = 4500000 + (safeOvr - 70) * 1900000;
  else base = 800000 + Math.max(0, safeOvr - 58) * 300000;

  const ageMult = safeAge <= 19 ? 1.32
    : safeAge <= 22 ? 1.25
    : safeAge <= 25 ? 1.15
    : safeAge <= 27 ? 1.05
    : safeAge <= 29 ? 0.9
    : safeAge <= 31 ? 0.68
    : safeAge <= 33 ? 0.45
    : 0.25;
  const potBonus = Math.max(0, safePa - safeOvr) * (safeAge <= 21 ? 2600000 : safeAge <= 25 ? 1800000 : 400000);
  const richSellerMult = sellerClub && getClubFinanceTier(sellerClub, 3) >= 5 ? 1.08 : 1.0;
  return Math.max(800000, Math.round(((base * ageMult + potBonus) * richSellerMult) / 500000) * 500000);
}

// 按俱乐部所属国家生成符合当地风格的青训新星姓名（零数字！）
const YOUTH_NAME_BANKS = {
  ES: { f: ['马克', '乌奈', '塞尔吉', '伊克尔', '保罗', '赫克托', '丹尼', '卢卡斯', '阿德里安', '哈维'], l: ['托雷斯', '费尔南德斯', '卡萨多', '罗德里格斯', '桑切斯', '加西亚', '纳瓦罗', '莫雷诺', '迪亚斯', '洛佩斯'] },
  EN: { f: ['伊森', '科比', '刘易斯', '阿奇', '查理', '杰克', '奥利', '诺亚', '科尔', '泰勒'], l: ['史密斯', '泰勒', '怀特', '琼斯', '布朗', '埃文斯', '沃克', '戴维斯', '霍尔', '克拉克'] },
  DE: { f: ['保罗', '芬恩', '卢卡斯', '扬', '尼克', '马克斯', '菲利克斯', '莱昂', '蒂姆', '大卫'], l: ['施密特', '韦伯', '穆勒', '贝克尔', '科赫', '霍夫曼', '沃尔夫', '瓦格纳', '克莱因', '迈尔'] },
  FR: { f: ['伊桑', '卢卡', '恩佐', '诺阿', '雨果', '泰奥', '马特奥', '巴蒂斯特', '拉扬', '沃伦'], l: ['杜邦', '马丁', '洛朗', '莫兰', '托马', '理查德', '佩蒂特', '西蒙', '贝尔纳', '米歇尔'] },
  IT: { f: ['马泰奥', '洛伦佐', '尼科洛', '费德里科', '里卡多', '托马索', '达维德', '西蒙尼', '马尔科'], l: ['罗西', '比安奇', '里奇', '鲁索', '科伦坡', '罗马诺', '马里诺', '布鲁诺', '加洛'] },
  PT: { f: ['若昂', '迪奥戈', '贡萨洛', '鲁本', '蒂亚戈', '努诺', '佩德罗', '拉斐尔', '安东尼奥'], l: ['席尔瓦', '桑托斯', '费雷拉', '科斯塔', '门德斯', '佩雷拉', '奥利维拉', '索萨', '利马'] },
  CN: null,
};

const FAMOUS_ACADEMY_RE = /巴塞|皇马|皇家马德里|多特|阿贾克斯|本菲卡|葡萄牙体育|切尔西|阿森纳|拜仁|里昂|巴黎|摩纳哥|恒大|泰山|海港|申花/;

// 每季提拔 1~2 名有潜力的青训小将进入一线队（著名青训营更容易冒出 86~94 高潜天才！）
export function promoteAcademyProspects(state, forcedCount = 0) {
  if (!state.club || !isSeniorSquad(state)) return [];
  if (!state.club.bench) state.club.bench = [];
  if (!state.clubTransfers) state.clubTransfers = [];
  const isFamous = FAMOUS_ACADEMY_RE.test(state.club.name || '');
  const want = forcedCount > 0 ? forcedCount : (isFamous ? (Math.random() < 0.6 ? 2 : 1) : 1);
  // 控制替补席规模不过度膨胀（上限 18 人）
  const room = Math.max(0, 18 - state.club.bench.length);
  const count = Math.min(want, room);
  if (count <= 0) return [];

  const isCn = /中超|中甲|中乙|海港|申花|泰山|国安|蓉城|浙江|武汉|恒大/.test(`${state.club.league} ${state.club.name}`);
  const bankKey = /西甲|巴塞|皇马|马竞|塞维|毕巴|贝蒂|皇家社会/.test(`${state.club.league} ${state.club.name}`) ? 'ES'
    : /英超|曼城|利物浦|阿森纳|切尔西|曼联|热刺/.test(`${state.club.league} ${state.club.name}`) ? 'EN'
    : /德甲|拜仁|多特|勒沃库森|莱比锡/.test(`${state.club.league} ${state.club.name}`) ? 'DE'
    : /意甲|国米|米兰|尤文|那不勒斯|罗马/.test(`${state.club.league} ${state.club.name}`) ? 'IT'
    : /法甲|巴黎|里昂|摩纳哥|马赛/.test(`${state.club.league} ${state.club.name}`) ? 'FR'
    : /葡超|本菲卡|波尔图|葡萄牙体育|巴甲|弗拉门戈/.test(`${state.club.league} ${state.club.name}`) ? 'PT'
    : 'ES';

  const existing = new Set([
    ...(state.club.squad || []).map((p) => p.origName || p.name),
    ...(state.club.bench || []).map((p) => p.name),
    state.player.name,
  ]);
  const posPool = ['ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'CB', 'GK'];
  const baseClub = (state.club.baseName || state.club.name).replace(/(U15|U17|U19|B队|二队)$/, '');
  const promoted = [];

  for (let i = 0; i < count; i++) {
    let name = '';
    for (let t = 0; t < 20; t++) {
      if (isCn) {
        name = pick(CN_SURNAMES) + pick(CN_GIVEN);
      } else {
        const bk = YOUTH_NAME_BANKS[bankKey] || YOUTH_NAME_BANKS.ES;
        name = `${pick(bk.f)}·${pick(bk.l)}`;
      }
      if (!existing.has(name) && !isRealPlayerName(name)) break;
    }
    if (!name || existing.has(name) || isRealPlayerName(name)) continue;
    existing.add(name);

    const pos = pick(posPool);
    const label = POSITIONS[pos]?.label || pos;
    const age = randInt(16, 18);
    const ovr = clamp(state.club.strength - randInt(13, 21), 52, 71);
    // 严格稀缺的青训潜力钟形分布（拒绝动不动满队 90+ 天才！）
    const pRoll = Math.random();
    const pa = isFamous
      ? (pRoll < 0.62 ? randInt(72, 78) : pRoll < 0.90 ? randInt(79, 83) : pRoll < 0.98 ? randInt(84, 87) : randInt(88, 92))
      : (pRoll < 0.72 ? randInt(62, 72) : pRoll < 0.95 ? randInt(73, 78) : pRoll < 0.995 ? randInt(79, 82) : randInt(83, 86));
    const kid = {
      id: `youth_${Date.now()}_${randInt(10, 9999)}_${i}`,
      name,
      origName: name,
      role: pos,
      label,
      age,
      ovr,
      origOvr: ovr,
      pa: Math.max(ovr + 8, pa),
      affinity: 68,
      injuryDays: 0,
      isYouthPromo: true,
      isNewSigning: false,
      joinedSeason: state.seasonYear,
      evolved: true,
      isMe: false,
    };
    state.club.bench.unshift(kid);
    state.clubTransfers.unshift({
      date: state.date,
      window: '青训',
      dir: 'in',
      tag: '青训提拔',
      name,
      pos: label,
      ovr,
      pa: kid.pa,
      otherClub: `${baseClub}U19梯队`,
      fee: 0,
    });
    promoted.push(kid);
    addLog(state, `🌟 【青训提拔】${baseClub}U19 天才小将 ${name}(${age}岁·${label}·CA ${ovr}/PA ${kid.pa}) 获提拔升入一线队！`);
  }

  state.clubTransfers = state.clubTransfers.slice(0, 16);
  return promoted;
}

// 识别俱乐部转会策略类型（豪门争冠 / 黑店卖人造星 / 中小保级务实）
export function getClubTransferStrategy(club) {
  const name = club?.name || '';
  const tier = club?.tier || 1;
  const fin = getClubFinanceTier(name, tier);
  if (/本菲卡|波尔图|葡萄牙体育|阿贾克斯|布莱顿|摩纳哥|萨尔茨堡|莱比锡|多特/.test(name)) {
    return { id: 'seller', label: '黑店造星策略' };
  }
  if (tier >= 4 && fin >= 3.5) {
    return { id: 'giant', label: '豪门争冠策略' };
  }
  if (tier <= 2 || (club?.strength || 70) <= 72) {
    return { id: 'underdog', label: '务实保级策略' };
  }
  return { id: 'mid', label: '均衡建队策略' };
}

// 处理到期的外租青年球员自动归队（含练级涨分、恢复好友度并写回世界转会账本）
export function resolveReturningLoans(state, { forceAll = false } = {}) {
  if (!state?.club) return [];
  if (!Array.isArray(state.club.loanedOut)) state.club.loanedOut = [];
  if (!state.club.loanedOut.length) return [];
  if (!Array.isArray(state.clubTransfers)) state.clubTransfers = [];
  if (!Array.isArray(state.club.bench)) state.club.bench = [];

  const existing = new Set([
    ...(state.club.squad || []).map((p) => p.origName || p.name),
    ...(state.club.bench || []).map((p) => p.origName || p.name),
    state.player?.name,
  ]);
  const staying = [];
  const returned = [];

  state.club.loanedOut.forEach((lp) => {
    if (!lp?.name) return;
    const isDue = forceAll || (lp.returnSeason || 0) <= state.seasonYear;
    if (!isDue) {
      staying.push(lp);
      return;
    }
    if (existing.has(lp.name)) return;
    const oldOvr = Number(lp.ovr || 70);
    const paCap = Math.max(oldOvr, Number(lp.pa || oldOvr + 4));
    const ageNow = Number(lp.age || 20);
    const rawGain = ageNow <= 21 ? randInt(2, 4) : ageNow <= 23 ? randInt(1, 3) : randInt(0, 1);
    const newOvr = Math.min(paCap, oldOvr + rawGain);
    const gain = newOvr - oldOvr;
    const newAge = ageNow + 1;
    const roleCode = lp.role && POSITIONS[lp.role]
      ? lp.role
      : (Object.keys(POSITIONS).find((k) => POSITIONS[k].label === lp.label || POSITIONS[k].short === lp.label) || 'CM');
    const roleLabel = POSITIONS[roleCode]?.label || lp.label || roleCode;
    const affinity = Math.max(lp.affinity ?? 65, state.friendships?.[lp.name] ?? 0);

    state.club.bench.unshift({
      id: lp.id || `loan_ret_${state.seasonYear}_${lp.name}`,
      name: lp.name,
      origName: lp.name,
      role: roleCode,
      label: roleLabel,
      age: newAge,
      ovr: newOvr,
      origOvr: newOvr,
      pa: paCap,
      affinity,
      injuryDays: 0,
      isLoanReturn: true,
      joinedSeason: state.seasonYear,
      justReturnedSeason: state.seasonYear,
      evolved: true,
      isMe: false,
    });
    existing.add(lp.name);

    const rec = {
      date: state.date,
      window: '夏窗',
      dir: 'in',
      tag: '租借归队',
      name: lp.name,
      pos: roleLabel,
      ovr: newOvr,
      pa: paCap,
      otherClub: lp.loanClub || '外租球队',
      fee: 0,
    };
    state.clubTransfers.unshift(rec);
    recordWorldMove(state, {
      name: lp.name,
      fromClub: lp.loanClub || '外租球队',
      toClub: state.club.name,
      pos: roleCode,
      ovr: newOvr,
      pa: paCap,
      age: newAge,
      tag: '租借归队',
      fee: 0,
    });
    returned.push({ ...lp, oldOvr, newOvr, gain, newAge });
    addLog(state, `📥 【租借归队】${lp.name}(${newAge}岁·${roleLabel}) 结束在 ${lp.loanClub || '外租球队'} 的历练正式回归，能力值 ${oldOvr} → ${newOvr}${gain > 0 ? `（+${gain}）` : ''}！`);
  });

  state.club.loanedOut = staying;
  state.clubTransfers = state.clubTransfers.slice(0, 24);
  return returned;
}

// 写实俱乐部 AI 转会（豪门买强补短板+卖弱+外租高潜青训；黑店买小妖卖大牌；弱队免签老将+租借豪门新星！）
export function runClubWindowTransfers(state, windowLabel = '夏窗') {
  if (!state.club || !isSeniorSquad(state)) return [];
  if (!state.clubTransfers) state.clubTransfers = [];
  if (!state.club.bench) state.club.bench = [];
  const isSummer = windowLabel === '夏窗';
  const curYear = Number((state.date || '2026-08-01').slice(0, 4));
  // 防止 7 月 1 日 与 8 月 1 日（赛季结算）在同一夏窗重复触发两轮夏窗转会！
  if (isSummer && state.lastSummerTransferYear === curYear) return [];
  if (isSummer) state.lastSummerTransferYear = curYear;

  const strategy = getClubTransferStrategy(state.club);
  const myFinance = getClubFinanceTier(state.club.name, state.club.tier);
  const outCount = isSummer ? randInt(1, 2) : (Math.random() < 0.65 ? 1 : 0);
  const inCount = isSummer ? randInt(1, 2) : (Math.random() < 0.65 ? 1 : 0);
  const events = [];

  const allClubNames = Object.keys(ALL_REAL_SQUADS).filter((c) => c !== state.club.name);
  const richBuyers = allClubNames.filter((c) => getClubFinanceTier(c, 4) >= 4);
  const destPool = allClubNames.length ? allClubNames : ['利物浦', '阿森纳', '马德里竞技', '多特蒙德', 'AC米兰', '国际米兰', '本菲卡', '波尔图'].filter((c) => c !== state.club.name);

  // 计算队内实力分布 & 最弱首发位置（豪门优先针对最弱位置补强！）
  const squadList = state.club.squad || [];
  const squadAvg = squadList.reduce((s, p) => s + (p.origOvr ?? p.ovr), 0) / Math.max(1, squadList.length);
  const weakestStarter = [...squadList].filter((p) => !p.isMe).sort((a, b) => (a.origOvr ?? a.ovr) - (b.origOvr ?? b.ovr))[0];
  const weakRole = weakestStarter?.role || '';

  // 1) 离队逻辑：按策略区分
  const usedOut = new Set();
  for (let i = 0; i < outCount; i++) {
    // 刚租借归队的新星当季保护，避免刚回来当天又被系统秒租出去
    const benchCandidates = state.club.bench.filter((p) => !p.isMe && !usedOut.has(p.name) && p.justReturnedSeason !== state.seasonYear);
    if (benchCandidates.length <= 2) break;

    const starSellProb = !isSummer
      ? 0.02
      : strategy.id === 'seller' ? 0.30
        : strategy.id === 'underdog' ? 0.28
          : myFinance >= 5 ? 0.03 : myFinance >= 4 ? 0.07 : 0.13;
    const starterCandidates = squadList.filter((p) => !p.isMe && !usedOut.has(p.name) && (p.origOvr ?? p.ovr) >= squadAvg);
    const tryStarSale = starterCandidates.length > 0 && richBuyers.length > 0 && Math.random() < starSellProb;

    if (tryStarSale) {
      const star = pick(starterCandidates);
      const starName = star.name;
      const starOvr = star.origOvr ?? star.ovr;
      const buyer = pick(richBuyers);
      const baseFee = Math.max(12000000, Math.round((calcAiClubFee(starOvr, star.age || 25, star.pa || starOvr, state.club.name) * 1.25) / 1000000) * 1000000);
      usedOut.add(starName);
      const usedForPromo = new Set([
        state.player?.name,
        ...squadList.flatMap((x) => x ? [x.name, x.origName] : []),
      ].filter(Boolean));
      const promo = [...state.club.bench]
        .filter((p) => p && !p.isMe && !p.isDisplacedStarter && !usedForPromo.has(p.origName || p.name))
        .sort((a, b) => b.ovr - a.ovr)[0];
      if (promo) {
        state.club.bench = state.club.bench.filter((p) => p !== promo);
        star.name = promo.origName || promo.name;
        star.origName = promo.origName || promo.name;
        star.ovr = promo.ovr;
        star.origOvr = promo.ovr;
        star.pa = promo.pa || promo.ovr;
        star.age = promo.age || 23;
        star.evolved = true;
      } else {
        const fn = genLocalSquadFillerName(state.club.name, inferClubCountry(state.club, state.nat), usedForPromo);
        const fo = clamp((state.club.strength || 70) + randInt(-6, 1), 50, 82);
        star.name = fn;
        star.origName = fn;
        star.ovr = fo;
        star.origOvr = fo;
        star.pa = Math.min(90, fo + randInt(7, 15));
        star.age = randInt(17, 22);
        star.evolved = true;
      }
      const rec = { date: state.date, window: windowLabel, dir: 'out', tag: '天价套现', name: starName, pos: star.label || star.role || '核心', ovr: starOvr, otherClub: buyer, fee: baseFee };
      state.clubTransfers.unshift(rec);
      recordWorldMove(state, { name: starName, fromClub: state.club.name, toClub: buyer, pos: star.role || 'CM', ovr: starOvr, pa: star.pa, age: star.age, tag: '天价套现', fee: baseFee });
      events.push(rec);
      addLog(state, `💸 【${windowLabel}重磅】${buyer}砸出天价 ${formatMoney(baseFee)} 强挖本队核心 ${starName}(${starOvr})！`);
      continue;
    }

    // 豪门优先外租高潜青训，其余优先出售弱将/冗余老将
    const youthLoanCandidates = benchCandidates.filter((p) => (p.age || 23) <= 22 && ((p.pa || p.ovr) >= 77 || (p.pa || p.ovr) - p.ovr >= 5));
    let leaving;
    let isLoan = false;
    if (strategy.id === 'giant' && youthLoanCandidates.length > 0 && Math.random() < 0.58) {
      leaving = pick(youthLoanCandidates);
      isLoan = true;
    } else {
      benchCandidates.sort((a, b) => (a.ovr - b.ovr) - ((a.age || 25) >= 30 ? 3 : 0) + ((b.age || 25) >= 30 ? 3 : 0));
      leaving = pick(benchCandidates.slice(0, Math.min(4, benchCandidates.length)));
      const ageVal = leaving.age || 23;
      const paVal = leaving.pa || leaving.ovr;
      isLoan = ageVal <= 22 && (paVal >= 78 || paVal - leaving.ovr >= 5) && Math.random() < (strategy.id === 'giant' ? 0.85 : 0.65);
    }

    usedOut.add(leaving.name);
    state.club.bench = state.club.bench.filter((p) => p !== leaving);
    scrubDisplacedOrigName(state, leaving.origName || leaving.name);
    const dest = pick(destPool);
    const fee = isLoan ? 0 : calcAiClubFee(leaving.ovr, leaving.age || 24, leaving.pa || leaving.ovr, state.club.name);
    const tag = isLoan ? '租借历练' : '出售清冗';
    if (isLoan) {
      if (!Array.isArray(state.club.loanedOut)) state.club.loanedOut = [];
      const returnSeason = state.seasonYear + 1;
      state.club.loanedOut = state.club.loanedOut.filter((x) => x.name !== leaving.name);
      state.club.loanedOut.push({
        id: leaving.id || `loan_${state.seasonYear}_${leaving.name}`,
        name: leaving.name,
        role: leaving.role || 'CM',
        label: leaving.label || POSITIONS[leaving.role]?.label || leaving.role || '中场',
        age: leaving.age || 20,
        ovr: leaving.ovr,
        pa: Math.max(leaving.ovr, leaving.pa || leaving.ovr),
        affinity: leaving.affinity ?? 65,
        loanClub: dest,
        loanDate: state.date,
        returnSeason,
      });
    }
    const rec = { date: state.date, window: windowLabel, dir: 'out', tag, name: leaving.name, pos: leaving.label || leaving.role || '中场', ovr: leaving.ovr, pa: leaving.pa, otherClub: dest, fee };
    state.clubTransfers.unshift(rec);
    recordWorldMove(state, { name: leaving.name, fromClub: state.club.name, toClub: dest, pos: leaving.role || 'CM', ovr: leaving.ovr, pa: leaving.pa, age: leaving.age, tag, fee });
    events.push(rec);
    addLog(state, `🔄 【${windowLabel}${tag}】${leaving.name}(${leaving.ovr}) ${isLoan ? `外租至${dest}练级（预计 ${state.seasonYear + 1} 夏窗归队）` : `转会加盟${dest}（${formatMoney(fee)}）`}。`);
  }

  // 2) 引援逻辑：豪门买强补短板 / 黑店淘宝潜力股 / 弱队免签老将或租借豪门新星！
  const curNames = new Set([
    ...squadList.map((p) => p.origName || p.name),
    ...state.club.bench.map((p) => p.name),
    state.player.name,
  ]);
  const realCandidates = [];
  Object.entries(ALL_REAL_SQUADS).forEach(([clubName, roster]) => {
    if (clubName === state.club.name || state.club.name.includes(clubName)) return;
    const sellerFinance = getClubFinanceTier(clubName, 3);
    const sellerTop = Math.max(...roster.map((r) => r[3]));
    roster.forEach(([name, pos, rawAge, rawOvr, rawPa]) => {
      if (curNames.has(name)) return;
      const live = getLiveWorldPlayer(state, { name, pos, age: rawAge, ovr: rawOvr, pa: rawPa, club: clubName, real: true });
      if (!live || live.retired) return;
      const age = live.age;
      const ovr = live.ovr;
      const pa = live.pa;
      const isSellerStar = rawOvr >= sellerTop - 2;
      if (strategy.id === 'giant') {
        if (isSellerStar && sellerFinance >= 5 && myFinance < 5) return;
        const weakMatch = pos === weakRole;
        if (ovr >= state.club.strength - 4 && ovr <= Math.min(89, state.club.strength + 4) && age >= 20 && age <= 29) {
          realCandidates.push({ name, pos, age, ovr, pa, fromClub: clubName, moveTag: weakMatch ? '补强短板' : '强援加盟', isFree: false, isLoanIn: false, weight: weakMatch ? 3 : 1 });
        }
      } else if (strategy.id === 'seller') {
        if (age <= 23 && ovr <= state.club.strength + 1 && ovr >= state.club.strength - 11 && (pa || ovr) >= 77) {
          realCandidates.push({ name, pos, age, ovr, pa, fromClub: clubName, moveTag: '淘宝潜力', isFree: false, isLoanIn: false, weight: 2 });
        }
      } else if (strategy.id === 'underdog') {
        // 弱队精打细算：免签老将 / 从豪门租借高潜新星 / 务实买低价人
        if (sellerFinance >= 4 && age <= 22 && ovr >= state.club.strength - 5 && ovr <= state.club.strength + 3) {
          realCandidates.push({ name, pos, age, ovr, pa, fromClub: clubName, moveTag: '租借补强', isFree: false, isLoanIn: true, weight: 3 });
        } else if (age >= 29 && age <= 34 && ovr >= state.club.strength - 4 && ovr <= state.club.strength + 3) {
          realCandidates.push({ name, pos, age, ovr, pa, fromClub: clubName, moveTag: '免签老将', isFree: true, isLoanIn: false, weight: 2 });
        } else if (ovr >= state.club.strength - 6 && ovr <= state.club.strength + 1 && age <= 28) {
          realCandidates.push({ name, pos, age, ovr, pa, fromClub: clubName, moveTag: '务实引援', isFree: false, isLoanIn: false, weight: 1 });
        }
      } else {
        if (ovr >= state.club.strength - 6 && ovr <= state.club.strength + 2 && age <= 30) {
          realCandidates.push({ name, pos, age, ovr, pa, fromClub: clubName, moveTag: '加盟', isFree: Math.random() < 0.2, isLoanIn: false, weight: 1 });
        }
      }
    });
  });

  // 按权重挑选（如豪门优先补最弱位置、弱队优先租借/免签）
  for (let i = 0; i < inCount && realCandidates.length > 0; i++) {
    const totalW = realCandidates.reduce((s, c) => s + (c.weight || 1), 0);
    let r = Math.random() * totalW;
    let pickIdx = 0;
    for (let j = 0; j < realCandidates.length; j++) {
      r -= (realCandidates[j].weight || 1);
      if (r <= 0) { pickIdx = j; break; }
    }
    const signing = realCandidates.splice(pickIdx, 1)[0];
    if (curNames.has(signing.name)) continue;
    curNames.add(signing.name);
    const roleLabel = POSITIONS[signing.pos]?.label || signing.pos;
    state.club.bench.unshift({
      id: `sign_${Date.now()}_${randInt(10, 9999)}_${i}`,
      name: signing.name,
      origName: signing.name,
      role: signing.pos,
      label: roleLabel,
      age: signing.age,
      ovr: signing.ovr,
      origOvr: signing.ovr,
      pa: Math.max(signing.ovr, signing.pa || signing.ovr),
      affinity: 62,
      injuryDays: 0,
      isNewSigning: true,
      joinedSeason: state.seasonYear,
      evolved: true,
      isMe: false,
    });
    const fee = (signing.isFree || signing.isLoanIn) ? 0 : calcAiClubFee(signing.ovr, signing.age || 25, signing.pa || signing.ovr, signing.fromClub);
    const rec = { date: state.date, window: windowLabel, dir: 'in', tag: signing.moveTag, name: signing.name, pos: roleLabel, ovr: signing.ovr, pa: signing.pa, otherClub: signing.fromClub, fee };
    state.clubTransfers.unshift(rec);
    recordWorldMove(state, { name: signing.name, fromClub: signing.fromClub, toClub: state.club.name, pos: signing.pos, ovr: signing.ovr, pa: signing.pa, age: signing.age, tag: signing.moveTag, fee });
    events.push(rec);
    addLog(state, `🔄 【${windowLabel}${signing.moveTag}】本队签下 ${signing.name}(${signing.ovr}·${roleLabel})，自${signing.fromClub}${signing.isLoanIn ? '租借加盟' : signing.isFree ? '免签加盟' : `加盟（${formatMoney(fee)}）`}！`);
  }

  if (isSummer) runWorldBackgroundTransfers(state);
  state.clubTransfers = state.clubTransfers.slice(0, 24);
  return events;
}

// 刷新俱乐部阵容里主角的 OVR 与首发位置（并同步补全替补席 & 校正旧存档真实球员 FM 能力值！）
export function refreshSquadRole(state) {
  // 旧存档清洗：若曾被旧版误发了不符合主/副位置的技能（如前锋学了神级两连扑！），自动移除并全额退还技能点！
  if (state.player?.skills) {
    let refund = 0;
    const removedNames = [];
    Object.entries({ ...state.player.skills }).forEach(([sid, lv]) => {
      if (!lv) return;
      const sk = MATCH_SKILLS.find((x) => x.id === sid);
      if (sk && !isSkillAllowedForPos(sk, state.player.position, state.player.secondaryPositions || [])) {
        refund += (sk.cost || 1) + Math.max(0, lv - 1);
        removedNames.push(sk.name);
        delete state.player.skills[sid];
      }
    });
    if (refund > 0) {
      state.player.skillPts = (state.player.skillPts || 0) + refund;
      addLog(state, `🔄 已为你清理不适合【${state.player.position}】的旧技能（${removedNames.join('、')}），全额退还技能点 +${refund}！`);
    }
  }
  if (state.pendingTransfer === undefined) state.pendingTransfer = null;
  if (!state.clubTransfers) state.clubTransfers = [];
  if (!state.worldRosterMoves) state.worldRosterMoves = {};
  if (!state.friendships) state.friendships = {};
  ensureClubLeadership(state);
  ensureFamilyState(state);
  ensureEraRival(state);
  if (state.club && !state.club.country) {
    state.club.country = inferClubCountry(state.club, state.nat);
  }
  if (!state.agentId) state.agentId = 'honest';
  if (state.empire?.ownedClub?.crest) {
    setCustomClubVisual(state.empire.ownedClub.name, state.empire.ownedClub.crest);
  }

  // 旧存档迁移：修正此前误写入 skillPoints 的技能点至标准字段 skillPts
  if (state.player?.skillPoints > 0) {
    state.player.skillPts = (state.player.skillPts || 0) + state.player.skillPoints;
    delete state.player.skillPoints;
  }

  // 旧存档兼容修复：补齐门将专属五维属性（门将按现有敏捷/预判/冷静/决断/长传无损继承，杜绝总评骤降！）
  if (state.player?.stats) {
    if (!state.player.caps) state.player.caps = {};
    const st = state.player.stats;
    const isGkPos = state.player.position === 'GK';
    const gkSeeds = {
      gkDiving: Math.round(((st.agility || 60) + (st.anticipation || 60)) / 2),
      gkReflexes: Math.round(((st.agility || 60) * 0.6 + (st.anticipation || 60) * 0.4)),
      gkHandling: Math.round(((st.composure || 60) + (st.decisions || 60)) / 2),
      gkPositioning: Math.round(((st.anticipation || 60) + (st.decisions || 60)) / 2),
      gkKicking: Math.round(((st.longPass || 60) + (st.strength || 60)) / 2),
    };
    const gkAvgCap = isGkPos
      ? Math.max(75, Math.round(((state.player.caps.anticipation || 80) + (state.player.caps.agility || 80) + (state.player.caps.composure || 80)) / 3))
      : 52;
    let addedGk = false;
    Object.entries(gkSeeds).forEach(([k, seed]) => {
      if (st[k] === undefined) {
        st[k] = isGkPos ? clamp(seed, 35, 99) : 24;
        addedGk = true;
      }
      if (state.player.caps[k] === undefined) {
        state.player.caps[k] = isGkPos ? clamp(Math.max(st[k] + 8, gkAvgCap), 45, 99) : clamp(st[k] + 22, 42, 60);
      }
    });
    const validCatIds = STAT_CATEGORIES.map((c) => c.id);
    if (isGkPos && (addedGk || !state._gkFormulaV2Migrated || !validCatIds.includes(state.selectedStatCat))) {
      state.selectedStatCat = 'goalkeeping';
    }
    if (isGkPos) {
      state._gkFormulaV2Migrated = true;
      if (!state.player.gkStyle || !GK_PLAYSTYLES[state.player.gkStyle]) state.player.gkStyle = 'shot_stopper';
      // 实况比例现代门将迁移（V4）：补齐新增「弹跳」属性并放开当前风格全部潜力上限，确保老档不再死卡 86！
      const gkKeys = ['gkReflexes', 'gkDiving', 'gkHandling', 'gkPositioning', 'gkKicking'];
      const gkAvgVal = Math.round(gkKeys.reduce((s, k) => s + (st[k] || 60), 0) / gkKeys.length);
      const gkCapRef = Math.max(84, Math.round(gkKeys.reduce((s, k) => s + (state.player.caps[k] || 84), 0) / gkKeys.length));
      if (st.jumping === undefined) {
        st.jumping = clamp(Math.max(Math.round(((st.strength || 60) + (st.agility || 60)) / 2), gkAvgVal - 4), 40, 99);
      }
      if (state.player.caps.jumping === undefined) {
        state.player.caps.jumping = clamp(Math.max(st.jumping + 8, gkCapRef), 45, 99);
      }
      if (!state._gkFormulaV3Migrated || !state._gkFormulaV4Migrated) {
        const capFloor = Math.max(gkCapRef, Math.max(...gkKeys.map((k) => state.player.caps[k] || 84)));
        Object.keys(getGkStyleConfig(state.player).weights).forEach((k) => {
          state.player.caps[k] = clamp(Math.max(state.player.caps[k] || 78, (st[k] || 50) + 8, capFloor - 2), 45, 99);
        });
        state._gkFormulaV3Migrated = true;
        state._gkFormulaV4Migrated = true;
      }
    } else if (st.jumping === undefined) {
      st.jumping = clamp(Math.round(((st.strength || 60) + (st.agility || 60)) / 2), 38, 95);
      if (state.player.caps.jumping === undefined) {
        state.player.caps.jumping = clamp(Math.max(st.jumping + 8, state.player.caps.heading || 80), 45, 99);
      }
    }
  }

  // 旧存档修复：1) 双向重校历史失真转会费（过虚高下调 + 过低估上调至真实 Transfermarkt 量级，如努诺门德斯 2200万 → 约 8400万！）；2) 同步写入全球转会账本！
  (state.clubTransfers || []).forEach((t) => {
    if (!t?.name) return;
    if (t.pos === 'CB') {
      const fixedPos = resolveRealPlayerPos(t.name, t.pos);
      if (fixedPos !== 'CB') t.pos = fixedPos;
    }
    if (t.fee > 0) {
      const wm = state.worldRosterMoves[t.name];
      const seller = t.dir === 'out' ? state.club.name : (t.otherClub || wm?.fromClub || '');
      const saneFee = calcAiClubFee(t.ovr || 74, wm?.age || 24, t.pa || wm?.pa || t.ovr || 74, seller);
      const maxAllowed = t.tag === '天价套现' ? Math.round(saneFee * 1.65) : Math.round(saneFee * 1.45);
      const minAllowed = Math.round(saneFee * 0.65);
      if (t.fee > maxAllowed || t.fee < minAllowed) {
        t.fee = t.tag === '天价套现' ? Math.round(saneFee * 1.25) : saneFee;
      }
      if (wm && (wm.fee > maxAllowed || wm.fee < minAllowed)) {
        wm.fee = t.fee;
      }
    }
    if (!state.worldRosterMoves[t.name] && t.otherClub) {
      const roleCode = Object.keys(POSITIONS).find((k) => k === t.pos || POSITIONS[k].label === t.pos || POSITIONS[k].short === t.pos) || 'CM';
      state.worldRosterMoves[t.name] = {
        name: t.name,
        fromClub: t.dir === 'out' ? state.club.name : t.otherClub,
        club: t.dir === 'out' ? t.otherClub : state.club.name,
        pos: roleCode,
        ovr: t.ovr || 74,
        pa: t.pa || Math.max(t.ovr || 74, (t.ovr || 74) + 2),
        age: t.tag === '青训提拔' ? 17 : 24,
        tag: t.tag || (t.dir === 'out' ? '离队' : '加盟'),
        fee: t.fee || 0,
        date: t.date || state.date,
      };
    }
  });

  // 备份当前所有队友的友情值，保证以后无论谁转会去哪重逢都不掉线！
  [...(state.club?.squad || []), ...(state.club?.bench || [])].forEach((tm) => {
    if (tm && !tm.isMe && tm.name) {
      const baseN = tm.origName || tm.name;
      if (state.friendships[baseN] === undefined || (tm.affinity !== undefined && tm.affinity !== 58 && tm.affinity !== 62)) {
        state.friendships[baseN] = tm.affinity ?? state.friendships[baseN] ?? 58;
      } else if (state.friendships[baseN] !== undefined) {
        tm.affinity = state.friendships[baseN];
      }
    }
  });
  // 旧存档迁移：若存在未踢的「超级大世俱杯8强」且没有 cwcCampaign，升级为完整 3 场小组赛！
  const legacyCwcIdx = (state.fixtures || []).findIndex((f) => !f.played && f.cupGroup === 'mega_cwc' && f.cupStage === 'qf' && String(f.id || '').includes('_mega_cwc_qf'));
  if (legacyCwcIdx >= 0 && !state.cwcCampaign) {
    const leg = state.fixtures[legacyCwcIdx];
    const yrMatch = String(leg.date || '').match(/^(\d{4})-/);
    const ty = yrMatch ? Number(yrMatch[1]) : (state.seasonYear + 1);
    if (leg.date >= state.date) {
      state.fixtures.splice(legacyCwcIdx, 1);
      state.fixtures.push(...buildMegaCwcGroupFixtures(ty, state.club.name));
      state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
      state.cwcCampaign = { year: ty, group: pick(['A组', 'B组', 'C组', 'D组', 'E组', 'F组', 'G组', 'H组']), phase: 'group', played: 0, won: 0, draw: 0, loss: 0, pts: 0, gf: 0, ga: 0, gd: 0, beatenOpps: [] };
    }
  }
  if (state.nat) {
    // 旧存档补算：若已经率国家队夺得世界杯/亚洲杯/欧洲杯/美洲杯，却因旧版 -2 bug 排名仍卡在低位，自动补发应得排位！
    const natName = state.nat.name;
    const wonWc = (state.honors || []).some((h) => h.club === natName && /世界杯冠军/.test(h.title || ''));
    const wonCont = (state.honors || []).some((h) => h.club === natName && /(亚洲杯|欧洲杯|美洲杯)冠军/.test(h.title || ''));
    if (wonWc && state.nat.fifaRank > 10) {
      state.nat.fifaRank = 8;
      state.nat.investOvrBonus = Math.max(state.nat.investOvrBonus || 0, 3.0);
      state.nat.interest = 100;
      addLog(state, `👑 已补发【${natName}】世界杯夺冠积分红利：FIFA 排名跃升至第 8 位！`);
    } else if (wonCont && state.nat.label === '亚洲' && state.nat.fifaRank > 30) {
      state.nat.fifaRank = 24;
      state.nat.investOvrBonus = Math.max(state.nat.investOvrBonus || 0, 1.5);
      addLog(state, `🏆 已补发【${natName}】亚洲杯夺冠积分红利：FIFA 排名跃升至第 24 位！`);
    } else if (wonCont && state.nat.fifaRank > 12) {
      state.nat.fifaRank = 10;
    }
    syncNationalTeamMetrics(state);
    syncConfedRank(state.nat);
  }
  const fullKey = Object.keys(ALL_REAL_SQUADS).find((k) => state.club.name === k || (state.club.name.includes(k) && !/(U15|U17|U19|B队|二队)/.test(state.club.name)));
  if (fullKey && (!state.club.bench || state.club.bench.length < 5)) {
    const built = buildSquad(state.club.name, state.club.strength, state.club.formation, state.player.position, state.player.name, calcOvr(state.player));
    const keepBench = Array.isArray(state.club.bench) ? [...state.club.bench] : [];
    const keepNames = new Set(keepBench.map((p) => p.name));
    state.club.squad = built.squad;
    state.club.bench = [...keepBench, ...built.bench.filter((p) => !keepNames.has(p.name))];
    // 不提前 return：继续往下执行 clubTransfers 双向对账、ID 补全与防分身排兵！
  }
  if (!state.club.bench || !state.club.bench.length) {
    const built = buildSquad(state.club.name, state.club.strength, state.club.formation, state.player.position, state.player.name, calcOvr(state.player));
    state.club.bench = built.bench;
  }
  // 双向同步 clubTransfers 与当前更衣室阵容：
  // 1) 以每位球员最新一条转会记录为准：最新为「加盟(in)」的必须在队里（缺则补回置顶标新援！）；最新为「离队/租借(out)」的必须不在替补席！
  const latestByName = new Map();
  (state.clubTransfers || []).forEach((t) => {
    if (!t?.name) return;
    if (!latestByName.has(t.name)) latestByName.set(t.name, t);
  });
  const soldOutNames = new Set();
  latestByName.forEach((t, name) => {
    if (t.dir === 'out') soldOutNames.add(name);
  });
  if (soldOutNames.size) {
    state.club.bench = (state.club.bench || []).filter((p) => p.isMe || !soldOutNames.has(p.name));
  }
  const existingNames = new Set([
    ...(state.club.squad || []).map((p) => p.origName || p.name),
    ...(state.club.bench || []).map((p) => p.name),
    state.player.name,
  ]);
  const seasonStartDate = `${state.seasonYear}-07-01`;
  // 新赛季自动清除往季残留的新援/本季青训标签！
  [...(state.club.squad || []), ...(state.club.bench || [])].forEach((p) => {
    if (!p || p.isMe) return;
    if (p.joinedSeason !== undefined && p.joinedSeason < state.seasonYear) {
      p.isNewSigning = false;
      p.isYouthPromo = false;
      p.isLoanReturn = false;
    } else if (p.joinedSeason === undefined) {
      const rec = latestByName.get(p.origName || p.name);
      if (rec && rec.dir === 'in' && rec.date && rec.date < seasonStartDate) {
        p.isNewSigning = false;
        p.isYouthPromo = false;
        p.isLoanReturn = false;
      }
    }
  });
  latestByName.forEach((t, name) => {
    if (t.dir === 'in' && !existingNames.has(name)) {
      const roleCode = Object.keys(POSITIONS).find((k) => k === t.pos || POSITIONS[k].label === t.pos || POSITIONS[k].short === t.pos) || 'CM';
      const isYouth = t.tag === '青训提拔';
      const isCurrentSeasonIn = !t.date || t.date >= seasonStartDate;
      state.club.bench.unshift({
        id: `sign_sync_${t.date || 'x'}_${name}`,
        name,
        origName: name,
        role: roleCode,
        label: POSITIONS[roleCode]?.label || t.pos || '中场',
        age: isYouth ? 17 : 25,
        ovr: t.ovr || (isYouth ? 66 : 78),
        origOvr: t.ovr || (isYouth ? 66 : 78),
        pa: Math.max(t.ovr || 66, t.pa || (t.ovr || 78) + (isYouth ? 16 : 2)),
        affinity: isYouth ? 68 : 62,
        injuryDays: 0,
        isYouthPromo: isYouth && isCurrentSeasonIn,
        isNewSigning: !isYouth && isCurrentSeasonIn,
        joinedSeason: isCurrentSeasonIn ? state.seasonYear : (state.seasonYear - 1),
        evolved: true,
        isMe: false,
      });
      existingNames.add(name);
    }
  });
  // 兼容旧存档：自动回溯此前已被外租但漏记入 loanedOut 的青年球员（逾期者立即练级归队！）
  if (!Array.isArray(state.club.loanedOut)) state.club.loanedOut = [];
  const loanedNames = new Set(state.club.loanedOut.map((x) => x.name));
  const inferReturnSeason = (dateStr) => {
    const yr = Number(String(dateStr || '').slice(0, 4)) || state.seasonYear;
    const mo = Number(String(dateStr || '').slice(5, 7)) || 8;
    return mo >= 8 ? yr + 1 : yr;
  };
  latestByName.forEach((t, name) => {
    if (t.dir === 'out' && /租借/.test(t.tag || '') && !existingNames.has(name) && !loanedNames.has(name)) {
      const wm = state.worldRosterMoves?.[name];
      const roleCode = wm?.pos || Object.keys(POSITIONS).find((k) => k === t.pos || POSITIONS[k].label === t.pos || POSITIONS[k].short === t.pos) || 'CM';
      state.club.loanedOut.push({
        id: `loan_bf_${name}`,
        name,
        role: roleCode,
        label: POSITIONS[roleCode]?.label || t.pos || '中场',
        age: wm?.age || 20,
        ovr: wm?.ovr || t.ovr || 70,
        pa: Math.max(wm?.ovr || t.ovr || 70, wm?.pa || t.pa || (t.ovr || 70) + 5),
        affinity: state.friendships?.[name] ?? 65,
        loanClub: t.otherClub || wm?.club || '外租球队',
        loanDate: t.date || state.date,
        returnSeason: inferReturnSeason(t.date || wm?.date),
      });
      loanedNames.add(name);
    }
  });
  Object.values(state.worldRosterMoves || {}).forEach((mv) => {
    if (!mv?.name || !/租借/.test(mv.tag || '')) return;
    if (mv.fromClub !== state.club.name || mv.club === state.club.name) return;
    if (latestByName.get(mv.name)?.dir === 'in') return;
    if (existingNames.has(mv.name) || loanedNames.has(mv.name)) return;
    const roleCode = mv.pos && POSITIONS[mv.pos] ? mv.pos : 'CM';
    state.club.loanedOut.push({
      id: `loan_wm_${mv.name}`,
      name: mv.name,
      role: roleCode,
      label: POSITIONS[roleCode]?.label || roleCode,
      age: mv.age || 20,
      ovr: mv.ovr || 70,
      pa: Math.max(mv.ovr || 70, mv.pa || (mv.ovr || 70) + 5),
      affinity: state.friendships?.[mv.name] ?? 65,
      loanClub: mv.club || '外租球队',
      loanDate: mv.date || state.date,
      returnSeason: inferReturnSeason(mv.date),
    });
    loanedNames.add(mv.name);
  });
  if (state.club.loanedOut.some((lp) => (lp.returnSeason || 0) <= state.seasonYear)) {
    resolveReturningLoans(state);
  }
  // 首发 11 人内部重复姓名自愈（根治 ST亚马尔 + RW亚马尔 双分身！优先保留真实自然位置席位）
  const meSlotHeal = (state.club.squad || []).find((p) => p && p.isMe);
  const byStarterKey = new Map();
  (state.club.squad || []).forEach((p, idx) => {
    if (!p || p.isMe) return;
    const key = p.origName || p.name;
    if (!key) return;
    if (!byStarterKey.has(key)) byStarterKey.set(key, []);
    byStarterKey.get(key).push({ p, idx });
  });
  const dupSlotIdxs = new Set();
  byStarterKey.forEach((hits, key) => {
    if (hits.length <= 1) return;
    const meta = findRealPlayerBaseMeta(state.club.name, key);
    const keep = (meta?.role && hits.find((h) => h.p.role === meta.role)) || hits[hits.length - 1];
    hits.forEach((h) => { if (h !== keep) dupSlotIdxs.add(h.idx); });
  });
  if (dupSlotIdxs.size > 0) {
    const usedHeal = new Set([
      state.player?.name,
      ...(state.club.squad || []).flatMap((x, idx) => (x && !dupSlotIdxs.has(idx)) ? [x.name, x.origName] : []),
    ].filter(Boolean));
    state.club.squad = (state.club.squad || []).map((s, idx) => {
      if (!dupSlotIdxs.has(idx)) return s;
      const cands = (state.club.bench || []).filter((b) => b && !b.isMe && !b.isDisplacedStarter && !usedHeal.has(b.origName || b.name));
      const same = cands.filter((b) => b.role === s.role).sort((a, b) => (b.ovr || 0) - (a.ovr || 0));
      const sub = same[0] || cands.sort((a, b) => (b.ovr || 0) - (a.ovr || 0))[0];
      if (sub) {
        state.club.bench = state.club.bench.filter((b) => b !== sub);
        usedHeal.add(sub.origName || sub.name);
        return { ...s, name: sub.origName || sub.name, origName: sub.origName || sub.name, age: sub.age || 23, ovr: sub.ovr || 70, origOvr: sub.ovr || 70, pa: sub.pa || sub.ovr || 75, affinity: sub.affinity ?? 60, injuryDays: sub.injuryDays || 0, evolved: true, isMe: false };
      }
      const fn = genLocalSquadFillerName(state.club.name, inferClubCountry(state.club, state.nat), usedHeal);
      usedHeal.add(fn);
      const fo = clamp((state.club.strength || 70) + randInt(-6, 1), 50, 82);
      return { ...s, name: fn, origName: fn, age: randInt(17, 21), ovr: fo, origOvr: fo, pa: Math.min(90, fo + randInt(7, 15)), affinity: 58, injuryDays: 0, evolved: true, isMe: false };
    });
    addLog(state, `🧹 已修复阵型重复分身：移除多余的同名首发席位，保留真实位置首发！`);
  }
  // 若主角槽位的 origName 与其他非主角首发撞名（如 RW 主角仍背着 origName=亚马尔，而 ST/CM 已有亚马尔），立刻清洗避免切位置再变出两个亚马尔
  if (meSlotHeal && meSlotHeal.origName && (state.club.squad || []).some((p) => p && !p.isMe && (p.origName || p.name) === meSlotHeal.origName)) {
    scrubDisplacedOrigName(state, meSlotHeal.origName);
  }
  const seenTm = new Set();
  (state.club.squad || []).forEach((p, idx) => {
    if (!p.id) p.id = `sq_${idx}_${p.name}`;
    if (p.injuryDays === undefined) p.injuryDays = 0;
    // 主角占据首发槽位时，p.origName 是被挤到替补席的原主力（如多纳鲁马），绝不能当重复项删掉！
    seenTm.add(p.isMe ? p.name : (p.origName || p.name));
  });
  state.club.bench = (state.club.bench || []).filter((p, idx) => {
    if (!p.id) p.id = `bn_fix_${idx}_${p.name}`;
    if (p.injuryDays === undefined) p.injuryDays = 0;
    const baseKey = p.origName || p.name;
    if (p.isMe || seenTm.has(baseKey)) return false;
    seenTm.add(baseKey);
    return true;
  });
  syncDisplacedStarterToBench(state.club, state.player.name, state.clubTransfers);

  state.club.squad.forEach((p) => {
    if (p.isMe) return;
    p.age = getCanonicalRealAge(p.origName || p.name, p.age || 25, state.seasonYear);
    if (!p.evolved && REAL_PLAYER_RATINGS[p.name]) {
      p.ovr = REAL_PLAYER_RATINGS[p.name].ovr;
      p.pa = REAL_PLAYER_RATINGS[p.name].pa;
    }
  });
  (state.club.bench || []).forEach((p) => {
    if (!p || p.isMe) return;
    p.age = getCanonicalRealAge(p.origName || p.name, p.age || 25, state.seasonYear);
  });
  // 同步校正旧存档里欧冠豪门误标 tier=3 踢欧联的问题、对手真实 FM 实力、以及清除旧的预填欧联赛程！
  const isYouthNow = ['U15', 'U17', 'U19'].includes(state.club.squadLevel);
  if (!isYouthNow && state.club.squadLevel === '一线队') {
    if (ELITE_UCL_RE.test(state.club.name)) state.club.tier = 4;
    if (!state.club.evolved) {
      state.club.strength = getRealClubStrength(state.club.name, state.club.strength);
    }
  }
  (state.fixtures || []).forEach((f) => {
    if (!f.played && !f.isNationalMatch && !isYouthNow) {
      f.oppStrength = getRealClubStrength(f.oppName, f.oppStrength);
      if (state.club.tier >= 4 && f.type.includes('欧联杯')) {
        f.type = f.type.replace('欧联杯', '欧冠');
      }
    }
  });
  // 旧存档兼容修复：以 isPlayingForOwnedClub 为唯一真理源（绝不再被残留的 club.isOwnedByMe 误导为仍在巴萨！）
  const allOwnedRefs = [...(state.empire?.ownedClubs || []), state.empire?.ownedClub].filter(Boolean);
  const playingOwnHome = allOwnedRefs.find((oc) => isPlayingForOwnedClub(state, oc));
  if (playingOwnHome) {
    syncOwnedHomeClubRoster(state, playingOwnHome);
    syncOwnedHomeClubRecords(state, playingOwnHome);
  }
  if (playingOwnHome) {
    state.club.isOwnedByMe = true;
    state.club.releaseClause = 0;
  } else {
    state.club.isOwnedByMe = false;
    const realisticFloor = calcRealisticReleaseClause(state);
    if (!state.club.releaseClause || state.club.releaseClause < realisticFloor * 0.65) {
      state.club.releaseClause = realisticFloor;
    }
  }
  detachPlayerFromOtherOwnedClubs(state);
  pruneUnqualifiedCupFixtures(state);

  // 老存档清理：尊重真实常青树退役年龄（如 C罗 41~42 / 三浦知良 58 / 常青门神 43~44），仅清理确实超过自身退役上限的滞留老将！
  const isOverAgeZombie = (pl) => {
    if (!pl || pl.isMe || pl.name === state.player.name) return false;
    const isGkZ = String(pl.role || pl.pos || '').toUpperCase() === 'GK';
    const retireLimit = Math.max(
      isGkZ ? 42 : 41,
      getWorldRetireAge({ name: pl.origName || pl.name, pos: pl.role || pl.pos, nat: pl.nat, ovr: pl.ovr, pa: pl.pa }) + 1
    );
    return Number(pl.age || 0) >= retireLimit;
  };
  const retiredLegacy = [];
  state.club.bench = (state.club.bench || []).filter((b) => {
    if (isOverAgeZombie(b)) { retiredLegacy.push(`${b.name}(${b.age}岁)`); return false; }
    return true;
  });
  if ((state.club.squad || []).some(isOverAgeZombie)) {
    const usedLeg = new Set([
      state.player?.name,
      ...(state.club.squad || []).filter((x) => x && !isOverAgeZombie(x)).flatMap((x) => [x.name, x.origName]),
    ].filter(Boolean));
    state.club.squad = (state.club.squad || []).map((s) => {
      if (!isOverAgeZombie(s)) return s;
      retiredLegacy.push(`${s.origName || s.name}(${s.age}岁)`);
      const cands = (state.club.bench || []).filter((b) => b && !b.isMe && !b.isDisplacedStarter && !usedLeg.has(b.origName || b.name));
      const same = cands.filter((b) => b.role === s.role).sort((a, b) => (b.ovr || 0) - (a.ovr || 0));
      const sub = same[0] || cands.sort((a, b) => (b.ovr || 0) - (a.ovr || 0))[0];
      if (sub) {
        state.club.bench = state.club.bench.filter((b) => b !== sub);
        usedLeg.add(sub.origName || sub.name);
        return { ...s, name: sub.name, origName: sub.origName || sub.name, age: sub.age || 23, ovr: sub.ovr || 70, origOvr: sub.ovr || 70, pa: sub.pa || sub.ovr || 76, affinity: sub.affinity ?? 60, injuryDays: 0, evolved: true, isMe: false };
      }
      const fn = genLocalSquadFillerName(state.club.name, inferClubCountry(state.club, state.nat), usedLeg);
      usedLeg.add(fn);
      const fo = clamp((state.club.strength || 70) + randInt(-6, 1), 50, 82);
      return { ...s, name: fn, origName: fn, age: randInt(17, 21), ovr: fo, origOvr: fo, pa: Math.min(90, fo + randInt(7, 15)), affinity: 58, injuryDays: 0, evolved: true, isMe: false };
    });
  }
  if (retiredLegacy.length) {
    addLog(state, `👋 【老将挂靴】以下超龄老将已正式退役离队：${[...new Set(retiredLegacy)].slice(0, 4).join('、')}。`);
  }

  // 旧存档兼容修复：若存在跳过预选赛和小组赛直接塞进来的「世界杯/欧洲杯/亚洲杯/美洲杯半决赛」，自动替换为真实 3 场小组赛！
  const legacyIntlIdx = (state.fixtures || []).findIndex((f) => !f.played && f.cupGroup === 'intl' && f.cupStage === 'semi' && !state.natCampaign);
  if (legacyIntlIdx >= 0) {
    const legFix = state.fixtures[legacyIntlIdx];
    const intlName = legFix.cupLabel || '世界杯';
    const tourYear = Number((legFix.date || '').slice(0, 4)) || (state.seasonYear + 1);
    state.fixtures.splice(legacyIntlIdx, 1);
    state.natCampaign = {
      year: tourYear, intlName, phase: 'group',
      qualPts: 7, qualPlayed: 4, qualNeeded: 4, qualWon: 2, qualDraw: 1, qualLoss: 1,
      groupPts: 0, groupPlayed: 0, groupGd: 0, groupWon: 0, groupDraw: 0, groupLoss: 0,
      qualified: true, beatenOpps: [],
    };
    const baseDt = `${tourYear}-06-14` > state.date ? `${tourYear}-06-14` : addDays(state.date, 3);
    scheduleIntlGroupStage(state, intlName, tourYear, baseDt);
    addLog(state, `📅 赛制已升级：将原直通${intlName}半决赛替换为真实 3 场小组赛 → 淘汰赛逐级晋级！`);
  }

  // 旧存档兼容修复：清除曾因非奥运年/非亚运年误塞进错误日期的未踢赛程（如 2033-10-24 多哈奥运男足！）
  const beforeLen = (state.fixtures || []).length;
  state.fixtures = (state.fixtures || []).filter((f) => {
    if (!f || f.played) return true;
    const yr = Number(String(f.date || '').slice(0, 4));
    const mo = String(f.date || '').slice(5, 7);
    if (f.isOlympic && !f.isAsianGames && (yr % 4 !== 0 || (mo !== '07' && mo !== '08'))) return false;
    if (f.isAsianGames && (yr % 4 !== 2 || (mo !== '09' && mo !== '10'))) return false;
    return true;
  });
  if (state.fixtures.length !== beforeLen) {
    if (state.activeNatCamp && (state.activeNatCamp.isOlympic || state.activeNatCamp.isAsianGames)) {
      const stillHas = state.fixtures.some((f) => !f.played && f.isNationalMatch && getNatCampKeyForFixture(f) === state.activeNatCamp.campKey);
      if (!stillHas) state.activeNatCamp = null;
    }
    if (state.olympicCampaign && !state.fixtures.some((f) => !f.played && f.isOlympic)) {
      state.olympicCampaign = null;
    }
    if (state.lastOlympicJoinedYear && state.lastOlympicJoinedYear % 4 !== 0) state.lastOlympicJoinedYear = null;
    addLog(state, `🧹 已修复错位赛程：移除了 ${beforeLen - state.fixtures.length} 场年份/月份不符的旧奥运或亚运比赛（奥运严格限 4 年一次 7–8 月，亚运严格限 4 年一次 9 月）。`);
  }

  // 旧存档兼容修复：清除曾因半决赛/1/4决赛误判决赛生成的虚假荣誉（如欧冠半冠军、1/4冠军）并校正错位大赛年份！
  if (Array.isArray(state.honors) && state.honors.length) {
    const hBefore = state.honors.length;
    state.honors = state.honors.filter((h) => !/(半冠军|1\/4冠军|8强冠军|16强冠军|32强冠军|三四名冠军|铜牌战冠军)/.test(String(h?.title || '')));
    const purgedCount = hBefore - state.honors.length;
    let fixedYearCount = 0;
    state.honors.forEach((h) => {
      if (!h || typeof h.year !== 'number') return;
      const t = String(h.title || '');
      if (/世界杯/.test(t) && h.year % 4 === 1) { h.year += 1; fixedYearCount += 1; }
      else if (/(欧洲杯|美洲杯|亚洲杯|奥运男足)/.test(t) && !/U23/.test(t) && h.year % 4 === 3) { h.year += 1; fixedYearCount += 1; }
      else if (/亚运男足/.test(t) && h.year % 4 === 1) { h.year += 1; fixedYearCount += 1; }
      else if (/超级大世俱杯/.test(t) && h.year % 4 === 0) { h.year += 1; fixedYearCount += 1; }
    });
    if (purgedCount > 0 || fixedYearCount > 0) {
      const notes = [];
      if (purgedCount > 0) notes.push(`清理 ${purgedCount} 项旧版误记的半决赛/1/4决赛假冠军`);
      if (fixedYearCount > 0) notes.push(`校正 ${fixedYearCount} 项大赛夺冠年份（如 2029→2030 世界杯）`);
      addLog(state, `🧹 荣誉柜已自动修复：${notes.join('，')}。`);
    }
  }

  // 旧存档兼容修复：若同代宿敌（eraRival）因旧版按主角金手指进球 0.85 倍镜像导致数据虚高破千，自动校正为写实生涯数据！
  if (state.eraRival && typeof state.eraRival.goals === 'number') {
    const seasonsPlayed = Math.max(1, (state.player?.age || 17) - 16);
    const maxSaneGoals = Math.max(70, seasonsPlayed * 46);
    if (state.eraRival.goals > maxSaneGoals) {
      state.eraRival.goals = Math.max(14, Math.min(540, seasonsPlayed * 26));
      state.eraRival.assists = Math.max(6, Math.min(260, seasonsPlayed * 13));
      state.eraRival.age = state.eraRival.age || Math.min(34, state.player?.age || 22);
      addLog(state, `🧹 已校正同代宿敌【${state.eraRival.name}】异常膨胀的旧数据，现已恢复写实动态成长曲线。`);
    }
  }

  // 旧存档兼容修复：清除青年/预备队以及非历史德比弱旅的无效仇敌记录
  if (state.rivals?.clubs && typeof state.rivals.clubs === 'object') {
    let purgedRivals = 0;
    Object.keys(state.rivals.clubs).forEach((opp) => {
      const oppStr = getRealClubStrength(opp, 72);
      if (isYouthOrReserveName(opp) || !canFormRivalry(state, { oppName: opp, oppStrength: oppStr }, oppStr)) {
        if (!isHistoricDerbyName(state.club?.name || '', opp, '')) {
          delete state.rivals.clubs[opp];
          purgedRivals += 1;
        }
      }
    });
    if (state.rivals.nemesis?.clubName && !state.rivals.clubs[state.rivals.nemesis.clubName]) {
      state.rivals.nemesis = null;
    }
    if (purgedRivals > 0) {
      addLog(state, `🧹 已清理 ${purgedRivals} 条青年队/非德比弱旅的无效仇敌记录。`);
    }
  }

  // 旧存档兼容修复：修复曾因世预赛错用全球池而混入的跨大洲对手（如法国/巴西跑来踢亚洲18强赛！）
  let fixedQualCount = 0;
  const usedQualOpps = new Set();
  (state.fixtures || []).forEach((f) => {
    if (!f || f.played || !f.isNationalMatch) return;
    const t = f.type || '';
    const needPool = /(亚洲18强赛|18强赛|亚洲杯预选|U17亚青赛)/.test(t)
      ? '亚洲杯'
      : /(欧洲区世预赛|欧国联|欧洲杯预选|U17欧青赛)/.test(t)
        ? '欧洲杯'
        : /(南美区世预赛|南美世预赛|美洲杯预选)/.test(t)
          ? '美洲杯'
          : null;
    if (!needPool) return;
    const validPool = getIntlPoolExcluding(needPool, state.nat);
    const isValid = validPool.some((o) => o.name === f.oppName);
    if (!isValid && validPool.length) {
      const avail = validPool.filter((o) => !usedQualOpps.has(o.name));
      const rep = pick(avail.length ? avail : validPool);
      f.oppName = rep.name;
      f.oppShort = rep.short;
      f.oppStrength = Math.max(48, rep.strength - (f.isYouthNatMatch ? 14 : 0));
      usedQualOpps.add(rep.name);
      fixedQualCount += 1;
    } else {
      usedQualOpps.add(f.oppName);
    }
  });
  if (fixedQualCount > 0) {
    addLog(state, `🧹 已修复 ${fixedQualCount} 场跨大洲错配的国家队预选赛对手，已全部替换为本大洲真实对手！`);
  }
  // 旧存档简称修正：将“真蓝 / 真蓝U23”及各类生硬两字截断（如 那不/拉齐/紫百/博洛/利物/切尔/摩纳）按俱乐部全名精确还原，保留海鸥/皇社/塞维等真实外号！
  const CLUB_SHORT_FIX_BY_NAME = {
    亚特兰大: '亚特兰大', 亚特兰大U23: '亚特兰大U23',
    那不勒斯: '那不勒斯', 拉齐奥: '拉齐奥', 佛罗伦萨: '佛罗伦萨', 博洛尼亚: '博洛尼亚',
    乌迪内斯: '乌迪内斯', 热那亚: '热那亚', 维罗纳: '维罗纳', 恩波利: '恩波利',
    卡利亚里: '卡利亚里', 帕尔马: '帕尔马', 威尼斯: '威尼斯',
    利物浦: '利物浦', 切尔西: '切尔西', 埃弗顿: '埃弗顿', 富勒姆: '富勒姆', 水晶宫: '水晶宫', 伊普斯维奇: '伊普斯维奇',
    莱比锡红牛: '莱比锡', 斯图加特: '斯图加特', 法兰克福: '法兰克福', 弗赖堡: '弗赖堡', 云达不来梅: '不来梅',
    不来梅: '不来梅', 沙尔克04: '沙尔克', 美因茨: '美因茨', 奥格斯堡: '奥格斯堡', 柏林联合: '柏林联', 海登海姆: '海登海姆', 圣保利: '圣保利',
    摩纳哥: '摩纳哥', 图卢兹: '图卢兹', 斯特拉斯堡: '斯特拉斯堡', 布雷斯特: '布雷斯特', 蒙彼利埃: '蒙彼利埃', 欧塞尔: '欧塞尔', 圣埃蒂安: '圣埃蒂安', 勒阿弗尔: '勒阿弗尔',
    皇家贝蒂斯: '贝蒂斯', 塞尔塔: '塞尔塔', 赫塔菲: '赫塔菲', 奥萨苏纳: '奥萨苏纳', 马洛卡: '马洛卡', 赫罗纳: '赫罗纳', 巴列卡诺: '巴列卡诺',
    阿拉维斯: '阿拉维斯', 拉斯帕尔马斯: '拉斯帕尔马斯', 莱加内斯: '莱加内斯', 巴拉多利德: '巴拉多利德', 波尔图: '波尔图',
    阿贾克斯: '阿贾克斯', 费耶诺德: '费耶诺德', 特温特: '特温特', 乌得勒支: '乌得勒支', 海伦芬: '海伦芬', 斯巴达: '斯巴达', 兹沃勒: '兹沃勒', 格罗宁根: '格罗宁根',
  };
  const fixClubShort = (fullName, curShort) => {
    if (curShort === '真蓝') return '亚特兰大';
    if (curShort === '真蓝U23') return '亚特兰大U23';
    const base = String(fullName || '').replace(/U19$/, '').trim();
    return CLUB_SHORT_FIX_BY_NAME[fullName] || CLUB_SHORT_FIX_BY_NAME[base] || curShort;
  };
  if (state.club?.shortName) state.club.shortName = fixClubShort(state.club.name, state.club.shortName);
  (state.fixtures || []).forEach((f) => {
    if (f?.oppShort) f.oppShort = fixClubShort(f.oppName, f.oppShort);
    if (f?.tempClubShort) f.tempClubShort = fixClubShort(f.tempClubName, f.tempClubShort);
  });
  (state.standings || []).forEach((r) => {
    if (r?.short) r.short = fixClubShort(r.name, r.short);
  });
  (state.ownedClubs || []).forEach((oc) => {
    if (oc?.shortName) oc.shortName = fixClubShort(oc.name, oc.shortName);
  });
  // 旧存档修复：欧洲球队在年度版洲际杯(老世俱杯)绝不会再遇到另一支欧洲豪门（如巴黎 vs 皇马）
  const myClubRegionForIc = getClubRegionByCountry(inferClubCountry(state.club, state.nat));
  if (myClubRegionForIc === '欧洲') {
    const nonEuroIcFix = [
      { name: '弗拉门戈', short: '弗拉门戈', strength: 80 },
      { name: '帕尔梅拉斯', short: '帕尔梅拉斯', strength: 79 },
      { name: '博塔弗戈', short: '博塔弗戈', strength: 79 },
      { name: '河床', short: '河床', strength: 78 },
      { name: '利雅得新月', short: '利雅得新月', strength: 81 },
      { name: '蒙特雷', short: '蒙特雷', strength: 75 },
      { name: '阿尔阿赫利', short: '阿尔阿赫利', strength: 75 },
    ];
    (state.fixtures || []).forEach((f) => {
      if (!f || f.played) return;
      const isIc = f.cupGroup === 'ic' || /世俱杯\(洲际\)/.test(String(f.type || ''));
      if (!isIc) return;
      const oppReg = getClubRegionByCountry(inferClubCountry({ name: f.oppName }, state.nat));
      if (oppReg === '欧洲') {
        const rep = pick(nonEuroIcFix.filter((o) => o.name !== state.club.name));
        f.oppName = rep.name;
        f.oppShort = rep.short;
        f.oppStrength = getRealClubStrength(rep.name, rep.strength);
        addLog(state, `🧹 已修复洲际杯(老世俱杯)赛制错配：欧洲球队不会互碰，已将对手替换为【${rep.name}】！`);
      }
    });
  }
  checkLeagueTitleClinched(state);

  // 旧存档兼容修复：若年满 18 岁且已有国家队出场记录却未标 capTied，按 FIFA 规则补锁唯一代表权！
  if (!state.player.capTied && state.player.age >= 18 && (state.nat?.caps || 0) >= 1) {
    state.player.capTied = true;
    addLog(state, `🔒 按 FIFA 规则补全锁定：你已代表【${state.nat.name}】出场 ${state.nat.caps} 次，终身锁定唯一代表国家队。`);
  }

  if (!Array.isArray(state.player.secondaryPositions)) state.player.secondaryPositions = [];
  // 旧存档兼容修复：清理曾因换位置导致“一个人克隆成多个首发”的残影（如前锋线同时出现 3 个主角！）并保留已有替补席演化与新援！
  const meHits = (state.club.squad || []).filter((p) => {
    const raw = String(p.name || '').replace(/^客串·/, '').replace(/^★\s*/, '');
    return raw === state.player.name || (p.origName === state.player.name && !p.isMe);
  });
  if (meHits.length > 1 || (state.club.squad || []).some((p) => p.origName === state.player.name && !p.isMe)) {
    const oldBench = Array.isArray(state.club.bench) ? [...state.club.bench] : [];
    const rebuilt = buildSquad(state.club.name, state.club.strength, state.club.formation, state.player.position, state.player.name, calcOvr(state.player));
    state.club.squad = rebuilt.squad;
    const squadBase = new Set(rebuilt.squad.map((p) => p.origName || p.name));
    squadBase.add(state.player.name);
    const keepBench = oldBench.filter((p) => p && !p.isMe && !squadBase.has(p.origName || p.name));
    const keepNames = new Set(keepBench.map((p) => p.origName || p.name));
    state.club.bench = [...keepBench, ...rebuilt.bench.filter((p) => !keepNames.has(p.origName || p.name) && !squadBase.has(p.origName || p.name))];
    state.club.roleStatus = rebuilt.roleStatus;
    addLog(state, `🧹 已修复阵型残影：移除了重复出现的【${state.player.name}】分身，原主力队友已归位并完整保留替补席！`);
  }

  // 若替补席里已有被挤下去的原主力演化数据，排兵前先回写，防止切位置归位时回退年龄/能力
  const curMeSlot = (state.club.squad || []).find((p) => p && p.isMe && p.origName && p.origName !== state.player.name);
  if (curMeSlot && Array.isArray(state.club.bench)) {
    const dispBench = state.club.bench.find((b) => (b.origName || b.name) === curMeSlot.origName);
    if (dispBench) {
      curMeSlot.origOvr = dispBench.ovr ?? curMeSlot.origOvr;
      curMeSlot.origPa = dispBench.pa ?? curMeSlot.origPa;
      curMeSlot.origAge = dispBench.age ?? curMeSlot.origAge;
      curMeSlot.origAffinity = dispBench.affinity ?? curMeSlot.origAffinity;
    } else if (curMeSlot.origAge === undefined) {
      const m = findRealPlayerBaseMeta(state.club.name, curMeSlot.origName);
      if (m?.age) curMeSlot.origAge = m.age;
      if (m?.pa && curMeSlot.origPa === undefined) curMeSlot.origPa = m.pa;
    }
  }
  const ovr = calcOvr(state.player);
  const fam = state.player.posFamiliarity[state.player.position] ?? 50;
  const res = assignPlayerToSquad(state.club.squad, state.player.position, state.player.name, ovr, fam, state.player.secondaryPositions, state.player.posFamiliarity, state.player);
  state.club.squad = res.squad;
  state.club.roleStatus = res.roleStatus;
  state.club.assignedPos = res.assignedPos || state.player.position;
  state.club.assignedOvr = res.assignedOvr ?? ovr;
  // 同步被挤下首发的原主力到替补席（兼容旧存档即时修复！）
  syncDisplacedStarterToBench(state.club, state.player.name, state.clubTransfers);
  // 弱队/缺编阵容自动签入符合当地风格的随机球员，保底补足 22 人大名单（青年梯队 20 人）
  fillMissingBenchPlayers(state.club, state.player.name);
  // 同步本人槽位的真实年龄与对应位置总评（若客串/副位置首发则显示该位置真实评分，绝不拿门将评分冒充前锋！）
  [...(state.club.squad || []), ...(state.club.bench || [])].forEach((tm) => {
    if (tm && (tm.isMe || tm.name === state.player.name)) {
      tm.age = state.player.age;
      tm.ovr = (tm.role && tm.role !== state.player.position) ? calcOvrAtPosition(state.player, tm.role) : ovr;
    }
  });
  return res;
}

// 增加经验并自动检测升级
export function grantXp(state, amount) {
  const p = state.player;
  const val = Math.round(amount);
  if (val <= 0) return { leveledUp: 0 };
  p.xpPool += val;
  p.xpTotal += val;
  let leveledUp = 0;
  while (p.xpTotal >= p.xpToNext) {
    p.xpTotal -= p.xpToNext;
    p.level += 1;
    p.xpToNext = xpForNextLevel(p.level);
    p.skillPts += 1;
    p.xpPool += 5000;
    leveledUp += 1;
    addLog(state, `升级至 Lv.${p.level}！获得 技能点 +1、升级奖励经验 +5000。`);
  }
  return { leveledUp };
}

// 手动加点升级属性
export function upgradeStat(state, statKey) {
  const info = getStatUpgradeInfo(state.player, statKey);
  if (!info.canAfford) return { ok: false, reason: info.atCap ? '已达潜力上限' : info.blockedByBalance ? '同类守恒限制：请先补强同组最低项' : '经验池不足' };
  state.player.xpPool -= info.cost;
  state.player.stats[statKey] += 1;
  refreshSquadRole(state);
  return { ok: true, newVal: state.player.stats[statKey], newOvr: calcOvr(state.player) };
}

// 解锁或升级比赛技能（严格校验位置匹配 + 6阶阶梯消耗）
export function upgradeSkill(state, skillId) {
  const skill = MATCH_SKILLS.find((s) => s.id === skillId);
  if (!skill) return { ok: false, reason: '技能不存在' };
  if (!isSkillAllowedForPos(skill, state.player.position, state.player.secondaryPositions || [])) {
    return { ok: false, reason: `该技能仅限 ${skill.positions.join('/')} 位置学习！` };
  }
  const curLv = state.player.skills[skillId] || 0;
  if (curLv >= skill.maxLv) return { ok: false, reason: '已达至尊满级 Lv.6' };
  const cost = getSkillUpgradeCost(skill, curLv);
  if (state.player.skillPts < cost) return { ok: false, reason: `技能点不足（需 ${cost} 点）` };
  state.player.skillPts -= cost;
  state.player.skills[skillId] = curLv + 1;
  const tier = SKILL_TIER_BY_LV[curLv + 1] || SKILL_TIER_BY_LV[4];
  addLog(state, `${curLv === 0 ? '领悟新绝技' : '强化绝技'}【${skill.name}】至 ${tier.label} Lv.${curLv + 1}！`);
  return { ok: true, lv: curLv + 1, tierLabel: tier.label };
}

// 溢出技能点兑换（防止后期门将/后卫技能全满后点数堆着浪费！）
export function exchangeSkillPts(state, kind = 'xp') {
  if (!state?.player || (state.player.skillPts || 0) < 1) {
    return { ok: false, reason: '当前没有可兑换的多余技能点' };
  }
  state.player.skillPts -= 1;
  if (kind === 'rep') {
    if (!state.coachProfile) state.coachProfile = { licenseLv: 0, coachingRep: 10, preferredFormation: '4-3-3' };
    state.coachProfile.coachingRep = (state.coachProfile.coachingRep || 10) + 5;
    state.player.fame = (state.player.fame || 0) + 6;
    addLog(state, '♻️ 将 1 点技能点兑换为【执教声望 +5 · 名气 +6】！');
    return { ok: true, kind, label: '执教声望 +5 · 名气 +6' };
  }
  state.player.xpPool = (state.player.xpPool || 0) + 80000;
  addLog(state, '♻️ 将 1 点技能点兑换为【经验池 +80,000】！');
  return { ok: true, kind: 'xp', label: '经验池 +80,000' };
}

// 雇佣/升级私人训练师
export function upgradeTrainer(state, trainerId) {
  const tr = TRAINERS.find((t) => t.id === trainerId);
  if (!tr) return { ok: false, reason: '未找到训练师' };
  const curLv = state.trainers[trainerId] || 0;
  if (curLv >= tr.maxLv) return { ok: false, reason: '已达最高级' };
  const cost = Math.round(tr.baseCost * Math.pow(1.75, curLv));
  if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
  state.player.cash -= cost;
  state.trainers[trainerId] = curLv + 1;
  if (trainerId === 'finishing') {
    const core = (POSITIONS[state.player.position] || POSITIONS.ST).core;
    core.forEach((k) => {
      state.player.caps[k] = clamp(state.player.caps[k] + 1, state.player.stats[k], 99);
    });
  }
  addLog(state, `聘请/升级【${tr.name}】至 Lv.${curLv + 1}（花费 ${formatMoney(cost)}）。`);
  return { ok: true, lv: curLv + 1, cost };
}

// 位置训练（投入经验提升副位置熟练度）
export function investPositionTraining(state, posCode) {
  if (!POSITIONS[posCode]) return { ok: false, reason: '位置无效' };
  const cost = 4000;
  if (state.player.xpPool < cost) return { ok: false, reason: '经验池不足 4k' };
  const cur = state.player.posFamiliarity[posCode] || 0;
  if (cur >= 100) return { ok: false, reason: '熟练度已满' };
  state.player.xpPool -= cost;
  state.player.posFamiliarity[posCode] = clamp(cur + 10, 0, 100);
  state.player.trainingPos = posCode;
  addLog(state, `投入 4k 经验特训【${POSITIONS[posCode].name}】，熟练度升至 ${state.player.posFamiliarity[posCode]}！`);
  refreshSquadRole(state);
  return { ok: true, fam: state.player.posFamiliarity[posCode] };
}

// 设置/移出副位置（最多支持 3 个副位置：副1 / 副2 / 副3，自动联动排兵抢首发！）
export function toggleSecondaryPosition(state, posCode) {
  if (!POSITIONS[posCode]) return { ok: false, reason: '位置无效' };
  if (posCode === state.player.position) return { ok: false, reason: '该位置已是当前主位置' };
  if (!Array.isArray(state.player.secondaryPositions)) state.player.secondaryPositions = [];
  const list = state.player.secondaryPositions;
  const idx = list.indexOf(posCode);
  if (idx >= 0) {
    list.splice(idx, 1);
    refreshSquadRole(state);
    addLog(state, `已移出副位置【${POSITIONS[posCode].name}】。`);
    return { ok: true, added: false, list: [...list] };
  }
  if (list.length >= 3) {
    return { ok: false, reason: '最多只能选择 3 个副位置（副1/副2/副3），请先移出一个' };
  }
  list.push(posCode);
  state.player.posFamiliarity[posCode] = Math.max(state.player.posFamiliarity[posCode] || 0, 35);
  const slotOvr = calcOvrAtPosition(state.player, posCode);
  refreshSquadRole(state);
  addLog(state, `已新增副位置【副${list.length} · ${POSITIONS[posCode].name}】（该位置真实评分 ${slotOvr} · 熟练度 ${state.player.posFamiliarity[posCode]}），按该位置专属属性独立参与竞争！`);
  return { ok: true, added: true, slot: list.length, slotOvr, list: [...list] };
}

// 切换主打位置（原主位置若副位未满可自动保留为副位！）
export function switchMainPosition(state, posCode) {
  if (!POSITIONS[posCode]) return { ok: false };
  const fam = state.player.posFamiliarity[posCode] || 0;
  const isSec = Array.isArray(state.player.secondaryPositions) && state.player.secondaryPositions.includes(posCode);
  if (!isSec && fam < 35) return { ok: false, reason: '需先将该位置设为副位置或熟练度练至 35 以上' };
  const oldMain = state.player.position;
  if (oldMain === posCode) return { ok: false };
  if (!Array.isArray(state.player.secondaryPositions)) state.player.secondaryPositions = [];
  state.player.secondaryPositions = state.player.secondaryPositions.filter((c) => c !== posCode);
  if (state.player.secondaryPositions.length < 3 && !state.player.secondaryPositions.includes(oldMain)) {
    state.player.secondaryPositions.unshift(oldMain);
  }
  state.player.position = posCode;
  state.player.posFamiliarity[posCode] = Math.max(fam, 45);
  if (posCode === 'GK') {
    state.selectedStatCat = 'goalkeeping';
    state._gkFormulaV2Migrated = true;
  }
  refreshSquadRole(state);
  addLog(state, `正式改打主位置【${POSITIONS[posCode].name}】（当前 OVR ${calcOvr(state.player)}）。`);
  return { ok: true };
}

// 获取下一场未踢比赛
export function getNextFixture(state) {
  return state.fixtures.find((f) => !f.played) || null;
}

// 检查并抽取一个生涯随机事件
export function maybeRollCareerEvent(state) {
  if (state.pendingEvent || Math.random() > 0.34) return null;
  const age = state.player.age;
  const pool = CAREER_EVENTS.filter((e) => {
    if (age < e.minAge || age > e.maxAge) return false;
    if (e.once && state.firedOnceEvents.includes(e.id)) return false;
    if (typeof e.condition === 'function' && !e.condition(state)) return false;
    return true;
  });
  if (!pool.length) return null;
  const totalW = pool.reduce((sum, e) => sum + e.weight, 0);
  let r = Math.random() * totalW;
  let chosen = pool[0];
  for (const e of pool) {
    r -= e.weight;
    if (r <= 0) {
      chosen = e;
      break;
    }
  }
  if (chosen.once) state.firedOnceEvents.push(chosen.id);
  state.pendingEvent = {
    id: chosen.id,
    tag: chosen.tag,
    title: chosen.title,
    desc: typeof chosen.desc === 'function' ? chosen.desc(state) : chosen.desc,
    choices: chosen.choices.map((c) => ({ ...c })),
  };
  return state.pendingEvent;
}

// 结算玩家对生涯事件的选择
export function resolveCareerEvent(state, choiceIndex) {
  const ev = state.pendingEvent;
  if (!ev) return null;
  const choice = ev.choices[choiceIndex];
  if (!choice) return null;
  const ef = choice.effect || {};
  const p = state.player;
  const msgs = [];
  let resultText = choice.result || '事情已尘埃落定。';

  if (ef.xp) {
    if (ef.xp > 0) {
      const lv = grantXp(state, ef.xp);
      msgs.push(`经验 +${ef.xp}`);
      if (lv.leveledUp) msgs.push(`升级 +${lv.leveledUp}!`);
    } else {
      p.xpPool = Math.max(0, p.xpPool + ef.xp);
      msgs.push(`经验 ${ef.xp}`);
    }
  }
  if (ef.potential) {
    const core = (POSITIONS[p.position] || POSITIONS.ST).core;
    core.forEach((k) => { p.caps[k] = clamp(p.caps[k] + ef.potential, p.stats[k], 99); });
    msgs.push(`核心潜力 +${ef.potential}`);
  }
  if (ef.skillPts) {
    p.skillPts += ef.skillPts;
    msgs.push(`技能点 +${ef.skillPts}`);
  }
  if (ef.stats) {
    Object.entries(ef.stats).forEach(([k, v]) => {
      if (p.stats[k] !== undefined) {
        p.stats[k] = clamp(p.stats[k] + v, 30, 99);
        if (p.stats[k] > p.caps[k]) p.caps[k] = p.stats[k];
        msgs.push(`${STAT_META[k]?.name || k} ${v > 0 ? '+' : ''}${v}`);
      }
    });
  }
  if (ef.personality) {
    Object.entries(ef.personality).forEach(([k, v]) => {
      state.personality[k] = clamp((state.personality[k] || 50) + v, 10, 100);
    });
  }
  if (ef.morale) {
    p.morale = clamp(p.morale + ef.morale, 20, 100);
    msgs.push(`士气 ${ef.morale > 0 ? '+' : ''}${ef.morale}`);
  }
  if (ef.cash) {
    p.cash = Math.max(0, p.cash + ef.cash);
    msgs.push(`存款 ${ef.cash > 0 ? '+' : '-'}${formatMoney(Math.abs(ef.cash))}`);
  }
  if (ef.gambleCash) {
    const g = ef.gambleCash;
    p.cash = Math.max(0, p.cash - g.cost);
    if (Math.random() < g.winChance) {
      p.cash += g.winReturn;
      resultText = `酒吧开业爆火！排长队打卡，你净赚 ${formatMoney(g.winReturn - g.cost)}！`;
      msgs.push(`盈利 +${formatMoney(g.winReturn - g.cost)}`);
    } else {
      p.cash += g.loseReturn;
      resultText = `经营不善被迫转手，最终亏掉了 ${formatMoney(g.cost - g.loseReturn)}，就当买个教训。`;
      msgs.push(`亏损 -${formatMoney(g.cost - g.loseReturn)}`);
    }
  }
  if (ef.fame) {
    p.fame = Math.max(0, p.fame + ef.fame);
    msgs.push(`名气 ${ef.fame > 0 ? '+' : ''}${ef.fame}`);
  }
  if (ef.followers) {
    p.followers = Math.max(0, p.followers + ef.followers);
    msgs.push(`粉丝 +${ef.followers.toLocaleString('zh-CN')}`);
  }
  if (ef.scoutHeat) {
    p.scoutHeat = clamp(p.scoutHeat + ef.scoutHeat, 0, 100);
    msgs.push(`球探热度 +${ef.scoutHeat}`);
  }
  if (ef.setCaptain) {
    state.club.isCaptain = true;
    addHighlight(state, '袖标', `被任命为${state.club.name}队长！`);
  }
  if (ef.upgradeLicense) {
    if (state.coachProfile.licenseLevel < 4) {
      state.coachProfile.licenseLevel += 1;
      state.coachProfile.coachingRep += 12;
      msgs.push(`教练执照升至【${LICENSE_LEVELS[state.coachProfile.licenseLevel].name}】`);
      addHighlight(state, '执教证', `考取【${LICENSE_LEVELS[state.coachProfile.licenseLevel].name}】！`);
    }
  }
  if (ef.coachBonus) {
    state.coachProfile.coachingRep += ef.coachBonus;
  }
  if (ef.injuryRisk && !state.godMode) {
    const traitMult = p.injuryMult || 1;
    const shield = (1 - (state.trainers.physio || 0) * 0.14 - (p.stats.injuryRes - 45) * 0.008) * traitMult;
    if (Math.random() < ef.injuryRisk * clamp(shield, 0.15, 1.85)) {
      const days = randInt(10, 28);
      p.injuryDays = Math.max(p.injuryDays, days);
      msgs.push(`轻微拉伤（休战 ${days} 天）`);
      resultText += ` 不过运气稍差，出现了肌肉拉伤，需要休养 ${days} 天。`;
    }
  }

  refreshSquadRole(state);
  addLog(state, `【${ev.title}】${msgs.join(' · ') || '完成抉择'}`);
  state.pendingEvent = null;
  return { resultText, msgs, title: ev.title };
}

// 推进指定天数（每日自动训练入池、发周薪、伤病恢复、检查事件）
export function advanceDays(state, days, opts = {}) {
  let xpGained = 0;
  let weeksPaid = 0;
  let leveledUp = 0;
  let executedTransfer = null;
  const windowAlerts = [];

  const mode = state.lifeMode || 'train';
  const modeXpMult = mode === 'hard' ? 1.55 : mode === 'rest' ? 0.5 : mode === 'social' ? 0.55 : mode === 'study' ? 0.85 : 1.0;
  const modeStamDelta = mode === 'hard' ? -2 : mode === 'rest' ? 14 : 8;

  for (let i = 0; i < days; i++) {
    state.date = addDays(state.date, 1);
    const [, mm, dd] = state.date.split('-').map(Number);
    state.selectedMonth = mm;

    // 预签转会合同到达开窗日 → 自动完成注册加盟！
    if (state.pendingTransfer && state.date >= state.pendingTransfer.effectiveDate) {
      executedTransfer = executePendingTransfer(state);
    }

    // 转会窗口节点事件提醒（夏窗 7/1-8/31 · 冬窗 1/1-1/31 · 压哨倒计时 8/29 & 1/29）
    if (mm === 7 && dd === 1) {
      state.transferOffers = (state.transferOffers || []).map((o) => ({ ...o, isPreAgreement: false, effectiveDate: state.date, windowType: 'summer' }));
      maybeGenerateTransferOffers(state, true);
      const moves = runClubWindowTransfers(state, '夏窗');
      windowAlerts.push(`🟢 夏季转会窗正式开启！${moves.length ? `本队完成 ${moves.filter((x) => x.dir === 'in').length} 进 ${moves.filter((x) => x.dir === 'out').length} 出` : '（7月1日—8月31日）'}`);
      addLog(state, '🟢 夏季转会窗正式开启！各路豪门开始联系经纪人递交报价。');
    } else if (mm === 1 && dd === 1) {
      state.transferOffers = (state.transferOffers || []).map((o) => ({ ...o, isPreAgreement: false, effectiveDate: state.date, windowType: 'winter' }));
      maybeGenerateTransferOffers(state, true);
      const moves = runClubWindowTransfers(state, '冬窗');
      windowAlerts.push(`🔵 冬季转会窗正式开启！${moves.length ? `本队完成 ${moves.filter((x) => x.dir === 'in').length} 进 ${moves.filter((x) => x.dir === 'out').length} 出` : '（1月1日—1月31日）'}`);
      addLog(state, '🔵 冬季转会窗正式开启！可进行冬窗转会/租借或免签预合同。');
    } else if ((mm === 8 && dd === 29) || (mm === 1 && dd === 29)) {
      maybeGenerateTransferOffers(state, true);
      const wName = mm === 8 ? '夏窗' : '冬窗';
      windowAlerts.push(`🔥 ${wName}进入最后 3 天压哨关窗倒计时！`);
      addLog(state, `🔥 ${wName}压哨关窗日临近！违约金强挖报价大幅增多。`);
    } else if ((mm === 9 && dd === 1) || (mm === 2 && dd === 1)) {
      const wName = mm === 9 ? '夏窗' : '冬窗';
      const nextWin = getTransferWindowStatus(state.date);
      state.transferOffers = [];
      windowAlerts.push(`🔒 ${wName}正式关闭！下次开窗：${nextWin.nextWindowName}（${nextWin.nextWindowDate}）`);
      addLog(state, `🔒 ${wName}已关闭，即刻转会通道暂停，仅可谈预签意向协议。`);
    }

    const medLv = state.empire?.levels?.med_lab || 0;
    const prLv = state.empire?.levels?.pr_empire || 0;
    if (state.player.injuryDays > 0) {
      const medRec = medLv >= 8 ? 3 : medLv >= 5 ? 2 : medLv >= 2 ? 1 : 0;
      state.player.injuryDays = Math.max(0, state.player.injuryDays - ((mode === 'rest' ? 2 : 1) + medRec));
    }

    // 队友每日伤病恢复
    [...(state.club?.squad || []), ...(state.club?.bench || [])].forEach((tm) => {
      if (!tm.isMe && tm.injuryDays > 0) {
        tm.injuryDays = Math.max(0, tm.injuryDays - 1);
      }
    });

    // 每日推进后检测满 10 个月（300 天）预产期伴侣平安分娩
    checkDuePregnancies(state);

    const dailyXp = Math.round(calcDailyTrainXp(state) * modeXpMult);
    xpGained += dailyXp;
    const lv = grantXp(state, dailyXp);
    leveledUp += lv.leveledUp;

    const medStam = Math.floor(medLv * 0.8);
    state.player.stamina = clamp(state.player.stamina + modeStamDelta + medStam, 25, 100);

    // 每 7 天发放周薪、品牌公关自然涨粉
    if (dd % 7 === 0) {
      state.player.cash += state.club.wage;
      if (prLv > 0) state.player.followers += prLv * 18000;
      weeksPaid += 1;
    }
    // 独立累计天数并遍历推进名下【全部】私人俱乐部（绝不因只推进 3~5 天或切换了当前俱乐部而停摆！）
    state.ownedClubDayTick = (state.ownedClubDayTick || 0) + 1;
    if (state.ownedClubDayTick >= 7) {
      state.ownedClubDayTick = 0;
      const allOwned = (state.empire?.ownedClubs || (state.empire?.ownedClub ? [state.empire.ownedClub] : [])).filter(Boolean);
      allOwned.forEach((oc) => tickOwnedClubMatchday(state, oc));
    }
  }

  // 生活方式附加收益
  if (mode === 'hard') {
    state.personality.discipline = clamp(state.personality.discipline + 2, 10, 100);
  } else if (mode === 'rest') {
    state.player.morale = clamp(state.player.morale + 8, 15, 100);
  } else if (mode === 'social') {
    state.player.morale = clamp(state.player.morale + 6, 15, 100);
    state.player.followers += 3500;
    if (state.relations) state.relations.fans = clamp(state.relations.fans + 4, 10, 100);
  } else if (mode === 'study') {
    state.coachProfile.coachingRep += 2;
    if (state.relations) state.relations.boss = clamp(state.relations.boss + 4, 10, 100);
  }

  // 偶发真实队友训练/比赛伤病（伤缺会让出主力位置，给替补与主角上位机会！）
  const healthyMates = [...(state.club?.squad || []), ...(state.club?.bench || [])].filter((tm) => !tm.isMe && !(tm.injuryDays > 0));
  if (days >= 3 && healthyMates.length > 0 && Math.random() < 0.14) {
    const victim = pick(healthyMates);
    const sev = Math.random();
    const injDays = sev < 0.55 ? randInt(5, 14) : sev < 0.88 ? randInt(16, 32) : randInt(38, 65);
    victim.injuryDays = injDays;
    addLog(state, `🏥 【队内伤情】队友【${victim.name}】训练中拉伤/扭伤，预计伤缺 ${injDays} 天！`);
    refreshSquadRole(state);
  }

  // 每赛季中段自动刷出 1~2 个转会/租借机会 & 社媒舆论热帖
  skipClubMatchesForNatCamp(state);
  maybeGenerateTransferOffers(state);
  if (days >= 3) maybePushSocialPost(state);

  // 非一线队推进日程时，有概率触发上级梯队伤病潮/杯赛轮换/国际周临时抽调！
  const triggeredCallUp = (!opts.skipCallUp && days >= 2 && !state.pendingFirstTeamCall && !state.callUpState?.activeSpell)
    ? maybeTriggerTempCallUp(state, 'advance')
    : null;

  const triggeredEvent = maybeRollCareerEvent(state);
  return { xpGained, weeksPaid, leveledUp, triggeredEvent, triggeredCallUp, windowAlerts, executedTransfer };
}

// ==================== 临时抽调 / 跨级驰援系统 ====================
export function ensureCallUpState(state) {
  if (!state.callUpState) {
    state.callUpState = {
      activeSpell: null,
      upperTrust: {},
      cooldownUntil: null,
      requestCooldownUntil: null,
      stats: { totalCalls: 0, apps: 0, goals: 0, assists: 0, bestRating: 0, accepted: 0, declined: 0 },
      history: [],
    };
  }
  if (!state.callUpState.upperTrust) state.callUpState.upperTrust = {};
  if (!state.callUpState.stats) {
    state.callUpState.stats = { totalCalls: 0, apps: 0, goals: 0, assists: 0, bestRating: 0, accepted: 0, declined: 0 };
  }
  if (!Array.isArray(state.callUpState.history)) state.callUpState.history = [];
  return state.callUpState;
}

function getBaseClubName(club) {
  const raw = String(club.baseName || club.name || '本队').trim();
  if (raw === '巴萨竞技') return '巴塞罗那';
  if (raw === '皇马卡斯蒂利亚') return '皇家马德里';
  if (raw === '尤文图斯新一代') return '尤文图斯';
  if (raw === 'AC米兰未来') return 'AC米兰';
  if (raw === '马竞B队') return '马德里竞技';
  if (raw === '塞维利亚竞技') return '塞维利亚';
  if (raw === '毕尔巴鄂竞技B') return '毕尔巴鄂';
  if (raw === '阿贾克斯青年队') return '阿贾克斯';
  if (raw === '埃因霍温青年队') return '埃因霍温';
  if (raw === '拜仁二队') return '拜仁慕尼黑';
  if (raw === '多特二队') return '多特蒙德';
  if (raw === 'CRB') return 'CRB';
  return raw.replace(/(U15|U17|U19|U21|U23|二队\/B队|二队|B队|青年队|预备队|(?<=[\u4e00-\u9fa5])B)$/g, '').trim() || raw;
}

function getTargetClubDisplay(baseName, targetLevel, country = '西班牙') {
  if (targetLevel === '一线队') return { clubName: baseName, shortName: baseName.slice(0, 4) };
  if (targetLevel === '二队/B队') return getOfficialReserveClubName(baseName, country);
  return { clubName: `${baseName}${targetLevel}`, shortName: `${baseName.slice(0, 2)}${targetLevel}` };
}

export function getHigherSquadTargets(state) {
  const curIdx = SQUAD_LADDER.findIndex((l) => l.id === state.club?.squadLevel);
  if (curIdx < 0 || curIdx >= SQUAD_LADDER.length - 1) return [];
  return SQUAD_LADDER.slice(curIdx + 1).map((lad, idx) => ({
    ...lad,
    tiersSkipped: idx + 1,
  }));
}

function pickCallUpReason(pos, targetLevel, triggerSource) {
  const posGroup = pos === 'GK' ? '门将'
    : ['ST', 'CF', 'LW', 'RW', 'SS'].includes(pos) ? '锋线'
      : ['CB', 'RB', 'LB', 'LWB', 'RWB'].includes(pos) ? '后防'
        : '中场';
  if (triggerSource === 'request') {
    return { tag: 'scout', text: `你主动自荐打动${targetLevel}教练组，获批跟队试训出场`, spellHint: 1 };
  }
  if (triggerSource === 'match') {
    return { tag: 'form', text: `近期在原梯队大杀四方，${targetLevel}主帅亲自点名抽调`, spellHint: Math.random() < 0.35 ? 2 : 1 };
  }
  const pool = [
    { tag: 'injury', text: `${targetLevel}${posGroup}遭遇伤病潮，紧急抽调你救急顶班`, spellHint: randInt(2, 3) },
    { tag: 'cup', text: `${targetLevel}杯赛密集赛程大轮换，给你宝贵登场机会`, spellHint: 1 },
    { tag: 'intl', text: `国际比赛周抽走多名主力，${targetLevel}临时补录你进名单`, spellHint: Math.random() < 0.5 ? 2 : 1 },
    { tag: 'scout', text: `${targetLevel}助教现场考察训练课，拍板带你上调一线体验节奏`, spellHint: 1 },
  ];
  return pick(pool);
}

function pickCallUpOpponent(baseName, targetLevel, targetClubName, nat = null) {
  const probeClub = { name: baseName, baseName, country: inferClubCountry({ name: baseName }, nat), squadLevel: targetLevel, tier: targetLevel === '一线队' ? 4 : targetLevel === '二队/B队' ? 2 : 1 };
  const realInfo = getRealLeagueInfo(probeClub, nat);
  let pool = realInfo.isYouthPool
    ? getYouthPoolForLevel(realInfo.youthCountry, realInfo.youthLevel || targetLevel)
    : REAL_LEAGUE_POOLS[realInfo.pool];
  if (!pool || !pool.length) {
    pool = targetLevel === '一线队' ? OPPONENT_POOLS.pro : targetLevel === '二队/B队' ? BTEAM_OPPONENTS : OPPONENT_POOLS.youth;
  }
  const candidates = pool.filter((o) => {
    const n = o.name || '';
    return n && n !== targetClubName && !n.includes(baseName) && !baseName.includes(n);
  });
  const chosen = pick(candidates.length ? candidates : pool);
  return {
    name: chosen.name,
    short: chosen.short || chosen.name.slice(0, 3),
    strength: chosen.str
      ? getRealClubStrength(chosen.name, chosen.str)
      : getRealClubStrength(chosen.name, targetLevel === '一线队' ? 78 : targetLevel === '二队/B队' ? 68 : 60),
  };
}

function getTargetSquadStrength(baseName, curStrength, targetLevel) {
  const realFirst = getRealClubStrength(baseName, 74);
  if (targetLevel === '一线队') return clamp(realFirst, 68, 89);
  if (targetLevel === '二队/B队') return clamp(realFirst - 11, 56, 76);
  if (targetLevel === 'U19') return clamp(Math.max(curStrength + 5, realFirst - 18), 50, 70);
  if (targetLevel === 'U17') return clamp(Math.max(curStrength + 4, realFirst - 23), 45, 64);
  return clamp(curStrength + 4, 42, 62);
}

function buildCallUpFixtureObj(state, callMeta, dateStr, matchNo = 1) {
  const opp = pickCallUpOpponent(callMeta.baseName, callMeta.targetLevel, callMeta.clubName, state.nat);
  const compPrefix = callMeta.reasonTag === 'cup' ? '杯赛临时抽调'
    : callMeta.reasonTag === 'injury' ? '伤病救急征召'
      : callMeta.reasonTag === 'intl' ? '国际周补录'
        : callMeta.tiersSkipped >= 2 ? `跨${callMeta.tiersSkipped}级破格抽调`
          : '临时抽调首秀';
  const spellSuffix = callMeta.spellMatches > 1 ? `(${matchNo}/${callMeta.spellMatches})` : '';
  return {
    id: `callup_${Date.now()}_${randInt(100, 999)}`,
    date: dateStr,
    oppName: opp.name,
    oppShort: opp.short,
    oppStrength: opp.strength,
    isHome: Math.random() < 0.55,
    type: `${callMeta.targetLevel}·${compPrefix}${spellSuffix}`,
    isKey: true,
    isCallUp: true,
    isTempCallUp: true,
    targetLevel: callMeta.targetLevel,
    tempClubName: callMeta.clubName,
    tempClubShort: callMeta.shortName,
    tempClubStrength: callMeta.tempStrength,
    callUpRole: callMeta.roleType,
    callUpReason: callMeta.reason,
    callUpTiersSkipped: callMeta.tiersSkipped,
    tempBonus: callMeta.tempWageBonus,
    played: false,
    skipped: false,
    result: null,
  };
}

export function buildTempCallUp(state, opts = {}) {
  const targets = getHigherSquadTargets(state);
  if (!targets.length) return null;
  const cus = ensureCallUpState(state);
  const ovr = calcOvr(state.player);
  const triggerSource = opts.triggerSource || 'advance';

  // 选择目标上级梯队：默认优先高一级，但有一定概率跨级直调 B队 / 一线队！
  let chosen = targets.find((t) => t.id === opts.targetLevel) || null;
  if (!chosen) {
    const roll = Math.random();
    const firstTeamTarget = targets.find((t) => t.id === '一线队');
    const bTeamTarget = targets.find((t) => t.id === '二队/B队');
    const canSurpriseFirst = firstTeamTarget && (ovr >= 60 || (state.player.age >= 16 && ovr >= 56) || state.godMode || (cus.upperTrust['一线队'] || 0) >= 20);
    if (canSurpriseFirst && (roll < (triggerSource === 'advance' ? 0.34 : 0.24))) {
      chosen = firstTeamTarget;
    } else if (bTeamTarget && bTeamTarget.tiersSkipped >= 2 && roll < 0.62) {
      chosen = bTeamTarget;
    } else if (targets.length >= 2 && roll < 0.45) {
      chosen = targets[1];
    } else {
      chosen = targets[0];
    }
  }

  const baseName = getBaseClubName(state.club);
  const { clubName, shortName } = getTargetClubDisplay(baseName, chosen.id);
  const reasonObj = pickCallUpReason(state.player.position, chosen.id, triggerSource);
  const trustNow = cus.upperTrust[chosen.id] || 0;
  const tempStrength = getTargetSquadStrength(baseName, state.club.strength, chosen.id);
  const spellMatches = opts.spellMatches || (reasonObj.tag === 'injury' ? randInt(2, 3) : reasonObj.spellHint || 1);
  // 门将抽调遇杯赛轮换/一门伤缺时更符合现实直接担任首发，避免动辄“替补门将58分钟登场”
  const isGkCall = state.player.position === 'GK';
  const roleType = (
    state.godMode
    || trustNow >= 40
    || (reasonObj.tag === 'injury' && (isGkCall || ovr >= chosen.minOvr - 4))
    || (isGkCall && reasonObj.tag === 'cup' && Math.random() < 0.8)
  )
    ? 'starter'
    : 'sub';
  const tempWageBonus = Math.round((chosen.id === '一线队' ? 18000 : chosen.id === '二队/B队' ? 6500 : 2500) * (1 + (chosen.tiersSkipped - 1) * 0.45));

  const callMeta = {
    targetLevel: chosen.id,
    clubName,
    shortName,
    baseName,
    tiersSkipped: chosen.tiersSkipped,
    reason: reasonObj.text,
    reasonTag: reasonObj.tag,
    spellMatches,
    roleType,
    tempStrength,
    tempWageBonus,
    isTrial: trustNow >= 38 || ovr >= chosen.minOvr - 3,
    createdAt: state.date,
  };
  const fixture = buildCallUpFixtureObj(state, callMeta, addDays(state.date, randInt(2, 4)), 1);
  return { ...callMeta, fixture };
}

export function maybeTriggerTempCallUp(state, triggerSource = 'advance') {
  if (!state || state.retired || state.club?.squadLevel === '一线队' || state.pendingFirstTeamCall) return null;
  if ((state.player?.injuryDays || 0) > 0) return null;
  const cus = ensureCallUpState(state);
  if (cus.activeSpell) return null;
  if (cus.cooldownUntil && state.date < cus.cooldownUntil && !state.godMode) return null;

  const ovr = calcOvr(state.player);
  const avgRecent = state.recentRatings?.length
    ? state.recentRatings.reduce((a, b) => a + b, 0) / state.recentRatings.length
    : 6.5;

  if (triggerSource === 'match') {
    const apps = state.seasonStats?.apps || 0;
    const isHot = (avgRecent >= 7.3 || state.hotStreak >= 2 || state.godMode) && apps >= 1;
    if (!isHot) return null;
    if (!state.godMode && Math.random() > 0.55) return null;
  } else {
    // 推进日期时的随机上级伤病潮/杯赛轮换/国际周抽调
    const baseProb = 0.045
      + (ovr >= 56 ? 0.025 : 0)
      + ((state.player.scoutHeat || 0) >= 45 ? 0.02 : 0)
      + (state.lifeMode === 'hard' ? 0.015 : 0);
    if (!state.godMode && Math.random() > baseProb) return null;
  }

  const call = buildTempCallUp(state, { triggerSource });
  if (!call) return null;
  state.pendingFirstTeamCall = call;
  cus.stats.totalCalls += 1;
  const skipTag = call.tiersSkipped >= 2 ? `跨${call.tiersSkipped}级` : '临时';
  addLog(state, `🌟 【${skipTag}抽调】收到【${call.clubName}】征召（${call.reason} · ${call.spellMatches > 1 ? `连续${call.spellMatches}场` : '1场救急'}）！`);
  return call;
}

export function acceptTempCallUp(state) {
  const call = state.pendingFirstTeamCall;
  if (!call) return null;
  const cus = ensureCallUpState(state);
  state.pendingFirstTeamCall = null;
  cus.stats.accepted += 1;
  if (!cus.activeSpell && (call.spellMatches || 1) > 1) {
    cus.activeSpell = {
      targetLevel: call.targetLevel,
      clubName: call.clubName,
      shortName: call.shortName || call.clubName.slice(0, 4),
      baseName: call.baseName || getBaseClubName(state.club),
      tiersSkipped: call.tiersSkipped || 1,
      reason: call.reason || '伤病救急征召',
      reasonTag: call.reasonTag || 'injury',
      roleType: call.roleType || 'sub',
      tempStrength: call.tempStrength || getTargetSquadStrength(getBaseClubName(state.club), state.club.strength, call.targetLevel),
      tempWageBonus: call.tempWageBonus || call.fixture?.tempBonus || 0,
      spellMatches: call.spellMatches,
      matchesTotal: call.spellMatches,
      matchesLeft: call.spellMatches,
    };
  }
  return call;
}

export function declineTempCallUp(state) {
  const call = state.pendingFirstTeamCall;
  if (!call) return { ok: false, reason: '当前没有待处理的临时抽调' };
  const cus = ensureCallUpState(state);
  state.pendingFirstTeamCall = null;
  cus.activeSpell = null;
  cus.stats.declined += 1;
  cus.upperTrust[call.targetLevel] = clamp((cus.upperTrust[call.targetLevel] || 0) - 6, 0, 100);
  cus.cooldownUntil = addDays(state.date, 16);
  state.player.stamina = clamp(state.player.stamina + 15, 0, 100);
  if (state.relations) state.relations.boss = clamp(state.relations.boss - 2, 10, 100);
  cus.history.unshift({
    date: state.date,
    targetLevel: call.targetLevel,
    clubName: call.clubName,
    oppName: call.fixture.oppName,
    score: '未赴约',
    pGoals: 0,
    pAssists: 0,
    rating: 0,
    reason: '婉拒留队休整',
    promoted: false,
  });
  cus.history = cus.history.slice(0, 8);
  addLog(state, `你婉拒了【${call.clubName}】的临时抽调，选择留在原梯队休整（体能+15，该队主帅信任-6）。`);
  return { ok: true, clubName: call.clubName };
}

export function requestTempCallUp(state, targetLevel = null) {
  if (!state || state.retired) return { ok: false, reason: '当前无法申请抽调' };
  if (state.club?.squadLevel === '一线队') return { ok: false, reason: '你已身处一线队！' };
  if (state.pendingFirstTeamCall) return { ok: false, reason: '已有待处理的临时抽调邀请！' };
  if ((state.player?.injuryDays || 0) > 0) return { ok: false, reason: '伤病未愈，无法申请跟训抽调！' };
  const cus = ensureCallUpState(state);
  if (cus.requestCooldownUntil && state.date < cus.requestCooldownUntil && !state.godMode) {
    const left = diffUtcDays(state.date, cus.requestCooldownUntil);
    return { ok: false, reason: `教练组正在评估，${Math.max(1, left)} 天后可再次自荐！` };
  }

  const targets = getHigherSquadTargets(state);
  const chosen = targets.find((t) => t.id === targetLevel) || targets[0];
  if (!chosen) return { ok: false, reason: '无更高梯队可选' };

  const ovr = calcOvr(state.player);
  const avgRecent = state.recentRatings?.length
    ? state.recentRatings.reduce((a, b) => a + b, 0) / state.recentRatings.length
    : 6.5;
  const bossRel = state.relations?.boss ?? 58;
  const trust = cus.upperTrust[chosen.id] || 0;
  const reqGap = chosen.minOvr - ovr;
  const chance = state.godMode
    ? 100
    : clamp(
      52 - Math.max(0, reqGap) * 5 + (avgRecent - 6.6) * 28 + (bossRel - 55) * 0.45 + trust * 0.6 - (chosen.tiersSkipped - 1) * 14,
      10,
      95
    );
  cus.requestCooldownUntil = addDays(state.date, 25);

  if (Math.random() * 100 <= chance) {
    const call = buildTempCallUp(state, { triggerSource: 'request', targetLevel: chosen.id, spellMatches: 1 });
    state.pendingFirstTeamCall = call;
    cus.stats.totalCalls += 1;
    addLog(state, `🙋 自荐成功！【${call.clubName}】批准给你一次临时抽调出场机会！`);
    return { ok: true, call, chance: Math.round(chance) };
  }
  const msg = `自荐暂未获批（成功率 ${Math.round(chance)}%）：${chosen.label}教练建议先提升总评或连续打出 7.2+ 表现！`;
  addLog(state, msg);
  return { ok: false, reason: msg, chance: Math.round(chance), rejected: true };
}

function promotePlayerToSquadTier(state, targetLevel, triggerText) {
  const nextLad = SQUAD_LADDER.find((l) => l.id === targetLevel);
  if (!nextLad || nextLad.id === state.club.squadLevel) return false;
  const baseName = getBaseClubName(state.club);
  const ctry = state.club.country || inferClubCountry({ name: baseName, baseName }, state.nat);
  const { clubName, shortName } = getTargetClubDisplay(baseName, nextLad.id, ctry);
  state.club.baseName = baseName;
  state.club.squadLevel = nextLad.id;
  state.club.name = clubName;
  state.club.shortName = shortName;
  state.club.country = ctry;
  if (nextLad.id === '一线队') state.club.leaguePoolOverride = null;
  const realInfo = getRealLeagueInfo(state.club, state.nat);
  state.club.league = realInfo.league;
  state.club.strength = getTargetSquadStrength(baseName, state.club.strength, nextLad.id);
  state.club.wage = Math.max(Math.round(state.club.wage * 1.85), nextLad.id === '一线队' ? 28000 : 6000);
  if (nextLad.id === '一线队') {
    const isElite = /巴塞|皇家马德里|皇马|曼城|拜仁|巴黎|利物浦|阿森纳|国米/.test(baseName);
    state.club.tier = isElite ? 4 : 3;
  } else if (nextLad.id === '二队/B队') {
    state.club.tier = 2;
  }
  const rebuilt = buildSquad(state.club.name, state.club.strength, state.club.formation, state.player.position, state.player.name, calcOvr(state.player));
  state.club.squad = rebuilt.squad;
  state.club.bench = rebuilt.bench;
  state.club.roleStatus = rebuilt.roleStatus;

  // 立即刷新联赛积分榜与新梯队/一线队对手赛程，杜绝一线队踢青年队
  const playingOcNow = (state.empire?.ownedClubs || [state.empire?.ownedClub]).filter(Boolean).find((oc) => isPlayingForOwnedClub(state, oc)) || null;
  const { standings, fixtures } = generateSeasonLeagueAndFixtures(state.club, state.seasonYear, state.player.age, state.nat, playingOcNow, null, state.worldLeaguePools);
  state.standings = standings;
  const startFrom = addDays(state.date, 3);
  const upcoming = fixtures.filter((f) => f.date >= startFrom);
  state.fixtures = upcoming.length >= 6 ? upcoming : fixtures;
  if (state.fixtures.length) {
    const firstNew = state.fixtures[0];
    if (firstNew.date < startFrom) {
      const shift = Math.round((new Date(startFrom) - new Date(firstNew.date)) / 86400000);
      state.fixtures.forEach((f) => { f.date = addDays(f.date, shift); });
    }
  }
  addHighlight(state, '跳级晋升', `${triggerText}，正式跳级晋升【${state.club.name}】！`);
  addLog(state, `🚀 提前跳级晋升【${state.club.name}】（${state.club.league}），已切换至新级别积分榜与赛程！`);
  return true;
}

// 获取某场比赛所属的停赛池（联赛/国内杯赛、欧战、国家队三轨独立，符合真实足坛停赛规则）
export function getFixtureSuspendBucket(fixture) {
  if (!fixture) return 'clubLeague';
  if (fixture.isNationalMatch || fixture.isYouthNatMatch) return 'national';
  if (fixture.cupGroup === 'euro' || fixture.cupGroup === 'euro_league' || fixture.cupGroup === 'youth_euro' || /欧冠|欧联|欧协|亚冠|解放者/.test(String(fixture.type || ''))) return 'euro';
  return 'clubLeague';
}

export function getSuspendBucketLabel(bucket) {
  return bucket === 'national' ? '国家队' : bucket === 'euro' ? '欧战' : '国内联赛/杯赛';
}

export function getSuspendMatchesLeft(state, fixture) {
  const bucket = getFixtureSuspendBucket(fixture);
  return Math.max(0, Number(state?.player?.suspensions?.[bucket] || 0));
}

export function getTotalSuspensions(state) {
  const sp = state?.player?.suspensions || {};
  return Math.max(0, Number(sp.clubLeague || 0)) + Math.max(0, Number(sp.euro || 0)) + Math.max(0, Number(sp.national || 0));
}

// 将一场比赛结果写入积分榜与球员数据
export function commitMatchResult(state, fixture, result) {
  if (!result || typeof result !== 'object') return null;
  const { myGoals, oppGoals, pGoals, pAssists, rating, highlights, isMvp, yellow, red, injuryDays } = result;
  const isWon = myGoals > oppGoals;
  const isDraw = myGoals === oppGoals;

  fixture.played = true;
  fixture.result = { myGoals, oppGoals, pGoals, pAssists, rating, isWon, isDraw };

  // 更新积分榜（仅普通联赛 / 各类真实德比 / 争冠冲刺 / 提前夺冠轮休计入积分榜，临时抽调/杯赛/欧战/世俱杯/国家队独立结算）
  const isLeagueFixture = isLeagueMatchType(fixture);
  if (isLeagueFixture) {
    const meRow = state.standings.find((r) => r.isMe);
    const oppRow = state.standings.find((r) => r.name === fixture.oppName);
    if (meRow) {
      meRow.p += 1; meRow.gf += myGoals; meRow.ga += oppGoals;
      if (isWon) { meRow.w += 1; meRow.pts += 3; }
      else if (isDraw) { meRow.d += 1; meRow.pts += 1; }
      else { meRow.l += 1; }
    }
    if (oppRow) {
      oppRow.p += 1; oppRow.gf += oppGoals; oppRow.ga += myGoals;
      if (!isWon && !isDraw) { oppRow.w += 1; oppRow.pts += 3; }
      else if (isDraw) { oppRow.d += 1; oppRow.pts += 1; }
      else { oppRow.l += 1; }
    }
    // 其余AI球队同步推进一轮
    state.standings.forEach((r) => {
      if (r.isMe || (oppRow && r.name === oppRow.name)) return;
      if (r.p >= (meRow?.p || 0)) return;
      const roll = Math.random();
      const winBias = 0.25 + (r.strength - 60) * 0.012;
      const gf = randInt(0, 3);
      const ga = randInt(0, 3);
      r.p += 1;
      if (roll < clamp(winBias, 0.2, 0.65)) {
        r.w += 1; r.pts += 3; r.gf += Math.max(gf, ga + 1); r.ga += Math.min(ga, gf);
      } else if (roll < 0.72) {
        r.d += 1; r.pts += 1; r.gf += 1; r.ga += 1;
      } else {
        r.l += 1; r.gf += Math.min(gf, ga); r.ga += Math.max(ga, gf + 1);
      }
    });
    state.standings.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
    checkLeagueTitleClinched(state);
  }

  // 更新球员数据（伤缺/红牌停赛观战代踢 didNotPlay 时严禁刷出场数、评分、体能消耗与新伤病！）
  const didNotPlay = Boolean(result.didNotPlay);
  const ss = state.seasonStats;
  const cs = state.careerStats;
  let lv = { leveledUp: 0 };
  let perfXp = 0;
  let bonusCash = 0;
  let fameDelta = 0;
  let followerDelta = 0;
  if (didNotPlay) {
    if (result.didNotPlayReason === 'suspended') {
      const b = getFixtureSuspendBucket(fixture);
      addLog(state, `🟥 红牌停赛观战（${getSuspendBucketLabel(b)}剩余 ${getSuspendMatchesLeft(state, fixture)} 场），本场由队友代踢：${myGoals}-${oppGoals} vs ${fixture.oppName}。`);
    } else {
      addLog(state, `🏥 伤缺休战观战（剩余 ${state.player.injuryDays || 0} 天），本场由队友代踢：${myGoals}-${oppGoals} vs ${fixture.oppName}。`);
    }
  } else {
    ss.apps += 1; cs.apps += 1;
    ss.goals += pGoals; cs.goals += pGoals;
    ss.assists += pAssists; cs.assists += pAssists;
    ss.ratingSum += rating; cs.ratingSum += rating;
    if (isMvp) { ss.mvps += 1; cs.mvps += 1; }
    if (yellow) { ss.yellow += yellow; cs.yellow += yellow; }
    if (red) {
      ss.red += red; cs.red += red;
      if (!state.player.suspensions) state.player.suspensions = { clubLeague: 0, euro: 0, national: 0 };
      const b = getFixtureSuspendBucket(fixture);
      const isViolent = Boolean(result.allOutRival) || (Array.isArray(highlights) && highlights.some((h) => /群殴|干架|干翻|怒撞|死干|恶意|飞铲|报仇/.test(String(h?.text || h || ''))));
      const banGames = isViolent ? 3 : 2;
      state.player.suspensions[b] = Math.max(0, Number(state.player.suspensions[b] || 0)) + banGames;
      addLog(state, `🟥 【停赛处罚】因本场染红${isViolent ? '（暴力行为追加处罚）' : ''}，你将在接下来的 ${banGames} 场${getSuspendBucketLabel(b)}比赛中被禁赛停赛！`);
      addHighlight(state, '红牌停赛', `染红遭禁赛：接下来 ${banGames} 场${getSuspendBucketLabel(b)}停赛（vs ${fixture.oppShort}）`);
    }
    if (oppGoals === 0 && ((result.playingPos || state.player.position) === 'GK' || (result.initialPlayingPos === 'GK' && result.gkEmergencyRush))) { ss.cleanSheets += 1; cs.cleanSheets += 1; }
    // 临场变阵历练奖励：赛后提升客串位置熟练度
    if (Array.isArray(result.shiftHistory) && result.shiftHistory.length > 0 && state.player?.posFamiliarity) {
      const gainedSet = new Set();
      result.shiftHistory.forEach((sh) => {
        if (!sh?.to || !POSITIONS[sh.to] || gainedSet.has(sh.to)) return;
        gainedSet.add(sh.to);
        const curFam = Number(state.player.posFamiliarity[sh.to] || 0);
        const bonusFam = sh.emergency ? 2 : 3;
        state.player.posFamiliarity[sh.to] = clamp(curFam + bonusFam, 0, 100);
        addLog(state, `🔄 【临场变阵历练】本场客串【${POSITIONS[sh.to].name}】（${sh.minute}'），位置熟练度 +${bonusFam}（当前 ${state.player.posFamiliarity[sh.to]}）。`);
      });
    }

    state.recentRatings.push(rating);
    if (state.recentRatings.length > 6) state.recentRatings.shift();
    // 连场火热脚感 / 球荒势头追踪 + 主帅信任生死反馈！
    if (pGoals > 0 || rating >= 7.5) {
      state.hotStreak = (state.hotStreak || 0) + 1;
      if (state.hotStreak === 3) addLog(state, '🌋 脚感炸裂！连续 3 场高光/破门，下场进入【封神脚感】状态（行动 +10%）！');
      else if (state.hotStreak === 2) addLog(state, '🔥 脚感发烫！连续 2 场发挥出色，下场进入【火热状态】（行动 +6%）！');
    } else {
      state.hotStreak = 0;
    }
    const last3r = state.recentRatings.slice(-3);
    if (last3r.length === 3 && last3r.reduce((a, b) => a + b, 0) / 3 < 6.2) {
      state.relations.boss = clamp((state.relations.boss || 58) - 4, 0, 100);
      addLog(state, '🧊 主帅发出警告：连续 3 场低迷（均分 <6.2），再不破荒恐将失去主力位置！');
    } else if (rating >= 8.5) {
      state.relations.boss = clamp((state.relations.boss || 58) + 3, 0, 100);
      state.relations.fans = clamp((state.relations.fans || 52) + 4, 0, 100);
    }

    // 经验、奖金、士气、名气、粉丝
    const keyMult = fixture.isKey ? 1.45 : 1.0;
    perfXp = Math.round((4200 + rating * 950 + pGoals * 2800 + pAssists * 1900 + (isMvp ? 2600 : 0)) * keyMult);
    lv = grantXp(state, perfXp);

    const tiersSkipped = fixture.isCallUp ? Math.max(1, fixture.callUpTiersSkipped || 1) : 0;
    bonusCash = (fixture.tempBonus || 0) + Math.round((isWon ? 2500 : 800) * state.club.tier + pGoals * 1500 * state.club.tier);
    state.player.cash += bonusCash;

    const commMult = 0.8 + (state.personality.commercial || 50) / 100 * 0.55;
    const callUpExposure = fixture.isCallUp ? (1.35 + tiersSkipped * 0.35) : 1;
    fameDelta = Math.round(((pGoals * 3 + pAssists * 2 + (isMvp ? 4 : 0) + (rating >= 8.0 ? 2 : 0)) * (fixture.isKey ? 1.6 : 1)) * (state.club.tier * 0.55) * callUpExposure);
    followerDelta = Math.round((250 + fameDelta * 450 + pGoals * 900) * commMult * state.club.tier * callUpExposure);
    state.player.fame += fameDelta;
    state.player.followers += followerDelta;
    state.player.morale = clamp(state.player.morale + (isWon ? 4 : isDraw ? 0 : -3) + (rating >= 7.5 ? 3 : 0), 20, 100);
    if ((state.matchBuff || 0) > 0) state.matchBuff -= 1;
    state.player.scoutHeat = clamp(state.player.scoutHeat + (rating >= 7.8 ? 6 : rating >= 7.0 ? 2 : -1), 0, 100);
    // 同步 NSS 四大关系条变化
    if (!state.relations) state.relations = { boss: 58, teammates: 60, fans: 52, sponsors: 50 };
    state.relations.boss = clamp(state.relations.boss + (rating >= 7.5 ? 5 : rating >= 6.8 ? 2 : -4), 10, 100);
    state.relations.teammates = clamp(state.relations.teammates + (pAssists > 0 ? 4 : isWon ? 2 : -1), 10, 100);
    state.relations.fans = clamp(state.relations.fans + (pGoals > 0 ? 5 : isMvp ? 6 : isWon ? 2 : -2), 10, 100);
    state.relations.sponsors = clamp(state.relations.sponsors + (isMvp ? 5 : pGoals > 0 ? 3 : -1), 10, 100);
    state.player.stamina = clamp(state.player.stamina - randInt(12, 22), 25, 100);

    if (injuryDays > 0 && !state.godMode) {
      state.player.injuryDays = Math.max(state.player.injuryDays, injuryDays);
      if (injuryDays >= 10 && !state.pendingInjuryChoice) {
        state.pendingInjuryChoice = {
          days: injuryDays,
          title: `🏥 赛后重伤警报！队医评估伤缺 ${injuryDays} 天`,
        };
      }
    }
  }

  // 处子球 / 戴帽 / 高光记录
  if (cs.goals > 0 && cs.goals === pGoals) {
    addHighlight(state, '处子球', `在对阵${fixture.oppName}的比赛中攻入职业生涯首球！`);
  }
  if (pGoals >= 3) {
    addHighlight(state, '戴帽', `对阵${fixture.oppName}上演帽子戏法（${myGoals}-${oppGoals}）！`);
  }
  if (highlights && highlights.length) {
    highlights.slice(0, 2).forEach((h) => addHighlight(state, '赛场高光', `${h}（vs ${fixture.oppShort}）`));
  }

  // 《最后一舞》巡演致敬与复仇打脸结算（全赛事生效，不仅限杯赛）
  if (state.farewellTour?.announcedSeason) {
    state.farewellTour.ovations = (state.farewellTour.ovations || 0) + 1;
    state.player.morale = clamp(state.player.morale + 2, 15, 100);
    state.player.followers += 8000;
    if (state.farewellTour.ovations % 5 === 1) {
      addLog(state, `👏 《最后一舞》第 ${state.farewellTour.ovations} 战：全场球迷起立鼓掌高呼你的名字！`);
    }
  }
  if (state.nextMatchRevengeBuff) {
    state.nextMatchRevengeBuff = false;
    if (pGoals >= 1 || rating >= 7.6) {
      state.player.fame += 12;
      state.player.followers += 65000;
      addHighlight(state, '打脸黑子', `沉默加练后用场上表现狠狠打脸质疑者（评分 ${rating} · ${pGoals}球${pAssists}助）！`);
      addLog(state, `🔥 【复仇打脸成功】用实力让全网质疑者闭嘴！名气 +12，粉丝 +6.5万！`);
    }
  }

  // 真实淘汰赛晋级抽签机制：欧冠两回合主客场按总比分判定，赢了才动态抽下一轮对手，输了直接出局！
  if (fixture.cupGroup) {
    // 两回合淘汰赛首回合：仅写入首回合比分到次回合，不提前判定晋级或出局！
    const isLeg1Euro = fixture.leg === 1;
    if (isLeg1Euro) {
      const leg2 = state.fixtures.find((f) => f.id === fixture.leg2Id || (fixture.tieId && f.tieId === fixture.tieId && f.leg === 2));
      if (leg2) {
        leg2.firstLegMy = myGoals;
        leg2.firstLegOpp = oppGoals;
      }
      addLog(state, `🔁 ${fixture.type}结束：${myGoals}-${oppGoals} vs【${fixture.oppShort}】，次回合将于 ${leg2?.date || '下周'} ${leg2?.isHome ? '主场' : '客场'}决战！`);
    }
    const isLeg2 = fixture.leg === 2;
    const aggMy = isLeg2 ? (Number(fixture.firstLegMy || 0) + myGoals) : myGoals;
    const aggOpp = isLeg2 ? (Number(fixture.firstLegOpp || 0) + oppGoals) : oppGoals;
    const aggTxt = isLeg2 ? `（两回合总比分 ${aggMy}-${aggOpp}）` : '';
    const wonTie = typeof result?.soWon === 'boolean'
      ? result.soWon
      : (aggMy > aggOpp || (aggMy === aggOpp && Math.random() < 0.55)); // 总比分平局优先采用实况点球结果，模拟模式按点球决胜
    const y = state.seasonYear;
    const ny = y + 1;
    const realInfo = getRealLeagueInfo(state.club, state.nat, state.worldLeaguePools);
    const oppSrc = getEffectiveLeaguePool(realInfo.pool, state.worldLeaguePools) || OPPONENT_POOLS.pro;
    const domSet = new Set(oppSrc.map((o) => o.name));
    const playingOcKo = (state.empire?.ownedClubs || [state.empire?.ownedClub]).filter(Boolean).find((oc) => isPlayingForOwnedClub(state, oc)) || null;
    const euroPool = getContinentalPoolForClub(state.club, state.nat, domSet, playingOcKo);

    if (isLeg1Euro) {
      // 首回合已写入次回合比分，此处保持继续执行赛后结算返回值！
    } else if (fixture.cupGroup === 'youth_intl' || fixture.isYouthShowcase) {
      // 海外拉练/2034杯/Best Cup/潍坊杯/明日之星高光 → 暴涨欧洲球探热度 + 触发留洋试训报价！
      const curRegion = getClubRegionByCountry(inferClubCountry(state.club, state.nat));
      if (pGoals >= 1 || rating >= 7.3 || wonTie) {
        const heatUp = (pGoals >= 2 || rating >= 8.0) ? 22 : (pGoals >= 1 || rating >= 7.5) ? 14 : 8;
        state.player.scoutHeat = clamp((state.player.scoutHeat || 0) + heatUp, 0, 100);
        addLog(state, `👀 【${fixture.cupLabel}】高光吸引欧洲球探关注！球探热度 +${heatUp}（现 ${state.player.scoutHeat}）`);
        if (curRegion !== '欧洲' && (rating >= 7.8 || pGoals >= 2 || (fixture.cupStage === 'final' && wonTie)) && (state.transferOffers || []).length < 6 && Math.random() < 0.52) {
          const targets = [
            { clubName: '比利亚雷亚尔U19', shortName: '黄潜19', league: '西班牙U19荣誉联赛(DHJ)', tier: 2, strength: 66, wage: 6500 },
            { clubName: '西班牙人U19', shortName: '西人19', league: '西班牙U19荣誉联赛(DHJ)', tier: 2, strength: 64, wage: 5800 },
            { clubName: '巴塞罗那U19', shortName: '巴萨19', league: '西班牙U19荣誉联赛(DHJ)', tier: 2, strength: 69, wage: 8500 },
            { clubName: '皇家马德里U19', shortName: '皇马19', league: '西班牙U19荣誉联赛(DHJ)', tier: 2, strength: 70, wage: 9000 },
            { clubName: '本菲卡U19', shortName: '本菲19', league: '葡萄牙U19青年锦标(Juniores A)', tier: 2, strength: 67, wage: 6000 },
            { clubName: '阿贾克斯U19', shortName: '阿贾19', league: '荷兰O19青年甲级(Eredivisie O19)', tier: 2, strength: 68, wage: 6800 },
          ].filter((t) => !(state.transferOffers || []).some((o) => o.clubName === t.clubName));
          if (targets.length) {
            const pickClub = pick(targets);
            state.transferOffers.unshift({
              id: `off_showcase_${Date.now()}_${randInt(10, 999)}`,
              clubName: pickClub.clubName,
              shortName: pickClub.shortName,
              league: pickClub.league,
              tier: pickClub.tier,
              strength: pickClub.strength,
              wage: Math.max(pickClub.wage, Math.round((state.club.wage || 2000) * 1.4)),
              signingBonus: 180000,
              transferFee: Math.max(500000, Math.round(calcMarketValue(state) * 0.9)),
              years: 3,
              isLoan: false,
              isShowcaseInvite: true,
              effectiveDate: state.date,
              newReleaseClause: 15000000,
            });
            addHighlight(state, '留洋试训', `在【${fixture.cupLabel}】直面欧洲豪门表现炸裂，【${pickClub.clubName}】火速发出留洋邀请！`);
            addLog(state, `✈️ 球探直通！凭【${fixture.cupLabel}】高光，【${pickClub.clubName}】向你发出留洋签约报价！`);
          }
        }
      }
      if (wonTie && fixture.cupStage === 'semi') {
        const lv = fixture.showcaseLevel || state.club.squadLevel || 'U19';
        const giants = [
          { name: '巴塞罗那', short: '巴萨', str: 69 }, { name: '皇家马德里', short: '皇马', str: 70 },
          { name: '马德里竞技', short: '马竞', str: 67 }, { name: '阿贾克斯', short: '阿贾', str: 68 },
          { name: '拜仁慕尼黑', short: '拜仁', str: 69 }, { name: '比利亚雷亚尔', short: '黄潜', str: 66 },
          { name: '西班牙人', short: '西人', str: 65 },
        ].filter((o) => `${o.name}${lv}` !== fixture.oppName && !state.club.name.includes(o.name));
        const fOpp = pick(giants);
        const ageMod = lv === 'U15' ? -15 : lv === 'U17' ? -9 : -2;
        state.fixtures.push({
          id: `fix_${y}_youth_intl_final`, round: 99, date: fixture.nextCupDate || `${ny}-05-18`,
          oppName: `${fOpp.name}${lv}`, oppShort: `${fOpp.short}${lv}`, oppStrength: clamp(fOpp.str + ageMod, 48, 74),
          isHome: false, type: fixture.nextCupType || `${fixture.cupLabel}决赛`, isKey: true, isCupFinal: true,
          isYouthShowcase: true, showcaseLevel: lv, cupGroup: 'youth_intl', cupStage: 'final',
          cupLabel: fixture.cupLabel, tourYear: Number(String(fixture.nextCupDate || `${ny}-05-18`).slice(0, 4)), trophyName: fixture.nextTrophy || `🏆 ${fixture.cupLabel}冠军`,
          played: false, skipped: false, result: null,
        });
        addLog(state, `🎉 历史性杀入【${fixture.nextCupType}】！决赛直面豪门梯队【${fOpp.name}${lv}】！`);
        state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
      } else if (!wonTie && fixture.cupStage === 'semi') {
        addLog(state, `💪 【${fixture.cupLabel}】虽惜败【${fixture.oppName}】，但与世界顶级梯队过招积累了宝贵经验！`);
      }
    } else if (fixture.cupGroup === 'intl_qual' || fixture.cupGroup === 'intl_group') {
      advanceNatCampaign(state, fixture, myGoals, oppGoals);
    } else if (fixture.cupGroup === 'olympic_group' || fixture.cupGroup === 'youth_nat_group') {
      advanceYouthOrOlympicCampaign(state, fixture, myGoals, oppGoals);
    } else if (fixture.cupGroup === 'olympic' || fixture.cupGroup === 'youth_nat') {
      const isOly = fixture.cupGroup === 'olympic';
      const camp = isOly ? state.olympicCampaign : state.youthNatCampaign;
      const tier = isOly ? 'olympic' : (fixture.youthTier || 'u20');
      const label = fixture.cupLabel || (isOly ? '奥运男足' : 'U20世青赛');
      if (wonTie) {
        if (camp) camp.beatenOpps = [...(camp.beatenOpps || []), fixture.oppName];
        const pool = getYouthNatOppPool(state.nat, tier).filter((o) => !(camp?.beatenOpps || []).includes(o.name));
        const nextOpp = pick(pool.length ? pool : getYouthNatOppPool(state.nat, tier));
        if (fixture.cupStage === 'qf') {
          const baseRef = fixture.date > state.date ? fixture.date : state.date;
          const nextFix = {
            id: `fix_${fixture.tourYear}_${tier}_sf`, round: isOly ? 436 : 416, date: addDays(baseRef, 3),
            oppName: nextOpp.name, oppShort: nextOpp.short, oppStrength: nextOpp.strength, isHome: false,
            type: `${label}半决赛`, isKey: true, cupGroup: fixture.cupGroup, cupStage: 'semi',
            cupLabel: label, tourYear: fixture.tourYear, isNationalMatch: true, isYouthNatMatch: true,
            isOlympic: isOly, isAsianGames: Boolean(fixture.isAsianGames), isOverageCallUp: Boolean(fixture.isOverageCallUp), youthTier: tier,
            played: false, skipped: false, result: null,
          };
          state.fixtures.push(nextFix);
          extendNatCamp(state, nextFix);
          addLog(state, `🎉 【${label}】晋级半决赛！对手：【${nextOpp.name}】！`);
        } else if (fixture.cupStage === 'semi') {
          const baseRef = fixture.date > state.date ? fixture.date : state.date;
          const nextFix = {
            id: `fix_${fixture.tourYear}_${tier}_final`, round: isOly ? 438 : 418, date: addDays(baseRef, 3),
            oppName: nextOpp.name, oppShort: nextOpp.short, oppStrength: nextOpp.strength, isHome: true,
            type: `${label}决赛`, isKey: true, isCupFinal: true, cupGroup: fixture.cupGroup, cupStage: 'final',
            cupLabel: label, tourYear: fixture.tourYear, isNationalMatch: true, isYouthNatMatch: true,
            isOlympic: isOly, isAsianGames: Boolean(fixture.isAsianGames), isOverageCallUp: Boolean(fixture.isOverageCallUp), youthTier: tier,
            trophyName: isOly ? `🥇 ${label}金牌` : `🏆 ${label}冠军`,
            played: false, skipped: false, result: null,
          };
          state.fixtures.push(nextFix);
          extendNatCamp(state, nextFix);
          addLog(state, `🔥 【${label}】挺进决赛！决战【${nextOpp.name}】争夺${isOly ? '金牌' : '冠军'}！`);
        }
        state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
      } else if (isOly && fixture.cupStage === 'semi') {
        const pool = getYouthNatOppPool(state.nat, 'olympic').filter((o) => !(camp?.beatenOpps || []).includes(o.name));
        const nextOpp = pick(pool.length ? pool : getYouthNatOppPool(state.nat, 'olympic'));
        const baseRef = fixture.date > state.date ? fixture.date : state.date;
        const bronzeFix = {
          id: `fix_${fixture.tourYear}_olympic_bronze`, round: 437, date: addDays(baseRef, 3),
          oppName: nextOpp.name, oppShort: nextOpp.short, oppStrength: nextOpp.strength, isHome: true,
          type: `${label}铜牌战`, isKey: true, isBronzeMatch: true, cupGroup: 'olympic', cupStage: 'bronze',
          cupLabel: label, tourYear: fixture.tourYear, isNationalMatch: true, isYouthNatMatch: true,
          isOlympic: true, isAsianGames: Boolean(fixture.isAsianGames), isOverageCallUp: Boolean(fixture.isOverageCallUp), youthTier: 'olympic',
          played: false, skipped: false, result: null,
        };
        state.fixtures.push(bronzeFix);
        extendNatCamp(state, bronzeFix);
        addLog(state, `💔 【${label}】半决赛惜败，即将迎战【${nextOpp.name}】争夺铜牌！`);
        state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
      } else if (!wonTie && !fixture.isBronzeMatch && !fixture.isCupFinal) {
        if (camp) camp.phase = 'eliminated';
        clearNatCampIfDone(state);
        setNatTournamentCooldown(state, label, fixture.date, 21);
        addLog(state, `💔 【${label}】止步于【${fixture.oppName}】，进入 21 天赛后休整期。`);
      } else if (fixture.isBronzeMatch || fixture.isCupFinal) {
        clearNatCampIfDone(state);
        setNatTournamentCooldown(state, label, fixture.date, 21);
      }
    } else if (fixture.cupGroup === 'euro_league') {
      advanceEuroCampaign(state, fixture, myGoals, oppGoals);
    } else if (fixture.cupGroup === 'mega_cwc_group') {
      advanceMegaCwcCampaign(state, fixture, myGoals, oppGoals);
    } else if (!wonTie && !fixture.isCupFinal) {
      if (fixture.cupGroup === 'euro' && state.euroCampaign) state.euroCampaign.phase = 'eliminated';
      if (fixture.cupGroup === 'mega_cwc' && state.cwcCampaign) state.cwcCampaign.phase = 'eliminated';
      if (fixture.cupGroup === 'intl_ko' && state.natCampaign) state.natCampaign.phase = 'eliminated';
      addLog(state, `💔 ${fixture.type}遗憾出局${aggTxt}！止步于【${fixture.oppName}】，本项杯赛之旅结束。`);
    } else if (wonTie && fixture.cupGroup === 'euro') {
      const cName = fixture.cupLabel || (state.club.tier >= 4 ? '欧冠' : '欧联杯');
      const fullEuroPool = euroPool;
      if (state.euroCampaign) {
        if (!state.euroCampaign.beatenOpps) state.euroCampaign.beatenOpps = [];
        state.euroCampaign.beatenOpps.push(fixture.oppName);
      }
      const beaten = state.euroCampaign?.beatenOpps || [];
      if (fixture.cupStage === 'playoff') {
        const nextOpp = pickProgressiveEuroOpp(fullEuroPool, 'r16', beaten);
        pushEuroTwoLegTie(state, { y, stage: 'r16', stageLabel: '16强', cName, round: 112, leg1Date: `${ny}-03-04`, leg2Date: `${ny}-03-11`, opp: nextOpp, leg1Home: true });
        addLog(state, `🎉 ${cName}附加赛突围${aggTxt}！16强两回合抽签对手：【${nextOpp.name}】${nextOpp.isOwnerDerby ? '（🔥老板德比！）' : nextOpp.isDarkHorse ? '（黑马球队！）' : ''}（实力 ${nextOpp.strength}）！`);
      } else if (fixture.cupStage === 'r16') {
        const nextOpp = pickProgressiveEuroOpp(fullEuroPool, 'qf', beaten);
        pushEuroTwoLegTie(state, { y, stage: 'qf', stageLabel: '8强', cName, round: 113, leg1Date: `${ny}-04-09`, leg2Date: `${ny}-04-16`, opp: nextOpp, leg1Home: Math.random() < 0.5 });
        addLog(state, `🎉 ${cName}16强晋级${aggTxt}！抽签结果：${cName}8强两回合 vs【${nextOpp.name}】${nextOpp.isOwnerDerby ? '（🔥老板德比！）' : nextOpp.isDarkHorse ? '（黑马晋级！）' : ''}（实力 ${nextOpp.strength}）！`);
      } else if (fixture.cupStage === 'qf') {
        const nextOpp = pickProgressiveEuroOpp(fullEuroPool, 'semi', beaten);
        pushEuroTwoLegTie(state, { y, stage: 'semi', stageLabel: '半决赛', cName, round: 114, leg1Date: `${ny}-04-30`, leg2Date: `${ny}-05-07`, opp: nextOpp, leg1Home: Math.random() < 0.5 });
        addLog(state, `🎉 ${cName}8强晋级${aggTxt}！抽签结果：${cName}半决赛两回合 vs【${nextOpp.name}】${nextOpp.isOwnerDerby ? '（🔥老板德比！）' : nextOpp.isDarkHorse ? '（黑马奇迹！）' : ''}（实力 ${nextOpp.strength}）！`);
      } else if (fixture.cupStage === 'semi') {
        const nextOpp = pickProgressiveEuroOpp(fullEuroPool, 'final', beaten);
        state.fixtures.push({ id: `fix_${y}_euro_final`, round: 302, date: `${ny}-05-30`, oppName: nextOpp.name, oppShort: nextOpp.short, oppStrength: nextOpp.strength, isHome: false, type: `${cName}决赛${nextOpp.isOwnerDerby ? '·老板德比' : ''}`, isKey: true, isCupFinal: true, cupGroup: 'euro', cupStage: 'final', cupLabel: cName, tourYear: ny, isOwnerDerby: Boolean(nextOpp.isOwnerDerby), trophyName: cName === '欧冠' ? '🏆 欧洲冠军联赛(欧冠)冠军' : `🏆 ${cName}冠军`, played: false, skipped: false, result: null });
        addLog(state, `🔥 杀入${cName}决赛${aggTxt}！决赛对手揭晓：【${nextOpp.name}】${nextOpp.isOwnerDerby ? '（🔥老板德比终局之战！）' : nextOpp.isDarkHorse ? '（大黑马决赛！）' : ''}（实力 ${nextOpp.strength}）！`);
      }
      state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
    } else if (wonTie && fixture.cupGroup === 'domestic' && fixture.cupStage === 'qf') {
      const domOpp = pick(oppSrc.filter((o) => o.name !== state.club.name));
      state.fixtures.push({ id: `fix_${y}_domcup_final`, round: 301, date: fixture.nextCupDate || `${ny}-04-26`, oppName: domOpp.name, oppShort: domOpp.short, oppStrength: getRealClubStrength(domOpp.name, 79), isHome: false, type: fixture.nextCupType, isKey: true, isCupFinal: true, tourYear: Number(String(fixture.nextCupDate || `${ny}-04-26`).slice(0, 4)), trophyName: fixture.nextTrophy, played: false, skipped: false, result: null });
      addLog(state, `🎉 晋级【${fixture.nextCupType}】！决赛对手揭晓：【${domOpp.name}】！`);
      state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
    } else if (wonTie && fixture.cupGroup === 'ic' && fixture.cupStage === 'semi') {
      // 年度版洲际杯（老世俱杯）每大洲仅 1 支冠军参赛：欧洲球队决赛必战非欧大洲冠军（南美/亚洲/非洲/北美），绝不可能巴黎 vs 皇马！
      const myIcRegion = getClubRegionByCountry(inferClubCountry(state.club, state.nat));
      const nonEuroIcPool = [
        { name: '弗拉门戈', short: '弗拉门戈', strength: 80 },
        { name: '帕尔梅拉斯', short: '帕尔梅拉斯', strength: 79 },
        { name: '博塔弗戈', short: '博塔弗戈', strength: 79 },
        { name: '河床', short: '河床', strength: 78 },
        { name: '博卡青年', short: '博卡青年', strength: 77 },
        { name: '利雅得新月', short: '利雅得新月', strength: 81 },
        { name: '阿尔阿赫利', short: '阿尔阿赫利', strength: 75 },
        { name: '蒙特雷', short: '蒙特雷', strength: 75 },
        { name: '帕丘卡', short: '帕丘卡', strength: 74 },
        { name: '浦和红钻', short: '浦和红钻', strength: 74 },
      ].filter((o) => o.name !== fixture.oppName && o.name !== state.club.name);
      const icPool = myIcRegion === '欧洲' ? nonEuroIcPool : euroPool.filter((o) => o.name !== fixture.oppName && o.name !== state.club.name);
      const nextOpp = pick(icPool.length ? icPool : nonEuroIcPool);
      state.fixtures.push({ id: `fix_${y}_ic_final`, round: 202, date: fixture.nextCupDate || `${y}-12-19`, oppName: nextOpp.name, oppShort: nextOpp.short || nextOpp.name, oppStrength: getRealClubStrength(nextOpp.name, nextOpp.strength || 82), isHome: false, type: fixture.nextCupType || '世俱杯(洲际)决赛', isKey: true, isCupFinal: true, cupGroup: 'ic', cupStage: 'final', tourYear: Number(String(fixture.nextCupDate || `${y}-12-19`).slice(0, 4)), trophyName: fixture.nextTrophy || '🌍 世俱杯(洲际杯)冠军', played: false, skipped: false, result: null });
      addLog(state, `🎉 杀入世俱杯(洲际)决赛！决赛跨洲对手揭晓：【${nextOpp.name}】！`);
      state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
    } else if (wonTie && fixture.cupGroup === 'mega_cwc') {
      const ny = fixture.tourYear || (y + 1);
      if (state.cwcCampaign) {
        if (!state.cwcCampaign.beatenOpps) state.cwcCampaign.beatenOpps = [];
        state.cwcCampaign.beatenOpps.push(fixture.oppName);
      }
      const beaten = new Set([state.club.name, ...(state.cwcCampaign?.beatenOpps || [])]);
      const nextStage = fixture.cupStage === 'r16' ? 'qf' : fixture.cupStage === 'qf' ? 'semi' : 'final';
      const nextOpp = pickProgressiveMegaCwcOpp(nextStage, state.club.name, beaten);
      if (fixture.cupStage === 'r16') {
        const dt = `${ny}-07-02` > state.date ? `${ny}-07-02` : addDays(state.date, 4);
        state.fixtures.push({ id: `fix_${ny}_mega_cwc_qf`, round: 350, date: dt, oppName: nextOpp.name, oppShort: nextOpp.short, oppStrength: getRealClubStrength(nextOpp.name, nextOpp.str), isHome: true, type: '超级大世俱杯8强', isKey: true, cupGroup: 'mega_cwc', cupStage: 'qf', tourYear: ny, played: false, skipped: false, result: null });
        addLog(state, `🎉 超级大世俱杯 16 强晋级！8 强抽签对手：【${nextOpp.name}】！`);
      } else if (fixture.cupStage === 'qf') {
        const dt = `${ny}-07-06` > state.date ? `${ny}-07-06` : addDays(state.date, 4);
        state.fixtures.push({ id: `fix_${ny}_mega_cwc_sf`, round: 351, date: dt, oppName: nextOpp.name, oppShort: nextOpp.short, oppStrength: getRealClubStrength(nextOpp.name, nextOpp.str), isHome: true, type: '超级大世俱杯半决赛', isKey: true, cupGroup: 'mega_cwc', cupStage: 'semi', tourYear: ny, played: false, skipped: false, result: null });
        addLog(state, `🎉 晋级超级大世俱杯半决赛！抽签对手：【${nextOpp.name}】！`);
      } else if (fixture.cupStage === 'semi') {
        const dt = `${ny}-07-13` > state.date ? `${ny}-07-13` : addDays(state.date, 5);
        state.fixtures.push({ id: `fix_${ny}_mega_cwc_final`, round: 352, date: dt, oppName: nextOpp.name, oppShort: nextOpp.short, oppStrength: getRealClubStrength(nextOpp.name, nextOpp.str), isHome: false, type: '超级大世俱杯决赛', isKey: true, isCupFinal: true, trophyName: '👑 32队超级大世俱杯冠军', tourYear: ny, played: false, skipped: false, result: null });
        addLog(state, `🔥 杀入 32 队超级大世俱杯决赛！对手揭晓：【${nextOpp.name}】！`);
      }
      state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
    } else if (wonTie && fixture.cupGroup === 'intl') {
      const intlName = fixture.cupLabel || '世界杯';
      const tourYear = fixture.tourYear || ny;
      if (state.natCampaign) {
        if (!state.natCampaign.beatenOpps) state.natCampaign.beatenOpps = [];
        state.natCampaign.beatenOpps.push(fixture.oppName);
      }
      const beaten = state.natCampaign?.beatenOpps || [];
      const oppCandidates = getIntlPoolExcluding(intlName, state.nat).filter((o) => !beaten.includes(o.name));
      const nextOpp = pick(oppCandidates.length ? oppCandidates : getIntlPoolExcluding(intlName, state.nat));
      // 黑马国家队国民狂热里程碑（FIFA ≥ 30 如中国队晋级淘汰赛触发全国沸腾！）
      if ((state.nat?.fifaRank || 50) >= 30 && ['r16', 'qf', 'semi'].includes(fixture.cupStage)) {
        const regAdd = fixture.cupStage === 'semi' ? 8 : fixture.cupStage === 'qf' ? 5 : 3;
        const intAdd = fixture.cupStage === 'semi' ? 14 : 9;
        state.nat.regPlayers = Number(((state.nat.regPlayers || 5) + regAdd).toFixed(1));
        state.nat.interest = Math.min(100, (state.nat.interest || 50) + intAdd);
        state.player.followers += regAdd * 60000;
        state.player.fame += regAdd * 6;
        addHighlight(state, '国民狂热', `率黑马【${state.nat.name}】杀入${intlName}下一轮！国内足球狂热+${intAdd}、青训注册+${regAdd}万！`);
        addLog(state, `🎉 【国民狂热】全国沸腾！【${state.nat.name}】注册球员+${regAdd}万，你的商业号召力飙升！`);
      }

      if (fixture.cupStage === 'r16') {
        const dt = `${tourYear}-07-03` > state.date ? `${tourYear}-07-03` : addDays(state.date, 4);
        state.fixtures.push({ id: `fix_${tourYear}_intl_qf`, round: 395, date: dt, oppName: nextOpp.name, oppShort: nextOpp.short, oppStrength: nextOpp.strength, isHome: false, type: `${intlName}1/4决赛`, isKey: true, cupGroup: 'intl', cupStage: 'qf', cupLabel: intlName, tourYear, isNationalMatch: true, played: false, skipped: false, result: null });
        addLog(state, `🎉 ${intlName}16强晋级！抽签对手：${intlName}1/4决赛 vs【${nextOpp.name}】！`);
      } else if (fixture.cupStage === 'qf') {
        const dt = `${tourYear}-07-08` > state.date ? `${tourYear}-07-08` : addDays(state.date, 4);
        state.fixtures.push({ id: `fix_${tourYear}_intl_sf`, round: 400, date: dt, oppName: nextOpp.name, oppShort: nextOpp.short, oppStrength: nextOpp.strength, isHome: true, type: `${intlName}半决赛`, isKey: true, cupGroup: 'intl', cupStage: 'semi', cupLabel: intlName, tourYear, isNationalMatch: true, played: false, skipped: false, result: null });
        addLog(state, `🎉 ${intlName}8强晋级！抽签对手：${intlName}半决赛 vs【${nextOpp.name}】！`);
      } else if (fixture.cupStage === 'semi') {
        const dt = `${tourYear}-07-15` > state.date ? `${tourYear}-07-15` : addDays(state.date, 5);
        state.fixtures.push({ id: `fix_${tourYear}_intl_final`, round: 401, date: dt, oppName: nextOpp.name, oppShort: nextOpp.short, oppStrength: nextOpp.strength, isHome: false, type: `${intlName}决赛`, isKey: true, isCupFinal: true, cupGroup: 'intl', cupStage: 'final', cupLabel: intlName, tourYear, isNationalMatch: true, trophyName: intlName === '世界杯' ? '👑 国际足联世界杯冠军' : `🏆 ${intlName}冠军`, played: false, skipped: false, result: null });
        addLog(state, `🔥 国家队杀入【${intlName}决赛】！决战【${nextOpp.name}】！`);
      }
      state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
    }
  }

  const trophyYear = fixture.tourYear || Number(String(fixture.date || '').slice(0, 4)) || state.seasonYear;

  // 严格判定真正的决赛（排除半决赛 / 1/4决赛 / 8强 / 铜牌战，杜绝“欧冠半冠军 / 1/4冠军”！）
  const isTrueFinal = Boolean(fixture.isCupFinal)
    && !fixture.isBronzeMatch
    && !/半决赛|1\/4决赛|8强|16强|32强|三四名|铜牌战/.test(fixture.type || '');
  const wonFinal = typeof result?.soWon === 'boolean' ? result.soWon : isWon;

  // 奥运铜牌战与奥运决赛银牌结算
  if (fixture.isOlympic && fixture.isBronzeMatch && wonFinal) {
    const ys = ensureYouthNatState(state);
    const title = `🥉 ${fixture.cupLabel || '奥运男足'}铜牌`;
    ys.medals.unshift({ year: trophyYear, medal: 'bronze', label: title });
    state.honors.unshift({ year: trophyYear, seasonYear: state.seasonYear, title, club: `${state.nat.name}国奥`, category: 'national' });
    addHighlight(state, '奥运夺牌', `率【${state.nat.name}国奥】拼下【${title}】！`);
    state.player.fame += 28;
    state.player.followers += 65000;
    state.nat.interest = clamp((state.nat.interest || 50) + 6, 0, 100);
    if (state.olympicCampaign) state.olympicCampaign.phase = 'bronze';
  } else if (fixture.isOlympic && fixture.isCupFinal) {
    const ys = ensureYouthNatState(state);
    if (wonFinal) {
      const title = `🥇 ${fixture.cupLabel || '奥运男足'}金牌`;
      ys.medals.unshift({ year: trophyYear, medal: 'gold', label: title });
      if (state.olympicCampaign) state.olympicCampaign.phase = 'champion';
    } else {
      const title = `🥈 ${fixture.cupLabel || '奥运男足'}银牌`;
      ys.medals.unshift({ year: trophyYear, medal: 'silver', label: title });
      state.honors.unshift({ year: trophyYear, seasonYear: state.seasonYear, title, club: `${state.nat.name}国奥`, category: 'national' });
      addHighlight(state, '奥运夺银', `随【${state.nat.name}国奥】勇夺【${title}】！`);
      state.player.fame += 32;
      state.player.followers += 75000;
      if (state.olympicCampaign) state.olympicCampaign.phase = 'silver';
    }
  }

  // 任意顶级杯赛/欧冠/国王杯/世俱杯/世界杯/超级杯决赛夺冠！
  if (isTrueFinal) {
    if (fixture.cupGroup === 'youth_nat' && state.youthNatCampaign) {
      state.youthNatCampaign.phase = wonFinal ? 'champion' : 'runner_up';
    } else if (fixture.cupGroup === 'intl_ko' && state.natCampaign) {
      state.natCampaign.phase = wonFinal ? 'champion' : 'runner_up';
    } else if (fixture.cupGroup === 'euro' && state.euroCampaign) {
      state.euroCampaign.phase = wonFinal ? 'champion' : 'runner_up';
    } else if (fixture.cupGroup === 'mega_cwc' && state.cwcCampaign) {
      state.cwcCampaign.phase = wonFinal ? 'champion' : 'runner_up';
    }
  }
  if (isTrueFinal && wonFinal) {
    const tName = fixture.trophyName || `${fixture.type.replace(/决赛.*$/, '')}冠军`;
    const isMega = /超级大世俱杯/.test(tName);
    const isHuge = /欧冠|世俱杯|世界杯|奥运/.test(tName);
    const isNatTrophy = Boolean(fixture.isNationalMatch || fixture.isYouthNatMatch || /世界杯|欧洲杯|亚洲杯|美洲杯|奥运|亚运|世青赛|亚青赛|欧青赛/.test(tName));
    state.honors.unshift({
      year: trophyYear,
      seasonYear: state.seasonYear,
      title: tName,
      club: fixture.isYouthNatMatch ? `${state.nat.name}${fixture.isOlympic ? '国奥' : '国青'}` : /世界杯|欧洲杯|亚洲杯|美洲杯/.test(tName) ? state.nat.name : state.club.name,
      category: isNatTrophy ? 'national' : 'club',
    });
    addHighlight(state, isHuge ? '封神夺冠' : '夺冠', `勇夺【${tName}】！！`);
    state.player.fame += isMega ? 60 : isHuge ? 45 : 20;
    state.player.followers += isMega ? 120000 : isHuge ? 85000 : 28000;
    state.player.cash += isMega ? 1200000 : isHuge ? 500000 : 120000;
  }

  // 决赛结束后结算该项赛事的个人金靴奖 / 助攻王（严格归入个人荣誉！）
  if (isTrueFinal) {
    const addPersonalOnce = (title, teamName) => {
      if (state.honors.some((h) => h.year === trophyYear && String(h.title || '').includes(title.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '')))) return;
      state.honors.unshift({ year: trophyYear, seasonYear: state.seasonYear, title, club: teamName, category: 'personal' });
      addHighlight(state, '个人荣誉', `荣膺 ${trophyYear}【${title}】！`);
      state.player.fame += 18;
      state.player.followers += 38000;
    };
    const isEuroFinal = fixture.cupGroup === 'euro' || /欧冠|亚冠精英|解放者杯/.test(fixture.type || '');
    if (isEuroFinal && !fixture.isNationalMatch) {
      const cLabel = fixture.cupLabel || (/亚冠精英/.test(fixture.type || '') ? '亚冠精英' : /解放者杯/.test(fixture.type || '') ? '解放者杯' : '欧冠');
      const euroMatches = (state.fixtures || []).filter((f) => f.played && f.result && (f.cupGroup === 'euro_league' || f.cupGroup === 'euro'));
      const sumG = euroMatches.reduce((acc, f) => acc + (f.result.pGoals || 0), 0);
      const sumA = euroMatches.reduce((acc, f) => acc + (f.result.pAssists || 0), 0);
      if (sumG >= 6) addPersonalOnce(`👟 ${cLabel}金靴奖`, state.club.name);
      if (sumA >= 4) addPersonalOnce(`🎯 ${cLabel}助攻王`, state.club.name);
    }
    const isIntlFinal = fixture.isNationalMatch && !fixture.isYouthNatMatch && /世界杯|欧洲杯|亚洲杯|美洲杯/.test(fixture.type || '');
    if (isIntlFinal) {
      const intlLabel = fixture.cupLabel || (/世界杯/.test(fixture.type || '') ? '世界杯' : /欧洲杯/.test(fixture.type || '') ? '欧洲杯' : /亚洲杯/.test(fixture.type || '') ? '亚洲杯' : '美洲杯');
      const intlMatches = (state.fixtures || []).filter((f) => f.played && f.result && (f.cupGroup === 'intl_group' || f.cupGroup === 'intl') && (!f.tourYear || f.tourYear === trophyYear));
      const sumG = intlMatches.reduce((acc, f) => acc + (f.result.pGoals || 0), 0);
      const sumA = intlMatches.reduce((acc, f) => acc + (f.result.pAssists || 0), 0);
      if (sumG >= 4) addPersonalOnce(`👟 ${intlLabel}金靴奖`, state.nat.name);
      if (sumA >= 3) addPersonalOnce(`🎯 ${intlLabel}助攻王`, state.nat.name);
    }
  }

  // 国家队正式比赛单独结算出场、进球、助攻与 FIFA 排名（青年国字号与奥运会严格不锁死成年 capTied！）
  if (fixture.isNationalMatch) {
    if (fixture.isYouthNatMatch) {
      const ys = ensureYouthNatState(state);
      const yt = fixture.youthTier || (fixture.isOlympic ? 'olympic' : 'u20');
      if (!didNotPlay) {
        if (yt === 'u17') { ys.u17Caps += 1; ys.u17Goals += pGoals; }
        else if (yt === 'u20') { ys.u20Caps += 1; ys.u20Goals += pGoals; }
        else if (yt === 'u23') { ys.u23Caps += 1; ys.u23Goals += pGoals; }
        else if (yt === 'olympic') { ys.olympicApps += 1; ys.olympicGoals += pGoals; }
      }
      if (isWon) {
        state.nat.interest = clamp((state.nat.interest || 50) + (yt === 'olympic' ? 4 : 2), 0, 100);
        state.nat.regPlayers = Number(((state.nat.regPlayers || 5) + (yt === 'olympic' ? 0.6 : 0.25)).toFixed(1));
        if (!didNotPlay) state.player.scoutHeat = clamp((state.player.scoutHeat || 0) + 6, 0, 100);
      }
      if (!didNotPlay && pGoals >= 1) {
        state.player.followers += yt === 'olympic' ? 18000 : 8000;
      }
    } else {
      if (!didNotPlay) {
        state.nat.caps += 1;
        state.nat.goals += pGoals;
        state.nat.assists += pAssists;
        if (state.nat.caps === 1) {
          addHighlight(state, '国字号', `首次披上【${state.nat.name}】战袍完成国际大赛首秀！`);
        }
        if (state.player.age >= 18) {
          if (!state.player.capTied) {
            state.player.capTied = true;
            addLog(state, `🔒 你已年满 18 岁代表【${state.nat.name}】出战正式国际比赛，按 FIFA 规则终身锁定唯一国家队！`);
          }
        }
      }
      applyNationalMatchRankUpdate(state, fixture, myGoals, oppGoals);
    }
    // 赛后检查该期国家队集训是否已全部结束，结束则自动归队俱乐部！
    clearNatCampIfDone(state);
  }

  // 仅成年队对阵劲敌或历史德比时才记录仇敌胜负恩怨（青年队与非德比弱旅不结仇！）
  if (!state.rivals) state.rivals = { clubs: {}, nemesis: null };
  const isBlowoutMercy = Boolean(result.noMercyMode) && (myGoals - oppGoals >= 4);
  if (isBlowoutMercy) state.noMercyUnlocked = true;
  const allowOppRival = canFormRivalry(state, fixture);
  const rivalEntry = allowOppRival ? state.rivals.clubs[fixture.oppName] : null;
  if (allowOppRival && (rivalEntry || fixture.type.includes('德比') || isBlowoutMercy || result.allOutRival)) {
    if (!state.rivals.clubs[fixture.oppName]) {
      state.rivals.clubs[fixture.oppName] = { heat: isBlowoutMercy ? 35 : 40, wins: 0, draws: 0, losses: 0, trashCount: 0 };
    }
    const rObj = state.rivals.clubs[fixture.oppName];
    if (isWon) rObj.wins += 1;
    else if (isDraw) rObj.draws += 1;
    else rObj.losses += 1;
    if (isBlowoutMercy) {
      rObj.heat = clamp(rObj.heat + 35, 0, 100);
      state.player.fame += 14;
      state.player.followers += 22000;
      addHighlight(state, '惨案制造机', `毫不留情制造 ${myGoals}-${oppGoals} 史诗惨案，${fixture.oppName}彻底气急败坏结下血海深仇！`);
    } else if (rObj.heat >= 50 && isWon) {
      state.player.fame += result.allOutRival ? 16 : 10;
      state.player.followers += result.allOutRival ? 20000 : 12000;
      state.player.morale = clamp(state.player.morale + 6, 20, 100);
      addHighlight(state, result.allOutRival ? '死干打脸' : '痛击死敌', `在火药味十足的仇敌战中击败${fixture.oppName}（${myGoals}-${oppGoals}），狠狠打了对手的脸！`);
    }
    if (state.rivals.nemesis && state.rivals.nemesis.clubName === fixture.oppName) {
      if (isWon) {
        state.rivals.nemesis.myWins += 1;
        if (result.allOutRival) state.rivals.nemesis.grudge = clamp(state.rivals.nemesis.grudge + 15, 0, 100);
      } else if (!isDraw) {
        state.rivals.nemesis.myLosses += 1;
      }
    }
  }

  // 临时抽调比赛结算 vs 普通梯队赛后触发新抽调
  let callUpSummary = null;
  if (fixture.isCallUp) {
    const cus = ensureCallUpState(state);
    const targetLv = fixture.targetLevel;
    const clubLabel = fixture.tempClubName || targetLv;
    const trustDelta = rating >= 8.0 ? 22 : (rating >= 7.2 || pGoals > 0 || pAssists > 0) ? 14 : rating >= 6.5 ? 7 : rating < 6.0 ? -4 : 3;
    const trustNow = clamp((cus.upperTrust[targetLv] || 0) + trustDelta, 0, 100);
    cus.upperTrust[targetLv] = trustNow;
    cus.stats.apps += 1;
    cus.stats.goals += pGoals;
    cus.stats.assists += pAssists;
    cus.stats.bestRating = Math.max(cus.stats.bestRating || 0, rating);

    const nextLad = SQUAD_LADDER.find((l) => l.id === targetLv);
    const ovr = calcOvr(state.player);
    const canPromoteNow = Boolean(
      nextLad
      && nextLad.id !== state.club.squadLevel
      && (
        (trustNow >= 55 && rating >= 7.0)
        || ((rating >= 8.4 || pGoals >= 2) && (tiersSkipped === 1 || ovr >= nextLad.minOvr - 6 || state.godMode))
        || (ovr >= nextLad.minOvr - 2 && (rating >= 7.3 || pGoals > 0 || pAssists > 0))
      )
    );

    let promoted = false;
    let spellRemaining = 0;
    if (canPromoteNow) {
      promoted = promotePlayerToSquadTier(state, targetLv, `在${fixture.type}中打出 ${rating.toFixed(1)} 分（信任 ${trustNow}/100）`);
      cus.activeSpell = null;
      cus.cooldownUntil = addDays(state.date, 10);
    } else if (cus.activeSpell && cus.activeSpell.matchesLeft > 1 && !state.pendingFirstTeamCall) {
      cus.activeSpell.matchesLeft -= 1;
      spellRemaining = cus.activeSpell.matchesLeft;
      const sp = cus.activeSpell;
      const nextMatchNo = sp.matchesTotal - sp.matchesLeft + 1;
      const nextFix = buildCallUpFixtureObj(state, sp, addDays(state.date, randInt(3, 5)), nextMatchNo);
      state.pendingFirstTeamCall = {
        ...sp,
        spellMatches: sp.matchesTotal,
        fixture: nextFix,
      };
      addLog(state, `🔁 临时抽调继续！因表现认可，【${clubLabel}】继续留你出战下一场（余 ${spellRemaining} 场）！`);
    } else {
      cus.activeSpell = null;
      cus.cooldownUntil = addDays(state.date, 14);
      addLog(state, `🔙 完成【${clubLabel}】临时抽调（评分 ${rating.toFixed(1)}，信任 ${trustNow}/55），暂回原梯队继续锤炼！`);
    }

    cus.history.unshift({
      date: state.date,
      targetLevel: targetLv,
      clubName: clubLabel,
      oppName: fixture.oppName,
      score: `${myGoals}-${oppGoals}`,
      pGoals,
      pAssists,
      rating,
      reason: fixture.callUpReason || '临时抽调',
      promoted,
    });
    cus.history = cus.history.slice(0, 8);
    callUpSummary = {
      targetLevel: targetLv,
      clubName: clubLabel,
      trustDelta,
      trustNow,
      promoted,
      spellRemaining,
      tempBonus: fixture.tempBonus || 0,
      returnedToOwnClub: !promoted && spellRemaining === 0,
    };
  } else if (state.club.squadLevel !== '一线队' && !state.pendingFirstTeamCall) {
    maybeTriggerTempCallUp(state, 'match');
  }

  // 每踢完一场正式/征召比赛至少推进 1 天，避免时间停在原地，并同步检查孕期到期分娩
  state.date = addDays(state.date, 1);
  state.selectedMonth = Number(state.date.split('-')[1]);
  checkDuePregnancies(state);

  let headline = buildMediaHeadline({
    playerName: state.player.name,
    oppName: fixture.oppName,
    myGoals, oppGoals, pGoals, pAssists, rating,
    isDerby: fixture.type.includes('德比'),
    isWon,
    playerPos: state.player.position,
  });
  const oppOwnedClubs = [...(state.empire?.ownedClubs || []), state.empire?.ownedClub].filter((c) => c && c.name === fixture.oppName && c.name !== state.club.name);
  if (fixture.isOwnerDerby || oppOwnedClubs.length > 0) {
    // 同步把真实「老板德比」比分写回对应私人俱乐部战报（例如曼城 6-0 巴萨 → 巴萨私队显示 欧冠·负 0-6 vs 曼彻斯特城！）
    const seenOc = new Set();
    oppOwnedClubs.forEach((oClub) => {
      if (seenOc.has(oClub)) return;
      seenOc.add(oClub);
      if (!Array.isArray(oClub.recentMatches)) oClub.recentMatches = [];
      const compShort = String(fixture.cupLabel || fixture.type || '欧冠').replace(/联赛阶段.*|16强|8强|半决赛|决赛|·老板德比/g, '').trim() || '欧冠';
      const dup = oClub.recentMatches.some((m) => m && m.date === fixture.date && m.opp === state.club.name);
      if (!dup) {
        oClub.recentMatches.unshift({
          comp: compShort,
          score: `${oppGoals}-${myGoals}`,
          tag: oppGoals > myGoals ? '胜' : oppGoals === myGoals ? '平' : '负',
          opp: state.club.name,
          date: fixture.date,
          scorer: '',
          isOwnerDerby: true,
        });
        oClub.recentMatches = oClub.recentMatches.slice(0, 6);
      }
    });
    headline = `【足坛奇景·老板德比】${state.player.name}代表${state.club.shortName}在${fixture.type}中 ${myGoals}-${oppGoals} 对决自己控股的【${fixture.oppName}】，赛后笑称：“赢了心疼公账，输了心疼奖杯！”`;
    state.player.fame += 22;
    state.player.followers += 180000;
    addHighlight(state, '老板德比', `在${fixture.type}中亲手对阵自己创立/收购的俱乐部【${fixture.oppName}】（${myGoals}-${oppGoals}）！`);
  } else if (result.noMercyMode && myGoals - oppGoals >= 4) {
    headline = `【史诗惨案】${myGoals}-${oppGoals}！${state.player.name}打花${fixture.oppShort}仍不松油门，赛后一脸茫然：“合同写了踢满90分钟，不明白对面为什么哭了。”`;
  } else if (result.allOutRival && isWon && state.rivals?.clubs?.[fixture.oppName]?.heat >= 50) {
    headline = `【死干到底】${state.player.name}红眼硬刚打爆死敌${fixture.oppShort}（${myGoals}-${oppGoals}），赛后冷笑：“别讲大道理，干就完了！”`;
  }
  if (!didNotPlay) {
    addLog(state, `${fixture.type} ${myGoals}-${oppGoals} vs ${fixture.oppShort} | 评分 ${rating.toFixed(1)}（${pGoals}球${pAssists}助）`);
  }

  return {
    perfXp,
    bonusCash,
    fameDelta,
    followerDelta,
    leveledUp: lv.leveledUp,
    headline,
    callUpSummary,
  };
}

// 快速模拟一场非焦点赛（跳过时调用）
export function quickSimulateMatch(state, fixture) {
  const ovr = calcOvr(state.player);
  const myTeamStr = fixture.isNationalMatch ? state.nat.strength : (fixture.tempClubStrength || state.club.strength);
  const diff = (myTeamStr + (ovr - 60) * 0.22) - fixture.oppStrength;
  const isInjuredOut = (state.player?.injuryDays || 0) > 0;
  const banBucket = getFixtureSuspendBucket(fixture);
  const isSuspendedOut = getSuspendMatchesLeft(state, fixture) > 0;
  const isUnableOut = isInjuredOut || isSuspendedOut;
  const isStarter = (fixture.isCallUp ? fixture.callUpRole === 'starter' : state.club.roleStatus === 'starter') && !isUnableOut;
  const isSub = (fixture.isCallUp ? fixture.callUpRole !== 'starter' : state.club.roleStatus === 'sub') && !isUnableOut;

  let myGoals = (!isUnableOut && state.godMode)
    ? randInt(4, 7)
    : Math.max(0, Math.round(1.35 + diff * 0.08 + (Math.random() - 0.35) * 2.2));
  let oppGoals = (!isUnableOut && state.godMode)
    ? (Math.random() < 0.35 ? 1 : 0)
    : Math.max(0, Math.round(1.2 - diff * 0.08 + (Math.random() - 0.35) * 2.0));
  if (isUnableOut || !state.godMode) {
    if (myGoals > 6) myGoals = 6;
  }
  if (oppGoals > 5) oppGoals = 5;

  let pGoals = 0;
  let pAssists = 0;
  if (!isUnableOut && state.godMode) {
    pGoals = clamp(myGoals - randInt(0, 2), 2, 6);
    pAssists = randInt(1, 2);
  } else if (isStarter || isSub) {
    const pos = state.player.position;
    const gChance = pos === 'ST' ? 0.5 : pos === 'LW' || pos === 'RW' ? 0.36 : pos === 'CAM' ? 0.28 : pos === 'CM' ? 0.14 : pos === 'GK' ? 0.01 : 0.06;
    const dutyBoost = (state.club.isPenaltyTaker ? 0.09 : 0) + (state.club.isFreeKickTaker ? 0.05 : 0) + (state.nextMatchRevengeBuff ? 0.12 : 0);
    const aChance = pos === 'CAM' ? 0.42 : pos === 'LW' || pos === 'RW' ? 0.34 : pos === 'CM' ? 0.28 : (pos === 'LB' || pos === 'RB') ? 0.24 : pos === 'ST' ? 0.2 : pos === 'CDM' ? 0.12 : pos === 'GK' ? 0.02 : 0.06;
    const mult = isStarter ? 1 : 0.55;
    for (let i = 0; i < Math.max(1, myGoals); i++) {
      if (Math.random() < (gChance + dutyBoost) * mult * clamp(ovr / 68, 0.6, 1.45)) pGoals += 1;
      if (Math.random() < aChance * mult * clamp(ovr / 68, 0.6, 1.45)) pAssists += 1;
    }
    pGoals = Math.min(pGoals, myGoals);
  }

  // 快速模拟遇到决赛/单场淘汰赛或两回合次回合总比分战平 → 自动补模拟加时与点球分胜负，绝不再把 2-2 平局直接判负！
  const isSimLeg1 = fixture.leg === 1;
  const isSimLeg2 = fixture.leg === 2;
  const isSimKo = !isSimLeg1 && Boolean(
    isSimLeg2
    || fixture.isCupFinal
    || (fixture.cupGroup && ['euro', 'domestic', 'ic', 'mega_cwc', 'intl', 'intl_ko', 'youth_nat', 'youth_euro', 'youth_intl'].includes(fixture.cupGroup) && fixture.cupStage !== 'group' && fixture.cupStage !== 'league')
    || /决赛|半决赛|1\/4|8强|16强|铜牌战/.test(fixture.type || '')
  );
  const simAggMy = isSimLeg2 ? (Number(fixture.firstLegMy || 0) + myGoals) : myGoals;
  const simAggOpp = isSimLeg2 ? (Number(fixture.firstLegOpp || 0) + oppGoals) : oppGoals;
  let wentExtraTime = false;
  let wentShootout = false;
  let soWon = undefined;
  if (isSimKo && simAggMy === simAggOpp) {
    wentExtraTime = true;
    const etRoll = Math.random();
    if (etRoll < 0.32) { myGoals += 1; }
    else if (etRoll < 0.56) { oppGoals += 1; }
    else {
      wentShootout = true;
      soWon = (!isUnableOut && state.godMode) ? true : Math.random() < 0.52;
      if (soWon) myGoals += 1;
      else oppGoals += 1;
      addLog(state, `🥅 【${fixture.type}】120 分钟加时战平，点球大战${soWon ? '惊险胜出' : '遗憾惜败'}（终场记分 ${myGoals}-${oppGoals}）！`);
    }
  }

  // 对标 WhoScored 真实梅西尺度：3球 / 2球1助 / 1球2助（不输球）可冲高分与 10.0；3球1助 / 4球大概率 10.0！
  const rawPerf = (myGoals > oppGoals ? 0.45 : myGoals === oppGoals ? 0.08 : -0.35) + pGoals * 0.68 + pAssists * 0.45 + (state.godMode ? 0.45 : 0) + (Math.random() - 0.45) * 0.6;
  const curved = rawPerf >= 0
    ? 6.3 + 3.85 * (1 - Math.exp(-rawPerf / 2.2))
    : 6.3 + rawPerf;
  const messiSim = !isUnableOut && myGoals >= oppGoals && (
    pGoals >= 3
    || (pGoals >= 2 && pAssists >= 1)
    || (pGoals >= 1 && pAssists >= 2)
  );
  const godSim = !isUnableOut && Boolean(state.godMode) && (pGoals >= 3 || (pGoals >= 2 && pAssists >= 1));
  const simOut = (messiSim || godSim) && curved >= 9.2
    ? Math.min(10.0, curved + (pGoals >= 4 || (pGoals >= 3 && pAssists >= 1) ? 0.85 : 0.5))
    : curved;
  const rating = isUnableOut ? 0 : clamp(Number(simOut.toFixed(1)), 4.5, (messiSim || godSim) ? 10.0 : 9.7);
  const isMvp = !isUnableOut && (rating >= 8.3 || pGoals >= 2);

  const result = {
    myGoals, oppGoals, pGoals, pAssists, rating, isMvp,
    didNotPlay: isUnableOut,
    didNotPlayReason: isInjuredOut ? 'injury' : isSuspendedOut ? 'suspended' : '',
    wentExtraTime,
    wentShootout,
    ...(typeof soWon === 'boolean' ? { soWon } : {}),
    yellow: (isUnableOut || state.godMode) ? 0 : (Math.random() < 0.12 ? 1 : 0),
    red: 0,
    injuryDays: 0,
    highlights: [],
  };
  if (isInjuredOut && state.player.injuryDays > 0) {
    state.player.injuryDays = Math.max(0, state.player.injuryDays - 1);
  }
  if (isSuspendedOut && state.player.suspensions?.[banBucket] > 0) {
    state.player.suspensions[banBucket] = Math.max(0, state.player.suspensions[banBucket] - 1);
  }
  const summary = commitMatchResult(state, fixture, result);
  return { result, summary };
}

// 计算两个 YYYY-MM-DD 日期之间的天数差（UTC 安全，杜绝时区偏差）
function diffUtcDays(fromStr, toStr) {
  const [y1, m1, d1] = fromStr.split('-').map(Number);
  const [y2, m2, d2] = toStr.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

// 真实转会窗口状态判定：夏窗（7月1日-8月31日）/ 冬窗（1月1日-1月31日）/ 闭窗期
export function getTransferWindowStatus(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m === 7 || m === 8) {
    const endDate = `${y}-08-31`;
    return {
      isOpen: true,
      type: 'summer',
      label: '夏窗开启',
      endDate,
      daysLeft: diffUtcDays(dateStr, endDate) + 1,
      isDeadlineDay: m === 8 && d >= 29,
      nextWindowName: '夏窗',
      nextWindowDate: dateStr,
      daysToNext: 0,
    };
  }
  if (m === 1) {
    const endDate = `${y}-01-31`;
    return {
      isOpen: true,
      type: 'winter',
      label: '冬窗开启',
      endDate,
      daysLeft: diffUtcDays(dateStr, endDate) + 1,
      isDeadlineDay: d >= 29,
      nextWindowName: '冬窗',
      nextWindowDate: dateStr,
      daysToNext: 0,
    };
  }
  const nextWindowName = (m >= 2 && m <= 6) ? '夏窗' : '冬窗';
  const nextWindowDate = (m >= 2 && m <= 6) ? `${y}-07-01` : `${y + 1}-01-01`;
  return {
    isOpen: false,
    type: 'closed',
    label: '转会窗关闭',
    endDate: null,
    daysLeft: 0,
    isDeadlineDay: false,
    nextWindowName,
    nextWindowDate,
    daysToNext: Math.max(1, diffUtcDays(dateStr, nextWindowDate)),
  };
}

// 博斯曼法则：合同剩 ≤1 年且处于 1~6 月时，可提前免费签下夏窗免签预合同
export function canSignBosmanFree(state) {
  const m = Number(state.date.split('-')[1]);
  return (state.club.contractYears || 0) <= 1 && m >= 1 && m <= 6;
}

// 动态生成转会 / 租借报价（遵循真实夏窗/冬窗/压哨关窗日与博斯曼免签预合同规则！）
export function maybeGenerateTransferOffers(state, force = false) {
  const ovr = calcOvr(state.player);
  const heat = state.player.scoutHeat;
  const win = getTransferWindowStatus(state.date);
  const bosman = canSignBosmanFree(state);
  const maxOffers = (ovr >= 85 || heat >= 85) ? 10 : (ovr >= 76 || heat >= 65) ? 7 : (ovr >= 65 || heat >= 45) ? 5 : 3;

  // 若已有锁定的待生效预签合同，不再刷出新报价
  if (state.pendingTransfer) return;

  // 闭窗期被动刷新概率更低，开窗期（尤其压哨关窗日）各队抢人更积极
  const passiveChance = win.isDeadlineDay ? 0.85 : win.isOpen ? 0.55 : (heat >= 55 ? 0.25 : 0.14);
  if (!force && (state.transferOffers.length >= maxOffers || Math.random() > passiveChance)) return;

  const agentObj = AGENTS_POOL.find((a) => a.id === state.agentId) || AGENTS_POOL[0];
    const targetTierNum = ovr >= 80 ? 4 : ovr >= 70 ? 3 : ovr >= 60 ? 2 : 1;
    // 确保低总评小妖（OVR < 60）不会莫名收到欧冠豪门报价
    const effectiveMaxTier = ovr >= 78 ? 4 : ovr >= 66 ? 3 : ovr >= 56 ? 2 : 1;
    const candidates = CLUB_TIERS.filter((t) => Math.abs(t.tier - targetTierNum) <= 1 && t.tier <= effectiveMaxTier && t.tier >= Math.min(state.club.tier, targetTierNum));
  const pool = candidates.flatMap((t) => t.clubs.filter((c) => c.name !== state.club.name).map((c) => ({ clubOpt: c, tierObj: t })));
  // 经纪人影响豪门权重（门德斯风把 T4 豪门前排概率拉高！）
  const shuffled = [...pool].sort((a, b) => {
    const wa = (a.tierObj.tier >= 4 ? agentObj.giantMult : 1.0) * Math.random();
    const wb = (b.tierObj.tier >= 4 ? agentObj.giantMult : 1.0) * Math.random();
    return wb - wa;
  });

  const wantBatch = force ? Math.min(maxOffers - state.transferOffers.length, Math.max(2, Math.floor(maxOffers / 2))) : 1;
  const addedNames = [];

  for (const { clubOpt, tierObj } of shuffled) {
    if (addedNames.length >= Math.max(1, wantBatch) || state.transferOffers.length >= maxOffers) break;
    if (state.transferOffers.some((o) => o.clubName === clubOpt.name)) continue;

    const myMv = calcMarketValue(state);
    const minRealClause = calcRealisticReleaseClause(state, { mv: myMv });
    const myClause = Math.max(state.club.releaseClause || 0, minRealClause);
    const isLoan = isLoanFlag(tierObj.tier, state.club.tier, state.player.age);
    const isFreePre = bosman && !isLoan;
    const isPreAgreement = !win.isOpen || isFreePre;
    const effectiveDate = isFreePre ? `${state.date.split('-')[0]}-07-01` : (win.isOpen ? state.date : win.nextWindowDate);
    // 只有违约金在合理可砸开范围（≤ 身价 2.6 倍）时，买方才可能直接激活违约金强挖！
    const clauseAffordable = myClause <= myMv * 2.6;
    const clauseBaseOdds = clauseAffordable ? (win.isDeadlineDay ? 0.42 : 0.25) : 0.0;
    const triggeredClause = !isFreePre && tierObj.tier >= state.club.tier && !isLoan && (Math.random() < clauseBaseOdds);
    const transferFee = isFreePre
      ? 0
      : triggeredClause
        ? myClause
        : Math.max(500000, Math.round((myMv * (0.98 + Math.random() * 0.36)) / 500000) * 500000);
    // 判断是否为「情怀球队」（母队青训 / 曾共赢奖杯的老东家 / 28岁后海归家乡球队）
    const acObj = ACADEMIES.find((a) => a.id === state.player.academyId);
    const acBase = (acObj?.clubName || '').replace(/(U19|U17|U15|B队|二队)$/, '');
    const isMotherClub = Boolean(acBase && clubOpt.name.includes(acBase));
    const isFormerTrophyClub = (state.honors || []).some((h) => h.club === clubOpt.name);
    const isHomeReturn = state.player.age >= 28 && state.nat?.name === '中国' && /中超/.test(tierObj.league) && !/中超/.test(state.club.league);
    const isNostalgia = !isLoan && (isMotherClub || isFormerTrophyClub || isHomeReturn);

    // 真实巅峰期工资规则：30岁及以下巅峰期挖人，周薪必须高于当前工资（+12%~+28%），唯有情怀球队可降薪回归！
    const ovrWageMult = ovr >= 93 ? 4.0 : ovr >= 89 ? 3.2 : ovr >= 85 ? 2.4 : ovr >= 80 ? 1.85 : ovr >= 74 ? 1.3 : ovr >= 68 ? 1.0 : 0.78;
    const isPrime = state.player.age <= 30;
    const buyerFinance = getClubFinanceTier(clubOpt.name, tierObj.tier);
    const primeMinMult = isFreePre ? 1.24 : buyerFinance >= 4 ? (1.18 + Math.random() * 0.1) : (1.12 + Math.random() * 0.08);
    const wageRaw = isNostalgia
      ? Math.max(clubOpt.wage * ovrWageMult * 0.9, state.club.wage * 0.72)
      : isPrime
        ? Math.max(clubOpt.wage * ovrWageMult, state.club.wage * primeMinMult)
        : state.player.age <= 32
          ? Math.max(clubOpt.wage * ovrWageMult, state.club.wage * 1.02)
          : Math.max(clubOpt.wage * ovrWageMult, state.club.wage * 0.8);
    const finalOfferWage = Math.round((wageRaw * (1 + (agentObj.wageBonus || 0))) / 1000) * 1000;
    const bonusBase = finalOfferWage * (6 + tierObj.tier * 3);
    const signingBonus = Math.round((bonusBase * (isFreePre ? 1.6 : win.isDeadlineDay ? 1.18 : 1.0)) / 10000) * 10000;
    const newClause = calcRealisticReleaseClause(state, { mv: myMv, tier: tierObj.tier, league: tierObj.league, clubName: clubOpt.name });
    const offer = {
      id: `off_${Date.now()}_${randInt(10, 9999)}_${addedNames.length}`,
      clubName: clubOpt.name,
      shortName: clubOpt.short,
      league: tierObj.league,
      tier: tierObj.tier,
      strength: clubOpt.strength,
      wage: finalOfferWage,
      signingBonus,
      transferFee,
      triggeredClause,
      isNostalgia: isNostalgia && finalOfferWage < state.club.wage,
      nostalgiaReason: isMotherClub ? '青训母队' : isFormerTrophyClub ? '昔日冠军老东家' : '家乡归乡',
      freeTransfer: isFreePre,
      isPreAgreement,
      effectiveDate,
      windowType: win.type,
      deadlineDay: win.isDeadlineDay,
      newReleaseClause: Math.max(transferFee * 2, newClause),
      years: randInt(2, 4),
      isLoan,
    };
    state.transferOffers.unshift(offer);
    addedNames.push(offer.clubName);
    const tagTxt = isFreePre ? '🆓免签预合同' : win.isDeadlineDay ? '🔥压哨报价' : isPreAgreement ? '📝预签意向' : offer.isLoan ? '租借' : offer.triggeredClause ? '⚡违约金强挖' : '转会';
    addLog(state, `收到【${offer.clubName}】的${tagTxt}报价（周薪 ${formatMoney(offer.wage)} · 转会费 ${formatMoney(offer.transferFee)}）！`);
  }
}

function isLoanFlag(offerTier, curTier, age) {
  return offerTier <= curTier && age <= 21 && Math.random() < 0.45;
}

// 计算转会签约谈判成功率（实力越强、球探热度越高，越能狮子大开口！）
export function calcOfferNegotiationChance(state, offer, wageMult = 1.0, clauseMode = 'std') {
  const ovr = calcOvr(state.player);
  const strengthGap = ovr - offer.strength;
  const avgForm = state.recentRatings.length
    ? state.recentRatings.reduce((a, b) => a + b, 0) / state.recentRatings.length
    : 6.5;
  let base = 88;
  if (wageMult <= 0.92) base += 12;
  else if (wageMult >= 1.28) base -= 38;
  else if (wageMult >= 1.14) base -= 18;
  if (clauseMode === 'low') base -= 12;
  else if (clauseMode === 'high') base += 10;
  base += strengthGap * 2.2 + (avgForm - 6.5) * 8 + (state.player.scoutHeat - 40) * 0.2;
  return state.godMode ? 98 : clamp(Math.round(base), 22, 99);
}

// 内部执行：正式完成注册、更换俱乐部、重算阵容/积分榜/赛程
function executeTransferNow(state, payload) {
  // 转会前先保存老东家所有队友的友情好感度（未来无论在哪支队重逢，死党友情永不丢失！）
  if (!state.friendships) state.friendships = {};
  if (!state.worldRosterMoves) state.worldRosterMoves = {};
  [...(state.club?.squad || []), ...(state.club?.bench || [])].forEach((tm) => {
    if (tm && !tm.isMe && tm.name) {
      const baseN = tm.origName || tm.name;
      state.friendships[baseN] = Math.max(state.friendships[baseN] ?? 0, tm.affinity ?? 58);
    }
  });

  state.club.name = payload.clubName;
  state.club.baseName = payload.clubName.replace(/(U15|U17|U19|二队|B队)$/g, '').trim();
  state.club.leaguePoolOverride = payload.leaguePoolOverride || null;
  state.club.country = payload.country || inferClubCountry({ name: payload.clubName, leaguePoolOverride: payload.leaguePoolOverride }, state.nat);
  state.club.seasonsAtClub = 1;
  state.club.captainRole = 'none';
  state.club.statueEarned = false;
  state.club.shirtRetired = false;
  state.club.shortName = payload.shortName;
  state.club.league = payload.league;
  state.club.tier = payload.tier;
  state.club.strength = payload.strength;
  state.club.wage = payload.wage;
  state.club.contractYears = payload.years;
  state.club.releaseClause = payload.newReleaseClause;
  state.club.squadLevel = payload.clubName.includes('U19') ? 'U19' : payload.clubName.includes('B队') || payload.clubName.includes('二队') || payload.clubName.includes('U23') ? '二队/B队' : '一线队';
  state.club.isCaptain = false;
  state.club.formation = pick(Object.keys(FORMATIONS));
  state.player.cash += payload.signingBonus;
  state.player.scoutHeat = 22;
  state.player.fame += payload.tier * 5;
  state.transferOffers = [];
  state.pendingTransfer = null;
  state.clubTransfers = [];
  state.club.loanedOut = [];

  const built = buildSquad(state.club.name, state.club.strength, state.club.formation, state.player.position, state.player.name, calcOvr(state.player));
  let newSquad = built.squad;
  let newBench = built.bench;

  // 应用全球转会账本：移除已转走的人、加入转来本队的人（如昔日队友保·维克托去了切尔西，你转会切尔西就能重逢！）
  const moves = state.worldRosterMoves || {};
  const matchesClub = (a, b) => Boolean(a && b && (a === b || a.includes(b) || b.includes(a)));
  newBench = newBench.filter((p) => {
    const mv = moves[p.origName || p.name];
    return !mv || matchesClub(mv.club, payload.clubName);
  });
  const haveNames = new Set([...newSquad.map((p) => p.origName || p.name), ...newBench.map((p) => p.name), state.player.name]);
  const reunions = [];
  const curYrTf = Number(state.seasonYear) || 2026;
  newSquad.forEach((p) => {
    if (p && !p.isMe) p.age = getCanonicalRealAge(p.origName || p.name, p.age || 25, curYrTf);
  });
  newBench.forEach((p) => {
    if (p && !p.isMe) p.age = getCanonicalRealAge(p.origName || p.name, p.age || 25, curYrTf);
  });
  Object.values(moves).forEach((mv) => {
    if (mv && matchesClub(mv.club, payload.clubName) && !haveNames.has(mv.name)) {
      const mvYr = Number(mv.seasonYear) || Number(String(mv.date || '').slice(0, 4)) || curYrTf;
      const realAge = getCanonicalRealAge(mv.name, (mv.age || 24) + Math.max(0, curYrTf - mvYr), curYrTf);
      const oldAff = state.friendships[mv.name];
      const roleLabel = POSITIONS[mv.pos]?.label || mv.pos || '中场';
      const isOldFriend = oldAff !== undefined && oldAff >= 65;
      newBench.unshift({
        id: `world_${mv.date || 'x'}_${mv.name}`,
        name: mv.name,
        origName: mv.name,
        role: mv.pos || 'CM',
        label: roleLabel,
        age: realAge,
        ovr: mv.ovr || 74,
        origOvr: mv.ovr || 74,
        pa: mv.pa || Math.max(mv.ovr || 74, (mv.ovr || 74) + 2),
        affinity: oldAff ?? 58,
        injuryDays: 0,
        isNewSigning: true,
        isOldFriend,
        joinedSeason: state.seasonYear,
        evolved: true,
        isMe: false,
      });
      haveNames.add(mv.name);
      if (isOldFriend) reunions.push(`${mv.name}(${oldAff})`);
    }
  });

  // 恢复新队所有球员中曾认识的老友友情值！
  [...newSquad, ...newBench].forEach((p) => {
    const baseN = p.origName || p.name;
    if (state.friendships[baseN] !== undefined) {
      p.affinity = state.friendships[baseN];
      if (p.affinity >= 65 && !p.isMe) {
        p.isOldFriend = true;
        if (!reunions.some((r) => r.startsWith(baseN))) reunions.push(`${baseN}(${p.affinity})`);
      }
    }
  });

  state.club.squad = newSquad;
  state.club.bench = newBench;
  state.club.roleStatus = built.roleStatus;
  if (reunions.length) {
    addHighlight(state, '老友重逢', `在【${payload.clubName}】重逢昔日并肩作战的老友：${reunions.slice(0, 3).join('、')}！`);
    addLog(state, `🤝 【老友重逢】在【${payload.clubName}】遇到老熟人：${reunions.join('、')}，友情值完整保留！`);
  }

  // 转会后同步刷新“是否效力自家控股俱乐部”标记并清理旧东家私人俱乐部阵容里的本人残留，同时清空上家夺冠资格！
  const allOwnedAfter = [...(state.empire?.ownedClubs || []), state.empire?.ownedClub].filter(Boolean);
  const stillPlayingOwn = allOwnedAfter.some((oc) => isPlayingForOwnedClub(state, oc));
  state.club.isOwnedByMe = stillPlayingOwn;
  if (stillPlayingOwn) state.club.releaseClause = 0;
  detachPlayerFromOtherOwnedClubs(state);
  state.lastSeasonQual = null;

  // 按新东家真实赛制（自然年 3-11月 / 跨年 8-5月）接入当前正在进行的赛季，支持半途转会！
  const destMeta = getLeagueScheduleMeta(state.club);
  const destCtx = getActiveSeasonContext(state.date, destMeta.isCalendarYear);
  state.seasonYear = destCtx.seasonYear;
  const newClubQual = computeClubCupQualification(state, state.club.name);
  const { standings, fixtures } = generateSeasonLeagueAndFixtures(state.club, destCtx.seasonYear, state.player.age, state.nat, stillPlayingOwn ? allOwnedAfter.find((oc) => isPlayingForOwnedClub(state, oc)) : null, newClubQual, state.worldLeaguePools);
  state.leagueTitleClinched = false;
  state.euroCampaign = null;
  state.selectedMonth = Number(String(state.date || '').split('-')[1]) || (destMeta.isCalendarYear ? 2 : 8);

  if (destCtx.inSeason) {
    const startCut = addDays(state.date, 2);
    const totalLeagueRounds = fixtures.filter((f) => isLeagueMatchType(f)).length;
    const remaining = fixtures.filter((f) => f.date >= startCut);
    const remainingLeagueCount = remaining.filter((f) => isLeagueMatchType(f)).length;
    const playedBefore = Math.max(0, totalLeagueRounds - remainingLeagueCount);
    if (playedBefore > 0) seedMidSeasonStandings(standings, playedBefore);
    state.standings = standings;
    state.fixtures = remaining;
    const newRank = standings.findIndex((r) => r.isMe) + 1;
    if (playedBefore > 0) {
      addHighlight(state, '半途加盟', `跨赛制转投【${payload.clubName}】（${destMeta.label}），联赛已踢 ${playedBefore}/${totalLeagueRounds} 轮，暂列第 ${newRank} 名！`);
      addLog(state, `⏳ 【半途加盟】${state.club.league}为${destMeta.label}，当前已进行 ${playedBefore}/${totalLeagueRounds} 轮（球队暂排第 ${newRank} 名），将从剩余 ${remainingLeagueCount} 轮接力征战！`);
    }
  } else {
    state.standings = standings;
    state.fixtures = fixtures;
    addLog(state, `📅 新东家【${state.club.league}】为${destMeta.label}，将在新赛季（${destCtx.startDate}）从第 1 轮开启征程！`);
  }

  if (payload.isNostalgia) {
    state.personality.loyalty = clamp((state.personality.loyalty || 50) + 10, 10, 100);
    state.player.morale = clamp(state.player.morale + 15, 20, 100);
    state.player.followers += 25000;
    addHighlight(state, '情怀回归', `甘愿降薪重返【${payload.clubName}】（${payload.nostalgiaReason || '情怀球队'}），全场球迷热泪盈眶！`);
  } else {
    addHighlight(state, payload.freeTransfer ? '免签' : payload.isLoan ? '租借' : '转会', `加盟【${payload.clubName}】，周薪谈至 ${formatMoney(payload.wage)}（买断费 ${formatMoney(payload.newReleaseClause)}）！`);
  }
  addLog(state, `正式注册加盟${payload.clubName} ${payload.years}年！周薪 ${formatMoney(payload.wage)}，签字费 +${formatMoney(payload.signingBonus)}！`);
  return payload;
}

// 执行已签署的预合同（到达开窗日自动触发）
export function executePendingTransfer(state) {
  if (!state.pendingTransfer) return null;
  const done = executeTransferNow(state, state.pendingTransfer);
  return done;
}

// 违约撤回待生效预签合同
export function cancelPendingTransfer(state) {
  if (!state.pendingTransfer) return { ok: false, reason: '当前没有待生效的预签合同' };
  const target = state.pendingTransfer;
  const fee = state.godMode ? 0 : Math.min(state.player.cash, Math.max(50000, Math.round(target.signingBonus * 0.25)));
  state.player.cash -= fee;
  state.player.morale = clamp(state.player.morale - 6, 15, 100);
  state.pendingTransfer = null;
  addLog(state, `已撤回与【${target.clubName}】的预签合同（支付违约沟通费 ${formatMoney(fee)}）。`);
  return { ok: true, fee, clubName: target.clubName };
}

// 接受转会/租借（遵守真实转会窗：开窗期即刻注册，闭窗期签下预合同并于下窗生效！）
export function acceptTransferOffer(state, offerId, terms = null) {
  if (state.pendingTransfer) {
    return { ok: false, reason: `已签下前往【${state.pendingTransfer.clubName}】的预合同，请先等待开窗生效或撤回原协议` };
  }
  const offer = state.transferOffers.find((o) => o.id === offerId);
  if (!offer) return { ok: false, reason: '报价已失效' };

  const wageMult = terms?.wageMult || 1.0;
  const years = terms?.years || offer.years;
  const clauseMode = terms?.clauseMode || 'std';
  const chance = terms ? calcOfferNegotiationChance(state, offer, wageMult, clauseMode) : 100;

  if (terms && randInt(1, 100) > chance) {
    // 谈判破裂！该俱乐部撤回报价
    state.transferOffers = state.transferOffers.filter((o) => o.id !== offerId);
    addLog(state, `与【${offer.clubName}】签约谈判破裂！对方嫌要价过高撤回了报价。`);
    return { ok: false, collapsed: true, reason: `【${offer.clubName}】认为要价过高，谈判破裂并撤回了报价！（当时成功率 ${chance}%）` };
  }

  const finalWage = Math.round(offer.wage * wageMult);
  const bonusMult = clauseMode === 'high' ? 1.25 : clauseMode === 'low' ? 0.85 : 1.0;
  const finalBonus = Math.round(offer.signingBonus * bonusMult);
  const baseClause = offer.newReleaseClause || Math.round(calcMarketValue(state) * 2.5);
  const finalClause = clauseMode === 'low'
    ? Math.max(1000000, Math.round(baseClause * 0.65 / 100000) * 100000)
    : clauseMode === 'high'
      ? Math.min(1000000000, Math.round(baseClause * 1.35 / 100000) * 100000)
      : baseClause;

  const payload = { ...offer, wage: finalWage, signingBonus: finalBonus, years, newReleaseClause: finalClause };
  const win = getTransferWindowStatus(state.date);
  const mustDefer = offer.freeTransfer || (!win.isOpen && !state.godMode);

  if (mustDefer) {
    const effectiveDate = offer.freeTransfer
      ? `${state.date.split('-')[0]}-07-01`
      : win.nextWindowDate;
    const windowName = offer.freeTransfer ? '夏窗免签' : win.nextWindowName;
    state.pendingTransfer = { ...payload, signedDate: state.date, effectiveDate, windowName };
    state.transferOffers = [];
    addLog(state, `📝 已与【${offer.clubName}】签下${offer.freeTransfer ? '博斯曼免签预合同' : '预签协议'}！将于 ${effectiveDate}（${windowName}）正式注册加盟。`);
    return { ok: true, pending: true, offer: payload, pendingTransfer: state.pendingTransfer };
  }

  const done = executeTransferNow(state, payload);
  return { ok: true, pending: false, bypassedWindow: !win.isOpen && state.godMode, offer: done };
}

// 续约加薪谈判（带 180 天冷却期 + 真实实力/近期评分考核，杜绝无限刷加薪！）
export function getRenewalStatus(state) {
  const last = state.club.lastNegotiatedDate;
  if (last) {
    const passed = Math.round((new Date(state.date) - new Date(last)) / 86400000);
    if (passed < 180) {
      return { canNegotiate: false, daysLeft: 180 - passed };
    }
  }
  return { canNegotiate: true, daysLeft: 0 };
}

export function negotiateRenewal(state) {
  const status = getRenewalStatus(state);
  if (!status.canNegotiate) {
    return { ok: false, reason: `俱乐部拒绝频繁谈薪，还需等待 ${status.daysLeft} 天` };
  }
  const ovr = calcOvr(state.player);
  const avgForm = state.recentRatings.length
    ? state.recentRatings.reduce((a, b) => a + b, 0) / state.recentRatings.length
    : 6.5;

  state.club.lastNegotiatedDate = state.date;

  // 真实审核：实力达标 / 近期状态出色 / 球探热度高(俱乐部怕你被挖走！) / 合同将到期 均可提前续约加薪！
  const hotTarget = (state.player.scoutHeat || 0) >= 45;
  const worthy = ovr >= state.club.strength - 3 || avgForm >= 7.1 || hotTarget || state.club.contractYears <= 1 || state.godMode;
  if (!worthy) {
    state.player.morale = clamp(state.player.morale - 3, 20, 100);
    addLog(state, `续约谈判被${state.club.name}高层驳回：“先用场上表现证明身价再来谈涨薪吧！”`);
    return {
      ok: false,
      rejected: true,
      reason: `高层拒绝了加薪要求！（需 OVR ≥ ${state.club.strength - 3} / 均分 ≥ 7.1 / 球探热度 ≥ 45，当前均分 ${avgForm.toFixed(1)}）`,
    };
  }

  const raiseRate = clamp(
    0.10 + Math.max(0, ovr - state.club.strength) * 0.02 + Math.max(0, avgForm - 6.8) * 0.08 + (hotTarget ? 0.06 : 0),
    0.10,
    0.38
  );
  const targetWage = Math.round(state.club.wage * (1 + raiseRate));
  const bonus = Math.round(targetWage * 2);
  const prevYears = state.club.contractYears;
  const newClause = Math.min(1000000000, Math.max(state.club.releaseClause || 0, calcRealisticReleaseClause(state)));
  state.club.wage = targetWage;
  state.club.contractYears = 3;
  state.club.releaseClause = newClause;
  state.player.cash += bonus;
  state.personality.loyalty = clamp(state.personality.loyalty + 4, 0, 100);
  const whyText = hotTarget && prevYears > 1 ? '（俱乐部担心被豪门挖角，果断提前续约并提高买断费！）' : '';
  addLog(state, `与${state.club.name}续约 3 年成功！涨薪 +${Math.round(raiseRate * 100)}%，新周薪 ${formatMoney(targetWage)}，买断费升至 ${formatMoney(newClause)}！${whyText}`);
  return { ok: true, wage: targetWage, bonus, raisePct: Math.round(raiseRate * 100), releaseClause: newClause, whyText };
}

// 国家队投资 / 公益发展
export function investNationalFootball(state, type) {
  const opts = {
    pitch: { cost: 120000, interest: 3, players: 0.4, ovr: 0.35, fame: 8, rankCut: 1, label: '捐建社区十一人制球场' },
    league: { cost: 300000, interest: 6, players: 1.1, ovr: 0.85, fame: 16, rankCut: 1, label: '赞助全国青少年草根联赛' },
    academy: { cost: 800000, interest: 10, players: 2.5, ovr: 1.8, fame: 30, rankCut: 3, label: '设立国家级海外留洋青训基金' },
    base: { cost: 15000000, interest: 16, players: 10.0, ovr: 3.6, fame: 65, rankCut: 6, label: '独资援建国家级足球训练基地' },
    elite_youth: { cost: 60000000, interest: 24, players: 26.0, ovr: 6.2, fame: 120, rankCut: 10, label: '启动百名留洋与归化精英计划' },
    wc_complex: { cost: 200000000, interest: 35, players: 55.0, ovr: 9.5, fame: 220, rankCut: 16, label: '出资打造世界杯级国家足球集群' },
  };
  const cfg = opts[type];
  if (!cfg) return { ok: false, reason: '未知项目' };
  if (state.player.cash < cfg.cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cfg.cost)}）` };

  state.player.cash -= cfg.cost;
  state.nat.interest = clamp(state.nat.interest + cfg.interest, 0, 100);
  state.nat.regPlayers = Number(((state.nat.regPlayers ?? 0) + cfg.players).toFixed(1));
  state.nat.investOvrBonus = clamp(Number(((state.nat.investOvrBonus || 0) + cfg.ovr).toFixed(2)), 0, 22);
  syncNationalTeamMetrics(state);
  state.nat.fifaRank = Math.max(1, state.nat.fifaRank - (cfg.rankCut || 1));
  syncConfedRank(state.nat);
  state.nat.investmentTotal += cfg.cost;
  state.player.fame += cfg.fame;
  state.player.followers += cfg.fame * 2500;
  state.coachProfile.coachingRep += 5;

  addHighlight(state, '青训公益', `出资 ${formatMoney(cfg.cost)} ${cfg.label}，助力${state.nat.name}足球腾飞！`);
  addLog(state, `${cfg.label}完成！FIFA 排名升至第 ${state.nat.fifaRank} 位（${state.nat.label}第 ${state.nat.confedRank} 位）。`);
  return { ok: true, cfg };
}

export function ensureEndorsementContracts(state) {
  if (!Array.isArray(state.endorsements)) state.endorsements = [];
  if (!state.endorsementContracts || typeof state.endorsementContracts !== 'object') {
    state.endorsementContracts = {};
  }
  state.endorsements.forEach((eid) => {
    const item = ENDORSEMENTS.find((e) => e.id === eid);
    if (!item) return;
    if (!state.endorsementContracts[eid]) {
      const termYears = Number(item.termYears || 0);
      state.endorsementContracts[eid] = {
        termYears,
        yearsLeft: termYears,
        isLifetime: termYears === 0,
        signedYear: state.seasonYear || 2026,
        expired: false,
      };
    }
  });
  return state.endorsementContracts;
}

function getEndorseSigningBonus(state, item, isRenew = false) {
  const prLv = state.empire?.levels?.pr_empire || 0;
  const hasModel = (state.partners || []).some((pt) => /超模|红毯|时尚/.test(pt.role || ''));
  const term = Number(item.termYears || 0);
  const termRate = term === 0 ? 0.9 : term >= 4 ? 0.6 : term >= 2 ? 0.5 : 0.35;
  const renewBoost = isRenew ? 1.1 : 1.0;
  return Math.round(item.annualPay * termRate * (1 + prLv * 0.12) * (hasModel ? 1.12 : 1) * renewBoost);
}

// 签约代言（叠加公关帝国、超模商业加成与真实固定年限/终身约合同期）
export function signEndorsement(state, id) {
  const item = ENDORSEMENTS.find((e) => e.id === id);
  if (!item) return { ok: false };
  ensureEndorsementContracts(state);
  if (state.endorsements.includes(id)) return { ok: false, reason: '合同生效中' };
  if (state.player.fame < item.minFame) return { ok: false, reason: `需要名气达到 ${item.minFame}` };
  const termYears = Number(item.termYears || 0);
  const isRenew = Boolean(state.endorsementContracts[id]?.expired);
  const signingBonus = getEndorseSigningBonus(state, item, isRenew);
  state.endorsements.push(id);
  state.endorsementContracts[id] = {
    termYears,
    yearsLeft: termYears,
    isLifetime: termYears === 0,
    signedYear: state.seasonYear || 2026,
    expired: false,
  };
  state.player.cash += signingBonus;
  state.player.fame += item.fameGain;
  state.player.followers += item.fameGain * 3600;
  const termLabel = termYears === 0 ? '终身约' : `${termYears}年合约`;
  addHighlight(state, '代言', `${isRenew ? '续签' : '签约'}【${item.name}】（${termLabel}），首款入账 ${formatMoney(signingBonus)}！`);
  addLog(state, `🌟 ${isRenew ? '续签' : '签约'}【${item.name}】（${termLabel}），首期签约金 +${formatMoney(signingBonus)}！`);
  return { ok: true, item, signingBonus, termYears, isRenew };
}

// 续约临期（剩 1 年）或已到期的固定年限代言（享 +10% 忠诚续约加成）
export function renewEndorsement(state, id) {
  const item = ENDORSEMENTS.find((e) => e.id === id);
  if (!item) return { ok: false, reason: '未找到该品牌' };
  ensureEndorsementContracts(state);
  const termYears = Number(item.termYears || 0);
  if (termYears === 0) return { ok: false, reason: '终身约无需续约' };
  const contract = state.endorsementContracts[id];
  const isActive = state.endorsements.includes(id);
  if (isActive && contract && contract.yearsLeft > 1) {
    return { ok: false, reason: `合同仍剩 ${contract.yearsLeft} 年，最后 1 年或到期后可续约` };
  }
  if (!isActive && state.player.fame < item.minFame) {
    return { ok: false, reason: `需要名气达到 ${item.minFame}` };
  }
  const signingBonus = getEndorseSigningBonus(state, item, true);
  if (!isActive) state.endorsements.push(id);
  state.endorsementContracts[id] = {
    termYears,
    yearsLeft: termYears,
    isLifetime: false,
    signedYear: state.seasonYear || 2026,
    expired: false,
  };
  state.player.cash += signingBonus;
  state.player.fame += Math.max(2, Math.round(item.fameGain * 0.5));
  addHighlight(state, '代言续约', `续约【${item.name}】+${termYears}年，续约奖金 ${formatMoney(signingBonus)}！`);
  addLog(state, `🔄 成功续约【${item.name}】（新合同期 ${termYears} 年），含 10% 忠诚加成共 +${formatMoney(signingBonus)}！`);
  return { ok: true, item, signingBonus, termYears };
}

// 活跃商机收益估算与接单
export function calcCommercialGigPayout(state, gigId) {
  const gig = COMMERCIAL_GIGS.find((g) => g.id === gigId);
  if (!gig) return 0;
  const fame = state.player.fame || 0;
  const followers = state.player.followers || 0;
  const trophies = (state.trophies || []).length;
  const goals = state.careerStats?.goals || 0;
  const prMult = 1 + (state.empire?.levels?.pr_empire || 0) * 0.14;
  const commMult = 0.8 + ((state.personality?.commercial || 50) / 100) * 0.55;
  let base = 0;
  if (gigId === 'social_ad') base = 40000 + followers * 0.22 + fame * 1800;
  else if (gigId === 'live_stream') base = 90000 + followers * 0.38 + fame * 3200;
  else if (gigId === 'autograph_tour') base = 120000 + trophies * 650000 + fame * 4200;
  else if (gigId === 'youth_clinic') base = 150000 + fame * 5200 + trophies * 180000;
  else if (gigId === 'asia_tour') base = 450000 + followers * 0.55 + fame * 9500;
  else if (gigId === 'podcast_book') base = 600000 + goals * 18000 + trophies * 900000 + fame * 6000;
  else if (gigId === 'docuseries') base = 3500000 + trophies * 2400000 + followers * 0.8 + fame * 16000;
  return Math.round(base * prMult * commMult);
}

export function getCommercialScheduleMeta(state) {
  const month = Number((state.date || '2026-08-01').split('-')[1]);
  const upcomingCount = (state.fixtures || []).filter((f) => !f.played && f.date >= state.date).length;
  const isOffSeason = month === 6 || month === 7 || upcomingCount === 0;
  return isOffSeason
    ? {
        isOffSeason: true,
        label: '🌴 休赛期 / 赛季末 · 档期宽松',
        cdMult: 0.45,
        busyMult: 0.4,
        staminaMult: 0.5,
      }
    : {
        isOffSeason: false,
        label: '⚔️ 赛季中 · 赛程密集',
        cdMult: 1.45,
        busyMult: 1.0,
        staminaMult: 1.0,
      };
}

export function getGigScheduleStatus(state, gig) {
  const emp = ensureEmpireState(state);
  const meta = getCommercialScheduleMeta(state);
  const baseBusy = gig.id === 'docuseries' ? 14 : gig.id === 'asia_tour' ? 12 : gig.id === 'podcast_book' ? 9 : gig.id === 'youth_clinic' ? 7 : gig.id === 'autograph_tour' ? 6 : gig.id === 'live_stream' ? 5 : 4;
  const effectiveCdDays = Math.max(3, Math.round(gig.cooldownDays * meta.cdMult));
  const effectiveBusyDays = Math.max(2, Math.round(baseBusy * meta.busyMult));
  const effectiveStamina = Math.round((gig.staminaCost || 0) * meta.staminaMult);
  const globalBusyUntil = emp.globalBusyUntil || null;
  const cdUntil = emp.gigCooldowns?.[gig.id] || null;
  const globalBusy = Boolean(globalBusyUntil && state.date < globalBusyUntil);
  const onGigCd = Boolean(cdUntil && state.date < cdUntil);
  const busyLeft = globalBusy ? Math.max(1, diffUtcDays(state.date, globalBusyUntil)) : 0;
  const cdLeft = onGigCd ? Math.max(1, diffUtcDays(state.date, cdUntil)) : 0;
  return {
    meta,
    effectiveCdDays,
    effectiveBusyDays,
    effectiveStamina,
    globalBusy,
    globalBusyUntil,
    busyLeft,
    onGigCd,
    cdUntil,
    cdLeft,
    blocked: globalBusy || onGigCd,
  };
}

export function doCommercialGig(state, gigId) {
  const gig = COMMERCIAL_GIGS.find((g) => g.id === gigId);
  if (!gig) return { ok: false, reason: '未知商机' };
  const emp = ensureEmpireState(state);
  if (state.player.fame < gig.minFame) return { ok: false, reason: `需要名气 ≥ ${gig.minFame}` };
  const st = getGigScheduleStatus(state, gig);
  if (st.globalBusy) {
    return { ok: false, reason: `档期被通告占用中，还剩 ${st.busyLeft} 天（至 ${st.globalBusyUntil}）才能再接新单` };
  }
  if (st.onGigCd) {
    return { ok: false, reason: `该商机档期冷却中，还剩 ${st.cdLeft} 天（至 ${st.cdUntil}）` };
  }
  if (st.effectiveStamina > 0 && state.player.stamina < st.effectiveStamina + 20) {
    return { ok: false, reason: `体能不足（需保留至少 ${st.effectiveStamina + 20} 体能）` };
  }
  const payout = calcCommercialGigPayout(state, gigId);
  state.player.cash += payout;
  if (st.effectiveStamina > 0) state.player.stamina = clamp(state.player.stamina - st.effectiveStamina, 20, 100);
  const fameGain = gigId === 'docuseries' ? 20 : gigId === 'asia_tour' ? 14 : gigId === 'youth_clinic' ? 6 : 4;
  const folGain = Math.round((gigId === 'asia_tour' ? 140000 : gigId === 'live_stream' ? 65000 : gigId === 'docuseries' ? 220000 : 28000) * (1 + (state.empire?.levels?.pr_empire || 0) * 0.1));
  state.player.fame += fameGain;
  state.player.followers += folGain;
  if (gigId === 'youth_clinic') state.coachProfile.coachingRep = (state.coachProfile.coachingRep || 10) + 6;
  emp.gigCooldowns[gigId] = addDays(state.date, st.effectiveCdDays);
  emp.globalBusyUntil = addDays(state.date, st.effectiveBusyDays);
  addLog(state, `${gig.icon} 完成【${gig.name}】（${st.meta.isOffSeason ? '休赛期' : '赛季中'}占用 ${st.effectiveBusyDays} 天 · 冷却 ${st.effectiveCdDays} 天），进账 +${formatMoney(payout)}，粉丝 +${folGain.toLocaleString('zh-CN')}！`);
  return { ok: true, gig, payout, fameGain, folGain, busyDays: st.effectiveBusyDays, cdDays: st.effectiveCdDays, isOffSeason: st.meta.isOffSeason };
}

// 购置资产
export function buyAsset(state, id) {
  const item = ASSETS.find((a) => a.id === id);
  if (!item) return { ok: false };
  if (state.assets.includes(id)) return { ok: false, reason: '已拥有' };
  if (state.player.cash < item.cost) return { ok: false, reason: `存款不足（需 ${formatMoney(item.cost)}）` };
  state.player.cash -= item.cost;
  state.assets.push(id);
  state.player.morale = clamp(state.player.morale + item.moraleBonus, 0, 100);
  state.player.fame += item.fameBonus;
  addLog(state, `购置【${item.name}】，士气 +${item.moraleBonus}，名气 +${item.fameBonus}。`);
  return { ok: true, item };
}

export function ensureInvestmentMeta(state) {
  if (!state.investments) state.investments = {};
  if (!state.investmentMeta) state.investmentMeta = {};
  INVESTMENTS.forEach((inv) => {
    const held = Math.max(0, Number(state.investments[inv.id] || 0));
    if (!state.investmentMeta[inv.id]) {
      state.investmentMeta[inv.id] = {
        costBasis: held,
        legacyApprox: held > 0,
        realized: 0,
        lastDelta: 0,
        lastRate: null,
        history: [],
        outlook: pick(['bull', 'normal', 'normal', 'bear']),
      };
    } else {
      const m = state.investmentMeta[inv.id];
      if (!Number.isFinite(Number(m.costBasis))) { m.costBasis = held; m.legacyApprox = held > 0; }
      if (!Number.isFinite(Number(m.realized))) m.realized = 0;
      if (!Number.isFinite(Number(m.lastDelta))) m.lastDelta = 0;
      if (!Array.isArray(m.history)) m.history = [];
      if (!['bull', 'normal', 'bear'].includes(m.outlook)) m.outlook = 'normal';
    }
  });
  return state.investmentMeta;
}

export function getInvestmentSnapshot(state, inv) {
  const allMeta = ensureInvestmentMeta(state);
  const m = allMeta[inv.id];
  const held = Math.max(0, Number(state.investments[inv.id] || 0));
  const cost = Math.max(0, Number(m.costBasis || 0));
  const unrealized = held - cost;
  const roiPct = cost > 0 ? Number(((unrealized / cost) * 100).toFixed(1)) : 0;
  const outlookLabel = m.outlook === 'bull' ? '🔥 风口高热' : m.outlook === 'bear' ? '❄️ 回调低谷' : '⚖️ 震荡盘整';
  const outlookPill = m.outlook === 'bull' ? 'pill-gold' : m.outlook === 'bear' ? 'pill-soft' : 'pill-navy';

  let signal = '持有定投';
  let signalPill = 'pill-soft';
  let signalTip = '维持常规配置，每年季末自动复利结算。';
  let shouldTakeProfit = false;
  if (held > 0 && (roiPct >= 35 || (m.lastRate !== null && m.lastRate >= 0.30))) {
    signal = '🟢 建议止盈50%';
    signalPill = 'pill-green';
    signalTip = roiPct >= 35 ? `已浮盈 +${roiPct}%，建议先套现一半锁定利润！` : `上季刚大涨 +${(m.lastRate * 100).toFixed(1)}%，防回调落袋为安！`;
    shouldTakeProfit = true;
  } else if (held > 0 && m.lastRate !== null && m.lastRate <= -0.15 && m.outlook === 'bear') {
    signal = '🔴 建议减仓止损';
    signalPill = 'pill-red';
    signalTip = `处于回调低谷且上季亏损 ${(m.lastRate * 100).toFixed(1)}%，注意控制回撤。`;
  } else if (held > 0 && m.outlook === 'bull') {
    signal = '🔥 顺势持有待涨';
    signalPill = 'pill-gold';
    signalTip = '赛道景气度高，可继续持有等待更高止盈点。';
  } else if (held === 0 && m.outlook === 'bear') {
    signal = '💎 低谷可抄底';
    signalPill = 'pill-diamond';
    signalTip = '当前估值偏低，适合分批逢低建仓。';
  } else if (held === 0 && m.outlook === 'bull') {
    signal = '⚠️ 谨慎追高';
    signalPill = 'pill-gold';
    signalTip = '风口偏热，建仓注意仓位控制。';
  } else if (held > 0 && roiPct <= -15) {
    signal = '⏳ 浮亏勿慌等反弹';
    signalPill = 'pill-soft';
    signalTip = `当前浮亏 ${roiPct}%，非高热/重亏期可耐心等待周期反转。`;
  }

  return {
    id: inv.id,
    held,
    cost,
    unrealized,
    roiPct,
    realized: Number(m.realized || 0),
    lastDelta: Number(m.lastDelta || 0),
    lastRate: m.lastRate,
    history: [...m.history],
    outlook: m.outlook,
    outlookLabel,
    outlookPill,
    legacyApprox: Boolean(m.legacyApprox),
    signal,
    signalPill,
    signalTip,
    shouldTakeProfit,
  };
}

// 投资理财（支持 1× / 10× / 'half' 梭哈一半现金，精准记录累计投入本金！）
export function investMoney(state, id, mult = 1) {
  const item = INVESTMENTS.find((i) => i.id === id);
  if (!item) return { ok: false };
  const amount = mult === 'half'
    ? Math.floor(state.player.cash / 2)
    : item.minCash * Math.max(1, Number(mult) || 1);
  if (amount < item.minCash) return { ok: false, reason: `存款不足起投额 ${formatMoney(item.minCash)}` };
  if (state.player.cash < amount) return { ok: false, reason: `存款不足 ${formatMoney(amount)}` };
  const meta = ensureInvestmentMeta(state)[id];
  state.player.cash -= amount;
  state.investments[id] = (state.investments[id] || 0) + amount;
  meta.costBasis = Math.max(0, (meta.costBasis || 0) + amount);
  meta.legacyApprox = false;
  addLog(state, `向【${item.name}】追加投资 ${formatMoney(amount)}（当前总本金 ${formatMoney(meta.costBasis)}）。`);
  return { ok: true, item, amount, costBasis: meta.costBasis };
}

// 理财套现（frac = 0.5 / 1，按比例扣减本金并精确结算已落袋盈亏！）
export function redeemInvestment(state, id, frac = 1) {
  const item = INVESTMENTS.find((i) => i.id === id);
  const held = state.investments?.[id] || 0;
  if (!item || held <= 0) return { ok: false, reason: '当前无持仓可套现' };
  const meta = ensureInvestmentMeta(state)[id];
  const ratio = frac >= 1 ? 1 : Math.min(1, Math.max(0.01, frac));
  const take = ratio >= 1 ? held : Math.max(1, Math.round(held * ratio));
  const costPart = ratio >= 1 ? (meta.costBasis || 0) : Math.round((meta.costBasis || 0) * (take / Math.max(1, held)));
  const profit = take - costPart;
  state.investments[id] = Math.max(0, held - take);
  meta.costBasis = state.investments[id] <= 0 ? 0 : Math.max(0, (meta.costBasis || 0) - costPart);
  if (state.investments[id] <= 0) meta.legacyApprox = false;
  meta.realized = (meta.realized || 0) + profit;
  state.player.cash += take;
  addLog(state, `从【${item.name}】套现 ${formatMoney(take)}（本笔${profit >= 0 ? '净赚' : '亏损'} ${formatMoney(Math.abs(profit))}，累计已落袋 ${meta.realized >= 0 ? '+' : '-'}${formatMoney(Math.abs(meta.realized))}）。`);
  return { ok: true, item, amount: take, profit, realized: meta.realized };
}

// 一键止盈全部浮盈 ≥ 20% 的持仓（卖出一半锁定利润！）
export function takeAllProfitInvestments(state, minRoiPct = 20, frac = 0.5) {
  ensureInvestmentMeta(state);
  const hits = [];
  let totalCash = 0;
  let totalProfit = 0;
  INVESTMENTS.forEach((inv) => {
    const snap = getInvestmentSnapshot(state, inv);
    if (snap.held > 0 && snap.roiPct >= minRoiPct) {
      const r = redeemInvestment(state, inv.id, frac);
      if (r.ok) {
        hits.push({ name: inv.name, amount: r.amount, profit: r.profit });
        totalCash += r.amount;
        totalProfit += r.profit;
      }
    }
  });
  if (!hits.length) return { ok: false, reason: `当前暂无浮盈 ≥ ${minRoiPct}% 的持仓` };
  return { ok: true, count: hits.length, totalCash, totalProfit, hits };
}

// ==================== 巨星商业帝国 & 自营俱乐部系统 ====================
export const OWNED_CLUB_LEAGUES = ['低级别联赛', '次级职业联赛', '顶级职业联赛', '洲际豪门劲旅'];

export function getOwnedClubLeagueLabel(oc) {
  if (!oc) return '未收购';
  if (oc.leaguePool && LEAGUE_META_MAP[oc.leaguePool]) {
    return LEAGUE_META_MAP[oc.leaguePool].name;
  }
  return OWNED_CLUB_LEAGUES[oc.leagueIdx || 0] || '低级别联赛';
}

export function getOwnedClubContinentalName(oc) {
  const cp = getCountryPyramid(oc?.country || '西班牙');
  return cp.continental || '欧冠';
}

export function isOwnedClubInContinental(oc) {
  if (!oc) return false;
  const ovr = calcOwnedClubTeamOvr(oc);
  const meta = oc.leaguePool ? LEAGUE_META_MAP[oc.leaguePool] : null;
  if (meta) {
    const threshold = meta.region === '亚洲' ? 68 : meta.region === '南美' ? 74 : 79;
    return meta.tierRank === 1 && (ovr >= threshold || (oc.squadLv || 1) >= 9);
  }
  return (oc.leagueIdx || 0) >= 3 || ovr >= 80;
}

export function listAcquirableClubs(country = '英格兰', poolFilter = 'all') {
  const cp = getCountryPyramid(country);
  const pools = poolFilter && poolFilter !== 'all' && cp.chain.includes(poolFilter) ? [poolFilter] : cp.chain;
  const rows = [];
  for (const poolKey of pools) {
    const meta = LEAGUE_META_MAP[poolKey];
    const list = REAL_LEAGUE_POOLS[poolKey] || [];
    for (const c of list) {
      const str = getRealClubStrength(c.name, meta?.baseStr || 62);
      const price = calcAcquireClubCost(poolKey, str);
      rows.push({
        name: c.name,
        short: c.short || c.name.slice(0, 3),
        country: cp.country,
        poolKey,
        leagueName: meta?.name || poolKey,
        leagueShort: meta?.short || poolKey,
        tierRank: meta?.tierRank || 3,
        strength: str,
        price,
      });
    }
  }
  return rows.sort((a, b) => b.tierRank - a.tierRank || a.price - b.price);
}

export function renameOwnedClub(state, newName) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先创立或收购俱乐部' };
  const clean = String(newName || '').trim().slice(0, 16);
  if (clean.length < 2) return { ok: false, reason: '队名至少 2 个字' };
  if (clean === oc.name) return { ok: false, reason: '队名未变化' };
  const oldName = oc.name;
  oc.name = clean;
  if (oc.crest) setCustomClubVisual(oc.name, oc.crest);
  if (state.club && state.club.name === oldName) {
    state.club.name = clean;
    state.club.baseName = clean;
    state.club.shortName = clean.slice(0, 4);
  }
  addLog(state, `✏️ 俱乐部正式更名：【${oldName}】→【${clean}】！`);
  return { ok: true, oldName, newName: clean };
}

function getOwnedClubDomesticPool(oc, state = null) {
  const wlp = state?.worldLeaguePools || null;
  if (oc?.leaguePool) {
    const eff = getEffectiveLeaguePool(oc.leaguePool, wlp);
    if (eff) return eff;
  }
  const cp = getCountryPyramid(oc?.country || '西班牙');
  const idx = clamp(oc?.leagueIdx || 0, 0, cp.chain.length - 1);
  return getEffectiveLeaguePool(cp.chain[idx], wlp) || BTEAM_OPPONENTS;
}

export function getOwnedClubRoundsCount(oc, state = null) {
  const pool = getOwnedClubDomesticPool(oc, state);
  return Math.max(20, (Math.min(20, pool.length) - 1) * 2);
}

export const OWNED_CLUB_SPONSORS = [
  { id: 'local_bank', name: '地区商业银行胸前约', annual: 6000000, minLeague: 0, desc: '丙级即可签约的基础胸前广告赞助。' },
  { id: 'euro_airline', name: '泛欧精品航空胸前约', annual: 22000000, minLeague: 1, desc: '乙级以上开放，球衣胸前曝光大幅升值。' },
  { id: 'global_stream', name: '全球流媒体旗舰赞助', annual: 48000000, minLeague: 2, desc: '顶级联赛俱乐部专属，含转播贴片分成。' },
  { id: 'stadium_naming', name: '超级科技集团球场冠名', annual: 95000000, minLeague: 3, desc: '欧冠豪门级球场冠名长约，公账直接起飞！' },
];

export function signOwnedClubSponsor(state, sponsorId) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先创立俱乐部' };
  const cfg = OWNED_CLUB_SPONSORS.find((s) => s.id === sponsorId);
  if (!cfg) return { ok: false, reason: '未知赞助商' };
  if (oc.sponsors.some((s) => s.id === sponsorId)) return { ok: false, reason: '已签约该赞助商' };
  if ((oc.leagueIdx || 0) < cfg.minLeague) {
    return { ok: false, reason: `需俱乐部升至【${OWNED_CLUB_LEAGUES[cfg.minLeague]}】方可签约` };
  }
  const upfront = Math.round(cfg.annual * 0.5);
  oc.sponsors.push({ id: cfg.id, name: cfg.name, annual: cfg.annual });
  oc.clubBudget += upfront;
  state.player.fame += 12;
  addLog(state, `💼 【${oc.name}】签下【${cfg.name}】，公账入账首款 +${formatMoney(upfront)}（每年 +${formatMoney(cfg.annual)}）！`);
  return { ok: true, cfg, upfront };
}

export function buildOwnedClubLeagueTable(oc, state = null) {
  if (!oc) return [];
  // 若该私队就是玩家当前正在效力的俱乐部，直接返回真实联赛积分榜，绝不另编假榜！
  if (state && isPlayingForOwnedClub(state, oc) && Array.isArray(state.standings) && state.standings.length >= 2) {
    const sorted = [...state.standings].sort((a, b) => (b.pts || 0) - (a.pts || 0) || ((b.gf || 0) - (b.ga || 0)) - ((a.gf || 0) - (a.ga || 0)) || (b.gf || 0) - (a.gf || 0));
    const realRank = sorted.findIndex((r) => r.isMe) + 1;
    if (realRank > 0) oc.estRank = realRank;
    return sorted.map((r) => ({
      name: r.name || (r.isMe ? oc.name : '对手'),
      played: Number(r.p) || 0,
      w: Number(r.w) || 0,
      d: Number(r.d) || 0,
      l: Number(r.l) || 0,
      pts: Number(r.pts) || 0,
      isMe: Boolean(r.isMe),
    }));
  }
  const pool = getOwnedClubDomesticPool(oc, state);
  const exclude = new Set([oc.name, oc.originClubName].filter(Boolean));
  const peers = pool.filter((o) => !exclude.has(o.name)).slice(0, 19);
  const totalTeams = peers.length + 1;
  const played = Math.max(0, oc.played || 0);
  const myRow = {
    name: oc.name,
    played,
    w: oc.wins || 0,
    d: oc.draws || 0,
    l: oc.losses || 0,
    pts: oc.pts || 0,
    isMe: true,
  };
  if (played === 0) {
    return [
      myRow,
      ...peers.map((o) => ({ name: o.name, played: 0, w: 0, d: 0, l: 0, pts: 0, isMe: false })),
    ];
  }
  const baseStr = LEAGUE_META_MAP[oc.leaguePool]?.baseStr || [60, 68, 76, 82][oc.leagueIdx || 0];
  const otherRows = peers.map((o, idx) => {
    const s = getRealClubStrength(o.name, baseStr);
    const seed = ((o.name.charCodeAt(0) * 13 + idx * 7) % 11) - 5;
    const ppg = clamp(1.32 + (s - baseStr) * 0.08 + seed * 0.03, 0.55, 2.35);
    const targetPts = Math.max(0, Math.round(played * ppg));
    const w = Math.min(played, Math.round(targetPts / 3.25));
    const d = Math.max(0, Math.min(played - w, targetPts - w * 3));
    const l = Math.max(0, played - w - d);
    return { name: o.name, played, w, d, l, pts: w * 3 + d, isMe: false };
  });
  const table = [...otherRows, myRow].sort((a, b) => b.pts - a.pts || b.w - a.w || (a.isMe ? -1 : 1));
  const realRank = table.findIndex((r) => r.isMe) + 1;
  if (realRank > 0) oc.estRank = realRank;
  return table.slice(0, totalTeams);
}

// 星二代 / 孩子满 15 岁可签约进入自营俱乐部青训营，父子同场或亲手培养成巨星！
export function getChildTalentMeta(talent = 70) {
  const val = clamp(Math.round(Number(talent) || 70), 45, 99);
  if (val >= 90) return { id: 'dragon', label: '👑 绝代天骄', pill: 'pill-diamond', desc: '真龙现世，有望超越父辈！' };
  if (val >= 84) return { id: 'star', label: '🔥 虎父将门', pill: 'pill-gold', desc: '豪门主力坯子，未来可期。' };
  if (val >= 76) return { id: 'solid', label: '⭐ 实力悍将', pill: 'pill-green', desc: '有望立足主流联赛。' };
  if (val >= 66) return { id: 'mid', label: '⚽ 中规中矩', pill: 'pill-soft', desc: '轮换/低级别联赛水平。' };
  return { id: 'slacker', label: '🐶 虎父犬子', pill: 'pill-red', desc: '天赋平平，靠爹名气上热搜…' };
}

export function rollChildTalentProfile(isGrand = false, isMarital = true) {
  // 真实星二代钟形分布：既有超越父亲的真龙，也有平庸轮换与彻头彻尾的「犬子」！
  const r = Math.random();
  let val;
  if (r < (isGrand ? 0.12 : 0.18)) {
    val = randInt(52, 65); // 犬子/草根
  } else if (r < (isGrand ? 0.40 : 0.48)) {
    val = randInt(66, 75); // 平庸轮换
  } else if (r < (isGrand ? 0.70 : 0.76)) {
    val = randInt(76, 83); // 实力悍将
  } else if (r < (isGrand ? 0.89 : 0.92)) {
    val = randInt(84, 89); // 虎父将门
  } else {
    val = randInt(90, 97); // 绝代天骄
  }
  if (isMarital && Math.random() < 0.35) val = clamp(val + 1, 52, 97);
  return {
    talent: val,
    initialTalent: val,
    discipline: randInt(38, 76),
    talentHistory: [`出生评估：${getChildTalentMeta(val).label}（潜 ${val}）`],
    careerAlt: null,
  };
}

export function ensureChildTalentMeta(ch) {
  if (!ch) return null;
  if (!Number.isFinite(Number(ch.talent))) ch.talent = 70;
  ch.talent = clamp(Math.round(ch.talent), 48, 97);
  if (!Number.isFinite(Number(ch.initialTalent))) ch.initialTalent = ch.talent;
  if (!Number.isFinite(Number(ch.discipline))) ch.discipline = 58;
  if (!Array.isArray(ch.talentHistory)) ch.talentHistory = [];
  if (ch.careerAlt === undefined) ch.careerAlt = null;
  return getChildTalentMeta(ch.talent);
}

export function trainChild(state, childId, mode = 'academy') {
  const ch = (state.children || []).find((c) => c.id === childId && c.recognized);
  if (!ch) return { ok: false, reason: '未找到该已认领子女' };
  const cAge = ch.age ?? 0;
  if (cAge < 6) return { ok: false, reason: `孩子才 ${cAge} 岁，满 6 岁后再正式管教培养吧！` };
  if (cAge > 23) return { ok: false, reason: '孩子已过黄金定型期，只能靠自己闯荡啦！' };
  if (ch.lastTrainedSeason === state.seasonYear) {
    return { ok: false, reason: `本赛季已对【${ch.name}】安排过管教/培养方案，下赛季再来吧！` };
  }
  ensureChildTalentMeta(ch);
  const oldVal = ch.talent;
  let note = '';
  let cost = 0;

  if (mode === 'academy') {
    cost = 800000;
    if (state.player.cash < cost) return { ok: false, reason: `送名校严训需要 ${formatMoney(cost)}` };
    state.player.cash -= cost;
    ch.discipline = clamp(ch.discipline + 12, 10, 100);
    const delta = Math.random() < 0.80 ? randInt(2, 6) : -randInt(1, 2);
    ch.talent = clamp(ch.talent + delta, 48, 97);
    ch.careerAlt = null;
    note = delta >= 0 ? `${cAge}岁 送入名校严训开窍：潜力 ${oldVal}→${ch.talent}（+${delta}）` : `${cAge}岁 名校压力太大略有逆反：潜力 ${oldVal}→${ch.talent}（${delta}）`;
  } else if (mode === 'strict') {
    ch.discipline = clamp(ch.discipline + 18, 10, 100);
    const delta = Math.random() < 0.62 ? randInt(1, 3) : 0;
    ch.talent = clamp(ch.talent + delta, 48, 97);
    ch.careerAlt = null;
    if (Math.random() < 0.30) state.player.morale = clamp(state.player.morale - 3, 15, 100);
    note = `${cAge}岁 铁血家规断绝零花（自律+18）${delta > 0 ? `：潜力 ${oldVal}→${ch.talent}（+${delta}）` : '：成功稳住心性'}`;
  } else if (mode === 'spoil') {
    cost = 500000;
    if (state.player.cash < cost) return { ok: false, reason: `豪车副卡宠溺需 ${formatMoney(cost)}` };
    state.player.cash -= cost;
    ch.discipline = clamp(ch.discipline - 14, 10, 100);
    state.player.followers += 22000;
    const delta = Math.random() < 0.72 ? -randInt(2, 6) : randInt(1, 2);
    ch.talent = clamp(ch.talent + delta, 48, 97);
    note = delta < 0 ? `${cAge}岁 沉迷豪车夜店彻底躺平：潜力 ${oldVal}→${ch.talent}（${delta}）` : `${cAge}岁 放养式快乐踢球居然蒙对灵感：潜力 ${oldVal}→${ch.talent}（+${delta}）`;
  } else {
    return { ok: false, reason: '未知培养方案' };
  }

  ch.lastTrainedSeason = state.seasonYear;
  ch.talentHistory.unshift(note);
  ch.talentHistory = ch.talentHistory.slice(0, 6);
  const deltaTotal = ch.talent - oldVal;
  addLog(state, `👨‍👦 星二代动态：【${ch.name}】${note}`);
  if (ch.talent >= 90 && oldVal < 90) {
    addHighlight(state, '真龙觉醒', `爱子【${ch.name}】突然开窍觉醒绝代天赋（潜 ${ch.talent}）！`);
  } else if (ch.talent <= 62 && oldVal > 62) {
    addHighlight(state, '虎父犬子', `爱子【${ch.name}】潜力滑坡至 ${ch.talent}，球迷感叹虎父也有犬子！`);
  }
  return { ok: true, child: ch, oldVal, newVal: ch.talent, delta: deltaTotal, note, meta: getChildTalentMeta(ch.talent), cost };
}

function evolveChildrenTalentSeason(state) {
  const richSpoilRisk = (state.player?.cash || 0) >= 50000000 || (state.scandalLevel || 0) >= 45;
  const allOwnedCh = (state.empire?.ownedClubs || (state.empire?.ownedClub ? [state.empire.ownedClub] : [])).filter(Boolean);
  const acadLv = allOwnedCh.reduce((mx, c) => Math.max(mx, c.academyLv || 0), 0);
  (state.children || []).forEach((ch) => {
    ch.age = (ch.age ?? 0) + 1;
    if (!ch.recognized) return;
    ensureChildTalentMeta(ch);
    if (ch.age < 6 || ch.age > 21) return;
    const oldVal = ch.talent;
    const wasTrained = ch.lastTrainedSeason === state.seasonYear - 1;
    let delta = 0;
    let reason = '';
    const r = Math.random();
    const boomChance = (ch.discipline >= 70 ? 0.36 : 0.16) + (wasTrained ? 0.14 : 0) + (acadLv >= 5 ? 0.08 : 0);
    const slumpChance = (ch.discipline <= 45 ? 0.38 : 0.16) + (richSpoilRisk ? 0.12 : 0) - (wasTrained ? 0.12 : 0);

    if (r < boomChance) {
      delta = ch.talent <= 68 && Math.random() < 0.35 ? randInt(4, 7) : randInt(2, 4);
      reason = pick(['突然开窍球感暴涨', '长高发育爆发力飙升', '模仿父亲绝技练成杀招', '青年赛连场戴帽被球探猛吹']);
    } else if (r < boomChance + slumpChance) {
      delta = -randInt(2, richSpoilRisk ? 7 : 5);
      reason = pick(['沉迷超跑夜店荒废训练', '发育停滞对抗全面吃亏', '背负父亲光环心理崩盘', '少年伤仲永遭遇重伤拖累', '天天忙着刷短视频接广告']);
    } else if (Math.random() < 0.35) {
      delta = randInt(-1, 1);
      reason = delta > 0 ? '稳步打磨基本功' : delta < 0 ? '成长遇到小瓶颈' : '';
    }

    if (delta !== 0) {
      ch.talent = clamp(ch.talent + delta, 48, 97);
      const entry = `${ch.age}岁 ${reason}：${oldVal}→${ch.talent}（${delta > 0 ? `+${delta}` : delta}）`;
      ch.talentHistory.unshift(entry);
      ch.talentHistory = ch.talentHistory.slice(0, 6);
      if (Math.abs(delta) >= 3) {
        addLog(state, `👶 星二代波动：【${ch.name}】${entry}`);
      }
    }

    const inClub = allOwnedCh.some((c) => c.roster?.some((x) => x.name === ch.name));
    if (ch.age >= 18 && ch.age <= 20 && ch.talent <= 58 && !inClub && !ch.careerAlt && Math.random() < 0.38) {
      ch.careerAlt = pick(['摄影师/潮牌主理人', '高奢时尚模特', '职业电竞解说', '顶流短视频博主']);
      const altMsg = `${ch.age}岁 心灰意冷转行当【${ch.careerAlt}】（仍可拉回青训救赎！）`;
      ch.talentHistory.unshift(altMsg);
      ch.talentHistory = ch.talentHistory.slice(0, 6);
      addLog(state, `😅 星二代转行热搜：【${ch.name}】球踢不明白，宣布改当${ch.careerAlt}！`);
    }
  });
}

export function signChildToOwnedClub(state, childId) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先创立/收购私人足球俱乐部' };
  const ch = (state.children || []).find((c) => c.id === childId);
  if (!ch) return { ok: false, reason: '未找到该子女' };
  if (!ch.recognized) return { ok: false, reason: '需先认领该子女才可安排入队' };
  const cAge = ch.age ?? 0;
  if (cAge < 15) return { ok: false, reason: `孩子目前 ${cAge} 岁，年满 15 岁方可签约进入青训营` };
  if (oc.roster.some((r) => r.name === ch.name)) return { ok: false, reason: `【${ch.name}】已在俱乐部阵中` };
  ensureChildTalentMeta(ch);
  const pa = clamp(ch.talent, 52, 97);
  const startOvr = clamp(48 + Math.round((pa - 50) * 0.42), 48, 72);
  const isNepo = pa <= 67;
  ch.careerAlt = null;
  oc.roster.unshift({
    name: ch.name,
    pos: state.player.position || 'ST',
    age: cAge,
    ovr: startOvr,
    pa,
    nat: state.nat?.name || '中国',
    originClub: isNepo ? '董事长关系户' : '星二代青训',
    real: false,
    isLocal: true,
    isSon: true,
    locked: true,
    buyPrice: 0,
    signedDate: state.date,
  });
  state.player.fame += isNepo ? 8 : 20;
  if (isNepo) {
    addHighlight(state, '关系户争议', `硬把潜力仅 ${pa} 的犬子【${ch.name}】塞进【${oc.name}】青训营，球迷热议“董事长太偏心”！`);
    addLog(state, `😅 【关系户热搜】将潜力 ${pa} 的【${ch.name}】塞进【${oc.name}】青训营（已锁非卖品，练好了打脸黑子！）`);
  } else {
    addHighlight(state, '虎父无犬子', `将爱子【${ch.name}】(${cAge}岁·潜${pa}) 签入【${oc.name}】青训营，开启父子传承！`);
    addLog(state, `👨‍👦 星二代【${ch.name}】正式签约【${oc.name}】（潜力 ${pa} · 已自动锁为非卖品）！`);
  }
  return { ok: true, child: ch, pa, isNepo };
}

// 生涯末期（≥32岁）自由身回归自己创立的俱乐部踢最后 1-2 季并准备挂靴！
export function returnToOwnedClubAsPlayer(state) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先创立私人足球俱乐部' };
  if (state.player.age < 32) return { ok: false, reason: `当前 ${state.player.age} 岁，满 32 岁后可自由身回归自家俱乐部终老` };
  if (state.club.name === oc.name) return { ok: false, reason: '你已经在家乡/自家俱乐部效力啦' };
  const ovr = calcOvr(state.player);
  executeTransferNow(state, {
    clubName: oc.name,
    shortName: oc.name.slice(0, 4),
    country: oc.country || '西班牙',
    leaguePoolOverride: oc.leaguePool || null,
    league: getOwnedClubLeagueLabel(oc),
    tier: LEAGUE_META_MAP[oc.leaguePool]?.tier || Math.max(2, (oc.leagueIdx || 0) + 1),
    strength: calcOwnedClubTeamOvr(oc),
    wage: Math.max(25000, Math.round((state.club.wage || 40000) * 0.65)),
    fee: 0,
    years: 2,
    isFree: true,
    releaseClause: 0,
  });
  state.club.captainRole = 'captain';
  if (!oc.roster.some((r) => r.name === state.player.name)) {
    oc.roster.unshift({
      name: state.player.name,
      pos: state.player.position,
      age: state.player.age,
      ovr,
      pa: ovr,
      nat: state.nat?.name || '中国',
      originClub: '传奇老板亲自上阵',
      isLocal: false,
      locked: true,
      buyPrice: 0,
      signedDate: state.date,
    });
  }
  // 直接将自家俱乐部原班底（含你亲手养大的星二代、亲签球星与锁定青训！）映射上阵，杜绝假名单！
  const slots = FORMATIONS[state.club.formation] || FORMATIONS['4-3-3'];
  const ordered = [...oc.roster].sort((a, b) => (a.name === state.player.name ? -1 : b.name === state.player.name ? 1 : (b.ovr || 60) - (a.ovr || 60)));
  const myEntry = ordered.find((r) => r.name === state.player.name);
  const others = ordered.filter((r) => r.name !== state.player.name);
  const meSlotIdx = Math.max(0, slots.findIndex((sl) => sl.role === state.player.position));
  let oIdx = 0;
  state.club.squad = slots.map((sl, idx) => {
    if (idx === meSlotIdx && myEntry) {
      return { id: 'me', slotIndex: idx, role: sl.role, label: sl.label, x: sl.x, y: sl.y, name: state.player.name, age: state.player.age, ovr, pa: ovr, affinity: 100, isOutOfPos: false, isMe: true };
    }
    const rp = others[oIdx++];
    if (rp) {
      return { id: `own_sq_${idx}_${rp.name}`, slotIndex: idx, role: sl.role, label: sl.label, x: sl.x, y: sl.y, name: rp.name, origName: rp.name, age: rp.age || 22, ovr: rp.ovr || 68, origOvr: rp.ovr || 68, pa: rp.pa || rp.ovr || 75, affinity: rp.isSon ? 100 : 78, isOutOfPos: rp.pos !== sl.role, isMe: false, isSon: Boolean(rp.isSon) };
    }
    return state.club.squad[idx] || { id: `own_f_${idx}`, slotIndex: idx, role: sl.role, label: sl.label, x: sl.x, y: sl.y, name: `${pick(CN_SURNAMES)}${pick(CN_GIVEN)}`, age: 21, ovr: 65, pa: 75, affinity: 70, isOutOfPos: false, isMe: false };
  });
  state.club.bench = others.slice(oIdx).map((rp, i) => ({
    id: `own_bn_${i}_${rp.name}`, name: rp.name, origName: rp.name, role: rp.pos || 'CM', label: POSITIONS[rp.pos]?.short || rp.pos || '中场',
    age: rp.age || 22, ovr: rp.ovr || 66, origOvr: rp.ovr || 66, pa: rp.pa || rp.ovr || 74, affinity: rp.isSon ? 100 : 76, injuryDays: 0, isMe: false, isSon: Boolean(rp.isSon),
  }));
  state.club.roleStatus = 'starter';
  addHighlight(state, '传奇归家', `${state.player.age}岁自由身回归自己创立的【${oc.name}】，携原班底与星二代亲自上阵终老！`);
  addLog(state, `👑 自由身回归自家俱乐部【${oc.name}】，直接接过队长袖标！（退役后可无缝继承执教该队！）`);
  return { ok: true, clubName: oc.name };
}

// 自创俱乐部队徽 & 球衣配色定制
export function updateOwnedClubCrest(state, { c1, c2, pat, abbr }) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先创立俱乐部' };
  oc.crest = {
    c1: c1 || oc.crest?.c1 || '#4C1D95',
    c2: c2 || oc.crest?.c2 || '#F5B942',
    pat: pat || oc.crest?.pat || 'stripes',
    abbr: String(abbr || oc.crest?.abbr || oc.name.slice(0, 3)).trim().slice(0, 4).toUpperCase() || 'FC',
  };
  setCustomClubVisual(oc.name, oc.crest);
  addLog(state, `🎨 已更新【${oc.name}】专属队徽配色与纹样（${oc.crest.abbr}）！`);
  return { ok: true, crest: oc.crest };
}

// 重大伤病抉择（保守休养 / 打封闭强行出战 / 瑞士微创手术）
export function resolveInjuryChoice(state, kind) {
  const pic = state.pendingInjuryChoice;
  if (!pic) return { ok: false, reason: '当前无待处理伤情抉择' };
  let msg = '';
  if (kind === 'injection') {
    state.player.injuryDays = 0;
    state.player.stamina = clamp((state.player.stamina || 70) - 15, 25, 100);
    if (state.player.stats) state.player.stats.injuryRes = Math.max(40, (state.player.stats.injuryRes || 65) - 2);
    state.player.fame += 14;
    if (state.relations) state.relations.fans = clamp(state.relations.fans + 8, 10, 100);
    msg = '💉 已打封闭强行复出！球迷盛赞铁血精神，但体能-15、抗伤-2。';
    addHighlight(state, '铁血复出', '关键战前注射封闭带伤上阵，赢得全场掌声！');
  } else if (kind === 'surgery') {
    const cost = 3500000;
    if (state.player.cash < cost) return { ok: false, reason: `飞瑞士微创手术需 ${formatMoney(cost)}` };
    state.player.cash -= cost;
    state.player.injuryDays = Math.max(2, Math.round((state.player.injuryDays || pic.days) * 0.4));
    state.player.stamina = clamp((state.player.stamina || 70) + 12, 0, 100);
    msg = `🩺 瑞士微创手术大获成功！伤缺缩减至仅 ${state.player.injuryDays} 天！`;
  } else {
    state.player.morale = clamp(state.player.morale + 5, 15, 100);
    msg = `🛌 已选择保守理疗休养（剩余伤缺 ${state.player.injuryDays} 天），零复发隐患。`;
  }
  state.pendingInjuryChoice = null;
  addLog(state, msg);
  return { ok: true, msg };
}

// ==================== 队长袖标、传奇球衣号码争夺 & 高层举荐引援 ====================
export function ensureClubLeadership(state) {
  if (!state.club) return;
  if (!state.club.captainRole) state.club.captainRole = 'none';
  if (typeof state.club.seasonsAtClub !== 'number') state.club.seasonsAtClub = 1;
  if (!state.club.shirtNum) {
    const defMap = { ST: 19, LW: 27, RW: 27, CAM: 20, CM: 16, CDM: 14, LB: 23, RB: 22, CB: 24, GK: 13 };
    state.club.shirtNum = defMap[state.player?.position] || 18;
  }
}

export function refreshCaptainAndLegendStatus(state) {
  if (!state?.club) return;
  ensureClubLeadership(state);
  const ovr = calcOvr(state.player);
  const tenure = state.club.seasonsAtClub || 1;
  const tmRel = state.relations?.teammates ?? 60;
  const bossRel = state.relations?.boss ?? 60;
  if (state.club.captainRole !== 'captain' && tenure >= 3 && ovr >= (state.club.strength || 70) - 1 && tmRel >= 68 && bossRel >= 66) {
    state.club.captainRole = 'captain';
    state.player.fame += 18;
    addHighlight(state, '第一队长', `凭借领袖气质正式出任【${state.club.name}】第一队长！`);
    addLog(state, `©️ 恭喜！你被主帅与更衣室推举为【${state.club.name}】第一队长（可赛前训话 & 向高层举荐引援）！`);
  } else if (state.club.captainRole === 'none' && tenure >= 2 && ovr >= (state.club.strength || 70) - 4 && tmRel >= 60) {
    state.club.captainRole = 'vice';
    addLog(state, `©️ 你已晋升为【${state.club.name}】副队长，可进行更衣室训话与举荐引援！`);
  }
  const cGoals = state.careerStats?.goals || 0;
  const trophies = (state.honors || []).length;
  if (!state.club.statueEarned && tenure >= 5 && (cGoals >= 100 || trophies >= 4)) {
    state.club.statueEarned = true;
    state.club.shirtRetired = true;
    state.player.fame += 60;
    addHighlight(state, '球场雕像', `效力【${state.club.name}】满 ${tenure} 季封神！俱乐部宣布将永久退役你的 ${state.club.shirtNum} 号球衣并立起雕像！`);
    addLog(state, `🗿 【俱乐部最高荣誉】${state.club.name}宣布为你的 ${state.club.shirtNum} 号球衣办退役仪式并竖立纪念雕像！`);
  }
}

export function captainTeamTalk(state) {
  ensureClubLeadership(state);
  if (state.club.captainRole === 'none') return { ok: false, reason: '需先晋升为副队长或第一队长（效力≥2季且口碑良好）' };
  if (state.club.captainTalkCd && state.date < state.club.captainTalkCd) {
    return { ok: false, reason: `训话冷却至 ${state.club.captainTalkCd}` };
  }
  state.player.morale = clamp(state.player.morale + 10, 15, 100);
  if (state.relations) state.relations.teammates = clamp(state.relations.teammates + 6, 10, 100);
  state.matchBuff = Math.max(state.matchBuff || 0, state.club.captainRole === 'captain' ? 3 : 2);
  state.club.captainTalkCd = addDays(state.date, 7);
  addLog(state, `©️ 【队长训话】全队热血沸腾！士气 +10，接下来 ${state.matchBuff} 场比赛状态 Buff 加持！`);
  return { ok: true, buff: state.matchBuff };
}

export function announceFarewellTour(state) {
  if (!state || state.retired) return { ok: false, reason: '生涯已结束' };
  if (state.player.age < 32 && !state.godMode) {
    return { ok: false, reason: `满 32 岁方可宣布开启《最后一舞》谢幕巡演（当前 ${state.player.age} 岁）` };
  }
  if (state.farewellTour?.announcedSeason) {
    return { ok: false, reason: '已处于谢幕巡演季中，尽情享受每次掌声吧！' };
  }
  state.farewellTour = {
    announcedSeason: state.seasonYear,
    clubName: state.club.name,
    ovations: 0,
    tributes: [
      `恩师与老队长发文致敬：“他是【${state.club.name}】永恒的骄傲！”`,
    ],
  };
  state.player.fame += 30;
  state.player.followers += 180000;
  state.player.morale = 100;
  addHighlight(state, '最后一舞', `正式宣布将在本赛季结束后挂靴，全球开启《最后一舞》告别巡演！`);
  addLog(state, `🎬 已宣布本季为告别赛季！每场比赛将收获全场起立鼓掌与致敬，退役时解锁《最后一舞》纪录片分成！`);
  return { ok: true };
}

export const KINGS_LEAGUE_CARDS = [
  { id: 'double_goal', icon: '⚽', name: '双倍进球卡', desc: '关键 2 分钟内每粒进球直接算 2 球！进攻火力拉满！' },
  { id: 'gk_rush', icon: '🧤', name: '门将出击狂飙', desc: '门将过半场变身 7 人强攻，爆冷赢豪门概率飙升！' },
  { id: 'pen_duel', icon: '🎯', name: '点球1v1单挑', desc: '平局必进中场带球单刀 1v1 扑杀，射术高者稳赢！' },
  { id: 'golden_3m', icon: '🔥', name: '3分钟金球突击', desc: '终场前 3 分钟全员狂攻，高爆发高回报！' },
];

export function playKingsLeagueTournament(state, cardId = 'double_goal') {
  if (!state || state.retired) return { ok: false, reason: '生涯已结束' };
  if (state.kingsLeagueYear === state.seasonYear) {
    return { ok: false, reason: '本赛季已参加过 7v7 国王联赛，下个赛季再来狂欢吧！' };
  }
  const card = KINGS_LEAGUE_CARDS.find((c) => c.id === cardId) || KINGS_LEAGUE_CARDS[0];
  const bros = getBrotherPartners(state).slice(0, 2);
  const mateNames = bros.length >= 2
    ? bros.map((b) => b.name)
    : [...(state.club?.squad || [])].filter((p) => !p.isMe).sort((a, b) => (b.ovr || 0) - (a.ovr || 0)).slice(0, 2).map((p) => p.name);
  const trio = [state.player.name, ...(mateNames.length ? mateNames : ['特邀球星'])].join(' × ');
  const ovr = calcOvr(state.player);
  const baseWin = clamp(0.54 + (ovr - 70) * 0.012 + (cardId === 'double_goal' ? 0.06 : cardId === 'pen_duel' ? 0.05 : 0.03), 0.35, 0.90);
  const rounds = [
    { label: '8强', opp: pick(['西班牙网红外卡队', '巴西桑巴街球队', '意大利传奇元老队', '法国街头闪电队']) },
    { label: '半决赛', opp: pick(['阿根廷7人黄金队', '英国网红巨星队', '荷兰全攻全守7人队', '德国工业重炮队']) },
    { label: '决赛', opp: pick(['伊比利亚全明星', '拉美桑巴梦之队', '欧洲传奇邀请队', '全球KOL全明星']) },
  ];
  const log = [];
  let wonAll = true;
  let totalGoals = 0;
  let roundsWon = 0;
  for (const r of rounds) {
    const win = Math.random() < (baseWin - roundsWon * 0.06);
    const bonusG = cardId === 'double_goal' ? 2 : 0;
    const myG = win ? randInt(4, 7) + bonusG : randInt(2, 4);
    const oppG = win ? Math.max(1, myG - randInt(1, 3)) : myG + randInt(1, 2);
    totalGoals += randInt(1, 3) + (cardId === 'double_goal' ? 1 : 0);
    log.push(`${r.label} vs ${r.opp}：${myG}-${oppG} ${win ? '✅ 晋级！' : '❌ 止步'}`);
    if (!win) { wonAll = false; break; }
    roundsWon += 1;
  }
  state.kingsLeagueYear = state.seasonYear;
  const cashGain = wonAll ? 4200000 : roundsWon === 2 ? 2000000 : roundsWon === 1 ? 1000000 : 450000;
  const folGain = wonAll ? 240000 : roundsWon >= 1 ? 95000 : 35000;
  const fameGain = wonAll ? 20 : roundsWon >= 1 ? 8 : 3;
  state.player.cash += cashGain;
  state.player.followers += folGain;
  state.player.fame += fameGain;
  state.player.morale = clamp(state.player.morale + 10, 15, 100);
  if (wonAll) {
    state.honors.unshift({ year: state.seasonYear, title: '👑 7v7国王联赛冠军', club: '休赛期全明星', category: 'club' });
    addHighlight(state, '国王联赛', `携【${trio}】使用【${card.name}】横扫 7v7 国王联赛夺冠！入账 ${formatMoney(cashGain)}！`);
  }
  const summary = { card, trio, roundsWon, wonAll, totalGoals, cashGain, folGain, fameGain, log };
  state.lastKingsLeague = summary;
  addLog(state, `👑 7v7 国王联赛结束（${card.name}）：${wonAll ? '夺得总冠军！' : `止步${rounds[roundsWon]?.label || '小组'}`}，奖金 +${formatMoney(cashGain)}、粉丝 +${formatMoney(folGain)}！`);
  return { ok: true, summary };
}

// ==================== 皮克模式：自创并运营 7v7 国王联赛商业帝国 ====================
export const KL_REGIONS = [
  { id: '西班牙', name: '西班牙本部', flag: '西班牙', cost: 0, viewerAdd: 120, franchiseBonus: 0, annualAdd: 8000000 },
  { id: '拉美', name: '拉美分赛区', flag: '墨西哥', cost: 28000000, viewerAdd: 260, franchiseBonus: 18000000, annualAdd: 22000000 },
  { id: '亚洲', name: '亚洲分赛区', flag: '中国', cost: 45000000, viewerAdd: 420, franchiseBonus: 32000000, annualAdd: 36000000 },
  { id: '巴西', name: '巴西桑巴赛区', flag: '巴西', cost: 52000000, viewerAdd: 350, franchiseBonus: 36000000, annualAdd: 34000000 },
  { id: '意大利', name: '意大利分赛区', flag: '意大利', cost: 48000000, viewerAdd: 240, franchiseBonus: 28000000, annualAdd: 26000000 },
  { id: '法国', name: '法国分赛区', flag: '法国', cost: 50000000, viewerAdd: 250, franchiseBonus: 30000000, annualAdd: 28000000 },
  { id: '北美', name: '北美旗舰赛区', flag: '美国', cost: 85000000, viewerAdd: 380, franchiseBonus: 58000000, annualAdd: 52000000 },
];

export const KL_MEDIA_DEALS = [
  { lv: 0, name: '自有直播间起跑', cost: 0, mult: 1.0 },
  { lv: 1, name: 'Twitch/B站全网免费联播', cost: 12000000, mult: 1.45 },
  { lv: 2, name: '国际流媒体独家合作', cost: 42000000, mult: 2.15 },
  { lv: 3, name: '全球多语种版权打包', cost: 110000000, mult: 3.1 },
  { lv: 4, name: '顶级平台亿级联合买断', cost: 240000000, mult: 4.4 },
];

export const KL_EXTRA_RULES = [
  ...KINGS_LEAGUE_CARDS,
  { id: 'pres_pen', icon: '🤵', name: '主席亲自罚点', desc: '球队老板必须亲自下场踢点球，喜剧效果与流量直接爆炸！' },
  { id: 'sin_bin', icon: '🟨', name: '黄牌罚下2分钟', desc: '犯规即少打一人 2 分钟，攻防转换刺激度翻倍！' },
];

const KL_ICON_PRESIDENTS = [
  { name: '阿圭罗', club: 'Kuni体育7人', bonus: 0.16 },
  { name: '卡西利亚斯', club: '1K守护者', bonus: 0.14 },
  { name: '罗纳尔迪尼奥', club: '桑巴魔术师', bonus: 0.22 },
  { name: '大罗', club: '外星人竞技', bonus: 0.20 },
  { name: '内马尔', club: '狂欢王牌队', bonus: 0.20 },
  { name: '顶流主播老K', club: '流量狂飙FC', bonus: 0.12 },
];

export function calcKingsLeagueAnnualRevenue(kl) {
  if (!kl) return 0;
  const regionBase = (kl.expandedRegions || ['西班牙']).reduce((sum, rid) => {
    const r = KL_REGIONS.find((x) => x.id === rid);
    return sum + (r ? r.annualAdd : 6000000);
  }, 0);
  const presCount = (kl.presidents || []).length;
  const presBonus = (kl.presidents || []).reduce((s, p) => s + (p.bonus || 0.08), 0);
  const media = KL_MEDIA_DEALS[kl.mediaDealLv || 0] || KL_MEDIA_DEALS[0];
  const hypeMult = 0.72 + ((kl.hype ?? 60) / 100) * 0.65;
  const ruleBonus = 1 + Math.min(4, (kl.activeRuleIds || []).length) * 0.08;
  return Math.round(((regionBase + presCount * 2800000) * (1 + presBonus * 0.45) * media.mult * hypeMult * ruleBonus) / 100000) * 100000;
}

export function getKingsLeagueMeta(state) {
  const emp = ensureEmpireState(state);
  const kl = emp.kingsLeagueEmpire || null;
  if (!kl) {
    return { founded: false, foundCost: 15000000, annualRev: 0, valuation: 0, nextMedia: KL_MEDIA_DEALS[1], presidentCands: [] };
  }
  const annualRev = calcKingsLeagueAnnualRevenue(kl);
  const valuation = Math.round((annualRev * 5.8 + (kl.viewersWan || 100) * 250000) / 1000000) * 1000000;
  const nextMedia = KL_MEDIA_DEALS[(kl.mediaDealLv || 0) + 1] || null;
  const havePres = new Set((kl.presidents || []).map((p) => p.name));
  const broCands = getBrotherPartners(state)
    .filter((b) => !havePres.has(b.name))
    .slice(0, 6)
    .map((b) => ({ name: b.name, kind: 'brother', tag: `好友·友情${b.affinity}`, club: `${b.name.slice(0, 4)}联7人`, bonus: b.ovr >= 84 ? 0.16 : 0.11 }));
  const iconCands = KL_ICON_PRESIDENTS
    .filter((ic) => !havePres.has(ic.name))
    .slice(0, 4)
    .map((ic) => ({ name: ic.name, kind: 'legend', tag: '传奇/顶流', club: ic.club, bonus: ic.bonus }));
  return {
    founded: true,
    kl,
    annualRev,
    valuation,
    nextMedia,
    presidentCands: [...broCands, ...iconCands],
  };
}

export function foundKingsLeagueEmpire(state, customName = '', regionId = '西班牙') {
  const emp = ensureEmpireState(state);
  if (emp.kingsLeagueEmpire) return { ok: false, reason: '你已经创办过自己的国王联赛啦！' };
  const cost = 15000000;
  if (state.player.cash < cost) return { ok: false, reason: `创办 7v7 国王联赛需启动资金 ${formatMoney(cost)}` };
  state.player.cash -= cost;
  const cleanName = String(customName || '').trim().slice(0, 18);
  const name = cleanName.length >= 2 ? cleanName : `${state.player.name}国王联赛`;
  const initRegion = KL_REGIONS.some((r) => r.id === regionId) ? regionId : '西班牙';
  emp.kingsLeagueEmpire = {
    name,
    foundedYear: state.seasonYear,
    region: initRegion,
    teams: 8,
    viewersWan: 180,
    presidents: [
      { name: '伊拜(顶流主播)', kind: 'kol', club: '野猪竞技7', bonus: 0.14 },
      { name: '卡斯蒂略(网红)', kind: 'kol', club: '闪电街球FC', bonus: 0.10 },
    ],
    mediaDealLv: 0,
    activeRuleIds: ['double_goal', 'pen_duel', 'pres_pen'],
    expandedRegions: [initRegion],
    seasonHosted: null,
    lastFinalSummary: null,
    totalProfit: 0,
    seasonsCount: 0,
    hype: 68,
  };
  state.player.fame += 35;
  state.player.followers += 300000;
  addHighlight(state, '皮克时刻', `斥资 ${formatMoney(cost)} 仿效皮克创立【${name}】，打造属于自己的 7v7 流量足球帝国！`);
  addLog(state, `👑 【皮克时刻】正式创立【${name}】！初始 8 支球队、峰值观众 180 万，快拉好兄弟和传奇来当俱乐部主席吧！`);
  return { ok: true, kl: emp.kingsLeagueEmpire, cost };
}

export function renameKingsLeague(state, newName) {
  const emp = ensureEmpireState(state);
  const kl = emp.kingsLeagueEmpire;
  if (!kl) return { ok: false, reason: '请先创立国王联赛' };
  const clean = String(newName || '').trim().slice(0, 18);
  if (clean.length < 2) return { ok: false, reason: '联赛名称需为 2~18 个字' };
  const old = kl.name;
  kl.name = clean;
  addLog(state, `✏️ 国王联赛已由【${old}】更名为【${clean}】！`);
  return { ok: true, name: clean };
}

export function inviteKingsLeaguePresident(state, presName, kind = 'brother') {
  const emp = ensureEmpireState(state);
  const kl = emp.kingsLeagueEmpire;
  if (!kl) return { ok: false, reason: '请先创立国王联赛' };
  if (kl.presidents.some((p) => p.name === presName)) return { ok: false, reason: `【${presName}】已经是联赛球队主席啦` };
  if (kl.presidents.length >= 24) return { ok: false, reason: '主席团席位已满 24 支旗舰球队' };
  const icon = KL_ICON_PRESIDENTS.find((x) => x.name === presName);
  const bro = getBrotherPartners(state).find((b) => b.name === presName);
  if (!icon && !bro) return { ok: false, reason: '未找到该主席人选' };
  const franchiseFee = icon ? 6000000 : (bro.ovr >= 83 ? 8000000 : 4000000);
  const clubName = icon ? icon.club : `${bro.name.slice(0, 4)}联7人`;
  const bonus = icon ? icon.bonus : (bro.ovr >= 84 ? 0.16 : 0.11);
  kl.presidents.push({ name: presName, kind: icon ? 'legend' : 'brother', club: clubName, bonus });
  kl.teams = Math.max(kl.teams + 1, kl.presidents.length + 6);
  kl.viewersWan = (kl.viewersWan || 180) + (icon ? 85 : 55);
  kl.hype = clamp((kl.hype || 65) + 6, 30, 100);
  state.player.cash += franchiseFee;
  kl.totalProfit = (kl.totalProfit || 0) + franchiseFee;
  state.player.fame += icon ? 14 : 9;
  state.player.followers += icon ? 120000 : 75000;
  addLog(state, `👑 【${kl.name}】新主席官宣！${presName} 携【${clubName}】加盟，缴纳特许费 +${formatMoney(franchiseFee)}，观众 +${icon ? 85 : 55}万！`);
  return { ok: true, name: presName, clubName, franchiseFee };
}

export function upgradeKingsLeagueMedia(state) {
  const emp = ensureEmpireState(state);
  const kl = emp.kingsLeagueEmpire;
  if (!kl) return { ok: false, reason: '请先创立国王联赛' };
  const next = KL_MEDIA_DEALS[(kl.mediaDealLv || 0) + 1];
  if (!next) return { ok: false, reason: '媒体版权已达顶级亿级买断' };
  if (state.player.cash < next.cost) return { ok: false, reason: `升级制作与全球转播需 ${formatMoney(next.cost)}` };
  state.player.cash -= next.cost;
  kl.mediaDealLv = next.lv;
  kl.viewersWan = Math.round((kl.viewersWan || 180) * 1.45);
  kl.hype = clamp((kl.hype || 65) + 10, 30, 100);
  state.player.fame += 18;
  addLog(state, `📺 【${kl.name}】签下【${next.name}】！转播倍率跃升至 ×${next.mult}，峰值观众破 ${kl.viewersWan} 万！`);
  return { ok: true, deal: next };
}

export function expandKingsLeagueRegion(state, regionId) {
  const emp = ensureEmpireState(state);
  const kl = emp.kingsLeagueEmpire;
  if (!kl) return { ok: false, reason: '请先创立国王联赛' };
  const reg = KL_REGIONS.find((r) => r.id === regionId);
  if (!reg) return { ok: false, reason: '未知海外赛区' };
  if ((kl.expandedRegions || []).includes(regionId)) return { ok: false, reason: `已落地【${reg.name}】` };
  if (state.player.cash < reg.cost) return { ok: false, reason: `落地【${reg.name}】需投入 ${formatMoney(reg.cost)}` };
  state.player.cash -= reg.cost;
  kl.expandedRegions.push(regionId);
  kl.teams += 6;
  kl.viewersWan = (kl.viewersWan || 180) + reg.viewerAdd;
  kl.hype = clamp((kl.hype || 65) + 12, 30, 100);
  state.player.cash += reg.franchiseBonus;
  kl.totalProfit = (kl.totalProfit || 0) + reg.franchiseBonus;
  state.player.fame += 28;
  state.player.followers += 220000;
  addHighlight(state, '全球扩张', `【${kl.name}】成功落地【${reg.name}】，特许加盟回血 +${formatMoney(reg.franchiseBonus)}，全球观众破 ${kl.viewersWan} 万！`);
  addLog(state, `🌍 【${kl.name}】开拓【${reg.name}】！投入 ${formatMoney(reg.cost)}，当期回笼特许费 +${formatMoney(reg.franchiseBonus)}，新增 6 支分赛区战队！`);
  return { ok: true, region: reg, net: reg.franchiseBonus - reg.cost };
}

export function toggleKingsLeagueRule(state, ruleId) {
  const emp = ensureEmpireState(state);
  const kl = emp.kingsLeagueEmpire;
  if (!kl) return { ok: false, reason: '请先创立国王联赛' };
  if (!KL_EXTRA_RULES.some((r) => r.id === ruleId)) return { ok: false, reason: '未知规则卡' };
  if (!Array.isArray(kl.activeRuleIds)) kl.activeRuleIds = [];
  const idx = kl.activeRuleIds.indexOf(ruleId);
  if (idx >= 0) {
    if (kl.activeRuleIds.length <= 1) return { ok: false, reason: '至少保留 1 张核心秘密规则卡' };
    kl.activeRuleIds.splice(idx, 1);
  } else {
    kl.activeRuleIds.push(ruleId);
    kl.hype = clamp((kl.hype || 65) + 4, 30, 100);
  }
  return { ok: true, activeRuleIds: kl.activeRuleIds };
}

export function hostKingsLeagueFinals(state) {
  const emp = ensureEmpireState(state);
  const kl = emp.kingsLeagueEmpire;
  if (!kl) return { ok: false, reason: '请先创立国王联赛' };
  if (kl.seasonHosted === state.seasonYear) return { ok: false, reason: '本赛季国王联赛总决赛已圆满举办，下季再开狂欢夜！' };
  const activePresidents = kl.presidents.length ? kl.presidents : [{ name: '伊拜(顶流主播)', club: '野猪竞技7' }];
  const champ = pick(activePresidents);
  const runner = pick(activePresidents.filter((p) => p.name !== champ.name).concat([champ]));
  const regionsCount = (kl.expandedRegions || ['西班牙']).length;
  const venue = regionsCount >= 4 ? '9.8万人诺坎普级巨型球场' : regionsCount >= 2 ? '5.6万人洲际足球圣殿' : '2.8万人旗舰竞技场';
  const attendance = regionsCount >= 4 ? randInt(86000, 98000) : regionsCount >= 2 ? randInt(48000, 56000) : randInt(22000, 28000);
  const media = KL_MEDIA_DEALS[kl.mediaDealLv || 0] || KL_MEDIA_DEALS[0];
  const windfall = Math.round(((6000000 + regionsCount * 9000000 + kl.presidents.length * 1600000) * media.mult * (0.85 + Math.random() * 0.35)) / 100000) * 100000;
  const peakWan = Math.round((kl.viewersWan || 180) * (1.2 + Math.random() * 0.3));
  const folGain = Math.round(160000 + peakWan * 240);
  kl.seasonHosted = state.seasonYear;
  kl.seasonsCount = (kl.seasonsCount || 0) + 1;
  kl.totalProfit = (kl.totalProfit || 0) + windfall;
  kl.viewersWan = Math.round((kl.viewersWan || 180) * 1.12);
  kl.hype = clamp((kl.hype || 65) + 8, 30, 100);
  state.player.cash += windfall;
  state.player.fame += 22 + regionsCount * 6;
  state.player.followers += folGain;
  kl.lastFinalSummary = {
    year: state.seasonYear,
    venue,
    attendance,
    peakWan,
    champClub: champ.club,
    champPres: champ.name,
    runnerClub: runner.club,
    windfall,
    folGain,
    score: `${randInt(4, 7)}-${randInt(2, 5)}`,
  };
  addHighlight(state, '国王总决赛', `【${kl.name}】于${venue}圆满收官！观众 ${attendance.toLocaleString('zh-CN')} 人、直播峰值 ${peakWan} 万，狂揽 +${formatMoney(windfall)}！`);
  addLog(state, `🏟️ 【${kl.name}·总决赛之夜】${champ.club}（主席 ${champ.name}）${kl.lastFinalSummary.score} 夺冠！门票+PPV+赞助进账 +${formatMoney(windfall)}！`);
  return { ok: true, summary: kl.lastFinalSummary };
}

export function challengeSetPieceDuty(state, duty = 'penalty', style = 'form') {
  ensureClubLeadership(state);
  if (!isSeniorSquad(state) && !state.godMode) {
    return { ok: false, reason: '升入一线队后再争夺点球/任意球第一主罚权！' };
  }
  const key = duty === 'freekick' ? 'isFreeKickTaker' : 'isPenaltyTaker';
  const label = duty === 'freekick' ? '任意球' : '点球';
  if (state.club[key]) return { ok: false, reason: `你已是本队第一${label}主罚手！` };
  if (state.club.setPieceCd && state.date < state.club.setPieceCd && !state.godMode) {
    return { ok: false, reason: `更衣室刚讨论过主罚权，${state.club.setPieceCd} 后可再申请` };
  }
  const ovr = calcOvr(state.player);
  const statVal = duty === 'freekick' ? (state.player.stats.freeKick || 60) : (state.player.stats.finishing || 65);
  const topStar = [...(state.club?.squad || [])].filter((p) => !p.isMe).sort((a, b) => (b.ovr || 0) - (a.ovr || 0))[0];
  const rivalOvr = topStar?.ovr || (state.club.strength || 75);
  const relBoost = style === 'lobby' ? Math.round(((state.relations?.teammates || 60) - 55) * 0.6) : 0;
  const chance = state.godMode ? 100 : clamp(42 + (ovr - rivalOvr) * 4 + (statVal - 70) * 0.8 + relBoost + (state.club.captainRole !== 'none' ? 14 : 0), 18, 92);
  state.club.setPieceCd = addDays(state.date, 28);
  if (Math.random() * 100 > chance) {
    if (style === 'lobby' && state.relations) state.relations.teammates = clamp(state.relations.teammates - 4, 10, 100);
    addLog(state, `❌ 争夺第一${label}主罚权暂未成功（成功率 ${Math.round(chance)}%），${topStar?.name || '队长'}仍保有主罚顺位。`);
    return { ok: false, reason: `争夺失败（成功率 ${Math.round(chance)}%），提升${duty === 'freekick' ? '任意球' : '射术'}属性或队友关系后再战！` };
  }
  state.club[key] = true;
  state.player.fame += 10;
  state.player.morale = clamp(state.player.morale + 8, 15, 100);
  addHighlight(state, '球权上位', `力压队内大牌成为【${state.club.name}】第一${label}主罚手！`);
  addLog(state, `🎯 成功拿下【${state.club.name}】第一${label}主罚权！此后比赛与赛季进球率显著提升！`);
  return { ok: true, duty, label };
}

export function challengeShirtNumber(state, num) {
  ensureClubLeadership(state);
  const n = Number(num);
  if (![7, 9, 10].includes(n)) return { ok: false, reason: '仅开放争夺 7 / 9 / 10 号传奇号码' };
  if (state.club.shirtNum === n) return { ok: false, reason: `你已身披 ${n} 号球衣` };
  const ovr = calcOvr(state.player);
  const needOvr = Math.max(66, (state.club.strength || 72) - 2);
  if (!state.godMode && (ovr < needOvr || state.player.fame < 45)) {
    return { ok: false, reason: `争夺传奇 ${n} 号需 OVR ≥ ${needOvr} 且名气 ≥ 45（当前 ${ovr} / ${state.player.fame}）` };
  }
  state.club.shirtNum = n;
  state.club.iconicShirt = true;
  state.player.fame += 16;
  state.player.followers += 150000;
  if (state.personality) state.personality.commercial = clamp((state.personality.commercial || 50) + 6, 10, 100);
  addHighlight(state, '传奇号码', `正式接过【${state.club.name}】传奇 ${n} 号球衣，球衣销量登顶！`);
  addLog(state, `👕 正式接过【${state.club.name}】传奇 ${n} 号战袍！名气 +16，粉丝 +15万！`);
  return { ok: true, num: n };
}

export function recommendClubSigning(state, playerName) {
  ensureClubLeadership(state);
  if (state.club.captainRole === 'none' && !state.godMode) {
    return { ok: false, reason: '需先成为副队长或第一队长才能向高层举荐引援！' };
  }
  if (state.club.recCd && state.date < state.club.recCd && !state.godMode) {
    return { ok: false, reason: `高层正在运作上一笔举荐，${state.club.recCd} 后可再次举荐` };
  }
  const rawStatic = getWorldPlayerDb().find((x) => x.name === playerName);
  const wp = rawStatic ? getLiveWorldPlayer(state, rawStatic) : getGlobalRegenPoolForState(state).find((x) => x.name === playerName);
  if (!wp) return { ok: false, reason: '球员库中未找到该球员' };
  if (wp.retired) return { ok: false, reason: `【${wp.name}】(${wp.age}岁)已挂靴退役，无法再举荐签入！` };
  const have = [...(state.club.squad || []), ...(state.club.bench || [])].some((t) => (t.origName || t.name) === wp.name);
  if (have) return { ok: false, reason: `【${wp.name}】已在队中` };
  const chance = state.godMode ? 100 : clamp(46 + (state.club.captainRole === 'captain' ? 24 : 10) + ((state.relations?.boss || 60) - 55) * 0.6 - Math.max(0, wp.ovr - state.club.strength) * 6, 20, 92);
  state.club.recCd = addDays(state.date, 30);
  if (Math.random() * 100 > chance) {
    addLog(state, `🗣️ 向高层举荐【${wp.name}】暂遭婉拒（成功率 ${Math.round(chance)}%），对方俱乐部要价过高。`);
    return { ok: false, reason: `高层婉拒了本次举荐（成功率 ${Math.round(chance)}%），预算谈不拢` };
  }
  const fee = calcAiClubFee(wp.ovr, wp.age || 24, wp.pa || wp.ovr, wp.club);
  const roleLabel = POSITIONS[wp.pos]?.short || wp.pos;
  state.club.bench.unshift({
    id: `rec_${Date.now()}_${wp.name}`,
    name: wp.name,
    role: wp.pos,
    label: roleLabel,
    age: wp.age,
    ovr: wp.ovr,
    origOvr: wp.ovr,
    pa: Math.max(wp.ovr, wp.pa || wp.ovr),
    affinity: Math.max(state.friendships?.[wp.name] || 65, 76),
    injuryDays: 0,
    isNewSigning: true,
    joinedSeason: state.seasonYear,
    isMe: false,
  });
  if (!Array.isArray(state.clubTransfers)) state.clubTransfers = [];
  state.clubTransfers.unshift({ date: state.date, window: '队长举荐', dir: 'in', tag: '队长举荐', name: wp.name, pos: roleLabel, ovr: wp.ovr, pa: wp.pa, otherClub: wp.club, fee });
  recordWorldMove(state, { name: wp.name, fromClub: wp.club, toClub: state.club.name, pos: wp.pos, ovr: wp.ovr, pa: wp.pa, age: wp.age, tag: '队长举荐', fee });
  addHighlight(state, '队长举荐', `力主高层签下【${wp.name}】（自${wp.club}加盟，${formatMoney(fee)}）！`);
  addLog(state, `🗣️ 举荐成功！高层听从你的建议以 ${formatMoney(fee)} 签下【${wp.name}】(${wp.pos}·${wp.ovr})！`);
  return { ok: true, player: wp, fee };
}

// ==================== GOAT 历史名人堂天梯 & 破纪录追踪器 ====================
// 荣誉分类：严格区分「个人荣誉 / 国家队荣誉 / 俱乐部荣誉」（兼容旧存档自动识别）
export function classifyHonorCategory(honor) {
  if (!honor) return 'club';
  if (honor.category === 'personal' || honor.category === 'national' || honor.category === 'club') {
    return honor.category;
  }
  const title = String(honor.title || '').trim();
  const club = String(honor.club || '').trim();
  if (/金球奖|世界足球先生|足球先生|金靴|金手套|助攻王|最佳球员|MVP|金童奖|科帕奖|雅辛奖|普斯卡什|最佳阵容|南美最佳|FIFPro/i.test(title)) {
    return 'personal';
  }
  if (/世界杯|欧洲杯|美洲杯|亚洲杯|非洲杯|欧国联|联合会杯|奥运|亚运|世青赛|亚青赛|欧青赛|土伦杯|国奥|国青|国家队/.test(title) || /(国家队|国奥|国青)$/.test(club)) {
    return 'national';
  }
  return 'club';
}

export function splitHonorsByCategory(honors = []) {
  const buckets = { personal: [], club: [], national: [] };
  (honors || []).forEach((h) => {
    buckets[classifyHonorCategory(h)].push(h);
  });
  return buckets;
}

export function calcGoatLeaderboard(state) {
  const honors = state.honors || [];
  const bdor = honors.filter((h) => /金球奖/.test(h.title || h)).length;
  const ucl = honors.filter((h) => /欧冠/.test(h.title || h)).length;
  const wc = honors.filter((h) => /世界杯冠军/.test(h.title || h)).length;
  const goals = state.careerStats?.goals || 0;
  const assists = state.careerStats?.assists || 0;
  const ovr = calcOvr(state.player);
  const myScore = Math.round(bdor * 95 + ucl * 65 + wc * 130 + goals * 0.55 + assists * 0.4 + honors.length * 14 + ovr * 2.2);
  const rows = [
    ...GOAT_LEGENDS.map((l) => ({ ...l, isMe: false })),
    { name: state.player.name, nat: state.nat?.name || '中国', bdor, ucl, wc, goals, assists, score: myScore, isMe: true },
  ].sort((a, b) => b.score - a.score);
  const myRank = rows.findIndex((r) => r.isMe) + 1;
  const ahead = myRank > 1 ? rows[myRank - 2] : null;
  const gapText = ahead ? `距超越【${ahead.name}】还差 ${ahead.score - myScore} GOAT 分` : '👑 已登顶足坛历史第一 GOAT！';
  return { myScore, myRank, gapText, rows, bdor, ucl, wc };
}

export function getRecordTrackers(state) {
  const ss = state.seasonStats || { goals: 0, assists: 0 };
  const cs = state.careerStats || { goals: 0, assists: 0 };
  const streak = state.hotStreak || 0;
  return [
    { label: '单季进球 vs 91球神话', cur: ss.goals, target: 91, pct: Math.min(100, Math.round((ss.goals / 91) * 100)) },
    { label: '单季造球 vs 100球参与', cur: ss.goals + ss.assists, target: 100, pct: Math.min(100, Math.round(((ss.goals + ss.assists) / 100) * 100)) },
    { label: '连场火热状态 vs 11场纪录', cur: streak, target: 11, pct: Math.min(100, Math.round((streak / 11) * 100)) },
    { label: '生涯总进球 vs C罗915球', cur: cs.goals, target: 915, pct: Math.min(100, Math.round((cs.goals / 915) * 100)) },
  ];
}

// ==================== 社媒舆论时间线（罗马诺 Here We Go / 名宿评球 / 死敌嘴炮） ====================
export function maybePushSocialPost(state, force = false) {
  if (!state) return null;
  if (!Array.isArray(state.socialFeed)) state.socialFeed = [];
  if (!force && Math.random() > 0.22) return null;
  const nm = state.player.name;
  const club = state.club.name;
  const templates = [
    { author: 'Fabrizio Romano', badge: '🚨 Here We Go', text: `消息人士透露：多家豪门球探现场考察了${club}核心【${nm}】，转会市场对他的估值仍在飙升！`, kind: 'rumor' },
    { author: '名宿点评局', badge: '🎙️ 名宿开炮', text: `前金球先生评价【${nm}】：“数据确实炸裂，但真正决定历史地位的还得看欧冠与世界杯淘汰赛！”`, kind: 'critic' },
    { author: '懂球帝热帖', badge: '📊 球迷投票', text: `投票：【${nm}】本赛季配不配成为【${club}】战术唯一核心？目前支持率 78%！`, kind: 'poll' },
    { author: '死敌球迷会', badge: '🔥 阴阳怪气', text: `死敌论坛热议：“吹【${nm}】差不多得了，下回合碰面防得他连射门都摸不到！”`, kind: 'rival' },
  ];
  const tpl = pick(templates);
  const post = {
    id: `soc_${Date.now()}_${randInt(10, 99)}`,
    date: state.date,
    ...tpl,
    resolved: false,
    replyNote: '',
  };
  state.socialFeed.unshift(post);
  state.socialFeed = state.socialFeed.slice(0, 10);
  return post;
}

export function respondSocialPost(state, postId, stance) {
  const post = (state.socialFeed || []).find((p) => p.id === postId);
  if (!post || post.resolved) return { ok: false, reason: '该动态已回应' };
  post.resolved = true;
  if (stance === 'clapback') {
    state.player.fame += 8;
    state.player.followers += 45000;
    state.player.morale = clamp(state.player.morale + 5, 15, 100);
    if (state.relations) state.relations.fans = clamp(state.relations.fans + 4, 10, 100);
    post.replyNote = '你硬刚回怼：“场上用脚说话！”——热搜爆了，粉丝+4.5万！';
  } else if (stance === 'humor') {
    state.player.followers += 38000;
    state.player.morale = clamp(state.player.morale + 6, 15, 100);
    if (state.relations) state.relations.fans = clamp(state.relations.fans + 6, 10, 100);
    post.replyNote = '你幽默自黑配表情包回应——路人缘暴涨，粉丝+3.8万！';
  } else {
    state.personality.discipline = clamp((state.personality.discipline || 50) + 4, 10, 100);
    state.player.scoutHeat = clamp((state.player.scoutHeat || 0) + 4, 0, 100);
    state.nextMatchRevengeBuff = true;
    post.replyNote = '你选择沉默加练——已激活「🔥 复仇打脸 Buff」（下场射术/关键球状态飙升）！';
  }
  addLog(state, `📱 社媒回应：${post.replyNote}`);
  return { ok: true, note: post.replyNote };
}

// 合伙人投资档位（出让股份换取巨额资金注入俱乐部公账，不再全靠个人现金硬扛！）
export const CO_INVESTOR_TIERS = [
  { id: 'local_tycoon', name: '本地商界富豪', sharePct: 10, inject: 40000000, minLeague: 0, minFame: 0, desc: '小额参股补充公账周转，让你轻松迈出建队第一步。' },
  { id: 'legend_partner', name: '足坛传奇名宿团', sharePct: 12, inject: 65000000, minLeague: 0, minFame: 40, repBonus: 12, desc: '退役名宿带资入股兼任大使，额外增加你的执教声望！' },
  { id: 'us_sports_vc', name: '北美体育风投基金', sharePct: 18, inject: 160000000, minLeague: 1, minFame: 120, desc: '大额资本注入公账，支持扫货欧洲五大联赛实力派与妖人！' },
  { id: 'sovereign_fund', name: '中东主权财团', sharePct: 25, inject: 450000000, minLeague: 2, minFame: 280, desc: '石油金元强力注资公账 4.5 亿，助你把俱乐部直接买进欧冠！' },
];

export const MAX_OWNED_CLUBS = 5;

function normalizeOwnedClub(state, oc, idx = 0) {
  if (!oc) return null;
  if (!oc.id) oc.id = `oc_${idx}_${oc.name || 'club'}`;
  if (!Array.isArray(oc.roster)) oc.roster = [];
  if (typeof oc.transferProfit !== 'number') oc.transferProfit = 0;
  if (!Array.isArray(oc.trophies)) oc.trophies = [];
  if (!oc.marketFilter) oc.marketFilter = 'wonderkid';
  if (typeof oc.marketQuery !== 'string') oc.marketQuery = '';
  if (typeof oc.myShare !== 'number') oc.myShare = 100;
  if (typeof oc.clubBudget !== 'number') oc.clubBudget = 10000000;
  if (!Array.isArray(oc.partners)) oc.partners = [];
  if (!Array.isArray(oc.recentMatches)) oc.recentMatches = [];
  if (!Array.isArray(oc.transferLog)) oc.transferLog = [];
  if (!Array.isArray(oc.sponsors)) oc.sponsors = [];
  if (typeof oc.autoTransfers !== 'boolean') oc.autoTransfers = true;
  if (typeof oc.played !== 'number') oc.played = 0;
  if (typeof oc.wins !== 'number') oc.wins = 0;
  if (typeof oc.draws !== 'number') oc.draws = 0;
  if (typeof oc.losses !== 'number') oc.losses = 0;
  if (typeof oc.pts !== 'number') oc.pts = 0;
  if (typeof oc.estRank !== 'number') oc.estRank = 10;
  if (!oc.country) {
    oc.country = inferClubCountry({ name: oc.originClubName || oc.name }, state.nat);
  }
  const poolCountryNow = oc.leaguePool ? LEAGUE_META_MAP[oc.leaguePool]?.country : null;
  if (!oc.leaguePool || !LEAGUE_META_MAP[oc.leaguePool] || (poolCountryNow && poolCountryNow !== oc.country)) {
    const cp = getCountryPyramid(oc.country);
    if (poolCountryNow && poolCountryNow !== oc.country) {
      // 修复旧版 finalizeSeason 误把当前效力母队联赛(如巴萨西甲)写入其他控股队(如英格兰威林联)导致“英格兰球队踢西甲”的严重 bug！
      const curTeamOvr = calcOwnedClubTeamOvr(oc);
      let bestPool = cp.chain[0];
      let bestDiff = Infinity;
      cp.chain.forEach((pk) => {
        const bStr = LEAGUE_META_MAP[pk]?.baseStr ?? 65;
        const d = Math.abs(curTeamOvr - bStr);
        if (d < bestDiff) { bestDiff = d; bestPool = pk; }
      });
      oc.leaguePool = bestPool;
      oc.played = 0; oc.wins = 0; oc.draws = 0; oc.losses = 0; oc.pts = 0; oc.estRank = 10;
      oc.recentMatches = [];
    } else {
      const mapIdx = clamp(oc.leagueIdx || 0, 0, cp.chain.length - 1);
      oc.leaguePool = cp.chain[mapIdx];
    }
  }
  oc.leagueIdx = getPoolCommercialIdx(oc.leaguePool, Math.max(calcOwnedClubTeamOvr(oc), (oc.squadLv || 1) >= 9 ? 81 : 0));
  if (!oc.localSeeded && oc.roster.length < 8) {
    oc.roster.push(...generateOwnedClubLocalRoster(oc, 13 - oc.roster.length));
    oc.localSeeded = true;
  }
  // 修复旧存档/母队收购后本人与母队现役队友能力/年龄脱节；若已转会离开，则自动清除残留的本人记录！
  if (state?.player) {
    if (isPlayingForOwnedClub(state, oc)) {
      const myOvr = calcOvr(state.player);
      oc.roster.forEach((rp) => {
        if (rp && (rp.isMe || rp.name === state.player.name)) {
          rp.isMe = true;
          rp.age = state.player.age;
          rp.ovr = myOvr;
          rp.pa = Math.max(rp.pa || myOvr, myOvr);
          rp.pos = state.player.position;
          rp.locked = true;
        }
      });
      syncOwnedHomeClubRoster(state, oc);
      syncOwnedHomeClubRecords(state, oc);
    } else if (Array.isArray(oc.roster)) {
      oc.roster = oc.roster.filter((rp) => rp && !rp.isMe && rp.name !== state.player.name);
    }
  }
  // 清洗私人俱乐部里因旧版漏退役导致的超龄球员，并同步校准真实球星年份年龄（杜绝 2037 年福登 27 岁！）
  if (Array.isArray(oc.roster) && oc.roster.length) {
    const ocRetired = [];
    oc.roster = oc.roster.filter((rp) => {
      if (!rp || rp.isMe || (state?.player?.name && rp.name === state.player.name)) return Boolean(rp);
      rp.age = getCanonicalRealAge(rp.origName || rp.name, rp.age || 25, state?.seasonYear || 2026);
      const isGkRp = String(rp.pos || rp.role || '').toUpperCase() === 'GK';
      const retireLimit = Math.max(
        isGkRp ? 42 : 41,
        getWorldRetireAge({ name: rp.origName || rp.name, pos: rp.pos || rp.role, nat: rp.nat, ovr: rp.ovr, pa: rp.pa }) + 1
      );
      if (Number(rp.age || 0) >= retireLimit) {
        ocRetired.push(`${rp.name}(${rp.age}岁)`);
        return false;
      }
      return true;
    });
    // 队内单名去重自愈（保留本人词条或更高 OVR 记录）
    const dedupMap = new Map();
    oc.roster.forEach((rp) => {
      if (!rp || !rp.name) return;
      const prev = dedupMap.get(rp.name);
      if (!prev || (rp.isMe && !prev.isMe) || (!prev.isMe && (rp.ovr || 0) > (prev.ovr || 0))) {
        dedupMap.set(rp.name, rp);
      }
    });
    if (dedupMap.size !== oc.roster.length) {
      oc.roster = [...dedupMap.values()];
    }
    if (ocRetired.length) {
      ocRetired.slice(0, 4).forEach((label) => {
        oc.transferLog.unshift({ dir: 'out', tag: '挂靴退役', name: label.replace(/\(.+$/, ''), ovr: 0, otherClub: '退役名宿堂', fee: 0 });
      });
      if (oc.transferLog.length > 16) oc.transferLog = oc.transferLog.slice(0, 16);
      if (oc.roster.length < 13) {
        oc.roster.push(...generateOwnedClubLocalRoster(oc, 13 - oc.roster.length));
      }
    }
  }
  return oc;
}

export function isPlayingForOwnedClub(state, oc) {
  if (!state?.club || !oc) return false;
  const stripSuffix = (s) => String(s || '').replace(/(U15|U17|U19|U21|U23|二队\/B队|二队|B队)$/g, '').trim();
  const curName = stripSuffix(state.club.baseName || state.club.name);
  const rawClub = stripSuffix(state.club.name);
  const ocName = stripSuffix(oc.name);
  const ocOrig = stripSuffix(oc.originClubName);
  return Boolean(
    (ocName && (ocName === curName || ocName === rawClub))
    || (ocOrig && (ocOrig === curName || ocOrig === rawClub))
  );
}

export function calcCurrentClubAcquireInfo(state) {
  if (!state?.club) return null;
  const baseName = String(state.club.baseName || state.club.name || '').replace(/(U15|U17|U19|U21|U23|二队\/B队|二队|B队)$/g, '').trim() || state.club.name;
  const country = state.club.country || inferClubCountry(state.club, state.nat);
  const cp = getCountryPyramid(country);
  let poolKey = cp.chain[0];
  for (const pk of cp.chain) {
    if ((REAL_LEAGUE_POOLS[pk] || []).some((c) => c.name === baseName || c.name === state.club.name)) {
      poolKey = pk;
      break;
    }
  }
  const str = getRealClubStrength(baseName, state.club.strength || LEAGUE_META_MAP[poolKey]?.baseStr || 68);
  const price = calcAcquireClubCost(poolKey, str);
  return {
    clubName: baseName,
    country: cp.country,
    poolKey,
    leagueLabel: LEAGUE_META_MAP[poolKey]?.name || state.club.league || poolKey,
    strength: str,
    price,
    alreadyOwned: (state.empire?.ownedClubs || []).some((oc) => isPlayingForOwnedClub(state, oc)),
  };
}

export function switchOwnedClub(state, idx) {
  const emp = ensureEmpireState(state);
  const targetIdx = clamp(Number(idx) || 0, 0, Math.max(0, emp.ownedClubs.length - 1));
  if (!emp.ownedClubs[targetIdx]) return { ok: false, reason: '未找到该俱乐部' };
  emp.activeOwnedClubIdx = targetIdx;
  emp.ownedClub = emp.ownedClubs[targetIdx];
  emp.showFoundNewClub = false;
  return { ok: true, club: emp.ownedClub, idx: targetIdx };
}

export function acquireCurrentPlayingClub(state) {
  const emp = ensureEmpireState(state);
  if (emp.ownedClubs.length >= MAX_OWNED_CLUBS) {
    return { ok: false, reason: `最多同时控股 ${MAX_OWNED_CLUBS} 家俱乐部！` };
  }
  const info = calcCurrentClubAcquireInfo(state);
  if (!info) return { ok: false, reason: '当前未效力任何俱乐部' };
  if (info.alreadyOwned) return { ok: false, reason: `你已经控股当前效力母队【${info.clubName}】了！` };
  if (state.player.cash < info.price) {
    return { ok: false, reason: `收购资金不足！收购当前母队【${info.clubName}】需 ${formatMoney(info.price)}` };
  }
  state.player.cash -= info.price;
  const meta = LEAGUE_META_MAP[info.poolKey];
  const squadLvInit = meta?.tierRank === 1 ? (info.strength >= 80 ? 8 : 6) : meta?.tierRank === 2 ? 4 : meta?.tierRank === 3 ? 2 : 1;
  const newOc = normalizeOwnedClub(state, {
    id: `oc_home_${Date.now()}_${randInt(10, 99)}`,
    name: info.clubName,
    originClubName: info.clubName,
    isAcquired: true,
    isPlayerHomeClub: true,
    country: info.country,
    leaguePool: info.poolKey,
    leagueIdx: getPoolCommercialIdx(info.poolKey, info.strength),
    stadiumLv: Math.max(1, 5 - (meta?.tierRank || 4)),
    academyLv: Math.max(1, 4 - (meta?.tierRank || 4)),
    squadLv: squadLvInit,
    totalInvested: info.price,
    lastDividend: 0,
    roster: [],
    transferProfit: 0,
    trophies: [],
    marketFilter: 'wonderkid',
    marketQuery: '',
    myShare: 100,
    clubBudget: Math.max(1500000, Math.round(info.price * 0.25)),
    partners: [],
    recentMatches: [],
    transferLog: [],
    sponsors: [],
    autoTransfers: true,
    localSeeded: true,
    played: 0, wins: 0, draws: 0, losses: 0, pts: 0, estRank: 10,
  }, emp.ownedClubs.length);

  // 直接吸纳当前效力球队的真实队友（含自己——严格使用本人真实年龄与总评，绝不继承被顶替老将年龄！）
  const seen = new Set();
  const myOvrNow = calcOvr(state.player);
  [...(state.club?.squad || []), ...(state.club?.bench || [])].forEach((tm) => {
    if (!tm || !tm.name || seen.has(tm.name) || newOc.roster.length >= 22) return;
    seen.add(tm.name);
    const isMeEntry = Boolean(tm.isMe || tm.name === state.player.name);
    newOc.roster.push({
      name: tm.name,
      pos: isMeEntry ? state.player.position : (tm.role || tm.pos || 'CM'),
      age: isMeEntry ? state.player.age : (tm.age || 24),
      ovr: isMeEntry ? myOvrNow : (tm.ovr || 72),
      pa: isMeEntry ? Math.max(myOvrNow, 95) : Math.max(tm.ovr || 72, tm.pa || tm.ovr || 76),
      nat: state.nat?.name || '西班牙',
      originClub: info.clubName,
      real: true,
      isLocal: false,
      isMe: isMeEntry,
      locked: isMeEntry,
      buyPrice: 0,
      signedDate: '母队现役',
    });
  });
  if (newOc.roster.length < 13) {
    newOc.roster.push(...generateOwnedClubLocalRoster(newOc, 13 - newOc.roster.length));
  }
  // 若买下的是当前正在效力的俱乐部，立刻同步真实积分榜与已完成赛程，绝不出现 0 场或假战绩
  syncOwnedHomeClubRecords(state, newOc);
  emp.ownedClubs.push(newOc);
  emp.activeOwnedClubIdx = emp.ownedClubs.length - 1;
  emp.ownedClub = newOc;
  emp.showFoundNewClub = false;
  // 球员兼大老板专属特权：免除自身违约金！
  state.club.isOwnedByMe = true;
  state.club.releaseClause = 0;
  state.player.fame += 50;
  state.coachProfile.coachingRep = (state.coachProfile.coachingRep || 10) + 18;
  addHighlight(state, '球员兼老板', `斥资 ${formatMoney(info.price)} 买下当前效力母队【${info.clubName}】，成为足坛最狠「球员兼大老板」！`);
  addLog(state, `👑 震撼官宣！你收购了正在效力的母队【${info.clubName}】（${info.leagueLabel}），解锁「免违约金 · 球员兼大老板」特权！`);
  return { ok: true, club: newOc, price: info.price, msg: `👑 收购成功！你已正式买下当前母队【${info.clubName}】并成为球员兼大老板！` };
}

export function transferPlayerBetweenOwnedClubs(state, fromIdx, toIdx, playerName) {
  const emp = ensureEmpireState(state);
  const from = emp.ownedClubs[Number(fromIdx)];
  const to = emp.ownedClubs[Number(toIdx)];
  if (!from || !to || from === to) return { ok: false, reason: '请选择两家不同的旗下俱乐部' };
  const pIdx = (from.roster || []).findIndex((r) => r.name === playerName);
  if (pIdx < 0) return { ok: false, reason: '未在来源俱乐部找到该球员' };
  const rp = from.roster[pIdx];
  if (rp.name === state.player.name) return { ok: false, reason: '你本人转会请走球员合同流程，不能用内部调拨' };
  const toCap = isPlayingForOwnedClub(state, to) ? 30 : 25;
  if ((to.roster || []).length >= toCap) return { ok: false, reason: `目标俱乐部【${to.name}】已满 ${toCap} 人` };
  if ((to.roster || []).some((r) => r.name === rp.name)) return { ok: false, reason: `【${rp.name}】已在【${to.name}】阵中` };
  from.roster.splice(pIdx, 1);
  // 若调出的是主角现效力俱乐部，同步从一线队/替补移走；若调入的是现效力俱乐部，同步加进替补席！
  const playingFrom = isPlayingForOwnedClub(state, from);
  const playingTo = isPlayingForOwnedClub(state, to);
  if (playingFrom) {
    removePlayerFromActiveClub(state, rp.name);
  }
  const moved = { ...rp, buyPrice: 0, isInternalMove: true, originClub: from.name, signedDate: state.date };
  to.roster.push(moved);
  if (playingTo) {
    addPlayerToActiveClubBench(state, moved, false, false);
  }
  if (playingFrom) syncOwnedHomeClubRoster(state, from);
  if (playingTo) syncOwnedHomeClubRoster(state, to);
  const logIn = { date: state.date, dir: 'in', tag: '集团调拨', name: moved.name, ovr: moved.ovr, otherClub: from.name, fee: 0 };
  const logOut = { date: state.date, dir: 'out', tag: '集团调出', name: moved.name, ovr: moved.ovr, otherClub: to.name, fee: 0 };
  to.transferLog = [logIn, ...(to.transferLog || [])].slice(0, 14);
  from.transferLog = [logOut, ...(from.transferLog || [])].slice(0, 14);
  recordWorldMove(state, { name: moved.name, fromClub: from.name, toClub: to.name, pos: moved.pos, ovr: moved.ovr, pa: moved.pa, age: moved.age, tag: '集团调拨', fee: 0 });
  addLog(state, `⇄ 集团内部调拨：【${moved.name}】(${moved.ovr}) 免转会费从【${from.name}】调至【${to.name}】！`);
  return { ok: true, player: moved, from, to };
}

export function ensureEmpireState(state) {
  if (!state.empire) {
    state.empire = {
      levels: { med_lab: 0, personal_camp: 0, pr_empire: 0 },
      tacticsBought: 0,
      gigCooldowns: {},
      ownedClub: null,
      ownedClubs: [],
      activeOwnedClubIdx: 0,
    };
  }
  const emp = state.empire;
  if (!emp.levels) emp.levels = { med_lab: 0, personal_camp: 0, pr_empire: 0 };
  if (!emp.gigCooldowns) emp.gigCooldowns = {};
  if (emp.globalBusyUntil === undefined) emp.globalBusyUntil = null;
  if (!Array.isArray(emp.brotherBusinesses)) emp.brotherBusinesses = [];
  if (!Array.isArray(state.socialFeed)) state.socialFeed = [];
  if (typeof emp.tacticsBought !== 'number') emp.tacticsBought = 0;
  // 旧单队存档无缝迁移到 ownedClubs[] 多队矩阵（最多 5 家）
  if (!Array.isArray(emp.ownedClubs)) {
    emp.ownedClubs = emp.ownedClub ? [emp.ownedClub] : [];
  } else if (emp.ownedClub && !emp.ownedClubs.includes(emp.ownedClub) && !emp.ownedClubs.some((c) => c.name === emp.ownedClub.name)) {
    emp.ownedClubs.unshift(emp.ownedClub);
  }
  emp.ownedClubs = emp.ownedClubs.filter(Boolean).slice(0, MAX_OWNED_CLUBS);
  emp.ownedClubs.forEach((oc, i) => normalizeOwnedClub(state, oc, i));
  // 跨多队全球唯一去重自愈（根治旧存档中同一名球星如亚马尔同时出现在巴萨与威林联两家私队！）
  if (emp.ownedClubs.length >= 2) {
    const movesMap = state.worldRosterMoves || {};
    const ownersByName = new Map();
    emp.ownedClubs.forEach((oc) => {
      (oc.roster || []).forEach((rp) => {
        if (!rp || !rp.name || rp.isMe || rp.name === state.player?.name) return;
        if (!ownersByName.has(rp.name)) ownersByName.set(rp.name, []);
        ownersByName.get(rp.name).push(oc);
      });
    });
    const activeClubNames = new Set([
      ...(state.club?.squad || []).filter((p) => p && !p.isMe).map((p) => p.origName || p.name),
      ...(state.club?.bench || []).filter((p) => p && !p.isMe).map((p) => p.origName || p.name),
    ]);
    const playingOc = emp.ownedClubs.find((c) => isPlayingForOwnedClub(state, c)) || null;
    ownersByName.forEach((owners, nm) => {
      if (owners.length <= 1) return;
      const mvClub = movesMap[nm]?.club || '';
      const keepOc = (mvClub && owners.find((c) => c.name === mvClub || (c.originClubName && c.originClubName === mvClub)))
        || (playingOc && owners.includes(playingOc) && activeClubNames.has(nm) ? playingOc : owners[0]);
      owners.forEach((oc) => {
        if (oc === keepOc) return;
        oc.roster = (oc.roster || []).filter((rp) => rp && rp.name !== nm);
        if (oc === playingOc && activeClubNames.has(nm)) {
          removePlayerFromActiveClub(state, nm);
        }
      });
    });
  }
  if (emp.ownedClubs.length > 0) {
    emp.activeOwnedClubIdx = clamp(Number(emp.activeOwnedClubIdx) || 0, 0, emp.ownedClubs.length - 1);
    emp.ownedClub = emp.ownedClubs[emp.activeOwnedClubIdx];
  } else {
    emp.activeOwnedClubIdx = 0;
    emp.ownedClub = null;
  }
  return emp;
}

// 为自创/收购俱乐部生成符合所在国家与联赛级别的本土随机球员班底（无数字自然姓名，可锁死留队也可出售套现！）
function generateOwnedClubLocalRoster(oc, count = 13) {
  const cp = getCountryPyramid(oc?.country || '西班牙');
  const bankKey = YOUTH_NAME_BANKS[cp.nameBank] ? cp.nameBank : 'ES';
  const bank = YOUTH_NAME_BANKS[bankKey] || YOUTH_NAME_BANKS.ES;
  const posList = ['GK', 'CB', 'CB', 'CB', 'CDM', 'CM', 'CM', 'CAM', 'LW', 'RW', 'ST', 'ST', 'CM', 'GK'];
  const existing = new Set((oc.roster || []).map((r) => r.name));
  const baseStr = LEAGUE_META_MAP[oc?.leaguePool]?.baseStr || [60, 67, 74, 80][oc.leagueIdx || 0];
  const minOvr = clamp(baseStr - 5, 48, 82);
  const maxOvr = clamp(baseStr + 3, minOvr + 4, 87);
  const out = [];
  for (let i = 0; i < count; i++) {
    let nm = '';
    for (let t = 0; t < 20; t++) {
      const cand = cp.nameBank === 'CN'
        ? `${pick(CN_SURNAMES)}${pick(CN_GIVEN)}`
        : `${pick(bank.f)}·${pick(bank.l)}`;
      if (!existing.has(cand) && !isRealPlayerName(cand)) { nm = cand; break; }
    }
    if (!nm) nm = `${pick(CN_SURNAMES)}${pick(CN_GIVEN)}明`;
    existing.add(nm);
    const age = i < 4 ? randInt(17, 20) : randInt(21, 27);
    const ovr = randInt(minOvr, maxOvr);
    const isGem = i < 2;
    const pa = clamp(ovr + (isGem ? randInt(10, 16) : randInt(2, 8)), ovr, 88);
    out.push({
      name: nm,
      pos: posList[i % posList.length],
      age,
      ovr,
      pa,
      nat: cp.country,
      originClub: `${oc.name}青训`,
      real: false,
      isLocal: true,
      locked: false,
      buyPrice: 0,
      signedDate: '自家班底',
    });
  }
  return out;
}

export function toggleOwnedClubPlayerLock(state, playerName) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先创立俱乐部' };
  const pl = oc.roster.find((r) => r.name === playerName);
  if (!pl) return { ok: false, reason: '未找到该球员' };
  pl.locked = !pl.locked;
  addLog(state, `${pl.locked ? '🔒 已将' : '🏷️ 已解除'}【${pl.name}】${pl.locked ? '设为非卖品（AI 不会出售他）' : '的非卖锁定（允许挂牌或 AI 出售）'}。`);
  return { ok: true, player: pl, locked: pl.locked };
}

export function toggleOwnedClubAutoTransfers(state) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先创立俱乐部' };
  oc.autoTransfers = !oc.autoTransfers;
  addLog(state, `🤖 【${oc.name}】体育总监 AI 自主买卖已${oc.autoTransfers ? '开启' : '暂停'}。`);
  return { ok: true, enabled: oc.autoTransfers };
}

// 辅助：在主角效力自家俱乐部时，把私队买卖双向实时同步到 state.club（一线队首发/替补），杜绝两张皮！
function addPlayerToActiveClubBench(state, wp, isNewSigning = true, isRegen = false) {
  if (!state?.club) return;
  if (!Array.isArray(state.club.bench)) state.club.bench = [];
  const exists = [...(state.club.squad || []), ...state.club.bench].some((x) => x && !x.isMe && (x.origName || x.name) === wp.name);
  if (exists) return;
  const roleCode = wp.pos && POSITIONS[wp.pos] ? wp.pos : 'CM';
  state.club.bench.unshift({
    id: `oc_in_${Date.now()}_${wp.name}`,
    name: wp.name,
    origName: wp.name,
    role: roleCode,
    label: POSITIONS[roleCode]?.label || roleCode,
    age: getCanonicalRealAge(wp.name, wp.age || 23, state.seasonYear || 2026),
    ovr: wp.ovr || 72,
    origOvr: wp.ovr || 72,
    pa: Math.max(wp.ovr || 72, wp.pa || wp.ovr || 72),
    nat: wp.nat || '',
    affinity: Math.max(state.friendships?.[wp.name] || 65, 65),
    injuryDays: 0,
    isNewSigning,
    isRegen: Boolean(isRegen || wp.isRegen),
    joinedSeason: state.seasonYear,
    evolved: true,
    isMe: false,
  });
}

function scrubDisplacedOrigName(state, playerName) {
  if (!state?.club || !playerName || playerName === state.player?.name) return;
  const meSlot = (state.club.squad || []).find((s) => s && s.isMe && s.origName === playerName);
  if (!meSlot) return;
  const used = new Set([
    state.player?.name,
    playerName,
    ...(state.club.squad || []).filter((s) => s && !s.isMe).map((s) => s.origName || s.name),
    ...(state.club.bench || []).map((b) => b && (b.origName || b.name)),
  ].filter(Boolean));
  const cands = (state.club.bench || []).filter((b) => b && !b.isMe && (b.origName || b.name) !== playerName);
  const same = cands.filter((b) => b.role === meSlot.role).sort((a, b) => (b.ovr || 0) - (a.ovr || 0));
  const sub = same[0] || cands.sort((a, b) => (b.ovr || 0) - (a.ovr || 0))[0];
  if (sub) {
    state.club.bench = state.club.bench.filter((b) => b !== sub);
    meSlot.origName = sub.origName || sub.name;
    meSlot.origOvr = sub.ovr || 70;
    meSlot.origPa = sub.pa || sub.ovr || 75;
    meSlot.origAge = sub.age || 23;
    meSlot.origAffinity = sub.affinity ?? 60;
    meSlot.origInjuryDays = sub.injuryDays || 0;
  } else {
    const fn = genLocalSquadFillerName(state.club.name, inferClubCountry(state.club, state.nat), used);
    const fo = clamp((state.club.strength || 70) + randInt(-6, 1), 50, 82);
    meSlot.origName = fn;
    meSlot.origOvr = fo;
    meSlot.origPa = Math.min(90, fo + randInt(7, 15));
    meSlot.origAge = randInt(17, 21);
    meSlot.origAffinity = 58;
    meSlot.origInjuryDays = 0;
  }
}

function removePlayerFromActiveClub(state, playerName) {
  if (!state?.club || !playerName || playerName === state.player?.name) return;
  state.club.bench = (state.club.bench || []).filter((p) => p && (p.isMe || (p.origName || p.name) !== playerName));
  scrubDisplacedOrigName(state, playerName);
  if ((state.club.squad || []).some((s) => s && !s.isMe && (s.origName || s.name) === playerName)) {
    const usedRem = new Set([
      state.player?.name,
      playerName,
      ...(state.club.squad || []).flatMap((x) => x ? [x.name, x.origName] : []),
    ].filter(Boolean));
    state.club.squad = (state.club.squad || []).map((s) => {
      if (!s || s.isMe || (s.origName || s.name) !== playerName) return s;
      const cands = (state.club.bench || []).filter((b) => b && !b.isMe && !b.isDisplacedStarter && !usedRem.has(b.origName || b.name));
      const same = cands.filter((b) => b.role === s.role).sort((a, b) => (b.ovr || 0) - (a.ovr || 0));
      const sub = same[0] || cands.sort((a, b) => (b.ovr || 0) - (a.ovr || 0))[0];
      if (sub) {
        state.club.bench = state.club.bench.filter((b) => b !== sub);
        return {
          ...s,
          name: sub.name,
          origName: sub.origName || sub.name,
          age: sub.age || 23,
          ovr: sub.ovr || 70,
          origOvr: sub.ovr || 70,
          pa: sub.pa || sub.ovr || 75,
          affinity: sub.affinity ?? 60,
          injuryDays: 0,
          evolved: true,
          isMe: false,
        };
      }
      const fn = genLocalSquadFillerName(state.club.name, inferClubCountry(state.club, state.nat), new Set());
      const fo = clamp((state.club.strength || 70) + randInt(-6, 1), 50, 82);
      return { ...s, name: fn, origName: fn, age: randInt(17, 21), ovr: fo, origOvr: fo, pa: Math.min(90, fo + randInt(7, 15)), affinity: 58, injuryDays: 0, evolved: true, isMe: false };
    });
  }
}

// 俱乐部体育总监 AI 自主买人 & 卖人（严禁动主角锁定为「非卖品」的球员，且只花公账！）
export function runOwnedClubAiTransfers(state, oc, windowTag = '转会动态') {
  if (!oc || !oc.autoTransfers) return [];
  // 主角正在效力该自家俱乐部时，转会统一由 runClubWindowTransfers 驱动并单源镜像，绝不再并行乱买乱卖制造两套名单！
  if (isPlayingForOwnedClub(state, oc)) return [];
  const logs = [];

  // 1) AI 自主出售（仅从未锁定的球员中挑选冗余老将或高溢价球员）
  const sellable = oc.roster.filter((r) => !r.locked);
  if (sellable.length > 0 && oc.roster.length >= 13 && (oc.roster.length >= 17 || Math.random() < 0.45)) {
    sellable.sort((a, b) => ((b.age || 24) >= 29 ? 1 : 0) - ((a.age || 24) >= 29 ? 1 : 0) || (a.ovr || 60) - (b.ovr || 60));
    const victim = sellable[0];
    const mult = victim.isLocal && (victim.pa || victim.ovr) - victim.ovr >= 6 ? 1.2 : 1.0;
    const fee = Math.round((calcWorldPlayerMarketPrice(victim) * mult) / 100000) * 100000;
    const profit = fee - (victim.buyPrice || 0);
    const buyerPool = (() => {
      const meta = LEAGUE_META_MAP[oc.leaguePool];
      const peers = [];
      if (meta && victim.ovr < 74) {
        [oc.leaguePool, meta.up, meta.down].filter(Boolean).forEach((pk) => {
          (REAL_LEAGUE_POOLS[pk] || []).forEach((c) => {
            if (c.name !== oc.name && c.name !== oc.originClubName) peers.push(c.name);
          });
        });
      }
      return peers.length >= 4
        ? peers
        : ['瓦伦西亚', '塞维利亚', '布莱顿', '多特蒙德', '摩纳哥', '切尔西', '比利亚雷亚尔', '罗马', '亚特兰大', '利雅得新月'].filter((c) => c !== oc.name);
    })();
    const buyer = pick(buyerPool);
    oc.roster = oc.roster.filter((r) => r !== victim);
    oc.clubBudget = (oc.clubBudget || 0) + fee;
    oc.transferProfit = (oc.transferProfit || 0) + profit;
    const rec = { date: state.date, dir: 'out', tag: 'AI出售', name: victim.name, ovr: victim.ovr, otherClub: buyer, fee };
    oc.transferLog.unshift(rec);
    logs.push(rec);
    recordWorldMove(state, { name: victim.name, fromClub: oc.name, toClub: buyer, pos: victim.pos, ovr: victim.ovr, pa: victim.pa, age: victim.age, tag: 'AI出售', fee });
    addLog(state, `🤖 【${oc.name}·AI出售】${victim.name}(${victim.ovr}) 转会至${buyer}，公账入账 +${formatMoney(fee)}！`);
  }

  // 2) AI 自主买人（仅动用俱乐部公账预算，按当前联赛实力档位补强）
  if ((oc.clubBudget || 0) >= 8000000 && oc.roster.length < 23) {
    const [minT, maxT] = [[59, 68], [65, 74], [71, 80], [77, 86]][oc.leagueIdx || 0];
    const have = new Set([
      ...(oc.roster || []).map((r) => r.name),
      ...((state.empire?.ownedClubs || []).flatMap((c) => (c?.roster || []).map((r) => r.name))),
      ...(state.club?.squad || []).filter((p) => p && !p.isMe).map((p) => p.origName || p.name),
      ...(state.club?.bench || []).filter((p) => p && !p.isMe).map((p) => p.origName || p.name),
      state.player?.name,
    ].filter(Boolean));
    const maxSpend = Math.round(oc.clubBudget * 0.52);
    const cands = getWorldPlayerDb()
      .map((wp) => getLiveWorldPlayer(state, wp))
      .filter((wp) => wp && !wp.retired && wp.ovr >= minT && wp.ovr <= maxT && !have.has(wp.name) && wp.name !== state.player.name && calcWorldPlayerMarketPrice(wp) <= maxSpend);
    if (cands.length) {
      const target = pick(cands.slice(0, Math.min(25, cands.length)));
      const fee = calcWorldPlayerMarketPrice(target);
      oc.clubBudget = Math.max(0, oc.clubBudget - fee);
      oc.totalInvested += fee;
      oc.roster.push({
        name: target.name,
        pos: target.pos,
        age: target.age,
        ovr: target.ovr,
        pa: Math.max(target.ovr, target.pa || target.ovr),
        nat: target.nat,
        originClub: target.club,
        real: Boolean(target.real),
        isAiSigned: true,
        locked: false,
        buyPrice: fee,
        signedDate: state.date,
      });
      const rec = { date: state.date, dir: 'in', tag: 'AI自购', name: target.name, ovr: target.ovr, otherClub: target.club, fee };
      oc.transferLog.unshift(rec);
      logs.push(rec);
      recordWorldMove(state, { name: target.name, fromClub: target.club, toClub: oc.name, pos: target.pos, ovr: target.ovr, pa: target.pa, age: target.age, tag: 'AI自购', fee });
      oc.leagueIdx = getPoolCommercialIdx(oc.leaguePool, Math.max(calcOwnedClubTeamOvr(oc), (oc.squadLv || 1) >= 9 ? 81 : 0));
      addLog(state, `🤖 【${oc.name}·AI引援】体育总监花费公账 ${formatMoney(fee)} 签下 ${target.name}(${target.ovr})！`);
    }
  }
  oc.transferLog = oc.transferLog.slice(0, 12);
  return logs;
}

// 获取可以一起做生意/当联合老板的好兄弟（含现任队友 & 转会离开的老友死党！）
const BROTHER_BIZ_IDEAS = [
  { label: '连锁足球主题餐厅', mult: 1.0 },
  { label: '个人潮牌运动服饰联名', mult: 1.15 },
  { label: '联合青训训练中心', mult: 1.25 },
  { label: '联名精品红酒庄园', mult: 1.1 },
  { label: '全球电竞足球战队', mult: 1.3 },
];

// 结识与动态扩展全足坛好友圈（不再局限在当前更衣室！）
export function ensureFriendMeta(state) {
  if (!state.friendships || typeof state.friendships !== 'object') state.friendships = {};
  if (!state.friendProfiles || typeof state.friendProfiles !== 'object') state.friendProfiles = {};
  if (typeof state.friendPoolSeed !== 'number') state.friendPoolSeed = 1;
  return state.friendships;
}

export function getSuggestedWorldFriends(state, limit = 6) {
  ensureFriendMeta(state);
  const have = new Set(Object.keys(state.friendships || {}));
  [...(state.club?.squad || []), ...(state.club?.bench || [])].forEach((tm) => {
    if (tm?.name) have.add(tm.origName || tm.name);
  });
  have.add(state.player.name);
  const natName = state.nat?.name || '中国';
  const myOvr = calcOvr(state.player);
  const clubCountry = state.club?.country || inferClubCountry(state.club || {}, state.nat);
  const seed = Math.max(1, state.friendPoolSeed || 1);
  const db = getWorldPlayerDb();
  const cands = db
    .filter((wp) => wp && wp.name && !have.has(wp.name))
    .map((wp) => getLiveWorldPlayer(state, wp))
    .filter((wp) => wp && !wp.retired);
  const isSameNat = (wp) => Boolean(wp.nat && (wp.nat === natName || wp.nat.includes(natName) || natName.includes(wp.nat)));
  const isLeaguePeer = (wp) => {
    const lc = `${wp.league || ''} ${wp.club || ''}`;
    if (clubCountry === '中国') return /中超|中甲|亚冠/.test(lc);
    if (clubCountry === '西班牙') return /西甲|巴塞罗那|皇家马德里|马竞|塞维利亚|毕尔巴鄂|皇家社会/.test(lc);
    if (clubCountry === '英格兰') return /英超|曼彻斯特|利物浦|阿森纳|切尔西|热刺|纽卡/.test(lc);
    if (clubCountry === '意大利') return /意甲|米兰|尤文|那不勒斯|罗马|拉齐奥|亚特兰大/.test(lc);
    if (clubCountry === '德国') return /德甲|拜仁|多特|勒沃库森|莱比锡|法兰克福/.test(lc);
    if (clubCountry === '法国') return /法甲|巴黎|摩纳哥|马赛|里昂/.test(lc);
    return false;
  };
  const hashScore = (wp, idx, bonus = 0) => {
    const ovrDiff = Math.abs((wp.ovr || 72) - myOvr);
    const peerBonus = Math.max(0, 24 - ovrDiff * 1.2);
    const realBonus = wp.real ? 18 : 0;
    const wave = ((idx * 37 + seed * 97 + (String(wp.name).charCodeAt(0) || 0) * 13) % 47);
    return peerBonus + realBonus + bonus + wave;
  };
  const sameNatPool = [];
  const leaguePool = [];
  const globalStarsPool = [];
  const wildGlobalPool = [];
  cands.forEach((wp, idx) => {
    const same = isSameNat(wp);
    const sc = hashScore(wp, idx);
    if (same) sameNatPool.push({ wp, score: sc });
    if (!same && isLeaguePeer(wp)) leaguePool.push({ wp, score: hashScore(wp, idx, 10) });
    if (!same && wp.real) globalStarsPool.push({ wp, score: hashScore(wp, idx, 8) });
    if (!same) wildGlobalPool.push({ wp, score: ((idx * 53 + seed * 131) % 100) + (wp.real ? 12 : 0) });
  });
  [sameNatPool, leaguePool, globalStarsPool, wildGlobalPool].forEach((arr) => arr.sort((a, b) => b.score - a.score));

  // 多元国际化配比（避免全是中国人！）：同联赛劲敌 + 全球真实球星 + 仅 1 位国家队同袍 + 跨洲球友
  const picked = [];
  const pickedNames = new Set();
  const natCount = {};
  const maxSameNat = Math.max(1, Math.floor(limit / 4));
  const takeFrom = (pool, count, allowSameNat = true) => {
    let added = 0;
    const offset = ((seed - 1) * 3) % Math.max(1, Math.min(24, pool.length || 1));
    const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];
    for (const item of rotated) {
      if (added >= count || picked.length >= limit) break;
      const wp = item.wp;
      if (!wp || pickedNames.has(wp.name)) continue;
      const nKey = wp.nat || '国际';
      if (!allowSameNat && isSameNat(wp)) continue;
      if (isSameNat(wp) && (natCount[nKey] || 0) >= maxSameNat) continue;
      if (!isSameNat(wp) && (natCount[nKey] || 0) >= 2 && picked.length < limit - 1) continue;
      picked.push(wp);
      pickedNames.add(wp.name);
      natCount[nKey] = (natCount[nKey] || 0) + 1;
      added += 1;
    }
  };
  takeFrom(leaguePool, Math.min(2, limit), false);
  takeFrom(globalStarsPool, Math.min(2, limit), false);
  takeFrom(sameNatPool, 1, true);
  takeFrom(wildGlobalPool, limit, false);
  if (picked.length < limit) takeFrom(globalStarsPool, limit, false);
  if (picked.length < limit) takeFrom(sameNatPool, limit, true);

  return picked.slice(0, limit).map((wp) => {
    const ovr = wp.ovr || 72;
    const meetCost = Math.round((ovr >= 88 ? 120000 : ovr >= 82 ? 60000 : ovr >= 76 ? 30000 : 12000) / 1000) * 1000;
    const sameNat = isSameNat(wp);
    const leaguePeer = !sameNat && isLeaguePeer(wp);
    return {
      name: wp.name,
      pos: wp.pos || 'CM',
      ovr,
      age: wp.age || 25,
      club: wp.club || '海外联赛',
      nat: wp.nat || '国际',
      meetCost,
      relationHint: sameNat ? '国家队同袍' : leaguePeer ? '同联赛劲敌' : wp.real ? '全球同行球星' : '跨洲球友',
    };
  });
}

export function meetWorldFriend(state, playerName) {
  ensureFriendMeta(state);
  if (!playerName || playerName === state.player.name) return { ok: false, reason: '无效好友对象' };
  if ((state.friendships[playerName] || 0) >= 65) return { ok: false, reason: `【${playerName}】已经是你的好友啦！` };
  const natTeammate = (getNationalTeamSquad(state)?.players || []).find((x) => x && !x.isMe && x.name === playerName);
  const rawDbWp = getWorldPlayerDb().find((x) => x.name === playerName);
  const wp = rawDbWp ? getLiveWorldPlayer(state, rawDbWp) : (natTeammate ? {
    name: natTeammate.name,
    pos: natTeammate.pos,
    ovr: natTeammate.ovr,
    age: natTeammate.age,
    club: natTeammate.club,
    nat: state.nat?.name || '国际',
    isRegen: Boolean(natTeammate.isRegen),
  } : null);
  if (!wp) return { ok: false, reason: '球员库与当前国家队名单中均未找到该球员' };
  if (wp.retired) return { ok: false, reason: `【${wp.name}】(${wp.age}岁)已挂靴退役，暂不可通过现役球星圈扩充！` };
  const ovr = wp.ovr || 72;
  const cost = Math.round((ovr >= 88 ? 120000 : ovr >= 82 ? 60000 : ovr >= 76 ? 30000 : 12000) / 1000) * 1000;
  if (state.player.cash < cost) return { ok: false, reason: `社交招待需 ${formatMoney(cost)}（现金不足）` };
  state.player.cash -= cost;
  const initAff = randInt(70, 82);
  state.friendships[playerName] = Math.max(state.friendships[playerName] || 0, initAff);
  state.friendProfiles[playerName] = { pos: wp.pos || 'CM', ovr, age: wp.age || 25, club: wp.club || '海外联赛', nat: wp.nat || '国际', metDate: state.date };
  state.player.followers += 15000;
  state.player.fame += ovr >= 85 ? 5 : 2;
  clearNemesisIfFriendly(state, playerName, '不打不相识');
  addLog(state, `🤝 【扩圈社交】与【${playerName}】（${wp.club || '海外联赛'} · ${ovr}）一见如故，成为好友（友情 ${state.friendships[playerName]}）！`);
  return { ok: true, name: playerName, affinity: state.friendships[playerName], club: wp.club || '海外联赛', cost };
}

export function hostStarFriendMixer(state) {
  ensureFriendMeta(state);
  if (state.friendMixerCd && state.date < state.friendMixerCd && !state.godMode) {
    return { ok: false, reason: `球星饭局冷却中，下次可举办日期：${state.friendMixerCd}` };
  }
  const cost = Math.max(80000, Math.min(300000, Math.round((60000 + (state.player.fame || 0) * 300) / 10000) * 10000));
  if (state.player.cash < cost) return { ok: false, reason: `举办球星晚宴需 ${formatMoney(cost)}` };
  state.player.cash -= cost;
  state.friendPoolSeed = (state.friendPoolSeed || 1) + 1;
  const news = getSuggestedWorldFriends(state, 3);
  const added = [];
  news.forEach((wp) => {
    const aff = randInt(70, 80);
    state.friendships[wp.name] = Math.max(state.friendships[wp.name] || 0, aff);
    state.friendProfiles[wp.name] = { pos: wp.pos, ovr: wp.ovr, age: wp.age, club: wp.club, nat: wp.nat, metDate: state.date };
    added.push(`${wp.name}(${aff})`);
  });
  // 同时拉近 3 位已有好友关系
  const existingNames = Object.keys(state.friendships).filter((n) => !news.some((x) => x.name === n));
  const boosted = [];
  shuffleArr(existingNames).slice(0, 3).forEach((nm) => {
    state.friendships[nm] = clamp((state.friendships[nm] || 65) + randInt(6, 12), 0, 100);
    boosted.push(nm);
  });
  state.friendMixerCd = addDays(state.date, 14);
  state.player.followers += 38000;
  state.player.fame += 6;
  addLog(state, `🥂 【巨星私宴】结识新好友 ${added.join('、')}${boosted.length ? `，并与 ${boosted.join('、')} 关系升温！` : '！'}`);
  return { ok: true, cost, added, boosted };
}

export function interactDynamicFriend(state, friendName, kind = 'coffee') {
  ensureFriendMeta(state);
  if (!friendName || state.friendships[friendName] === undefined) return { ok: false, reason: '未在好友圈找到该球员' };
  const isGift = kind === 'gift';
  const cost = isGift ? 15000 : 0;
  if (state.player.cash < cost) return { ok: false, reason: `请客送礼需 ${formatMoney(cost)}` };
  state.player.cash -= cost;
  const gain = isGift ? 18 : 10;
  state.friendships[friendName] = clamp((state.friendships[friendName] || 65) + gain, 0, 100);
  // 若该好友也在当前阵容中，同步刷新好感度
  [...(state.club?.squad || []), ...(state.club?.bench || [])].forEach((tm) => {
    if (tm && !tm.isMe && (tm.origName || tm.name) === friendName) tm.affinity = state.friendships[friendName];
  });
  clearNemesisIfFriendly(state, friendName, '冰释前嫌');
  addLog(state, `${isGift ? '🎁' : '☕'} 与好友【${friendName}】${isGift ? '私下聚餐送礼' : '叙旧喝咖啡'}，友情 +${gain} → ${state.friendships[friendName]}！`);
  return { ok: true, name: friendName, affinity: state.friendships[friendName], gain };
}

export function getBrotherPartners(state) {
  const emp = ensureEmpireState(state);
  ensureFriendMeta(state);
  const oc = emp.ownedClub;
  const fMap = { ...(state.friendships || {}) };
  const rosterInfo = {};
  [...(state.club?.squad || []), ...(state.club?.bench || [])].forEach((tm) => {
    if (!tm || tm.isMe || !tm.name) return;
    const baseN = tm.origName || tm.name;
    if (tm.affinity !== undefined) fMap[baseN] = Math.max(fMap[baseN] ?? 0, tm.affinity);
    rosterInfo[baseN] = { currentClub: state.club.name, ovr: tm.origOvr ?? tm.ovr, age: tm.age || 25, isFormer: false };
  });
  const worldDb = getWorldPlayerDb();
  const clubVal = Math.max(20000000, (oc?.totalInvested || 0) + (oc?.clubBudget || 0));
  const list = Object.entries(fMap)
    .filter(([nm, aff]) => nm && nm !== state.player.name && aff >= 65)
    .map(([name, affinity]) => {
      const local = rosterInfo[name];
      const mv = state.worldRosterMoves?.[name];
      const prof = state.friendProfiles?.[name];
      const dbP = worldDb.find((x) => x.name === name);
      const liveDb = dbP ? getLiveWorldPlayer(state, dbP) : null;
      const ovr = local?.ovr ?? mv?.ovr ?? liveDb?.ovr ?? prof?.ovr ?? dbP?.ovr ?? 76;
      const age = local?.age ?? getCanonicalRealAge(name, mv?.age ?? liveDb?.age ?? prof?.age ?? dbP?.age ?? 26, state.seasonYear);
      const currentClub = local?.currentClub ?? mv?.club ?? liveDb?.club ?? prof?.club ?? dbP?.club ?? '海外联赛';
      const isFormer = !local && !prof;
      const isWorldFriend = !local && Boolean(prof);
      const existingCo = oc ? oc.partners.find((p) => p.isBrother && p.name === name) : null;
      const isCoOwner = Boolean(existingCo);
      const coOwnedPct = existingCo?.share || 0;
      const hasBusiness = emp.brotherBusinesses.some((b) => b.partnerName === name);
      const sharePct = ovr >= 83 ? 10 : 8;
      const baseInvest = Math.round(((ovr >= 85 ? 80000000 : ovr >= 80 ? 48000000 : 22000000) + Math.max(0, affinity - 70) * 600000) / 500000) * 500000;
      const investPerPct = Math.max(500000, Math.round(Math.max(baseInvest / sharePct, clubVal * 0.0085) / 100000) * 100000);
      const investAmt = Math.round((investPerPct * sharePct) / 100000) * 100000;
      const bizCostEach = Math.round(((ovr >= 84 ? 18000000 : ovr >= 78 ? 10000000 : 5000000)) / 500000) * 500000;
      return {
        name, affinity, ovr, age, currentClub,
        isFormer, isWorldFriend, isCoOwner, coOwnedPct, hasBusiness,
        sharePct, investPerPct, investAmt, bizCostEach,
      };
    })
    .sort((a, b) => Number(b.isCoOwner) - Number(a.isCoOwner) || b.affinity - a.affinity || b.ovr - a.ovr);
  return list;
}

export function inviteBrotherToClub(state, brotherName, customPct = null) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先创立/收购私人足球俱乐部' };
  const bro = getBrotherPartners(state).find((b) => b.name === brotherName);
  if (!bro || bro.affinity < 70) return { ok: false, reason: '需与该好友的友情 ≥ 70（可在队友/好友圈喝咖啡或送礼升温！）' };
  const pct = customPct !== null && customPct !== undefined && customPct !== ''
    ? clamp(Math.round(Number(customPct) || bro.sharePct), 1, 40)
    : bro.sharePct;
  if (oc.myShare - pct < 10) {
    return { ok: false, reason: `出让比例过大！本人最低需保留 10% 发起人股份（当前最多还可出让 ${Math.max(0, oc.myShare - 10)}%）` };
  }
  const investAmt = Math.round((bro.investPerPct * pct) / 100000) * 100000;
  oc.myShare -= pct;
  oc.clubBudget += investAmt;
  const existing = oc.partners.find((p) => p.isBrother && p.name === bro.name);
  const isTopUp = Boolean(existing);
  if (existing) {
    existing.share += pct;
    existing.invested = (existing.invested || 0) + investAmt;
  } else {
    oc.partners.push({ id: `bro_${bro.name}`, name: bro.name, share: pct, invested: investAmt, isBrother: true });
    state.player.fame += 18;
    state.coachProfile.coachingRep = (state.coachProfile.coachingRep || 10) + 8;
    addHighlight(state, '兄弟联合', `与好兄弟【${bro.name}】联手执掌【${oc.name}】（出让 ${pct}%），并肩当老板！`);
  }
  addLog(state, `🤝 【好兄弟${isTopUp ? '增持' : '联合执掌'}】${bro.name}（友情${bro.affinity}）按自定义比例出资 ${formatMoney(investAmt)} ${isTopUp ? '增持' : '入股'} ${pct}%（本人剩余 ${oc.myShare}%），俱乐部默契+2！`);
  clearNemesisIfFriendly(state, bro.name, '化敌为友');
  return { ok: true, bro: { ...bro, sharePct: pct, investAmt }, pct, investAmt, isTopUp, myShare: oc.myShare };
}

export function inviteMultipleBrothersToClub(state, entries = []) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先创立/收购私人足球俱乐部' };
  if (!Array.isArray(entries) || !entries.length) return { ok: false, reason: '请先勾选至少 1 位要拉入股的好兄弟' };
  const allBros = getBrotherPartners(state);
  const resolved = [];
  let totalPct = 0;
  for (const ent of entries) {
    const bro = allBros.find((b) => b.name === ent?.name);
    if (!bro || bro.affinity < 70) return { ok: false, reason: `【${ent?.name || '未知'}】友情不足 70，请先互动升温` };
    const pct = clamp(Math.round(Number(ent.pct) || bro.sharePct), 1, 40);
    totalPct += pct;
    const investAmt = Math.round((bro.investPerPct * pct) / 100000) * 100000;
    resolved.push({ bro, pct, investAmt });
  }
  if (oc.myShare - totalPct < 10) {
    return { ok: false, reason: `合计出让 ${totalPct}% 超出上限！本人至少保留 10% 股份（当前最多可出让 ${Math.max(0, oc.myShare - 10)}%）` };
  }
  let totalInject = 0;
  resolved.forEach(({ bro, pct, investAmt }) => {
    oc.myShare -= pct;
    oc.clubBudget += investAmt;
    totalInject += investAmt;
    const existing = oc.partners.find((p) => p.isBrother && p.name === bro.name);
    if (existing) {
      existing.share += pct;
      existing.invested = (existing.invested || 0) + investAmt;
    } else {
      oc.partners.push({ id: `bro_${bro.name}`, name: bro.name, share: pct, invested: investAmt, isBrother: true });
    }
  });
  state.player.fame += 14 + resolved.length * 6;
  state.coachProfile.coachingRep = (state.coachProfile.coachingRep || 10) + resolved.length * 5;
  const desc = resolved.map((x) => `${x.bro.name}(${x.pct}%)`).join('、');
  addHighlight(state, '兄弟财团', `携 ${resolved.length} 位好兄弟【${desc}】组团联合收购/增持【${oc.name}】，公账暴增 +${formatMoney(totalInject)}！`);
  resolved.forEach(({ bro }) => clearNemesisIfFriendly(state, bro.name, '化敌为友'));
  addLog(state, `👑 【黄金兄弟团联合入股】${desc} 合计出资 ${formatMoney(totalInject)} 持股 ${totalPct}%（本人当前持股 ${oc.myShare}%）！`);
  return { ok: true, count: resolved.length, totalPct, totalInject, myShare: oc.myShare, items: resolved };
}

export function startBrotherBusiness(state, brotherName) {
  const emp = ensureEmpireState(state);
  const bro = getBrotherPartners(state).find((b) => b.name === brotherName);
  if (!bro) return { ok: false, reason: '需与该队友或老友的友情 ≥ 70' };
  if (bro.hasBusiness) return { ok: false, reason: `已与【${bro.name}】合伙创办过生意` };
  if (state.player.cash < bro.bizCostEach) return { ok: false, reason: `合伙创业需个人现金 ${formatMoney(bro.bizCostEach)}` };
  state.player.cash -= bro.bizCostEach;
  const idea = pick(BROTHER_BIZ_IDEAS);
  const annualIncome = Math.round((bro.bizCostEach * 0.36 * idea.mult) / 100000) * 100000;
  emp.brotherBusinesses.push({
    partnerName: bro.name,
    isFormer: bro.isFormer,
    bizName: idea.label,
    myCost: bro.bizCostEach,
    annualIncome,
    startedDate: state.date,
  });
  state.player.fame += 12;
  state.player.followers += 120000;
  addHighlight(state, '兄弟合伙', `与好兄弟【${bro.name}】各出 ${formatMoney(bro.bizCostEach)} 合伙创办【${idea.label}】！`);
  clearNemesisIfFriendly(state, bro.name, '化敌为友');
  addLog(state, `💼 与好兄弟【${bro.name}】合伙创业【${idea.label}】（个人出资 ${formatMoney(bro.bizCostEach)}，预计年分红 +${formatMoney(annualIncome)}）！`);
  return { ok: true, bro, bizName: idea.label, annualIncome };
}

// 统一支出逻辑：俱乐部公账优先付款，不足部分再由主角个人现金补足！
function spendOwnedClubFunds(state, oc, amount) {
  const fromClub = Math.min(oc.clubBudget || 0, amount);
  const fromCash = Math.max(0, amount - fromClub);
  if ((state.player.cash || 0) < fromCash) {
    return { ok: false, neededCash: fromCash, fromClub };
  }
  oc.clubBudget = Math.max(0, (oc.clubBudget || 0) - fromClub);
  state.player.cash -= fromCash;
  return { ok: true, fromClub, fromCash };
}

export function recruitOwnedClubPartner(state, partnerId) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先创立/收购私人足球俱乐部' };
  const cfg = CO_INVESTOR_TIERS.find((p) => p.id === partnerId);
  if (!cfg) return { ok: false, reason: '未知合伙人' };
  if (oc.partners.some((p) => p.id === partnerId)) return { ok: false, reason: `已与【${cfg.name}】达成合作` };
  if (oc.myShare - cfg.sharePct < 35) return { ok: false, reason: '为保住控制权，本人持股不得低于 35%（可先回购股份）' };
  if (oc.leagueIdx < cfg.minLeague && state.player.fame < cfg.minFame) {
    return { ok: false, reason: `需俱乐部升至【${OWNED_CLUB_LEAGUES[cfg.minLeague]}】或名气 ≥ ${cfg.minFame}` };
  }
  oc.myShare -= cfg.sharePct;
  oc.clubBudget += cfg.inject;
  oc.partners.push({ id: cfg.id, name: cfg.name, share: cfg.sharePct, invested: cfg.inject });
  if (cfg.repBonus) state.coachProfile.coachingRep = (state.coachProfile.coachingRep || 10) + cfg.repBonus;
  state.player.fame += 15;
  addHighlight(state, '资本注资', `引入【${cfg.name}】入股 ${cfg.sharePct}%，向【${oc.name}】公账注资 ${formatMoney(cfg.inject)}！`);
  addLog(state, `🤝 【${oc.name}】引入合伙人【${cfg.name}】（出让 ${cfg.sharePct}%），公账入账 +${formatMoney(cfg.inject)}（你仍控股 ${oc.myShare}%）！`);
  return { ok: true, cfg, myShare: oc.myShare, clubBudget: oc.clubBudget };
}

export function calcOwnedClubBuybackCost(oc, pct) {
  if (!oc || !pct || pct <= 0) return 0;
  const take = Math.min(pct, Math.max(0, 100 - (oc.myShare ?? 100)));
  const valuation = Math.max(80000000, (oc.totalInvested || 0) + (oc.clubBudget || 0));
  return Math.round((valuation * (take / 100)) * 1.15 / 500000) * 500000;
}

export function buyBackOwnedClubShare(state, pct = 10, partnerId = null) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc || oc.myShare >= 100 || !oc.partners.length) return { ok: false, reason: '你已 100% 独资控股' };
  const targetPartner = partnerId ? oc.partners.find((p) => p.id === partnerId) : null;
  if (partnerId && !targetPartner) return { ok: false, reason: '未找到该股东' };
  const maxAvail = 100 - oc.myShare;
  const take = targetPartner
    ? targetPartner.share
    : (pct === 'all' ? maxAvail : Math.min(Number(pct) || 10, maxAvail));
  const cost = calcOwnedClubBuybackCost(oc, take);
  if (state.player.cash < cost) return { ok: false, reason: `回购 ${take}% 股权需个人现金 ${formatMoney(cost)}` };
  state.player.cash -= cost;
  oc.myShare += take;
  if (targetPartner) {
    oc.partners = oc.partners.filter((p) => p !== targetPartner);
    addLog(state, `👑 花费 ${formatMoney(cost)} 定向全额回购【${targetPartner.name}】持有的 ${take}% 股权，当前本人持股 ${oc.myShare}%！`);
    return { ok: true, take, cost, myShare: oc.myShare, partnerName: targetPartner.name };
  }
  let remain = take;
  for (let i = oc.partners.length - 1; i >= 0 && remain > 0; i--) {
    const cut = Math.min(remain, oc.partners[i].share);
    oc.partners[i].share -= cut;
    remain -= cut;
    if (oc.partners[i].share <= 0) oc.partners.splice(i, 1);
  }
  addLog(state, `👑 花费 ${formatMoney(cost)} 回购【${oc.name}】${take}% 股权，当前本人持股 ${oc.myShare}%！`);
  return { ok: true, take, cost, myShare: oc.myShare };
}

// 按真实位置权重为自营俱乐部模拟破门射手（严格排除门将 GK！）
function pickOwnedClubScorer(roster = []) {
  const outfield = (roster || []).filter((p) => p && p.name && String(p.pos || p.role || '').toUpperCase() !== 'GK');
  if (!outfield.length) return '';
  const weighted = outfield.map((p) => {
    const pos = String(p.pos || p.role || 'CM').toUpperCase();
    const posW = /^(ST|CF|LW|RW)$/.test(pos) ? 5
      : /^(CAM|LM|RM)$/.test(pos) ? 3
      : /^(CM|CDM)$/.test(pos) ? 1.5
      : 0.45;
    const ovrMult = Math.max(0.6, ((Number(p.ovr) || 65) - 48) / 30);
    return { name: p.name, w: posW * ovrMult };
  });
  const totalW = weighted.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * totalW;
  for (const item of weighted) {
    r -= item.w;
    if (r <= 0) return item.name;
  }
  return weighted[0].name;
}

// 模拟自营俱乐部实时推进一轮真实所在国家联赛/洲际杯赛（同国同级对手，绝不再错配皇马巴萨！）
function tickOwnedClubMatchday(state, oc, matchDate = null) {
  if (!oc) return;
  // 若玩家本人就在这家俱乐部踢球，直接镜像真实联赛积分榜与战绩，严禁独立掷骰子另造假战绩！
  if (isPlayingForOwnedClub(state, oc)) {
    syncOwnedHomeClubRecords(state, oc);
    return;
  }
  const maxRounds = getOwnedClubRoundsCount(oc, state);
  if (oc.played >= maxRounds) return;
  const teamOvr = calcOwnedClubTeamOvr(oc);
  const meta = LEAGUE_META_MAP[oc.leaguePool] || null;
  const cp = getCountryPyramid(oc.country || '西班牙');
  const inCont = isOwnedClubInContinental(oc);
  const contName = getOwnedClubContinentalName(oc);
  const isContMatch = inCont && oc.played > 0 && oc.played % 4 === 0 && oc.played <= 32;
  const domesticPool = getOwnedClubDomesticPool(oc, state);
  const contSrc = cp.region === '亚洲'
    ? ASIA_CONTINENTAL_POOL
    : cp.region === '南美'
      ? SA_CONTINENTAL_POOL
      : getExpandedEuroPool(state.club.name, new Set());
  const pool = isContMatch ? contSrc : domesticPool;
  const exclude = new Set([oc.name, oc.originClubName].filter(Boolean));
  const cands = pool.filter((o) => !exclude.has(o.name));
  const opp = pick(cands.length ? cands : pool);
  const baseStr = meta?.baseStr || [60, 68, 76, 82][oc.leagueIdx || 0];
  const oppStr = isContMatch
    ? (opp.str || getRealClubStrength(opp.name, cp.region === '亚洲' ? 74 : 81))
    : getRealClubStrength(opp.name, baseStr + randInt(-4, 4));
  const diff = (teamOvr - oppStr) * 0.09;
  const gf = clamp(Math.round(1.3 + diff + (Math.random() - 0.38) * 2.2), 0, 5);
  const ga = clamp(Math.round(1.25 - diff + (Math.random() - 0.4) * 2.1), 0, 5);
  oc.played += 1;
  if (gf > ga) { oc.wins += 1; oc.pts += 3; }
  else if (gf === ga) { oc.draws += 1; oc.pts += 1; }
  else { oc.losses += 1; }
  // 直接与积分榜排名算法同步，保证卡片显示名次与展开积分榜完全一致！
  buildOwnedClubLeagueTable(oc, state);
  const scorer = (gf > 0 && oc.roster.length) ? pickOwnedClubScorer(oc.roster) : '';
  const compLabel = isContMatch ? contName : (meta?.short || '联赛');
  const resTag = gf > ga ? '胜' : gf === ga ? '平' : '负';
  oc.recentMatches.unshift({
    date: matchDate || state.date,
    comp: compLabel,
    opp: opp.name,
    score: `${gf}-${ga}`,
    tag: resTag,
    scorer,
  });
  oc.recentMatches = oc.recentMatches.slice(0, 6);
  // 每 5 轮左右由体育总监 AI 自主评估并执行一次买人或卖人！
  if (oc.autoTransfers && oc.played % 5 === 0) {
    runOwnedClubAiTransfers(state, oc, '赛季中窗');
  }
}

// 按所在国家联赛赛历补齐私人俱乐部缺踢轮次（修复旧存档威灵联 0 场、张若飞竞技 11 月仅 4 场的问题！）
export function syncOwnedClubProgressToDate(state, oc) {
  if (!state || !oc) return 0;
  if (isPlayingForOwnedClub(state, oc)) {
    syncOwnedHomeClubRecords(state, oc);
    return 0;
  }
  const sched = getLeagueScheduleMeta(oc.country || '西班牙');
  const ctx = getActiveSeasonContext(state.date || '2026-08-01', sched.isCalendarYear);
  if (!ctx.inSeason) return 0;
  const maxRounds = getOwnedClubRoundsCount(oc, state);
  const expected = clamp(Math.round(ctx.progress * maxRounds), 0, maxRounds);
  const curPlayed = Number(oc.played) || 0;
  if (curPlayed >= expected) return 0;
  let caughtUp = 0;
  const spanDays = sched.isCalendarYear ? 266 : 274;
  while ((Number(oc.played) || 0) < expected && caughtUp < maxRounds) {
    const nextRound = (Number(oc.played) || 0) + 1;
    const estDate = addDays(ctx.startDate, Math.max(0, Math.round((nextRound / Math.max(1, maxRounds)) * spanDays) - 3));
    const safeDate = estDate <= state.date ? estDate : state.date;
    tickOwnedClubMatchday(state, oc, safeDate);
    caughtUp += 1;
  }
  return caughtUp;
}

export function syncAllOwnedClubsProgress(state) {
  const allOwned = (state?.empire?.ownedClubs || (state?.empire?.ownedClub ? [state.empire.ownedClub] : [])).filter(Boolean);
  let total = 0;
  allOwned.forEach((oc) => {
    total += syncOwnedClubProgressToDate(state, oc);
    // 回填老存档里已踢完的「老板德比」真实比分到对应私人俱乐部战报（例如 2035-11-26 曼城 6-0 巴萨 → 巴萨显示 欧冠·负 0-6 vs 曼彻斯特城）
    if (!isPlayingForOwnedClub(state, oc) && Array.isArray(state?.fixtures)) {
      if (!Array.isArray(oc.recentMatches)) oc.recentMatches = [];
      state.fixtures.forEach((f) => {
        if (!f || !f.played || !f.result || f.oppName !== oc.name) return;
        const compShort = String(f.cupLabel || f.type || '欧冠').replace(/联赛阶段.*|16强|8强|半决赛|决赛|·老板德比/g, '').trim() || '欧冠';
        const exists = oc.recentMatches.some((m) => m && ((m.date && m.date === f.date) || (m.isOwnerDerby && m.opp === state.club?.name && m.comp === compShort)));
        if (exists) return;
        const gf = Number(f.result.oppGoals) || 0;
        const ga = Number(f.result.myGoals) || 0;
        oc.recentMatches.unshift({
          comp: compShort,
          score: `${gf}-${ga}`,
          tag: gf > ga ? '胜' : gf === ga ? '平' : '负',
          opp: state.club?.name || '对手',
          date: f.date,
          scorer: '',
          isOwnerDerby: true,
        });
      });
      if (oc.recentMatches.length > 6) oc.recentMatches = oc.recentMatches.slice(0, 6);
    }
  });
  return total;
}

// 真实世界球员市场估值（统一复用 2025/2026 Transfermarkt 校准曲线）
export function calcWorldPlayerMarketPrice(wp) {
  return calcAiClubFee(wp.ovr || 68, wp.age || 24, wp.pa || wp.ovr || 68, wp.originClub || wp.club || '');
}

export function calcOwnedClubTeamOvr(oc) {
  if (!oc) return 55;
  const base = 54 + (oc.squadLv || 1) * 2.8 + (oc.academyLv || 1) * 0.4;
  if (!oc.roster || !oc.roster.length) return Math.round(base);
  const sorted = [...oc.roster].sort((a, b) => (b.ovr || 60) - (a.ovr || 60)).slice(0, 11);
  const avgRoster = sorted.reduce((s, r) => s + (r.ovr || 60), 0) / sorted.length;
  const blend = Math.min(0.75, sorted.length / 11 * 0.75);
  const broChem = (oc.partners || []).some((p) => p.isBrother) ? 2 : 0;
  return clamp(Math.round(base * (1 - blend) + avgRoster * blend) + broChem, 50, 95);
}

function checkOwnedClubPromotion(state, oc, fromSeasonEnd = false) {
  const teamOvr = calcOwnedClubTeamOvr(oc);
  const meta = LEAGUE_META_MAP[oc.leaguePool];
  if (!meta) return '';
  // 严格禁止赛季中途跳级：买人、AI引援、升级设施只更新战力与商业估值，升降级一律在赛季末结算！
  if (!fromSeasonEnd) {
    oc.leagueIdx = getPoolCommercialIdx(oc.leaguePool, Math.max(teamOvr, (oc.squadLv || 1) >= 9 ? 81 : 0));
    return '';
  }
  const played = Math.max(0, oc.played || 0);
  // 严格按联赛积分榜战绩晋升：必须踢满至少 10 轮且赛季末排名前 3，严禁靠买球星跳过联赛直接升级！
  const shouldPromote = played >= 10 && (oc.estRank || 10) <= 3;
  if (shouldPromote && meta.up) {
    const oldName = meta.name;
    oc.leaguePool = meta.up;
    const newMeta = LEAGUE_META_MAP[oc.leaguePool];
    oc.leagueIdx = getPoolCommercialIdx(oc.leaguePool, Math.max(teamOvr, (oc.squadLv || 1) >= 9 ? 81 : 0));
    state.player.fame += 28 + (4 - (newMeta?.tierRank || 2)) * 16;
    addHighlight(state, '集团升级', `【${oc.name}】赛季末历史性从【${oldName}】升入【${newMeta?.name || oc.leaguePool}】！`);
    return ` · 🚀 从${meta.short}升入【${newMeta?.name || oc.leaguePool}】！`;
  }
  oc.leagueIdx = getPoolCommercialIdx(oc.leaguePool, Math.max(teamOvr, (oc.squadLv || 1) >= 9 ? 81 : 0));
  return '';
}

export function buyOwnedClubPlayer(state, playerName) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先收购私人足球俱乐部' };
  const playingNow = isPlayingForOwnedClub(state, oc);
  const rosterCap = playingNow ? 30 : 25;
  if (oc.roster.length >= rosterCap) return { ok: false, reason: `俱乐部一线队已满 ${rosterCap} 人，请先出售部分球员` };
  const resolvedName = /^(阿伟罗|克里斯蒂亚诺|CR7)$/i.test(String(playerName || '').trim()) ? 'C罗'
    : /^(梅老板|Messi)$/i.test(String(playerName || '').trim()) ? '梅西'
      : playerName;
  if (oc.roster.some((r) => r.name === resolvedName)) return { ok: false, reason: `【${resolvedName}】已在你的俱乐部阵中` };
  const otherOwner = (emp.ownedClubs || []).find((c) => c && c !== oc && (c.roster || []).some((r) => r.name === resolvedName));
  if (otherOwner) {
    return { ok: false, reason: `【${resolvedName}】已在你控股的【${otherOwner.name}】阵中，请直接用「集团调拨」免转会费转移！` };
  }
  const rawStatic = getWorldPlayerDb().find((x) => x.name === resolvedName);
  const rawRegen = !rawStatic
    ? getGlobalRegenPoolForState(state).find((x) => x.name === resolvedName)
    : null;
  if (!rawStatic && !rawRegen) return { ok: false, reason: '球员库中未找到该球员' };
  const wp = rawStatic ? getLiveWorldPlayer(state, rawStatic) : rawRegen;
  if (wp?.retired) return { ok: false, reason: `【${wp.name}】(${wp.age}岁)已挂靴退役，无法再签入！` };
  const price = calcWorldPlayerMarketPrice(wp);
  const pay = spendOwnedClubFunds(state, oc, price);
  if (!pay.ok) {
    return { ok: false, reason: `资金不足！签下${wp.name}需 ${formatMoney(price)}（公账出 ${formatMoney(pay.fromClub)}，个人现金还差 ${formatMoney(pay.neededCash - state.player.cash)}）` };
  }
  oc.totalInvested += price;
  oc.roster.push({
    name: wp.name,
    pos: wp.pos,
    age: wp.age,
    ovr: wp.ovr,
    pa: Math.max(wp.ovr, wp.pa || wp.ovr),
    nat: wp.nat,
    originClub: wp.club,
    real: Boolean(wp.real),
    isRegen: Boolean(wp.isRegen),
    buyPrice: price,
    signedDate: state.date,
  });
  // 消除「老板德比双分身」漏洞；若主角正在效力该自家俱乐部，立即同步加入当前一线队替补席并全量镜像！
  recordWorldMove(state, { name: wp.name, fromClub: wp.club, toClub: oc.name, pos: wp.pos, ovr: wp.ovr, pa: wp.pa, age: wp.age, tag: '老板收购', fee: price });
  if (playingNow) {
    addPlayerToActiveClubBench(state, wp, true, Boolean(wp.isRegen));
    syncOwnedHomeClubRoster(state, oc);
  } else if (state.club) {
    removePlayerFromActiveClub(state, wp.name);
  }
  oc.leagueIdx = getPoolCommercialIdx(oc.leaguePool, Math.max(calcOwnedClubTeamOvr(oc), (oc.squadLv || 1) >= 9 ? 81 : 0));
  const promo = '';
  state.player.fame += wp.ovr >= 84 ? 18 : wp.ovr >= 78 ? 8 : 3;
  const srcNote = pay.fromClub > 0 && pay.fromCash > 0
    ? `（公账 ${formatMoney(pay.fromClub)} + 个人 ${formatMoney(pay.fromCash)}）`
    : pay.fromClub > 0 ? '（全部由俱乐部公账支付）' : '（个人现金支付）';
  addLog(state, `✍️ 老板豪购！${formatMoney(price)} ${srcNote} 将【${wp.name}】(${wp.pos}·${wp.ovr}) 签入【${oc.name}】${promo}`);
  return { ok: true, player: wp, price, fromClub: pay.fromClub, fromCash: pay.fromCash, promo };
}

export function sellOwnedClubPlayer(state, playerName) {
  const emp = ensureEmpireState(state);
  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先收购私人足球俱乐部' };
  const idx = oc.roster.findIndex((r) => r.name === playerName);
  if (idx < 0) return { ok: false, reason: '未在俱乐部阵容中找到该球员' };
  const pl = oc.roster[idx];
  const sellPrice = calcWorldPlayerMarketPrice(pl);
  const profit = sellPrice - (pl.buyPrice || sellPrice);
  oc.roster.splice(idx, 1);
  if (isPlayingForOwnedClub(state, oc)) {
    removePlayerFromActiveClub(state, pl.name);
    syncOwnedHomeClubRoster(state, oc);
  }
  // 售出球员款项直接注入俱乐部公账，并同步记录真实转会去向到世界账本！
  const buyerPool = (() => {
    const meta = LEAGUE_META_MAP[oc.leaguePool];
    const peers = [];
    if (meta && pl.ovr < 74) {
      [oc.leaguePool, meta.up, meta.down].filter(Boolean).forEach((pk) => {
        (REAL_LEAGUE_POOLS[pk] || []).forEach((c) => {
          if (c.name !== oc.name && c.name !== oc.originClubName) peers.push(c.name);
        });
      });
    }
    return peers.length >= 3
      ? peers
      : ['瓦伦西亚', '塞维利亚', '布莱顿', '多特蒙德', '摩纳哥', '切尔西', '比利亚雷亚尔', '罗马', '亚特兰大', '利雅得新月', '上海申花', '北京国安', '山东泰山'].filter((c) => c !== oc.name);
  })();
  const buyer = pick(buyerPool);
  oc.clubBudget = (oc.clubBudget || 0) + sellPrice;
  oc.transferProfit = (oc.transferProfit || 0) + profit;
  oc.transferLog = [{ date: state.date, dir: 'out', tag: '老板出售', name: pl.name, ovr: pl.ovr, otherClub: buyer, fee: sellPrice }, ...(oc.transferLog || [])].slice(0, 14);
  recordWorldMove(state, { name: pl.name, fromClub: oc.name, toClub: buyer, pos: pl.pos, ovr: pl.ovr, pa: pl.pa, age: pl.age, tag: '老板出售', fee: sellPrice });
  addLog(state, `💸 出售【${pl.name}】(${pl.ovr}) 转会至【${buyer}】，进账俱乐部公账 +${formatMoney(sellPrice)}（净${profit >= 0 ? `赚 +${formatMoney(profit)}` : `亏 ${formatMoney(profit)}`}）！`);
  return { ok: true, player: pl, sellPrice, profit, buyer };
}

export function getEmpireUpgradeCost(id, curLv = 0) {
  const cfg = EMPIRE_UPGRADES.find((u) => u.id === id);
  if (!cfg || curLv >= cfg.maxLv) return null;
  return cfg.costs[curLv] ?? null;
}

export function upgradeEmpire(state, id) {
  const cfg = EMPIRE_UPGRADES.find((u) => u.id === id);
  if (!cfg) return { ok: false, reason: '未知升级项' };
  const emp = ensureEmpireState(state);
  const curLv = emp.levels[id] || 0;
  if (curLv >= cfg.maxLv) return { ok: false, reason: `${cfg.name}已达满级 Lv.${cfg.maxLv}` };
  const cost = getEmpireUpgradeCost(id, curLv);
  if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
  state.player.cash -= cost;
  emp.levels[id] = curLv + 1;
  state.player.fame += 6 + curLv * 2;
  addHighlight(state, '商业帝国', `斥资 ${formatMoney(cost)} 将【${cfg.name}】升至 Lv.${curLv + 1}！`);
  addLog(state, `${cfg.icon} 【${cfg.name}】升至 Lv.${curLv + 1}（花费 ${formatMoney(cost)}）！`);
  return { ok: true, cfg, level: curLv + 1, cost };
}

export function getProServiceCost(state, id) {
  const cfg = PRO_SERVICES.find((s) => s.id === id);
  if (!cfg) return 0;
  if (id === 'swiss_rehab' && (state.player?.injuryDays || 0) > 0) {
    return cfg.cost + state.player.injuryDays * 500000;
  }
  return cfg.cost;
}

export function buyProService(state, id) {
  const cfg = PRO_SERVICES.find((s) => s.id === id);
  if (!cfg) return { ok: false, reason: '未知项目' };
  const emp = ensureEmpireState(state);
  if (cfg.maxCount && (emp.tacticsBought || 0) >= cfg.maxCount) {
    return { ok: false, reason: `已达生涯购买上限（${cfg.maxCount} 次）` };
  }
  const cost = getProServiceCost(state, id);
  if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
  state.player.cash -= cost;

  let msg = '';
  if (id === 'boot_camp_s') {
    state.player.xpPool = (state.player.xpPool || 0) + 25000;
    state.player.stamina = clamp(state.player.stamina - 6, 25, 100);
    msg = '海外特训营完成！经验池 +25,000！';
  } else if (id === 'boot_camp_l') {
    state.player.xpPool = (state.player.xpPool || 0) + 135000;
    state.player.morale = clamp(state.player.morale + 8, 15, 100);
    msg = '传奇私教特训完毕！经验池 +135,000，士气 +8！';
  } else if (id === 'boot_camp_xl') {
    state.player.xpPool = (state.player.xpPool || 0) + 560000;
    state.player.morale = clamp(state.player.morale + 12, 15, 100);
    state.player.fame += 10;
    msg = '巅峰特训封神！经验池 +560,000，名气 +10！';
  } else if (id === 'swiss_rehab') {
    const healed = state.player.injuryDays || 0;
    state.player.injuryDays = 0;
    state.player.stamina = 100;
    state.player.morale = clamp(state.player.morale + 6, 15, 100);
    msg = healed > 0 ? `瑞士名医妙手回春！秒愈 ${healed} 天伤病，体能回满 100！` : '高压氧舱疗养完成，体能回满 100！';
  } else if (id === 'tactics_retreat') {
    emp.tacticsBought += 1;
    state.player.skillPts = (state.player.skillPts || 0) + 1;
    state.coachProfile.coachingRep = (state.coachProfile.coachingRep || 10) + 8;
    msg = `闭关悟道成功！技能点 +1，执教声望 +8（已购 ${emp.tacticsBought}/${cfg.maxCount}）！`;
  } else if (id === 'team_michelin') {
    const seen = new Set();
    [...(state.club?.squad || []), ...(state.club?.bench || [])].forEach((tm) => {
      if (tm.isMe || seen.has(tm.name)) return;
      seen.add(tm.name);
      tm.affinity = clamp((tm.affinity ?? 50) + 15, 0, 100);
    });
    if (state.relations) {
      state.relations.boss = clamp(state.relations.boss + 8, 10, 100);
      state.relations.teammates = clamp(state.relations.teammates + 12, 10, 100);
    }
    state.player.morale = clamp(state.player.morale + 10, 15, 100);
    msg = '全队米其林团建气氛拉满！队友关系 +15、主帅关系 +8！';
  } else if (id === 'charity_gala') {
    state.player.fame += 28;
    state.player.followers += 250000;
    state.coachProfile.coachingRep = (state.coachProfile.coachingRep || 10) + 10;
    if (state.relations) state.relations.fans = clamp(state.relations.fans + 12, 10, 100);
    msg = '全球慈善晚宴刷屏热搜！名气 +28、粉丝 +25万！';
  }
  addLog(state, `${cfg.icon} ${msg}（花费 ${formatMoney(cost)}）`);
  return { ok: true, cfg, cost, msg };
}

export function getOwnedClubUpgradeCost(club, kind) {
  if (!club) return 30000000;
  const lv = kind === 'stadium' ? club.stadiumLv : kind === 'academy' ? club.academyLv : club.squadLv;
  if (lv >= 10) return null;
  const meta = club.leaguePool ? LEAGUE_META_MAP[club.leaguePool] : null;
  const tierRank = meta?.tierRank || (club.leagueIdx >= 2 ? 1 : club.leagueIdx === 1 ? 2 : 3);
  const isAsiaLow = meta && meta.region === '亚洲' && tierRank >= 3;
  const isBottomTier = Boolean(meta && !meta.down);
  const tierScale = tierRank >= 6 ? 0.08
    : tierRank === 5 ? 0.14
      : isBottomTier ? (isAsiaLow ? 0.08 : 0.16)
        : tierRank === 4 ? (isAsiaLow ? 0.12 : 0.24)
          : tierRank === 3 ? (isAsiaLow ? 0.18 : 0.42)
            : tierRank === 2 ? 0.72
              : 1.0;
  const base = kind === 'squad' ? 25000000 : kind === 'stadium' ? 18000000 : 12000000;
  return Math.max(400000, Math.round((base * tierScale * Math.pow(1.62, lv - 1)) / 200000) * 200000);
}

export function calcOwnedClubAnnualDividend(club) {
  if (!club) return 0;
  const meta = club.leaguePool ? LEAGUE_META_MAP[club.leaguePool] : null;
  const ovr = calcOwnedClubTeamOvr(club);
  const isAsiaOrLower = meta && meta.region === '亚洲' && meta.tierRank >= 3;
  // 按真实联赛金字塔层级计算年化商业分红（中冠/英南北约 40万~90万/年，顶级豪门才达 6000万+/年！）
  if (meta && (meta.tierRank >= 5 || !meta.down)) {
    const mult = isAsiaOrLower ? 0.65 : 0.85;
    return Math.round((280000 + (club.stadiumLv || 1) * 140000 + (club.academyLv || 1) * 80000 + (club.squadLv || 1) * 120000 + Math.max(0, ovr - 45) * 28000) * mult);
  }
  if (meta && meta.tierRank === 4) {
    const mult = isAsiaOrLower ? 0.65 : 1.0;
    return Math.round((650000 + (club.stadiumLv || 1) * 280000 + (club.academyLv || 1) * 160000 + (club.squadLv || 1) * 240000 + Math.max(0, ovr - 52) * 65000) * mult);
  }
  if (meta && meta.tierRank === 3) {
    const mult = isAsiaOrLower ? 0.72 : 1.0;
    return Math.round((1500000 + (club.stadiumLv || 1) * 520000 + (club.academyLv || 1) * 320000 + (club.squadLv || 1) * 440000 + Math.max(0, ovr - 58) * 130000) * mult);
  }
  if ((club.leagueIdx || 0) === 1 || (meta && meta.tierRank === 2)) {
    const mult = meta?.region === '亚洲' ? 0.75 : 1.0;
    return Math.round((4200000 + (club.stadiumLv || 1) * 1200000 + (club.academyLv || 1) * 800000 + (club.squadLv || 1) * 1100000 + Math.max(0, ovr - 65) * 320000) * mult);
  }
  const leagueBase = [2500000, 9000000, 26000000, 62000000][club.leagueIdx || 0];
  const rosterBonus = (club.roster?.length || 0) * 600000 + Math.max(0, ovr - 68) * 1100000;
  return Math.round(leagueBase + (club.stadiumLv || 1) * 3200000 + (club.academyLv || 1) * 2200000 + (club.squadLv || 1) * 3800000 + rosterBonus);
}

export function actOwnedClub(state, kind, opts = {}) {
  const emp = ensureEmpireState(state);
  if (kind === 'found') {
    if (emp.ownedClubs.length >= MAX_OWNED_CLUBS) {
      return { ok: false, reason: `最多同时控股 ${MAX_OWNED_CLUBS} 家俱乐部！` };
    }
    const cfg = typeof opts === 'string' ? { mode: 'found', customName: opts } : (opts || {});
    const mode = cfg.mode === 'acquire' ? 'acquire' : 'found';
    const defaultCountry = COUNTRY_PYRAMIDS.some((c) => c.country === state.nat?.name) ? state.nat.name : '英格兰';
    const country = COUNTRY_PYRAMIDS.some((c) => c.country === cfg.country) ? cfg.country : defaultCountry;
    const cp = getCountryPyramid(country);
    let clubName = '';
    let originClubName = null;
    let leaguePool = cp.chain[0];
    let cost = cp.foundCost;
    let squadLvInit = 1;
    let isAcquired = false;

    if (mode === 'acquire') {
      const targetPool = cfg.poolKey && cp.chain.includes(cfg.poolKey) ? cfg.poolKey : cp.chain[0];
      const poolList = REAL_LEAGUE_POOLS[targetPool] || [];
      const realClub = poolList.find((c) => c.name === cfg.clubName);
      if (!realClub) return { ok: false, reason: '请选择要收购的真实俱乐部' };
      if (emp.ownedClubs.some((x) => x.originClubName === realClub.name || x.name === realClub.name)) {
        return { ok: false, reason: `你已控股【${realClub.name}】，请选择其他俱乐部！` };
      }
      const meta = LEAGUE_META_MAP[targetPool];
      const str = getRealClubStrength(realClub.name, meta?.baseStr || 62);
      cost = calcAcquireClubCost(targetPool, str);
      if (state.player.cash < cost) return { ok: false, reason: `收购资金不足！收购【${realClub.name}】需 ${formatMoney(cost)}` };
      const wantRename = cfg.keepOriginalName === false && String(cfg.customName || '').trim().length >= 2;
      clubName = wantRename ? String(cfg.customName).trim().slice(0, 16) : realClub.name;
      originClubName = realClub.name;
      leaguePool = targetPool;
      squadLvInit = meta?.tierRank === 1 ? (str >= 80 ? 8 : 6) : meta?.tierRank === 2 ? 4 : meta?.tierRank === 3 ? 2 : 1;
      isAcquired = true;
    } else {
      const cleanName = String(cfg.customName || '').trim().slice(0, 16);
      clubName = cleanName.length >= 2 ? cleanName : `${state.player.name}竞技FC`;
      if (state.player.cash < cost) return { ok: false, reason: `建队启动资金不足（在【${country}】创立最低级俱乐部需 ${formatMoney(cost)}）` };
    }

    state.player.cash -= cost;
    const initMeta = LEAGUE_META_MAP[leaguePool];
    const createdOc = {
      id: `oc_${Date.now()}_${randInt(10, 99)}`,
      name: clubName,
      originClubName,
      isAcquired,
      country: cp.country,
      leaguePool,
      leagueIdx: getPoolCommercialIdx(leaguePool, initMeta?.baseStr || 58),
      stadiumLv: isAcquired ? Math.max(1, 5 - (initMeta?.tierRank || 4)) : 1,
      academyLv: isAcquired ? Math.max(1, 4 - (initMeta?.tierRank || 4)) : 1,
      squadLv: squadLvInit,
      totalInvested: cost,
      lastDividend: 0,
      roster: [],
      transferProfit: 0,
      trophies: [],
      lastSummary: null,
      marketFilter: 'wonderkid',
      marketQuery: '',
      myShare: 100,
      clubBudget: isAcquired ? Math.max(800000, Math.round(cost * 0.25)) : Math.max(450000, Math.round(cost * 0.55)),
      partners: [],
      recentMatches: [],
      transferLog: [],
      autoTransfers: true,
      localSeeded: true,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      pts: 0,
      estRank: 10,
    };
    emp.ownedClubs.push(createdOc);
    emp.activeOwnedClubIdx = emp.ownedClubs.length - 1;
    emp.ownedClub = createdOc;
    emp.showFoundNewClub = false;
    if (isPlayingForOwnedClub(state, createdOc)) {
      state.club.isOwnedByMe = true;
      state.club.releaseClause = 0;
    }
    if (cfg.crest && (cfg.crest.c1 || cfg.crest.c2)) {
      emp.ownedClub.crest = {
        c1: cfg.crest.c1 || '#4C1D95',
        c2: cfg.crest.c2 || '#F5B942',
        pat: cfg.crest.pat || 'stripes',
        abbr: String(cfg.crest.abbr || clubName.slice(0, 3)).slice(0, 4).toUpperCase(),
      };
      setCustomClubVisual(clubName, emp.ownedClub.crest);
    }
    // 收购已有俱乐部时优先纳入该队真实球员（最多 8 名），再补齐本土梯队！
    if (isAcquired && originClubName) {
      const takenGlobal = new Set([
        state.player?.name,
        ...emp.ownedClubs.flatMap((c) => (c?.roster || []).map((r) => r.name)),
        ...(isPlayingForOwnedClub(state, emp.ownedClub) ? [] : [
          ...(state.club?.squad || []).filter((p) => p && !p.isMe).map((p) => p.origName || p.name),
          ...(state.club?.bench || []).filter((p) => p && !p.isMe).map((p) => p.origName || p.name),
        ]),
      ].filter(Boolean));
      const dbPlayers = getWorldPlayerDb()
        .filter((wp) => wp.club && !takenGlobal.has(wp.name) && (wp.club === originClubName || wp.club.includes(originClubName) || originClubName.includes(wp.club)))
        .map((wp) => getLiveWorldPlayer(state, wp))
        .filter((wp) => wp && !wp.retired && !takenGlobal.has(wp.name))
        .slice(0, 12);
      dbPlayers.forEach((wp) => {
        emp.ownedClub.roster.push({
          name: wp.name,
          pos: wp.pos,
          age: wp.age,
          ovr: wp.ovr,
          pa: Math.max(wp.ovr, wp.pa || wp.ovr),
          nat: wp.nat,
          originClub: originClubName,
          real: Boolean(wp.real),
          isLocal: false,
          locked: false,
          buyPrice: 0,
          signedDate: '原队班底',
        });
      });
    }
    const needFill = Math.max(0, 13 - emp.ownedClub.roster.length);
    if (needFill > 0) {
      emp.ownedClub.roster.push(...generateOwnedClubLocalRoster(emp.ownedClub, needFill));
    }
    state.player.fame += isAcquired ? 35 + Math.round((5 - (initMeta?.tierRank || 4)) * 10) : 25;
    state.coachProfile.coachingRep = (state.coachProfile.coachingRep || 10) + 12;
    const actionWord = isAcquired
      ? (originClubName !== clubName ? `收购【${originClubName}】并更名为【${clubName}】` : `收购【${clubName}】（保留原名）`)
      : `创立【${clubName}】`;
    addHighlight(state, '俱乐部老板', `斥资 ${formatMoney(cost)} 在【${cp.country}】${actionWord}，征战【${initMeta?.name || leaguePool}】！`);
    addLog(state, `🏟️ 正式成为【${clubName}】控股老板！所属联赛：【${initMeta?.name || leaguePool}】（一步步冲顶${cp.continental}！）`);
    return { ok: true, msg: `恭喜${actionWord}，现征战【${initMeta?.name || leaguePool}】！` };
  }

  const oc = emp.ownedClub;
  if (!oc) return { ok: false, reason: '请先收购俱乐部' };
  const cost = getOwnedClubUpgradeCost(oc, kind);
  if (!cost) return { ok: false, reason: '该项目已达满级 Lv.10' };
  const pay = spendOwnedClubFunds(state, oc, cost);
  if (!pay.ok) return { ok: false, reason: `资金不足（需 ${formatMoney(cost)}，公账出 ${formatMoney(pay.fromClub)}，个人现金还差 ${formatMoney(pay.neededCash - state.player.cash)}）` };
  oc.totalInvested += cost;
  let label = '';
  let promoMsg = '';
  if (kind === 'stadium') {
    oc.stadiumLv += 1;
    label = `扩建主场至 Lv.${oc.stadiumLv}`;
  } else if (kind === 'academy') {
    oc.academyLv += 1;
    label = `升级青训中心至 Lv.${oc.academyLv}`;
    state.coachProfile.coachingRep = (state.coachProfile.coachingRep || 10) + 4;
  } else if (kind === 'squad') {
    oc.squadLv += 1;
    oc.leagueIdx = getPoolCommercialIdx(oc.leaguePool, Math.max(calcOwnedClubTeamOvr(oc), (oc.squadLv || 1) >= 9 ? 81 : 0));
    label = `注资引援争冠至 Lv.${oc.squadLv}`;
    promoMsg = '（战力已提升，升降级将在赛季末按排名结算）';
  }
  state.player.fame += 12;
  addLog(state, `🏟️ 【${oc.name}】${label}（投入 ${formatMoney(cost)}）${promoMsg}`);
  return { ok: true, msg: `【${oc.name}】${label}${promoMsg}` };
}

// 赛季末结算与进入新赛季
export function finalizeSeason(state) {
  const ss = state.seasonStats;
  const avgRating = ss.apps > 0 ? Number((ss.ratingSum / ss.apps).toFixed(2)) : 6.0;
  if (Array.isArray(state.standings) && state.standings.length > 1) {
    state.standings.sort((a, b) => (b.pts || 0) - (a.pts || 0) || ((b.gf || 0) - (b.ga || 0)) - ((a.gf || 0) - (a.ga || 0)) || (b.gf || 0) - (a.gf || 0));
  }
  const myRank = state.standings.findIndex((r) => r.isMe) + 1;
  const awards = [];

  // ============ 真实年度个人颁奖盛典（金球奖/世界足球先生/欧洲金靴/科帕/雅辛/普斯卡什/最佳阵容/大洲足球先生！） ============
  const gPlusA = ss.goals + ss.assists;
  const ovrNow = calcOvr(state.player);
  const isThisSeasonHonor = (h) => h.seasonYear === state.seasonYear
    || h.year === state.seasonYear
    || (h.seasonYear === undefined && h.year === state.seasonYear + 1);
  const wonUcl = state.honors.some((h) => isThisSeasonHonor(h) && /欧冠.*冠军/.test(h.title));
  const wonWc = state.honors.some((h) => isThisSeasonHonor(h) && /(世界杯|欧洲杯|美洲杯|亚洲杯)冠军/.test(h.title));

  // 计算年度金球竞争力评分（对比姆巴佩、哈兰德、维尼修斯、贝林厄姆、亚马尔、罗德里；门将计入零封权重！）
  const bdorScore = Math.round(
    ss.goals * 2.1 + ss.assists * 1.6 + (state.player.position === 'GK' ? (ss.cleanSheets || 0) * 3.8 : 0) + (avgRating - 6.0) * 18 +
    (state.club.tier === 4 ? 22 : state.club.tier === 3 ? 10 : -20) +
    (myRank === 1 ? 14 : 0) + (wonUcl ? 24 : 0) + (wonWc ? 28 : 0) + (ovrNow - 70) * 0.9
  );
  const rivalPool = [
    { name: '姆巴佩', club: '皇家马德里', score: 92 + randInt(-6, 12) },
    { name: '哈兰德', club: '曼彻斯特城', score: 91 + randInt(-7, 12) },
    { name: '维尼修斯', club: '皇家马德里', score: 90 + randInt(-6, 11) },
    { name: '贝林厄姆', club: '皇家马德里', score: 88 + randInt(-6, 11) },
    { name: '亚马尔', club: '巴塞罗那', score: 87 + randInt(-5, 13) },
    { name: '罗德里', club: '曼彻斯特城', score: 86 + randInt(-5, 10) },
    { name: '萨拉赫', club: '利物浦', score: 86 + randInt(-6, 10) },
    { name: '凯恩', club: '拜仁慕尼黑', score: 87 + randInt(-6, 10) },
  ].filter((r) => r.name !== state.player.name);

  const bdorBoard = [
    { name: state.player.name, club: state.club.shortName, score: bdorScore, isMe: true },
    ...rivalPool,
  ].sort((a, b) => b.score - a.score);
  const bdorRank = bdorBoard.findIndex((x) => x.isMe) + 1;

  const grantAward = (title, isMajor = false) => {
    awards.push(title);
    const category = classifyHonorCategory({ title, club: state.club.name });
    state.honors.unshift({ year: state.seasonYear, title, club: state.club.name, category });
    if (isMajor) {
      addHighlight(state, '个人巅峰', `荣膺 ${state.seasonYear} 年【${title}】！`);
      state.player.fame += 35;
      state.player.followers += 75000;
    }
  };

  const clubRegion = getClubRegionByCountry(inferClubCountry(state.club, state.nat));
  if (myRank === 1) grantAward(`${state.club.league}冠军`);
  if (ss.goals >= 18) grantAward('联赛金靴奖');
  if (ss.assists >= 12) grantAward('联赛助攻王');
  if (avgRating >= 7.6 && ss.apps >= 12) grantAward('赛季最佳球员 (MVP)');
  if (clubRegion === '欧洲' && state.club.tier >= 3 && ss.goals >= 26) grantAward('👟 欧洲金靴奖', true);
  else if (clubRegion === '亚洲' && state.club.tier >= 2 && ss.goals >= 24) grantAward('👟 亚洲金靴奖', true);
  else if (clubRegion === '南美' && state.club.tier >= 2 && ss.goals >= 24) grantAward('👟 南美金靴奖', true);
  if (state.player.age <= 21 && avgRating >= 7.4 && ss.apps >= 10) {
    grantAward('✨ 金童奖 (Golden Boy)', clubRegion === '欧洲' && state.club.tier >= 3);
    if (clubRegion === '欧洲' && state.club.tier >= 3) grantAward('🏆 科帕奖 (Kopa Trophy)', false);
  }
  if (state.player.position === 'GK' && ss.cleanSheets >= 8) {
    grantAward('🧤 联赛金手套奖', false);
  }
  if (state.player.position === 'GK' && ss.cleanSheets >= 10 && avgRating >= 7.4) {
    grantAward('🧤 雅辛奖 (最佳门将)', true);
  }
  // 普斯卡什奖（年度最佳进球）
  const hasWorldie = state.highlights.some((h) => h.date.startsWith(String(state.seasonYear)) && /倒钩|连招|电梯|挑射|一条龙/.test(h.text));
  if (hasWorldie && Math.random() < 0.45) {
    grantAward('⚡ 普斯卡什奖 (年度最佳进球)', true);
  }
  // 大洲足球先生（门将看零封、后卫看均分，避免纯以进球助攻一刀切卡死非锋线球员！）
  const isGkRole = state.player.position === 'GK';
  const isDefRole = ['CB', 'LB', 'RB', 'CDM'].includes(state.player.position);
  if (state.nat.label === '亚洲' && avgRating >= 7.5 && (gPlusA >= 14 || (isGkRole && ss.cleanSheets >= 8) || (isDefRole && ss.apps >= 14 && avgRating >= 7.6))) {
    grantAward('🌏 亚洲足球先生', false);
  } else if (state.nat.label === '南美' && state.club.tier >= 3 && avgRating >= 7.7) {
    grantAward('🌎 南美最佳球员', false);
  }
  // FIFPro 年度最佳阵容（门将凭零封、后卫凭铁血均分同样可入选！）
  if (state.club.tier >= 4 && avgRating >= 7.7 && (gPlusA >= 16 || (isGkRole && ss.cleanSheets >= 10) || (isDefRole && ss.apps >= 14))) {
    grantAward('🌐 FIFPro 年度最佳阵容', false);
  }
  // 欧足联年度最佳 / FIFA 世界足球先生 / 金球奖（欧足联仅限欧洲俱乐部！）
  if (clubRegion === '欧洲' && wonUcl && avgRating >= 7.8 && (gPlusA >= 18 || (isGkRole && ss.cleanSheets >= 12) || (isDefRole && ss.apps >= 14))) {
    grantAward('🌟 欧足联年度最佳球员', true);
  }
  if (bdorRank === 1 && state.club.tier >= 4) {
    grantAward('🏆 金球奖 (Ballon d\'Or)', true);
    grantAward('🌍 FIFA 世界足球先生 (The Best)', true);
  } else if (bdorRank === 2 && state.club.tier >= 4 && Math.random() < 0.45) {
    grantAward('🌍 FIFA 世界足球先生 (The Best)', true);
  } else if (bdorRank <= 3 && state.club.tier >= 3) {
    awards.push(`金球奖第 ${bdorRank} 名（领奖台）`);
    addHighlight(state, '金球前3', `入选 ${state.seasonYear} 年金球奖前三（第 ${bdorRank} 名）！`);
  }

  const awardsCeremony = {
    bdorRank,
    top3: bdorBoard.slice(0, 3),
    bdorScore,
  };

  // 年度代言 + 资产 + 理财收益（叠加超模女友商业加成、模范丈夫/世纪婚礼光环 & 扣除子女抚养费）
  let passiveIncome = 0;
  const hasModelPartner = (state.partners || []).some((pt) => pt.role.includes('超模'));
  const isModelHusband = Boolean(state.marriage && (state.scandalLevel || 0) < 35);
  const wedMult = 1 + (state.marriage?.endorseMult || 0) + (isModelHusband ? 0.08 : 0);
  const prLv = state.empire?.levels?.pr_empire || 0;
  const prMult = 1 + prLv * 0.12;
  ensureEndorsementContracts(state);
  const expiredDeals = [];
  const keptEndorsements = [];
  state.endorsements.forEach((eid) => {
    const e = ENDORSEMENTS.find((x) => x.id === eid);
    if (!e) return;
    passiveIncome += Math.round(e.annualPay * (hasModelPartner ? 1.12 : 1) * prMult * wedMult);
    const c = state.endorsementContracts[eid];
    if (c && !c.isLifetime) {
      c.yearsLeft = Math.max(0, Number(c.yearsLeft ?? e.termYears ?? 1) - 1);
      if (c.yearsLeft <= 0) {
        c.expired = true;
        expiredDeals.push(e);
        return;
      }
    }
    keptEndorsements.push(eid);
  });
  state.endorsements = keptEndorsements;
  expiredDeals.forEach((e) => {
    addLog(state, `📄 【代言到期】你的【${e.name}】（${e.termYears}年约）已期满！前往商业页可续约（+10% 忠诚奖励）或改签更高价品牌！`);
  });
  let childSupport = 0;
  (state.children || []).forEach((ch) => {
    if (ch.recognized) childSupport += ch.supportPerYear || 60000;
  });
  state.player.cash = Math.max(0, state.player.cash - childSupport);
  state.assets.forEach((aid) => {
    const a = ASSETS.find((x) => x.id === aid);
    if (a) passiveIncome += a.passiveYearly;
  });
  // 好兄弟合伙生意年度分红结算
  (state.empire?.brotherBusinesses || []).forEach((biz) => {
    passiveIncome += biz.annualIncome || 0;
  });
  // 皮克式自创国王联赛年度转播/赞助/特许分红结算
  if (state.empire?.kingsLeagueEmpire) {
    const klRev = calcKingsLeagueAnnualRevenue(state.empire.kingsLeagueEmpire);
    state.empire.kingsLeagueEmpire.totalProfit = (state.empire.kingsLeagueEmpire.totalProfit || 0) + klRev;
    state.empire.kingsLeagueEmpire.hype = clamp((state.empire.kingsLeagueEmpire.hype || 65) - 3, 40, 100);
    passiveIncome += klRev;
    addLog(state, `👑 【${state.empire.kingsLeagueEmpire.name}】年度媒体/赞助分红入账 +${formatMoney(klRev)}！`);
  }
  const allOwnedClubs = (state.empire?.ownedClubs || (state.empire?.ownedClub ? [state.empire.ownedClub] : [])).filter(Boolean);
  if (allOwnedClubs.length) {
    ensureEmpireState(state);
    allOwnedClubs.forEach((ownedClub) => {
      if (ownedClub.autoTransfers) runOwnedClubAiTransfers(state, ownedClub, '夏窗');
      // 若为玩家当前效力的母队，先同步一线队/替补最新真实能力、年龄与本季真实战绩，防止重复涨岁或假战绩！
      const playingHomeNow = isPlayingForOwnedClub(state, ownedClub);
      const homeSyncedNames = playingHomeNow ? syncOwnedHomeClubRoster(state, ownedClub) : new Set();
      if (playingHomeNow) syncOwnedHomeClubRecords(state, ownedClub);
      // 私人俱乐部球员跨赛季成长/衰老与真实退役（低买妖人 → 暴涨翻倍卖；老将到龄挂靴！）
      let grownCount = 0;
      const ocRetiredNames = [];
      ownedClub.roster = (ownedClub.roster || []).filter((rp) => {
        if (rp.isMe || rp.name === state.player.name) {
          rp.isMe = true;
          rp.age = (state.player.age || 22) + 1;
          rp.ovr = calcOvr(state.player);
          return true;
        }
        if (homeSyncedNames.has(rp.name)) return true;
        rp.age = (rp.age || 22) + 1;
        const acadBonus = ownedClub.academyLv >= 6 ? 1 : 0;
        if (rp.age <= 22 && rp.ovr < (rp.pa || rp.ovr)) {
          const gain = Math.min((rp.pa || rp.ovr) - rp.ovr, randInt(1, 3) + acadBonus);
          rp.ovr += gain;
          if (gain > 0) grownCount += 1;
        } else if (rp.age <= 26 && rp.ovr < (rp.pa || rp.ovr) && Math.random() < 0.6) {
          rp.ovr += 1;
          grownCount += 1;
        } else if (rp.age >= 31 && Math.random() < 0.7) {
          rp.ovr = Math.max(52, rp.ovr - (rp.age >= 34 ? 2 : 1));
        }
        const retireLimit = getWorldRetireAge({ name: rp.name, pos: rp.pos || rp.role, pa: rp.pa || rp.ovr, ovr: rp.ovr });
        if (rp.age > retireLimit || (rp.age >= 35 && rp.ovr <= 57)) {
          ocRetiredNames.push(`${rp.name}(${rp.age}岁)`);
          return false;
        }
        return true;
      });
      if (ocRetiredNames.length) {
        if (!Array.isArray(ownedClub.transferLog)) ownedClub.transferLog = [];
        ocRetiredNames.slice(0, 5).forEach((lbl) => {
          ownedClub.transferLog.unshift({ dir: 'out', tag: '挂靴退役', name: lbl.replace(/\(.+$/, ''), ovr: 0, otherClub: '退役名宿堂', fee: 0 });
        });
        if (ownedClub.transferLog.length > 16) ownedClub.transferLog = ownedClub.transferLog.slice(0, 16);
        if (ownedClub.roster.length < 13) {
          ownedClub.roster.push(...generateOwnedClubLocalRoster(ownedClub, 13 - ownedClub.roster.length));
        }
        addLog(state, `👋 【${ownedClub.name}】球员挂靴退役：${ocRetiredNames.slice(0, 4).join('、')}，青训新星已自动补位！`);
      }
      const teamOvr = calcOwnedClubTeamOvr(ownedClub);
      const ocMeta = LEAGUE_META_MAP[ownedClub.leaguePool];
      const ocLeagueLabel = getOwnedClubLeagueLabel(ownedClub);
      const contName = getOwnedClubContinentalName(ownedClub);
      const leagueTarget = ocMeta?.baseStr || [63, 71, 78, 84][ownedClub.leagueIdx || 0];
      const totalTeams = Math.min(20, getOwnedClubDomesticPool(ownedClub, state).length);
      const wins = (playingHomeNow || ownedClub.played >= 10)
        ? ownedClub.wins
        : clamp(Math.round(15 + (teamOvr - leagueTarget) * 1.3 + (Math.random() - 0.5) * 6), 6, 32);
      const isChamp = playingHomeNow
        ? (ownedClub.played >= 10 && ownedClub.estRank === 1)
        : (ownedClub.estRank === 1 || wins >= 25 || (ocMeta?.tierRank === 1 && teamOvr >= leagueTarget + 6 && Math.random() < 0.45));
      const trophyPrize = isChamp ? [4000000, 12000000, 35000000, 85000000][ownedClub.leagueIdx || 0] : 0;
      const sFee = (ownedClub.sponsors || []).reduce((s, sp) => s + (sp.annual || 0), 0);
      if (sFee > 0) ownedClub.clubBudget = (ownedClub.clubBudget || 0) + sFee;
      const totalDiv = calcOwnedClubAnnualDividend(ownedClub) + trophyPrize;
      const myDiv = Math.round(totalDiv * ((ownedClub.myShare ?? 100) / 100));
      const clubKeep = Math.max(0, totalDiv - myDiv);
      ownedClub.lastDividend = myDiv;
      ownedClub.clubBudget = (ownedClub.clubBudget || 0) + clubKeep;
      let promo = '';
      if (!isPlayingForOwnedClub(state, ownedClub)) {
        if (ownedClub.played >= 10 && ocMeta?.down && ownedClub.estRank >= totalTeams - 2) {
          ownedClub.leaguePool = ocMeta.down;
          ownedClub.leagueIdx = getPoolCommercialIdx(ownedClub.leaguePool, teamOvr);
          promo = ` · 📉 跌入【${ocMeta.downName}】`;
          addHighlight(state, '老板降级', `旗下【${ownedClub.name}】保级失败跌入【${ocMeta.downName}】…`);
        } else {
          promo = checkOwnedClubPromotion(state, ownedClub, true);
        }
      }
      const uclNote = isOwnedClubInContinental(ownedClub) ? ` · 🌍获${contName}资格!` : '';
      if (isChamp) {
        ownedClub.trophies.push(`${state.seasonYear} ${ocLeagueLabel}冠军`);
        addHighlight(state, '老板夺冠', `旗下【${ownedClub.name}】勇夺${ocLeagueLabel}冠军，奖金 +${formatMoney(trophyPrize)}！`);
      }
      ownedClub.lastSummary = `${state.seasonYear}季（${ocLeagueLabel}）：第${ownedClub.estRank}名 ${wins}胜（均分${teamOvr}）${isChamp ? ' · 🏆夺冠' : ''}${uclNote}${grownCount ? ` · ${grownCount}名球员涨分` : ''} · 你的分红+${formatMoney(myDiv)}${clubKeep ? `（公账留存+${formatMoney(clubKeep)}）` : ''}${promo}`;
      ownedClub.played = 0;
      ownedClub.wins = 0;
      ownedClub.draws = 0;
      ownedClub.losses = 0;
      ownedClub.pts = 0;
      ownedClub.estRank = 10;
      ownedClub.recentMatches = [];
      passiveIncome += myDiv;
      addLog(state, `🏟️ 旗下俱乐部【${ownedClub.name}】年度结算：${ownedClub.lastSummary}`);
    });
    state.empire.ownedClub = state.empire.ownedClubs[state.empire.activeOwnedClubIdx] || state.empire.ownedClubs[0] || null;
  }
  const allInvMeta = ensureInvestmentMeta(state);
  let invProfit = 0;
  INVESTMENTS.forEach((inv) => {
    const m = allInvMeta[inv.id];
    const amt = Number(state.investments[inv.id] || 0);
    const [lo, hi] = inv.returnRange;
    const bias = m.outlook === 'bull' ? 0.05 : m.outlook === 'bear' ? -0.04 : 0;
    const rate = clamp(lo + Math.random() * (hi - lo) + bias, lo - 0.06, hi + 0.08);
    m.lastRate = Number(rate.toFixed(4));
    m.history.push(m.lastRate);
    if (m.history.length > 6) m.history.shift();
    if (amt > 0) {
      const delta = Math.round(amt * rate);
      m.lastDelta = delta;
      state.investments[inv.id] = Math.max(0, amt + delta);
      invProfit += delta;
    } else {
      m.lastDelta = 0;
    }
    // 真实周期轮动：高热后容易降温回调，低谷后有机会反转走牛！
    const roll = Math.random();
    if (m.outlook === 'bull') m.outlook = roll < 0.42 ? 'normal' : roll < 0.68 ? 'bear' : 'bull';
    else if (m.outlook === 'bear') m.outlook = roll < 0.42 ? 'normal' : roll < 0.72 ? 'bull' : 'bear';
    else m.outlook = roll < 0.28 ? 'bull' : roll < 0.56 ? 'bear' : 'normal';
  });
  // 理财收益自动复利留在持仓内（不再重复发双份现金！），现金仅接收代言/资产/俱乐部年度分红
  state.player.cash = Math.max(0, state.player.cash + passiveIncome);

  // 保存历史记录
  const record = {
    year: state.seasonYear,
    age: state.player.age,
    club: state.club.shortName,
    rank: myRank,
    apps: ss.apps,
    goals: ss.goals,
    assists: ss.assists,
    avgRating,
    ovr: calcOvr(state.player),
    awards,
  };
  state.seasonHistory.unshift(record);

  // 个人家乡青训足校：每年真实毕业妖人输送欧洲，抬高祖国 FIFA 排名与实力！
  const haLv = state.empire?.homeAcademyLv || 0;
  if (haLv > 0 && state.nat) {
    const regGain = Number((haLv * 0.65).toFixed(1));
    state.nat.regPlayers = Number(((state.nat.regPlayers || 2) + regGain).toFixed(1));
    if (Math.random() < Math.min(0.95, 0.25 + haLv * 0.08)) {
      state.nat.investOvrBonus = clamp(Number(((state.nat.investOvrBonus || 0) + 0.5).toFixed(2)), 0, 22);
    }
    syncNationalTeamMetrics(state);
    const rankDrop = Math.max(1, Math.round(haLv * 0.55));
    state.nat.fifaRank = Math.max(1, (state.nat.fifaRank || 60) - rankDrop);
    addLog(state, `🏫 家乡青训足校(Lv.${haLv})本季输出 ${Math.max(1, Math.ceil(haLv / 2))} 名新星登陆欧洲！【${state.nat.name}】注册球员+${regGain}万，FIFA排名升至第 ${state.nat.fifaRank} 位！`);
  }
  // 双骄时代同代宿敌跨季同步模拟（梅罗式追逐！）+ 动态仇敌降温出清
  advanceEraRivalSeason(state, record);
  // 在翻篇前记录本季所效力俱乐部的真实排名与夺冠资格（用于下季欧超杯/西超杯/社区盾/洲际杯/欧战严格准入！）
  const finPrevYear = state.seasonYear;
  const finClubName = state.club.name;
  const finHonors = (state.honors || []).filter((h) => h && h.club === finClubName && (h.seasonYear === finPrevYear || (h.seasonYear === undefined && (h.year === finPrevYear || h.year === finPrevYear + 1))));
  const finWonLeague = myRank === 1 || finHonors.some((h) => /(联赛|西甲|英超|意甲|德甲|法甲|中超|葡超|荷甲).*冠军/.test(h.title || ''));
  const finWonDomCup = finHonors.some((h) => /(国王杯|足总杯|意大利杯|德国杯|法国杯|足协杯|联赛杯|国内杯|葡萄牙杯|荷兰杯|天皇杯)/.test(h.title || '') && /冠军/.test(h.title || ''));
  const finReachedDomCupFinal = finWonDomCup || (state.fixtures || []).some((f) => f && f.played && f.cupGroup === 'domestic' && f.isCupFinal);
  const finWonUcl = finHonors.some((h) => /欧冠.*冠军/.test(h.title || '') && !/青年欧冠/.test(h.title || ''));
  const finWonUel = finHonors.some((h) => /欧联.*冠军/.test(h.title || ''));
  const finWonAcl = finHonors.some((h) => /亚冠.*冠军/.test(h.title || ''));
  const finWonLib = finHonors.some((h) => /解放者杯.*冠军/.test(h.title || ''));
  state.lastSeasonQual = {
    clubName: finClubName,
    seasonYear: finPrevYear,
    leagueRank: myRank > 0 ? myRank : null,
    wonLeague: finWonLeague,
    wonDomesticCup: finWonDomCup,
    reachedDomCupFinal: finReachedDomCupFinal,
    wonUcl: finWonUcl,
    wonUel: finWonUel,
    wonAcl: finWonAcl,
    wonLib: finWonLib,
    wonContinental: finWonUcl || finWonAcl || finWonLib,
  };

  decayRivalriesSeason(state);
  // 进入新赛季：年龄 +1、合同 -1、位置熟练度 +2、衰老曲线判定
  state.seasonYear += 1;
  state.seasonIndex += 1;
  // 每赛季推进子女年龄并演化动态潜力（开窍逆袭 / 伤仲永滑坡 / 富二代躺平转行！）
  evolveChildrenTalentSeason(state);
  // 婚姻纪念周年、模范好丈夫洗白、忽视女友略降好感、自然生子与出轨暗雷结算（仅开启「私生活」秘密开关时触发弹窗！）
  ensureFamilyState(state);
  settleHomeLifeSeason(state, passiveIncome);
  if (state.marriage) {
    state.marriage.years = (state.marriage.years || 0) + 1;
    const sp = getSpouse(state);
    if ((state.scandalLevel || 0) < 35 && state.partners.filter((x) => x.status === '秘密情人').length === 0) {
      state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - 10);
      state.personality.discipline = clamp(state.personality.discipline + 2, 10, 100);
      if (sp) state.marriage.suspicion = Math.max(0, (state.marriage.suspicion || 0) - 10);
      addLog(state, `💍 结婚 ${state.marriage.years} 周年纪念！模范好丈夫形象赢得全网盛赞，商业价值 +8%！`);
    }
    const secretGfs = state.partners.filter((x) => x.status === '秘密情人' || (x.status !== '正室妻子' && x.id !== sp?.id));
    if (sp && secretGfs.length > 0 && state.nightlifeUnlocked && !state.pendingDrama) {
      const temperObj = PARTNER_TEMPERS.find((t) => t.id === sp.temperId) || PARTNER_TEMPERS[0];
      const relief = calcWifeFundRelief(secretGfs);
      const gain = Math.round(secretGfs.length * 8 * temperObj.suspMult * relief.mult);
      state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + gain, 0, 100);
      if (relief.mult < 1) {
        addLog(state, `💰 妻子看在其他女友往家庭基金补贴家用（累计 ${formatMoney(relief.allTimeTotal)}）的份上没那么反感（怀疑度增幅 -${relief.pctOff}%，本季仅 +${gain}%）！`);
      }
      if (state.marriage.suspicion >= 72 && Math.random() < relief.ultimatumChance) {
        triggerWifeUltimatum(state, sp, pick(secretGfs));
      }
    } else if (sp && !isPartnerPregnant(state, sp) && sp.affinity >= 85 && (state.children || []).length < 6 && state.nightlifeUnlocked && !state.pendingDrama && Math.random() < 0.18) {
      queueBabyDrama(state, sp, true);
    }
    state.partners.forEach((pt) => { pt.seasonFundContributed = 0; });
  }
  checkDuePregnancies(state);
  state.partners.forEach((pt) => {
    if (pt.status !== '正室妻子') pt.affinity = clamp((pt.affinity || 60) - 2, 15, 100);
  });
  if (state.nightlifeUnlocked && !state.pendingDrama && (state.exPartners || []).length > 0 && Math.random() < 0.18) {
    const ex = pick(state.exPartners);
    state.pendingDrama = {
      type: 'ex_reunion',
      title: '💬 前任深夜联系：“好久不见，还能再聊聊吗？”',
      desc: `你的${ex.isExSpouse ? '前妻' : '前女友'}【${ex.name}】突然发来长消息，狗仔似乎也盯上了你们的动态！`,
      exName: ex.name,
      isExSpouse: Boolean(ex.isExSpouse),
      choices: [
        { id: 'reconcile', label: '再续前缘，重新加回关系网', sub: '复合成功（若已婚将触发怀疑度 +28！）', cost: 0 },
        { id: 'pay_hush', label: '转 30万 体面寒暄并彻底划清界限', sub: '零隐患，口碑稳定，花边 -8', cost: 300000 },
        { id: 'ignore_ex', label: '已读不回冷处理', sub: '省钱，但对方可能上网吐槽（花边 +10）', cost: 0 },
      ],
    };
  }
  state.club.seasonsAtClub = (state.club.seasonsAtClub || 1) + 1;
  refreshCaptainAndLegendStatus(state);
  state.player.age += 1;
  state.club.contractYears = Math.max(0, state.club.contractYears - 1);
  if (state.club.contractYears === 0) state.club.contractYears = 1;

  if (state.player.trainingPos) {
    state.player.posFamiliarity[state.player.trainingPos] = clamp((state.player.posFamiliarity[state.player.trainingPos] || 0) + 4, 0, 100);
  }
  state.player.posFamiliarity[state.player.position] = clamp((state.player.posFamiliarity[state.player.position] || 50) + 3, 0, 100);

  // 32岁后身体与速度自然微降（高自律可减缓！门将巅峰更长，35岁前下地反应不滑坡！）
  let agingMsg = '身体正处于上升黄金期！';
  if (state.player.position === 'GK') {
    if (state.player.age >= 35) {
      const discSave = (state.personality.discipline || 50) >= 75 ? 0.45 : 0.72;
      if (Math.random() < discSave) {
        state.player.stats.gkReflexes = clamp((state.player.stats.gkReflexes || 60) - 1, 35, 99);
        state.player.stats.gkDiving = clamp((state.player.stats.gkDiving || 60) - 1, 35, 99);
        agingMsg = '35岁后下地反应略有下滑，但门线站位与摘球手型愈发老辣。';
      } else {
        agingMsg = '门将巅峰长青！凭自律守住了巅峰反应与扑救水准！';
      }
      state.player.stats.gkPositioning = clamp((state.player.stats.gkPositioning || 60) + 1, 35, 99);
    } else if (state.player.age >= 32) {
      agingMsg = '门将黄金年龄正当时！经验涨进，站位与手型稳如磐石！';
      state.player.stats.gkPositioning = clamp((state.player.stats.gkPositioning || 60) + 1, 35, 99);
    }
  } else if (state.player.age >= 32) {
    const discSave = (state.personality.discipline || 50) >= 75 ? 0.45 : 0.78;
    const drop = Math.random() < discSave ? -1 : 0;
    if (drop < 0) {
      ['acceleration', 'topSpeed', 'stamina'].forEach((k) => {
        state.player.stats[k] = clamp(state.player.stats[k] - 1, 35, 99);
      });
      agingMsg = '岁月悄然来袭，双速与体能出现轻微下滑，但经验与精神更臻化境。';
    } else {
      agingMsg = '凭借惊人自律，你逆生长保持住了巅峰身体状态！';
    }
    state.player.stats.composure = clamp(state.player.stats.composure + 1, 35, 99);
    state.player.stats.decisions = clamp(state.player.stats.decisions + 1, 35, 99);
  }

  // 统计你在当前联赛所在国家的累计效力赛季数（用于归化切换国家队！）
  const curCountry = getClubCountryName(state.club);
  if (!state.leagueSeasonsByCountry) state.leagueSeasonsByCountry = {};
  state.leagueSeasonsByCountry[curCountry] = (state.leagueSeasonsByCountry[curCountry] || 0) + 1;

  // 新赛季重置：确保 clubTransfers 已初始化
  state.clubTransfers = state.clubTransfers || [];
  // 重置新赛季日期与统计，并清除上一季队友的「新援 / 青训 / 归队」临时标签！
  [...(state.club.squad || []), ...(state.club.bench || [])].forEach((p) => {
    if (!p || p.isMe) return;
    p.isNewSigning = false;
    p.isYouthPromo = false;
    p.isLoanReturn = false;
  });
  state.seasonStats = { apps: 0, goals: 0, assists: 0, mvps: 0, ratingSum: 0, yellow: 0, red: 0, cleanSheets: 0 };
  const nextSched = getLeagueScheduleMeta(state.club);
  state.date = nextSched.isCalendarYear ? `${state.seasonYear}-02-20` : `${state.seasonYear}-08-01`;
  state.selectedMonth = nextSched.isCalendarYear ? 2 : 8;
  // 跨赛季跳过了休赛期（6-7月 / 12-2月），必须再检查一次孕期分娩，杜绝预产期在休赛期的宝宝凭空消失！
  checkDuePregnancies(state);
  state.natCampaign = null;
  state.leagueTitleClinched = false;
  state.youthNatCampaign = null;
  state.olympicCampaign = null;
  state.euroCampaign = null;
  state.cwcCampaign = null;
  if ((state.seasonYear + 1) % 4 === 0 && state.nat) {
    const olyHost = getOlympicHostCity(state.seasonYear + 1);
    if (state.player.age >= 18 && state.player.age <= 23) {
      addLog(state, `🏅 新赛季迎来 ${state.seasonYear + 1}【${olyHost}奥运男足】！适龄国奥大名单已自动排入今夏赛程！`);
    } else if (state.player.age >= 24 && (calcOvr(state.player) >= 78 || (state.player.fame || 0) >= 75)) {
      addLog(state, `🏅 ${state.seasonYear + 1}【${olyHost}奥运男足】将启！你已符合 3 名超龄球员特邀标准，可前往「国家队」页申请带队出征！`);
    }
  }

  let executedTransfer = null;
  if (state.pendingTransfer && state.pendingTransfer.effectiveDate <= state.date) {
    executedTransfer = executePendingTransfer(state);
  }

  // 检查青训梯队晋升阶梯（U15 → U17 → U19 → 二队/B队 → 一线队），超龄未达标将被淘汰离队！
  let ladderMsg = '';
  const curLadder = SQUAD_LADDER.find((l) => l.id === state.club.squadLevel) || SQUAD_LADDER[4];
  const curOvr = calcOvr(state.player);
  if (curLadder.nextId) {
    const nextLadder = SQUAD_LADDER.find((l) => l.id === curLadder.nextId);
    const mustPromoteNow = state.player.age > curLadder.maxAge;
    if (curOvr >= nextLadder.minOvr) {
      const baseName = state.club.baseName || state.club.name.replace(/(U15|U17|U19|二队\/B队|B队)$/, '');
      state.club.baseName = baseName;
      state.club.squadLevel = nextLadder.id;
      state.club.name = nextLadder.id === '一线队' ? baseName : nextLadder.id === '二队/B队' ? `${baseName}B队` : `${baseName}${nextLadder.id}`;
      state.club.strength = clamp(state.club.strength + 6, 48, 90);
      state.club.wage = Math.round(state.club.wage * 1.9);
      if (nextLadder.id === '一线队') {
        const isElite = /巴塞|皇家马德里|皇马|曼城|拜仁|巴黎|利物浦|阿森纳|国米/.test(baseName);
        state.club.tier = isElite ? 4 : 3;
      } else if (nextLadder.id === '二队/B队') {
        state.club.tier = 2;
      }
      const rebuilt = buildSquad(state.club.name, state.club.strength, state.club.formation, state.player.position, state.player.name, curOvr);
      state.club.squad = rebuilt.squad;
      state.club.bench = rebuilt.bench;
      state.club.roleStatus = rebuilt.roleStatus;
      ladderMsg = `🎉 恭喜晋升【${state.club.name}】！（评分达标 ${curOvr} ≥ ${nextLadder.minOvr}，周薪大幅上涨）`;
      addHighlight(state, '梯队晋升', `凭借实力从 ${curLadder.label} 晋升至【${state.club.name}】！`);
    } else if (mustPromoteNow) {
      // 超龄且实力不足：无情离队降级！
      const fallbackTier = CLUB_TIERS[Math.max(0, state.club.tier - 1)];
      const fallbackClub = pick(fallbackTier.clubs);
      state.club.baseName = fallbackClub.name;
      state.club.squadLevel = '二队/B队';
      state.club.name = fallbackClub.name;
      state.club.shortName = fallbackClub.short;
      state.club.league = fallbackTier.league;
      state.club.tier = fallbackTier.tier;
      state.club.strength = fallbackClub.strength;
      state.club.wage = Math.max(800, Math.round(fallbackClub.wage * 0.7));
      state.club.isCaptain = false;
      const rebuilt = buildSquad(state.club.name, state.club.strength, state.club.formation, state.player.position, state.player.name, curOvr);
      state.club.squad = rebuilt.squad;
      state.club.bench = rebuilt.bench;
      state.club.roleStatus = rebuilt.roleStatus;
      ladderMsg = `⚠️ 遗憾离队！年满 ${state.player.age} 岁但总评 ${curOvr} 未达 ${nextLadder.label} 门槛（需 ${nextLadder.minOvr}），未能续留被迫转投【${fallbackClub.name}】！`;
      addHighlight(state, '遗憾离队', `未能晋升${nextLadder.label}，离开母队转投${fallbackClub.name}重新出发。`);
    } else {
      ladderMsg = `当前处于【${curLadder.label}】，下阶目标【${nextLadder.label}】需 OVR ≥ ${nextLadder.minOvr}（当前 ${curOvr}）。`;
    }
  }

  // 真实多级联赛升降级判定（支持 2/3/4/5/6 级连续升降；B队/预备队受真实足坛铁律限制不可升入母队顶级联赛！）
  // 若主角已回归自家私人俱乐部踢球，则以实际比赛排名统一同步 state.club 与 state.empire.ownedClub，绝不再分叉！
  let promoRelMsg = '';
  const curLeagueInfo = getRealLeagueInfo(state.club, state.nat, state.worldLeaguePools);
  const pyr = LEAGUE_PYRAMID[curLeagueInfo.pool];
  const playingOwnClubObj = (state.empire?.ownedClubs || (state.empire?.ownedClub ? [state.empire.ownedClub] : [])).filter(Boolean).find((oc) => isPlayingForOwnedClub(state, oc)) || null;
  const isPlayingOwnClub = Boolean(playingOwnClubObj);
  if (state.club.squadLevel === '二队/B队' && !executedTransfer && state.standings?.length >= 8 && myRank <= 3 && curLeagueInfo.isReserveLeague) {
    promoRelMsg = `🏅 本季随【${state.club.name}】夺得【${curLeagueInfo.league}】第 ${myRank} 名（按真实足坛规则，预备队/B队不可升入母队所在顶级联赛，争取个人升入一线队！）`;
    addLog(state, promoRelMsg);
  } else if (pyr && state.club.squadLevel === '一线队' && !executedTransfer && state.standings?.length >= 8) {
    const sortedStandings = [...state.standings].sort((a, b) => (b.pts || 0) - (a.pts || 0) || ((b.gf || 0) - (b.ga || 0)) - ((a.gf || 0) - (a.ga || 0)) || (b.gf || 0) - (a.gf || 0));
    const totalTeams = sortedStandings.length;
    const { promotedTeams, relegatedTeams, upFromDown, downFromUp } = applyAiLeaguePromoRelegation(state, curLeagueInfo.pool, sortedStandings, pyr);
    if (pyr.down && myRank >= totalTeams - 2) {
      const downMeta = LEAGUE_PYRAMID[pyr.down];
      state.club.leaguePoolOverride = pyr.down;
      state.club.league = pyr.downName;
      state.club.tier = downMeta?.tier || 1;
      if (isPlayingOwnClub && playingOwnClubObj) {
        playingOwnClubObj.leaguePool = pyr.down;
        playingOwnClubObj.leagueIdx = getPoolCommercialIdx(pyr.down, calcOwnedClubTeamOvr(playingOwnClubObj));
      }
      state.club.wage = Math.max(3000, Math.round((state.club.wage || 20000) * 0.8));
      state.club.releaseClause = isPlayingOwnClub ? 0 : Math.max(1000000, Math.round((state.club.releaseClause || 10000000) * 0.65));
      promoRelMsg = `💔 惨遭降级！本季第 ${myRank}/${totalTeams} 名跌入降级区，下季随【${state.club.name}】降入【${pyr.downName}】（降级条款周薪 -20%、违约金 -35%）！`;
      addHighlight(state, '惨遭降级', `随【${state.club.name}】排第 ${myRank} 名跌入【${pyr.downName}】，转会市场巨星风云再起！`);
      addLog(state, promoRelMsg);
    } else if (pyr.up && myRank <= 3) {
      const upMeta = LEAGUE_PYRAMID[pyr.up];
      state.club.leaguePoolOverride = pyr.up;
      state.club.league = pyr.upName;
      state.club.tier = upMeta?.tier || 2;
      if (isPlayingOwnClub && playingOwnClubObj) {
        playingOwnClubObj.leaguePool = pyr.up;
        playingOwnClubObj.leagueIdx = getPoolCommercialIdx(pyr.up, calcOwnedClubTeamOvr(playingOwnClubObj));
      }
      state.club.wage = Math.round((state.club.wage || 15000) * 1.25);
      grantAward(`🚀 ${pyr.name}升级成功（升入${pyr.upName}）`, true);
      promoRelMsg = `🚀 冲顶成功！本季高居第 ${myRank} 名，下季率【${state.club.name}】强势升入【${pyr.upName}】（升级奖金周薪 +25%）！`;
      addLog(state, promoRelMsg);
    } else {
      if (isPlayingOwnClub && playingOwnClubObj && curLeagueInfo.pool && LEAGUE_PYRAMID[curLeagueInfo.pool]) {
        // 严格只更新主角正在效力的那一家控股俱乐部（修复误把巴萨西甲写入当前选中英格兰威林联的严重串台 bug！）
        playingOwnClubObj.leaguePool = curLeagueInfo.pool;
        state.club.leaguePoolOverride = curLeagueInfo.pool;
      }
      const notes = [];
      if (pyr.up && promotedTeams.length) notes.push(`📈 升级球队：${promotedTeams.join('、')} → 【${pyr.upName}】`);
      if (pyr.down && relegatedTeams.length) notes.push(`📉 降级球队：${relegatedTeams.join('、')} → 【${pyr.downName}】`);
      if (pyr.down && upFromDown.length) notes.push(`🆕 升入本联赛：${upFromDown.join('、')}`);
      if (pyr.up && downFromUp.length) notes.push(`⬇️ 降入本联赛：${downFromUp.join('、')}`);
      promoRelMsg = notes.join(' ｜ ');
      if (promoRelMsg) addLog(state, promoRelMsg);
    }
  }

  // 在晋升/离队/升降级完全确定后，生成与之 100% 匹配的联赛积分榜与新赛季赛程（严格按该队上季真实资格排超级杯/欧超杯/洲际杯/欧战！）
  const nextClubQual = executedTransfer ? null : computeClubCupQualification(state, state.club.name);
  const { standings, fixtures } = generateSeasonLeagueAndFixtures(state.club, state.seasonYear, state.player.age, state.nat, isPlayingOwnClub ? playingOwnClubObj : null, nextClubQual, state.worldLeaguePools);
  state.standings = standings;
  state.fixtures = fixtures;
  maybeGenerateTransferOffers(state, true);
  let returnedLoans = [];
  if (isSeniorSquad(state)) {
    evolveClubSquad(state);
    if (!executedTransfer) returnedLoans = resolveReturningLoans(state);
    promoteAcademyProspects(state);
    runClubWindowTransfers(state, '夏窗');
  }
  refreshSquadRole(state);
  // 赛季末所有演化、提拔与窗口转会全部完成后，再次把现效力自家俱乐部阵容/能力/年龄全量镜像回私队！
  if (allOwnedClubs.length) {
    allOwnedClubs.forEach((ownedClub) => {
      if (isPlayingForOwnedClub(state, ownedClub)) {
        syncOwnedHomeClubRoster(state, ownedClub);
        syncOwnedHomeClubRecords(state, ownedClub);
      }
    });
  }

  const summary = {
    ...record,
    passiveIncome,
    invProfit,
    agingMsg,
    returnedLoans,
    promoRelMsg,
    ladderMsg: executedTransfer ? `🎉 已按预签协议正式加盟【${executedTransfer.clubName}】，开启新赛季！` : ladderMsg,
    executedTransfer,
    awardsCeremony,
    newAge: state.player.age,
    forceRetire: state.player.age >= 40,
  };
  state.pendingSeasonSummary = summary;
  // 每过 1~2 年自动给予 1 个技能点 + 触发 3选1「领悟新技能/升阶已有技能」突破！
  state.player.skillPts += 1;
  state.pendingSkillDraft = !summary.forceRetire ? buildSeasonSkillDraft(state) : null;
  return summary;
}

// ==================== 婚姻、多女友、出轨修罗场、离婚分割与星二代家族系统 ====================
function createPartnerObj(name, role, perk, affinity = null, status = '绯闻', seasonYear = 2026) {
  const temper = pick(PARTNER_TEMPERS);
  return {
    id: `pt_${Date.now()}_${randInt(10, 9999)}`,
    name,
    role: role || pick(PARTNER_ROLES),
    perk: perk || '士气加成',
    affinity: affinity ?? randInt(58, 84),
    status,
    temperId: temper.id,
    temperLabel: temper.label,
    dateCount: 0,
    giftSpent: 0,
    knownSince: seasonYear,
  };
}

export function ensureFamilyState(state) {
  if (!state) return;
  if (!Array.isArray(state.partners)) state.partners = [];
  if (!Array.isArray(state.children)) state.children = [];
  if (!Array.isArray(state.exPartners)) state.exPartners = [];
  if (state.marriage === undefined) state.marriage = null;
  if (!state.wagStatus || typeof state.wagStatus !== 'object') state.wagStatus = {};
  state.partners.forEach((pt) => {
    if (!pt.temperId) {
      const t = pick(PARTNER_TEMPERS);
      pt.temperId = t.id;
      pt.temperLabel = t.label;
    }
    if (pt.dateCount === undefined) pt.dateCount = 0;
    if (pt.giftSpent === undefined) pt.giftSpent = 0;
    if (!pt.knownSince) pt.knownSince = state.seasonYear || 2026;
  });
  // 确保法律配偶唯一性
  if (state.marriage) {
    const sp = state.partners.find((p) => p.id === state.marriage.spouseId || p.name === state.marriage.spouseName);
    if (sp) {
      sp.status = '正室妻子';
      state.marriage.spouseId = sp.id;
      state.partners.forEach((p) => { if (p.id !== sp.id && p.status === '正室妻子') p.status = '正牌女友'; });
    } else {
      state.marriage = null;
    }
  } else {
    state.partners.forEach((p) => { if (p.status === '正室妻子') p.status = '正牌女友'; });
  }
  ensureHomeLifeState(state);
}

// ==================== 家庭生活、家庭基金与伴侣职业双向财务系统 ====================
function recordFundLedger(hl, entry) {
  if (!hl) return;
  if (!Array.isArray(hl.fundLedger)) hl.fundLedger = [];
  hl.fundLedger.unshift({
    date: entry.date || '',
    dir: entry.dir || 'in',
    tag: entry.tag || '家庭账目',
    amount: Math.max(0, Math.round(entry.amount || 0)),
    note: entry.note || '',
  });
  if (hl.fundLedger.length > 24) hl.fundLedger = hl.fundLedger.slice(0, 24);
}

function addFamilyLog(hl, text, dateStr = '') {
  if (!hl) return;
  if (!Array.isArray(hl.familyLog)) hl.familyLog = [];
  hl.familyLog.unshift({ date: dateStr, text });
  if (hl.familyLog.length > 20) hl.familyLog = hl.familyLog.slice(0, 20);
}

function calcPartnerCareerIncome(careerObj, lv = 1) {
  if (!careerObj || careerObj.id === 'homemaker') return 0;
  return Math.round(careerObj.annualIncome * (1 + (Math.max(1, lv) - 1) * 0.45));
}

export function ensurePartnerCareer(pt) {
  if (!pt) return null;
  // 旧存档顶流太太团职业升级迁移（确保乔治雅/维多利亚斯/旺达琳/安东妮雅等对齐现实千万级收入！）
  const celebWag = STAR_WAGS_POOL.find((w) => w.name === pt.name);
  if (celebWag && celebWag.careerId && !pt._careerV2Migrated) {
    pt.careerId = celebWag.careerId;
    pt.careerLv = Math.max(pt.careerLv || 1, celebWag.careerLv || 1);
    pt.prevCareerId = celebWag.careerId;
    pt._careerV2Migrated = true;
  } else if (!pt.careerId || !PARTNER_CAREERS.some((c) => c.id === pt.careerId)) {
    const matched = PARTNER_CAREERS.find((c) => c.id !== 'homemaker' && c.matchRe.test(pt.role || ''));
    const chosen = matched || PARTNER_CAREERS.filter((c) => c.id !== 'homemaker')[Math.abs(String(pt.name || '').charCodeAt(0) || 0) % (PARTNER_CAREERS.length - 1)];
    pt.careerId = chosen.id;
    pt.careerLv = 1;
    pt.prevCareerId = chosen.id;
  }
  const career = PARTNER_CAREERS.find((c) => c.id === pt.careerId) || PARTNER_CAREERS[0];
  pt.careerLv = clamp(pt.careerLv || 1, 1, career.maxLv || 5);
  pt.careerName = career.name;
  pt.careerIcon = career.icon;
  pt.annualIncome = calcPartnerCareerIncome(career, pt.careerLv);
  pt.annualFundShare = pt.careerId === 'homemaker' ? 0 : pt.status === '正室妻子' ? 0.6 : pt.status === '正牌女友' ? 0.2 : pt.status === '秘密情人' ? 0.15 : 0;
  return career;
}

function buildInitialFamilyMembers(state) {
  const famId = state?.player?.familyId || 'middle';
  const surname = (state?.player?.name || '李').slice(0, 1);
  const pAge = state?.player?.age || 15;
  const fAge = pAge + randInt(24, 30);
  const mAge = pAge + randInt(22, 27);
  const presets = {
    tycoon: [
      { roleLabel: '父亲', name: `${surname}振华`, age: fAge, job: '集团董事长', annualIncome: 380000, bond: 78, health: 86 },
      { roleLabel: '母亲', name: '周婉宁', age: mAge, job: '家族基金会理事', annualIncome: 120000, bond: 82, health: 88 },
      { roleLabel: '妹妹', name: `${surname}可欣`, age: Math.max(10, pAge - 3), job: '留学生', annualIncome: 0, bond: 80, health: 96 },
    ],
    dynasty: [
      { roleLabel: '父亲', name: `${surname}国栋`, age: fAge, job: '退役国脚/青训总监', annualIncome: 140000, bond: 84, health: 86 },
      { roleLabel: '母亲', name: '林静娴', age: mAge, job: '高校体育教师', annualIncome: 75000, bond: 86, health: 90 },
    ],
    middle: [
      { roleLabel: '父亲', name: `${surname}建国`, age: fAge, job: '企业项目经理', annualIncome: 55000, bond: 82, health: 86 },
      { roleLabel: '母亲', name: '王秀芳', age: mAge, job: '中学语文教师', annualIncome: 45000, bond: 86, health: 88 },
      { roleLabel: '姐姐', name: `${surname}雨桐`, age: pAge + 4, job: '设计师', annualIncome: 25000, bond: 80, health: 94 },
    ],
    working: [
      { roleLabel: '父亲', name: `${surname}德明`, age: fAge, job: '技术骨干/电工', annualIncome: 28000, bond: 86, health: 82 },
      { roleLabel: '母亲', name: '陈桂兰', age: mAge, job: '超市店长', annualIncome: 22000, bond: 88, health: 84 },
    ],
    humble: [
      { roleLabel: '父亲', name: `${surname}志强`, age: fAge, job: '货运司机', annualIncome: 15000, bond: 88, health: 80 },
      { roleLabel: '母亲', name: '赵慧珍', age: mAge, job: '社区餐饮店主', annualIncome: 15000, bond: 90, health: 82 },
      { roleLabel: '弟弟', name: `${surname}小虎`, age: Math.max(8, pAge - 4), job: '体校少年', annualIncome: 0, bond: 86, health: 96 },
    ],
    single_parent: [
      { roleLabel: '母亲', name: '张梅芳', age: mAge, job: '个体裁缝店主', annualIncome: 18000, bond: 95, health: 82 },
    ],
  };
  const chosen = presets[famId] || presets.middle;
  return chosen.map((m, idx) => ({ id: `fam_mem_${idx + 1}`, ...m }));
}

export function ensureHomeLifeState(state) {
  if (!state) return null;
  if (!state.homeLife || typeof state.homeLife !== 'object') {
    const startFund = state.player?.familyId === 'tycoon' ? 120000 : state.player?.familyId === 'dynasty' ? 50000 : state.player?.familyId === 'middle' ? 20000 : 5000;
    state.homeLife = {
      happiness: 74,
      fund: startFund,
      fundAutoRate: 0.15,
      fundLedger: startFund > 0 ? [{ date: state.date || '2026-08-01', dir: 'in', tag: '家庭启动金', amount: startFund, note: '家人攒下的家庭备用金' }] : [],
      members: buildInitialFamilyMembers(state),
      pet: null,
      pets: [],
      homeAssetId: null,
      familyLog: [{ date: state.date || '2026-08-01', text: '🏡 建起专属家庭档案，家人永远是你球场背后的港湾。' }],
      lastMatchInviteYear: 0,
      lastPetPlayDate: '',
    };
  }
  const hl = state.homeLife;
  if (!Array.isArray(hl.members) || !hl.members.length) hl.members = buildInitialFamilyMembers(state);
  if (!Array.isArray(hl.fundLedger)) hl.fundLedger = [];
  if (!Array.isArray(hl.familyLog)) hl.familyLog = [];
  if (typeof hl.fund !== 'number' || !Number.isFinite(hl.fund)) hl.fund = 0;
  if (typeof hl.happiness !== 'number' || !Number.isFinite(hl.happiness)) hl.happiness = 72;
  if (typeof hl.fundAutoRate !== 'number') hl.fundAutoRate = 0.15;
  // 旧存档单宠物无损迁移至多宠物列表 hl.pets（上限 6 只）
  if (!Array.isArray(hl.pets)) hl.pets = [];
  if (hl.pet && typeof hl.pet === 'object' && !hl.pets.some((x) => x && (x.uid && hl.pet.uid ? x.uid === hl.pet.uid : x.name === hl.pet.name))) {
    hl.pets.push({ ...hl.pet, uid: hl.pet.uid || `pet_mig_${hl.pet.id || '0'}` });
  }
  hl.pets = hl.pets.filter(Boolean).map((x, idx) => ({ ...x, uid: x.uid || `pet_${idx}_${x.id || 'p'}` }));
  hl.pet = hl.pets[0] || null;
  (state.partners || []).forEach((pt) => ensurePartnerCareer(pt));
  return hl;
}

export function calcWifeFundRelief(otherPartners = []) {
  const list = Array.isArray(otherPartners) ? otherPartners : [];
  const seasonTotal = list.reduce((s, p) => s + (p?.seasonFundContributed || 0), 0);
  const allTimeTotal = list.reduce((s, p) => s + (p?.totalFundContributed || 0), 0);
  let mult = 1.0;
  if (seasonTotal >= 1000000 || allTimeTotal >= 3000000) mult = 0.25;
  else if (seasonTotal >= 400000 || allTimeTotal >= 1000000) mult = 0.45;
  else if (seasonTotal >= 150000 || allTimeTotal >= 400000) mult = 0.65;
  else if (seasonTotal > 0 || allTimeTotal > 0) mult = 0.82;
  const ultimatumChance = mult <= 0.45 ? 0.22 : mult <= 0.65 ? 0.38 : 0.55;
  return { seasonTotal, allTimeTotal, mult, pctOff: Math.round((1 - mult) * 100), ultimatumChance };
}

export function getFamilyCashflowPreview(state) {
  const hl = ensureHomeLifeState(state);
  const membersIn = (hl.members || []).reduce((s, m) => s + ((m.age || 0) < 65 ? (m.annualIncome || 0) : 0), 0);
  const sp = state.marriage ? (state.partners || []).find((p) => p.id === state.marriage.spouseId) : null;
  let spouseIn = 0;
  let gfIn = 0;
  let secretIn = 0;
  let yieldBonus = 0;
  (state.partners || []).forEach((pt) => {
    const career = ensurePartnerCareer(pt);
    if (!career) return;
    if (sp && pt.id === sp.id) {
      spouseIn += Math.round((pt.annualIncome || 0) * 0.6);
      yieldBonus = Math.max(yieldBonus, career.fundYieldBonus || 0);
    } else if (pt.status === '正牌女友' && (pt.affinity || 0) >= 65) {
      gfIn += Math.round((pt.annualIncome || 0) * 0.2);
      yieldBonus = Math.max(yieldBonus, career.fundYieldBonus || 0);
    } else if (pt.status === '秘密情人' && (pt.affinity || 0) >= 70) {
      secretIn += Math.round((pt.annualIncome || 0) * 0.15);
    }
  });
  const estPlayerWageYear = Math.round((state.club?.wage || 0) * 52 * (hl.fundAutoRate || 0));
  const yieldRate = Number((0.04 + yieldBonus).toFixed(2));
  const interestEst = Math.round((hl.fund || 0) * yieldRate);
  const petCost = (hl.pets || []).reduce((sum, pItem) => sum + (FAMILY_PETS.find((x) => x.id === pItem.id)?.yearlyCost || 8000), 0);
  const totalIn = estPlayerWageYear + membersIn + spouseIn + gfIn + secretIn + interestEst;
  return { estPlayerWageYear, membersIn, spouseIn, gfIn, secretIn, yieldRate, interestEst, petCost, totalIn, netEst: totalIn - petCost };
}

function settleHomeLifeSeason(state, passiveIncome = 0) {
  const hl = ensureHomeLifeState(state);
  const flow = getFamilyCashflowPreview(state);
  // 1) 个人年度工资/奖金按设定比例自动划转家庭基金
  const autoBase = Math.max(0, Math.round(((state.club?.wage || 0) * 52) + (passiveIncome > 0 ? passiveIncome * 0.1 : 0)));
  const autoTake = Math.min(state.player.cash, Math.round(autoBase * (hl.fundAutoRate || 0)));
  if (autoTake > 0) {
    state.player.cash -= autoTake;
    hl.fund += autoTake;
    recordFundLedger(hl, { date: state.date, dir: 'in', tag: '个人工资划转', amount: autoTake, note: `按 ${Math.round(hl.fundAutoRate * 100)}% 自动存入家庭基金` });
  }
  // 2) 原生家人工作供款 + 年龄推进
  let memSum = 0;
  hl.members.forEach((m) => {
    m.age = (m.age || 40) + 1;
    if (m.age < 65 && (m.annualIncome || 0) > 0) memSum += m.annualIncome;
    if (m.age >= 60) m.health = clamp((m.health || 80) - randInt(2, 5), 35, 100);
  });
  if (memSum > 0) {
    hl.fund += memSum;
    recordFundLedger(hl, { date: state.date, dir: 'in', tag: '父母家人供款', amount: memSum, note: '家人年度薪资贴补家用' });
  }
  // 3) 配偶/正牌女友/高好感秘密情人职业年薪汇入家庭基金（秘密情人匿名入账，保护家庭页隐私！）
  const spForContrib = state.marriage ? (state.partners || []).find((p) => p.id === state.marriage.spouseId) : null;
  (state.partners || []).forEach((pt) => {
    const career = ensurePartnerCareer(pt);
    if (!career || career.id === 'homemaker' || (pt.annualIncome || 0) <= 0) return;
    let amt = 0;
    if (spForContrib && pt.id === spForContrib.id) amt = Math.round(pt.annualIncome * 0.6);
    else if (pt.status === '正牌女友' && (pt.affinity || 0) >= 65) amt = Math.round(pt.annualIncome * 0.2);
    else if (pt.status === '秘密情人' && (pt.affinity || 0) >= 70) amt = Math.round(pt.annualIncome * 0.15);
    if (amt > 0) {
      pt.seasonFundContributed = (pt.seasonFundContributed || 0) + amt;
      pt.totalFundContributed = (pt.totalFundContributed || 0) + amt;
    }
  });
  if (flow.spouseIn > 0) {
    hl.fund += flow.spouseIn;
    recordFundLedger(hl, { date: state.date, dir: 'in', tag: '妻子职业收入', amount: flow.spouseIn, note: '妻子将 60% 年薪投入家庭基金' });
  }
  if (flow.gfIn > 0) {
    hl.fund += flow.gfIn;
    recordFundLedger(hl, { date: state.date, dir: 'in', tag: '女友职业资助', amount: flow.gfIn, note: '正牌女友支持 20% 年薪进家庭基金' });
  }
  if (flow.secretIn > 0) {
    hl.fund += flow.secretIn;
    recordFundLedger(hl, { date: state.date, dir: 'in', tag: '外部匿名资助', amount: flow.secretIn, note: '外部好友自愿补贴家用' });
  }
  // 4) 家庭基金稳健理财收益
  const interest = Math.round(hl.fund * flow.yieldRate);
  if (interest > 0) {
    hl.fund += interest;
    recordFundLedger(hl, { date: state.date, dir: 'in', tag: '基金稳健收益', amount: interest, note: `年化 ${Math.round(flow.yieldRate * 100)}%` });
  }
  // 5) 宠物年度开销与幸福度结算
  if (flow.petCost > 0) {
    const pay = Math.min(hl.fund, flow.petCost);
    hl.fund -= pay;
    const petCnt = (hl.pets || []).length;
    recordFundLedger(hl, { date: state.date, dir: 'out', tag: '宠物养护', amount: pay, note: petCnt > 1 ? `共 ${petCnt} 只毛孩子年度口粮与体检` : `${hl.pets?.[0]?.name || '萌宠'} 年度口粮与体检` });
  }
  // 6) 全职太太 / 宠物温暖加成
  const sp = state.marriage ? (state.partners || []).find((p) => p.id === state.marriage.spouseId) : null;
  if (sp && sp.careerId === 'homemaker') hl.happiness = clamp(hl.happiness + 4, 10, 100);
  if ((hl.pets || []).length > 0) hl.happiness = clamp(hl.happiness + Math.min(6, hl.pets.length * 2), 10, 100);
  const netYear = autoTake + memSum + flow.spouseIn + flow.gfIn + interest - flow.petCost;
  if (netYear !== 0) {
    addFamilyLog(hl, `${state.seasonYear - 1}季家庭基金净增 ${formatMoney(Math.max(0, netYear))}（余额 ${formatMoney(hl.fund)}）`, state.date);
    addLog(state, `🏡 家庭基金年度结算：净入账 +${formatMoney(Math.max(0, netYear))}，当前余额 ${formatMoney(hl.fund)}！`);
  }
}

export function setFamilyAutoRate(state, rate) {
  const hl = ensureHomeLifeState(state);
  const r = clamp(Number(rate) || 0, 0, 0.5);
  hl.fundAutoRate = r;
  return { ok: true, rate: r };
}

export function depositFamilyFund(state, amount) {
  const hl = ensureHomeLifeState(state);
  const amt = Math.round(Number(amount) || 0);
  if (amt <= 0) return { ok: false, reason: '请输入有效的存入金额' };
  if (state.player.cash < amt) return { ok: false, reason: `个人存款不足（需 ${formatMoney(amt)}）` };
  state.player.cash -= amt;
  hl.fund += amt;
  hl.happiness = clamp(hl.happiness + (amt >= 200000 ? 6 : 2), 10, 100);
  const sp = getSpouse(state);
  if (sp && amt >= 100000) sp.affinity = clamp((sp.affinity || 70) + 4, 0, 100);
  recordFundLedger(hl, { date: state.date, dir: 'in', tag: '自己存入基金', amount: amt, note: '补充家庭共同金库' });
  addFamilyLog(hl, `向家庭基金存入 ${formatMoney(amt)}，家人赞叹你靠谱有担当！`, state.date);
  return { ok: true, amount: amt, fund: hl.fund };
}

export function withdrawFamilyFund(state, amount) {
  const hl = ensureHomeLifeState(state);
  const amt = Math.round(Number(amount) || 0);
  if (amt <= 0) return { ok: false, reason: '请输入有效的支取金额' };
  if (hl.fund < amt) return { ok: false, reason: `家庭基金余额不足（当前 ${formatMoney(hl.fund)}）` };
  const ratio = hl.fund > 0 ? amt / hl.fund : 0;
  hl.fund -= amt;
  state.player.cash += amt;
  let note = '个人周转提取';
  const sp = getSpouse(state);
  if (ratio >= 0.45 && amt >= 100000 && (sp || state.partners.some((p) => p.status === '正牌女友'))) {
    hl.happiness = clamp(hl.happiness - 5, 10, 100);
    if (sp) sp.affinity = clamp((sp.affinity || 70) - 4, 0, 100);
    note = '大额挪用基金，家人略微嘟囔了一下';
  }
  recordFundLedger(hl, { date: state.date, dir: 'out', tag: '自己取回个人用', amount: amt, note });
  addFamilyLog(hl, `从家庭基金支取 ${formatMoney(amt)} 回个人账户（${note}）。`, state.date);
  return { ok: true, amount: amt, fund: hl.fund, note };
}

export function givePartnerFromFund(state, partnerId, amount, source = 'fund') {
  ensureFamilyState(state);
  const hl = ensureHomeLifeState(state);
  const pt = (state.partners || []).find((x) => x.id === partnerId);
  if (!pt) return { ok: false, reason: '未找到该伴侣' };
  const amt = Math.round(Number(amount) || 0);
  if (amt <= 0) return { ok: false, reason: '请输入有效金额' };
  if (source === 'fund') {
    if (hl.fund < amt) return { ok: false, reason: `家庭基金不足（当前 ${formatMoney(hl.fund)}）` };
    hl.fund -= amt;
    recordFundLedger(hl, { date: state.date, dir: 'out', tag: `给${pt.name}用`, amount: amt, note: '家庭基金拨付零花/心意' });
  } else {
    if (state.player.cash < amt) return { ok: false, reason: `个人存款不足（需 ${formatMoney(amt)}）` };
    state.player.cash -= amt;
  }
  const affGain = amt >= 500000 ? 18 : amt >= 100000 ? 11 : amt >= 50000 ? 7 : 4;
  pt.affinity = clamp((pt.affinity || 65) + affGain, 0, 100);
  pt.giftSpent = (pt.giftSpent || 0) + amt;
  hl.happiness = clamp(hl.happiness + (pt.status === '正室妻子' ? 6 : 3), 10, 100);
  if (state.marriage && pt.id === state.marriage.spouseId) {
    state.marriage.suspicion = Math.max(0, (state.marriage.suspicion || 0) - 8);
  }
  addFamilyLog(hl, `从${source === 'fund' ? '家庭基金' : '个人存款'}拨付 ${formatMoney(amt)} 给【${pt.name}】（好感 +${affGain}）！`, state.date);
  return { ok: true, amount: amt, affGain, partner: pt };
}

export function requestPartnerFundContribution(state, partnerId) {
  ensureFamilyState(state);
  const hl = ensureHomeLifeState(state);
  const pt = (state.partners || []).find((x) => x.id === partnerId);
  if (!pt) return { ok: false, reason: '未找到该伴侣' };
  ensurePartnerCareer(pt);
  if (pt.careerId === 'homemaker' || (pt.annualIncome || 0) <= 0) {
    return { ok: false, reason: `【${pt.name}】当前为全职顾家，无职场年薪可注资` };
  }
  if (pt.lastFundAskYear === state.seasonYear) {
    return { ok: false, reason: `本赛季已经请【${pt.name}】注资过家庭基金啦，下赛季再说吧！` };
  }
  const minAff = pt.status === '正室妻子' ? 50 : 62;
  if ((pt.affinity || 0) < minAff) {
    return { ok: false, reason: `好感不足（需 ≥ ${minAff}，先多关心她吧）` };
  }
  const pct = pt.status === '正室妻子' ? 0.45 : 0.28;
  const contrib = Math.round(pt.annualIncome * pct);
  pt.lastFundAskYear = state.seasonYear;
  pt.seasonFundContributed = (pt.seasonFundContributed || 0) + contrib;
  pt.totalFundContributed = (pt.totalFundContributed || 0) + contrib;
  hl.fund += contrib;
  hl.happiness = clamp(hl.happiness + 3, 10, 100);
  const isDiscrete = pt.status === '秘密情人' || pt.status === '绯闻';
  recordFundLedger(hl, {
    date: state.date,
    dir: 'in',
    tag: isDiscrete ? '外部匿名资助' : `${pt.name}注资`,
    amount: contrib,
    note: isDiscrete ? '自愿补贴家用' : `${pt.careerName}收入贴补家用`,
  });
  if (!isDiscrete) {
    addFamilyLog(hl, `【${pt.name}】（${pt.careerName}）大方往家庭基金汇入 ${formatMoney(contrib)}：“咱们一家人共同奋斗！”`, state.date);
  }
  // 其他女友真金白银补贴家用 → 妻子明显没那么反感，立刻降低怀疑度！
  let wifeRelief = 0;
  const sp = getSpouse(state);
  if (sp && pt.id !== sp.id) {
    wifeRelief = contrib >= 500000 ? 18 : contrib >= 200000 ? 12 : contrib >= 80000 ? 8 : 4;
    state.marriage.suspicion = Math.max(0, (state.marriage.suspicion || 0) - wifeRelief);
    addLog(state, `💰 【${pt.name}】向家庭基金注资 ${formatMoney(contrib)}！妻子看在补贴家用的份上消气了不少（怀疑度 -${wifeRelief}%）！`);
  }
  return { ok: true, amount: contrib, partner: pt, wifeRelief };
}

export function investPartnerCareer(state, partnerId, source = 'fund') {
  ensureFamilyState(state);
  const hl = ensureHomeLifeState(state);
  const pt = (state.partners || []).find((x) => x.id === partnerId);
  if (!pt) return { ok: false, reason: '未找到该伴侣' };
  const career = ensurePartnerCareer(pt);
  if (!career || career.id === 'homemaker') return { ok: false, reason: '请先让她复出职场后再投入事业升级资金' };
  if ((pt.careerLv || 1) >= (career.maxLv || 5)) return { ok: false, reason: `【${pt.name}】的【${career.name}】已达行业顶峰 Lv.${career.maxLv}！` };
  const cost = Math.round(career.upgradeBase * Math.pow(1.65, (pt.careerLv || 1) - 1));
  if (source === 'fund') {
    if (hl.fund < cost) return { ok: false, reason: `家庭基金不足（需 ${formatMoney(cost)}）` };
    hl.fund -= cost;
    recordFundLedger(hl, { date: state.date, dir: 'out', tag: `支持${pt.name}事业`, amount: cost, note: `${career.name}升级至 Lv.${(pt.careerLv || 1) + 1}` });
  } else {
    if (state.player.cash < cost) return { ok: false, reason: `个人存款不足（需 ${formatMoney(cost)}）` };
    state.player.cash -= cost;
  }
  pt.careerLv = (pt.careerLv || 1) + 1;
  pt.annualIncome = calcPartnerCareerIncome(career, pt.careerLv);
  pt.affinity = clamp((pt.affinity || 65) + 12, 0, 100);
  hl.happiness = clamp(hl.happiness + 8, 10, 100);
  addFamilyLog(hl, `投入 ${formatMoney(cost)} 支持【${pt.name}】升级【${career.name} Lv.${pt.careerLv}】，年薪飙升至 ${formatMoney(pt.annualIncome)}！`, state.date);
  return { ok: true, cost, lv: pt.careerLv, annualIncome: pt.annualIncome, partner: pt };
}

export function togglePartnerFullTime(state, partnerId) {
  ensureFamilyState(state);
  const hl = ensureHomeLifeState(state);
  const pt = (state.partners || []).find((x) => x.id === partnerId);
  if (!pt) return { ok: false, reason: '未找到该伴侣' };
  ensurePartnerCareer(pt);
  if (pt.careerId === 'homemaker') {
    pt.careerId = pt.prevCareerId && pt.prevCareerId !== 'homemaker' ? pt.prevCareerId : 'fashion_designer';
    ensurePartnerCareer(pt);
    hl.happiness = clamp(hl.happiness + 2, 10, 100);
    addFamilyLog(hl, `【${pt.name}】重返职场担任【${pt.careerName}】（年薪 ${formatMoney(pt.annualIncome)}）！`, state.date);
    return { ok: true, mode: 'work', partner: pt };
  }
  pt.prevCareerId = pt.careerId;
  pt.careerId = 'homemaker';
  ensurePartnerCareer(pt);
  hl.happiness = clamp(hl.happiness + 8, 10, 100);
  pt.affinity = clamp((pt.affinity || 65) + 6, 0, 100);
  addFamilyLog(hl, `【${pt.name}】暂时放下工作全职照料家庭，全家幸福度飙升 +8！`, state.date);
  return { ok: true, mode: 'home', partner: pt };
}

export function spendFamilyFundExpense(state, itemId) {
  const hl = ensureHomeLifeState(state);
  const item = FAMILY_EXPENSE_ITEMS.find((x) => x.id === itemId);
  if (!item) return { ok: false, reason: '未找到该家用项目' };
  if (hl.fund < item.cost) return { ok: false, reason: `家庭基金余额不足（需 ${formatMoney(item.cost)}，先往基金存点钱吧！）` };
  hl.fund -= item.cost;
  hl.happiness = clamp(hl.happiness + item.happiness, 10, 100);
  hl.members.forEach((m) => {
    m.bond = clamp((m.bond || 75) + item.bond, 10, 100);
    if (item.health) m.health = clamp((m.health || 80) + item.health, 20, 100);
  });
  state.player.morale = clamp(state.player.morale + (item.morale || 0), 15, 100);
  if (item.stamina) state.player.stamina = clamp(state.player.stamina + item.stamina, 20, 100);
  if (item.discipline) state.personality.discipline = clamp((state.personality.discipline || 50) + item.discipline, 10, 100);
  if (item.fame) state.player.fame += item.fame;
  if (item.followers) state.player.followers += item.followers;
  if (item.coachingRep) {
    if (!state.coachProfile) state.coachProfile = { licenseLv: 0, coachingRep: 10, preferredFormation: '4-3-3' };
    state.coachProfile.coachingRep = (state.coachProfile.coachingRep || 10) + item.coachingRep;
  }
  if (item.scandalDrop) state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - item.scandalDrop);
  if (item.injuryDrop && (state.player.injuryDays || 0) > 0) {
    state.player.injuryDays = Math.max(0, state.player.injuryDays - item.injuryDrop);
  }
  recordFundLedger(hl, { date: state.date, dir: 'out', tag: item.name, amount: item.cost, note: '家庭基金家用支出' });
  addFamilyLog(hl, `${item.icon} 动用家庭基金 ${formatMoney(item.cost)} 完成【${item.name}】，幸福度 ${hl.happiness}！`, state.date);
  return { ok: true, item, happiness: hl.happiness, fund: hl.fund };
}

export function spendChildFromFund(state, childId, itemId) {
  const hl = ensureHomeLifeState(state);
  const ch = (state.children || []).find((c) => c.id === childId && c.recognized);
  if (!ch) return { ok: false, reason: '未找到该子女' };
  const item = CHILD_FUND_ITEMS.find((x) => x.id === itemId);
  if (!item) return { ok: false, reason: '未找到该培养项目' };
  if (ch.lastFundItemYear === state.seasonYear && ch.lastFundItemId === itemId) {
    return { ok: false, reason: `本赛季已经为【${ch.name}】安排过【${item.name}】啦！` };
  }
  if (hl.fund < item.cost) return { ok: false, reason: `家庭基金余额不足（需 ${formatMoney(item.cost)}）` };
  hl.fund -= item.cost;
  ch.talent = clamp((ch.talent || 65) + item.talent, 35, 98);
  ch.discipline = clamp((ch.discipline || 60) + item.discipline, 20, 99);
  ch.lastFundItemYear = state.seasonYear;
  ch.lastFundItemId = itemId;
  if (!Array.isArray(ch.talentHistory)) ch.talentHistory = [];
  ch.talentHistory.unshift(`${state.seasonYear}季 基金资助【${item.name}】潜+${item.talent}`);
  hl.happiness = clamp(hl.happiness + item.happiness, 10, 100);
  recordFundLedger(hl, { date: state.date, dir: 'out', tag: `${ch.name}·${item.name}`, amount: item.cost, note: '家庭基金育儿专项支出' });
  addFamilyLog(hl, `${item.icon} 动用家庭基金 ${formatMoney(item.cost)} 为【${ch.name}】报名【${item.name}】（潜力 → ${ch.talent}）！`, state.date);
  return { ok: true, item, child: ch, fund: hl.fund };
}

export function meetWholesomePartner(state) {
  ensureFamilyState(state);
  const hl = ensureHomeLifeState(state);
  const existing = (state.partners || []).filter((p) => p.status === '正室妻子' || p.status === '正牌女友');
  if (state.marriage) return { ok: false, reason: '你已组建幸福家庭，专心陪伴爱人就好啦！' };
  if (existing.length >= 1) return { ok: false, reason: `你已有认真交往的对象【${existing[0].name}】，先专一相处吧！` };
  const cost = 10000;
  if (state.player.cash < cost) return { ok: false, reason: `咖啡约会小开销需 ${formatMoney(cost)}` };
  state.player.cash -= cost;
  const used = new Set((state.partners || []).map((p) => p.name));
  const pool = PARTNER_NAMES.filter((n) => !used.has(n));
  const name = pool.length ? pick(pool) : `${pick(PARTNER_NAMES)}·知己`;
  const career = pick(PARTNER_CAREERS.filter((c) => c.id !== 'homemaker'));
  const pt = {
    id: `pt_home_${Date.now()}_${randInt(10, 99)}`,
    name,
    role: career.name,
    perk: career.desc,
    status: '正牌女友',
    affinity: randInt(58, 68),
    temperId: Math.random() < 0.65 ? 'gentle' : 'career',
    temperLabel: '',
    dateCount: 1,
    giftSpent: cost,
    knownSince: state.seasonYear || 2026,
    careerId: career.id,
    careerLv: 1,
    prevCareerId: career.id,
  };
  pt.temperLabel = (PARTNER_TEMPERS.find((t) => t.id === pt.temperId) || PARTNER_TEMPERS[0]).label;
  ensurePartnerCareer(pt);
  state.partners.push(pt);
  hl.happiness = clamp(hl.happiness + 6, 10, 100);
  addFamilyLog(hl, `🌸 经亲友介绍认识了【${pt.name}】（${pt.careerName}，年薪 ${formatMoney(pt.annualIncome)}），彼此颇有好感！`, state.date);
  return { ok: true, partner: pt };
}

export const MAX_FAMILY_PETS = 6;

export function adoptFamilyPet(state, petId) {
  const hl = ensureHomeLifeState(state);
  const pet = FAMILY_PETS.find((x) => x.id === petId);
  if (!pet) return { ok: false, reason: '未找到该宠物' };
  if (hl.pets.length >= MAX_FAMILY_PETS) {
    return { ok: false, reason: `家里毛孩子已满 ${MAX_FAMILY_PETS} 只啦，热闹得像小型宠物乐园！` };
  }
  const payFromFund = hl.fund >= pet.adoptCost;
  if (!payFromFund && state.player.cash < pet.adoptCost) {
    return { ok: false, reason: `领养需 ${formatMoney(pet.adoptCost)}（基金与个人存款均不足）` };
  }
  const sameCount = hl.pets.filter((x) => x.id === pet.id).length;
  const displayName = sameCount > 0 ? `${pet.name} #${sameCount + 1}` : pet.name;
  if (payFromFund) {
    hl.fund -= pet.adoptCost;
    recordFundLedger(hl, { date: state.date, dir: 'out', tag: `领养${displayName}`, amount: pet.adoptCost, note: '家庭新增萌宠成员' });
  } else {
    state.player.cash -= pet.adoptCost;
  }
  const adopted = { uid: `pet_${Date.now().toString(36)}_${randInt(10, 999)}`, id: pet.id, name: displayName, icon: pet.icon, bond: 78 };
  hl.pets.push(adopted);
  hl.pet = hl.pets[0] || null;
  hl.happiness = clamp(hl.happiness + pet.happinessBonus, 10, 100);
  addFamilyLog(hl, `${pet.icon} 欢迎新成员【${displayName}】回家（当前共 ${hl.pets.length} 只萌宠）！家庭幸福度 +${pet.happinessBonus}！`, state.date);
  return { ok: true, pet: adopted, count: hl.pets.length };
}

export function playWithFamilyPet(state, petUid = null) {
  const hl = ensureHomeLifeState(state);
  if (!hl.pets.length) return { ok: false, reason: '家里还没有领养宠物' };
  if (hl.lastPetPlayDate === state.date) return { ok: false, reason: '今天已经陪毛孩子玩过啦，明天再互动吧！' };
  hl.lastPetPlayDate = state.date;
  const target = petUid ? hl.pets.find((x) => x.uid === petUid) : null;
  if (target) {
    target.bond = clamp((target.bond || 78) + 8, 0, 100);
  } else {
    hl.pets.forEach((pItem) => { pItem.bond = clamp((pItem.bond || 78) + 6, 0, 100); });
  }
  const multiMorale = hl.pets.length >= 3 ? 7 : hl.pets.length === 2 ? 6 : 5;
  hl.happiness = clamp(hl.happiness + (hl.pets.length >= 2 ? 4 : 3), 10, 100);
  state.player.morale = clamp(state.player.morale + multiMorale, 15, 100);
  return { ok: true, pet: target || hl.pets[0], all: !target, count: hl.pets.length, moraleGain: multiMorale };
}

export function setFamilyHomeAsset(state, assetId) {
  const hl = ensureHomeLifeState(state);
  if (assetId === 'default') {
    hl.homeAssetId = null;
    return { ok: true, name: '老家公寓' };
  }
  if (!['apt', 'villa', 'private_island'].includes(assetId) || !state.assets.includes(assetId)) {
    return { ok: false, reason: '需先在「个人 → 置业」购置该房产后才能设为家庭大本营' };
  }
  hl.homeAssetId = assetId;
  const a = ASSETS.find((x) => x.id === assetId);
  hl.happiness = clamp(hl.happiness + 8, 10, 100);
  addFamilyLog(hl, `🔑 将【${a?.name || assetId}】设为家庭大本营，全家搬进温馨新居！`, state.date);
  return { ok: true, name: a?.name || assetId };
}

export function inviteFamilyToMatch(state) {
  const hl = ensureHomeLifeState(state);
  if (hl.lastMatchInviteYear === state.seasonYear) {
    return { ok: false, reason: '本赛季已经请家人来包厢现场看过球啦！' };
  }
  hl.lastMatchInviteYear = state.seasonYear;
  hl.happiness = clamp(hl.happiness + 7, 10, 100);
  hl.members.forEach((m) => { m.bond = clamp((m.bond || 75) + 6, 10, 100); });
  state.player.morale = clamp(state.player.morale + 10, 15, 100);
  state.matchBuff = (state.matchBuff || 0) + 2;
  addFamilyLog(hl, '🏟️ 邀请父母与家人坐进 VIP 包厢现场助威，获得接下来 2 场比赛【家人助威 +5%】状态！', state.date);
  return { ok: true };
}

export function getSpouse(state) {
  ensureFamilyState(state);
  if (!state?.marriage) return null;
  return state.partners.find((p) => p.id === state.marriage.spouseId) || null;
}

export function calcDivorceCost(state, isCheating = false) {
  const cash = Math.max(0, state?.player?.cash || 0);
  if (!state?.marriage) return 0;
  if (state.marriage.hasPrenup) {
    return Math.min(cash, Math.min(isCheating ? 30000000 : 15000000, Math.round(cash * (isCheating ? 0.15 : 0.08))));
  }
  return Math.min(cash, Math.round(cash * (isCheating ? 0.42 : 0.25)));
}

function diffCalendarDays(laterDate, earlierDate) {
  const a = Date.parse(`${laterDate}T00:00:00Z`);
  const b = Date.parse(`${earlierDate}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((a - b) / 86400000);
}

export const PREGNANCY_DAYS = 300; // 怀胎十月（10 个月 ≈ 300 天）

export function isPartnerPregnant(state, pt) {
  if (!pt?.pregnant || !pt.dueDate) return false;
  return (state?.date || '2026-08-01') < pt.dueDate;
}

export function getPregnancyInfo(state, pt) {
  if (!isPartnerPregnant(state, pt)) return null;
  const elapsed = clamp(diffCalendarDays(state.date, pt.pregnantSince || state.date), 0, PREGNANCY_DAYS);
  const daysLeft = Math.max(0, diffCalendarDays(pt.dueDate, state.date));
  const month = clamp(Math.floor(elapsed / 30) + 1, 1, 10);
  const pct = clamp(Math.round((elapsed / PREGNANCY_DAYS) * 100), 5, 100);
  return { month, totalMonths: 10, elapsed, daysLeft, dueDate: pt.dueDate, pct };
}

export function checkDuePregnancies(state) {
  if (!state) return [];
  const born = [];
  const deliverFrom = (pt, isEx = false) => {
    if (!pt?.pregnant || !pt.dueDate) return;
    if ((state.date || '2026-08-01') < pt.dueDate) return;
    const pb = pt.pendingBaby || {};
    pt.pregnant = false;
    pt.pregnantSince = null;
    pt.dueDate = null;
    pt.pendingBaby = null;
    // 兼容老存档：只要标记了 pregnant + dueDate，除非明确 recognized === false，一律平安分娩！
    if (pb.recognized === false) return;

    const isMarital = Boolean(pb.isMarital && !isEx);
    const isGrand = Boolean(pb.isGrand);
    const tProf = rollChildTalentProfile(isGrand, isMarital);
    const tMeta = getChildTalentMeta(tProf.talent);
    const babyFirst = pick(BABY_NAMES_FIRST);
    const surname = (state.player?.name || '小').slice(0, 1);
    const child = {
      id: `ch_${Date.now()}_${randInt(10, 999)}`,
      name: pb.babyName || `${surname}${babyFirst}`,
      motherName: pt.name,
      recognized: true,
      isMarital,
      age: 0,
      supportPerYear: isMarital ? 80000 : 60000,
      ...tProf,
    };
    if (!state.children) state.children = [];
    state.children.push(child);
    state.player.fame += isGrand ? 28 : 12;
    state.player.followers += isGrand ? 85000 : 30000;
    state.player.morale = clamp(state.player.morale + (isGrand ? 22 : 10), 15, 100);
    if (!isMarital && state.marriage) {
      state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + 45, 0, 100);
      state.scandalLevel = clamp((state.scandalLevel || 0) + 25, 0, 100);
    }
    addHighlight(state, isMarital ? '十月诞子' : '球星二代', `怀胎十月平安降生！迎来【${child.name}】（母亲：${isEx ? `${pt.name}·前女友` : pt.name}，${tMeta.label}·潜${child.talent}）！`);
    addLog(state, `👶🎉 十月怀胎期满！【${isEx ? `前女友·${pt.name}` : pt.name}】平安诞下【${child.name}】（${tMeta.label} · 初始潜 ${child.talent}）！`);
    born.push(child);
  };
  (state.partners || []).forEach((pt) => deliverFrom(pt, false));
  // 即使孕期女友后来被分手/断联进了 exPartners，孩子到期也会平安降生，绝不蒸发！
  (state.exPartners || []).forEach((ex) => deliverFrom(ex, true));
  return born;
}

export function doPrenatalCare(state, partnerId) {
  ensureFamilyState(state);
  const pt = (state.partners || []).find((x) => x.id === partnerId);
  if (!pt) return { ok: false, reason: '未找到该伴侣' };
  const info = getPregnancyInfo(state, pt);
  if (!info) return { ok: false, reason: `【${pt.name}】目前不在孕期中` };
  const cost = 20000;
  if (state.player.cash < cost) return { ok: false, reason: `陪产检营养花费不足（需 ${formatMoney(cost)}）` };
  state.player.cash -= cost;
  pt.affinity = clamp((pt.affinity || 65) + 12, 0, 100);
  pt.giftSpent = (pt.giftSpent || 0) + cost;
  state.player.morale = clamp(state.player.morale + 8, 15, 100);
  state.player.followers += 12000;
  state.personality.discipline = clamp((state.personality.discipline || 50) + 2, 10, 100);
  const sp = getSpouse(state);
  if (sp && pt.id === sp.id) {
    state.marriage.suspicion = Math.max(0, (state.marriage.suspicion || 0) - 10);
  }
  addLog(state, `🩺 陪孕期【${pt.name}】（第 ${info.month}/10 月）完成产检与滋补，好感 ${pt.affinity}，粉丝 +1.2万！`);
  return { ok: true, info, msg: `🩺 已陪【${pt.name}】产检（孕${info.month}/10月 · 剩${info.daysLeft}天）！` };
}

function queueBabyDrama(state, mother, isMarital = false) {
  if (!mother || isPartnerPregnant(state, mother)) return null;
  const babyFirst = pick(BABY_NAMES_FIRST);
  const surname = state.player.name.slice(0, 1) || '小';
  const estDue = addDays(state.date, PREGNANCY_DAYS);
  const drama = isMarital ? {
    type: 'baby_news',
    isMarital: true,
    title: `👶 天大喜讯！妻子【${mother.name}】怀孕了！`,
    desc: `婚内迎来爱的结晶！确认后需怀胎十月（预计 ${estDue} 分娩），孕期内禁止亲密行为，可安心陪产检！`,
    motherId: mother.id,
    motherName: mother.name,
    babyName: `${surname}${babyFirst}`,
    choices: [
      { id: 'acknowledge', label: '🍼 盛大官宣！进入 10 个月孕期', sub: `预产期 ${estDue} · 出生后每年 8万 抚养`, cost: 0 },
      { id: 'grand_party', label: '🎉 砸 30万 办宝宝性别派对', sub: `预产期 ${estDue} · 婚生星二代 + 粉丝拉满！`, cost: 300000 },
      { id: 'abort', label: '低调延后计划（5万 调养费）', sub: '本轮不进入孕期，但妻子好感 -10、士气 -6', cost: 50000 },
    ],
  } : {
    type: 'baby_news',
    isMarital: false,
    title: `🚨 大瓜！【${mother.name}】通知：“我怀孕了！”`,
    desc: state.marriage
      ? `糟了！你已有妻子【${state.marriage.spouseName}】，而婚外对象【${mother.name}】发来体检单！确认后需 10 个月分娩（预产期 ${estDue}）！`
      : `【${mother.name}】发来消息与体检单——确认后需怀胎十月（预计 ${estDue} 平安分娩），孕期内禁止亲密互动！`,
    motherId: mother.id,
    motherName: mother.name,
    babyName: `${surname}${babyFirst}`,
    choices: [
      { id: 'acknowledge', label: '大方认下！进入 10 个月孕期', sub: state.marriage ? `预产期 ${estDue} · 出生后妻子怀疑度 +45！` : `预产期 ${estDue} · 出生后每年 6万 抚养`, cost: 0 },
      { id: 'abort', label: '双方协商终止妊娠（8万 康复营养费）', sub: '无后续抚养费，但士气 -6 / 自律 -4 / 花边 +10', cost: 80000 },
      { id: 'nda', label: '砸 35万 签保密协议私下解决', sub: '短期保住清白，但花边隐患 +15', cost: 350000 },
    ],
  };
  state.pendingDrama = drama;
  return drama;
}

function triggerCheatingCaught(state, spouse, mistress, sourceText = '被狗仔拍到深夜同框') {
  const splitEst = calcDivorceCost(state, true);
  const locked = Boolean(state.marriage?.noDivorce);
  state.scandalLevel = clamp((state.scandalLevel || 0) + 32, 0, 100);
  state.marriage.suspicion = locked ? 75 : 100;
  state.pendingDrama = {
    type: 'cheating_caught',
    title: '🚨 世纪狗血大瓜！婚内出轨被抓现行！',
    desc: locked
      ? `你与【${mistress.name}】${sourceText}！但你们曾签下「永不离婚」誓约，妻子【${spouse.name}】虽气得摔门，依然不会提出离婚：`
      : `你与【${mistress.name}】${sourceText}！太阳报连夜发头版，妻子【${spouse.name}】拿着手机堵在门口质问你！（若离婚且${state.marriage.hasPrenup ? '有婚前协议' : '无婚前协议'}，预计分割 ${formatMoney(splitEst)}！）`,
    mistressId: mistress.id,
    mistressName: mistress.name,
    choices: [
      { id: 'beg_forgive', label: '砸 50万 道歉赔礼跪求原谅', sub: locked ? '🔒 永不离婚保护生效：100% 留住婚姻（好感下降但不分开）' : '55% 留住婚姻（好感大跌）；45% 老婆仍坚决离婚！', cost: 500000 },
      locked
        ? { id: 'keep_marriage', label: '🔒 搬出「永不离婚」誓约冷处理（零分割）', sub: '绝不离婚！妻子好感微降，风波慢慢平息', cost: 0 }
        : { id: 'divorce_split', label: `认账协议离婚（预计分割 ${formatMoney(splitEst)}）`, sub: '恢复单身可再娶他人，【' + mistress.name + '】可随时转正！', cost: splitEst },
      { id: 'deny_pr', label: '砸 120万 公关甩锅“表弟借车/AI合成”', sub: '压住热搜暂不离婚，但怀疑度拉高至 85', cost: 1200000 },
    ],
  };
  addHighlight(state, '出轨风波', `与【${mistress.name}】${sourceText}，登上全球花边头版！`);
}

function triggerWifeUltimatum(state, spouse, mistress) {
  const locked = Boolean(state.marriage?.noDivorce);
  state.pendingDrama = {
    type: 'wife_ultimatum',
    title: locked ? `😤 妻子【${spouse.name}】摊牌谈心（不离婚保护）` : `💔 妻子【${spouse.name}】下达最后通牒！`,
    desc: locked
      ? `“账单和行程我都查过了！我们说好了永不离婚，但你得给我个态度怎么处理【${mistress.name}】！”`
      : `“账单和行程我都查过了！今天必须在我和【${mistress.name}】之间选一个！”`,
    mistressId: mistress.id,
    mistressName: mistress.name,
    choices: [
      { id: 'cut_mistress', label: `忍痛断联【${mistress.name}】，回归家庭`, sub: '妻子好感 +15，怀疑度降至 25，花边 -10', cost: 0 },
      locked
        ? { id: 'refuse_divorce', label: `🔒 坚守不离婚誓约，安抚妻子保留【${mistress.name}】`, sub: '绝不离婚、零财产分割，双方慢慢磨合', cost: 0 }
        : { id: 'refuse_divorce', label: `硬刚护住【${mistress.name}】，直接离婚！`, sub: `触发财产分割约 ${formatMoney(calcDivorceCost(state, true))}，并将她升为正牌女友`, cost: 0 },
      { id: 'lie_hide', label: '嘴上答应，私下转成地下情人', sub: '暂时稳住妻子，但埋下更高爆雷风险（怀疑度 +10）', cost: 0 },
    ],
  };
}

export function proposeMarriage(state, partnerId, weddingTierId = 'low_key', hasPrenup = false, noDivorce = false) {
  ensureFamilyState(state);
  if (state.marriage) return { ok: false, reason: `你已与【${state.marriage.spouseName}】合法结婚！只能有一位合法配偶，想再娶须先离婚。` };
  const pt = state.partners.find((x) => x.id === partnerId);
  if (!pt) return { ok: false, reason: '未找到该伴侣' };
  if ((pt.affinity || 0) < 75) return { ok: false, reason: `好感度需 ≥ 75 才能求婚（当前 ${pt.affinity}），先多约会送礼物吧！` };
  const tier = WEDDING_TIERS.find((w) => w.id === weddingTierId) || WEDDING_TIERS[0];
  if (state.player.cash < tier.cost) return { ok: false, reason: `资金不足！举办【${tier.name}】需 ${formatMoney(tier.cost)}` };

  // 签署婚前协议对醋坛/事业型有一点心理摩擦，但不至于死锁，主要影响好感与拒婚率
  if (hasPrenup && (pt.temperId === 'jealous' || pt.temperId === 'career') && Math.random() < 0.28) {
    pt.affinity = clamp(pt.affinity - 8, 20, 100);
    addLog(state, `💔 向【${pt.name}】提出签婚前协议被当场拒绝，她觉得你不信任彼此（好感-8）。`);
    return { ok: false, rejected: true, reason: `【${pt.name}】对婚前协议很不满，暂未答应求婚（好感 -8）！哄好再试或不签协议吧。` };
  }

  state.player.cash -= tier.cost;
  state.partners.forEach((p) => { if (p.status === '正室妻子') p.status = '正牌女友'; });
  pt.status = '正室妻子';
  pt.affinity = hasPrenup ? clamp(pt.affinity + 12, 0, 100) : 100;
  state.marriage = {
    spouseId: pt.id,
    spouseName: pt.name,
    tierId: tier.id,
    tierName: tier.name,
    marriedYear: state.seasonYear,
    marriedDate: state.date,
    years: 0,
    hasPrenup: Boolean(hasPrenup),
    noDivorce: Boolean(noDivorce),
    suspicion: 0,
    endorseMult: tier.endorseMult || 0,
  };
  state.player.morale = clamp(state.player.morale + tier.morale, 15, 100);
  state.player.fame += tier.fame;
  state.player.followers += tier.followers;
  state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - tier.scandalDrop);
  if (tier.teamChem && state.relations) state.relations.teammates = clamp(state.relations.teammates + tier.teamChem, 10, 100);
  addHighlight(state, '喜结连理', `斥资 ${formatMoney(tier.cost)} 与【${pt.name}】举办【${tier.name}】${hasPrenup ? '（已签婚前协议）' : '（无婚前协议·全网盛赞真爱）'}${noDivorce ? ' · 🔒永不离婚誓约' : ''}！`);
  addLog(state, `💍 恭喜完婚！与【${pt.name}】举办【${tier.name}】，粉丝+${tier.followers.toLocaleString('zh-CN')}，绯闻-${tier.scandalDrop}${noDivorce ? '，并签下【永不离婚誓约】' : ''}！`);
  return { ok: true, tier, spouse: pt, hasPrenup: Boolean(hasPrenup), noDivorce: Boolean(noDivorce) };
}

export function toggleNoDivorce(state) {
  ensureFamilyState(state);
  if (!state.marriage) return { ok: false, reason: '需先结婚后才能设置「永不离婚」誓约' };
  state.marriage.noDivorce = !state.marriage.noDivorce;
  const sp = getSpouse(state);
  if (state.marriage.noDivorce) {
    if (sp) sp.affinity = clamp((sp.affinity || 70) + 6, 0, 100);
    if (state.homeLife) state.homeLife.happiness = clamp((state.homeLife.happiness || 70) + 5, 10, 100);
    addLog(state, `🔒 已开启【永不离婚】誓约！与【${state.marriage.spouseName}】的婚姻牢不可破，不会被动离婚或误点离婚。`);
  } else {
    addLog(state, `🔓 已关闭【永不离婚】誓约，恢复正常婚姻与离婚规则。`);
  }
  return { ok: true, noDivorce: state.marriage.noDivorce };
}

export function divorceSpouse(state, { isCheating = false, reason = '感情破裂协议离婚', force = false } = {}) {
  ensureFamilyState(state);
  if (!state.marriage) return { ok: false, reason: '你当前处于未婚状态' };
  if (state.marriage.noDivorce && !force) {
    return { ok: false, blocked: true, reason: '已开启「永不离婚」誓约保护！如需离婚请先关闭该选项。' };
  }
  const sp = getSpouse(state);
  const exName = state.marriage.spouseName;
  const cost = calcDivorceCost(state, isCheating);
  state.player.cash = Math.max(0, state.player.cash - cost);
  state.exPartners.unshift({
    name: exName,
    role: sp?.role || '前妻',
    isExSpouse: true,
    splitCost: cost,
    reason,
    date: state.date,
  });
  state.exPartners = state.exPartners.slice(0, 16);
  if (sp) state.partners = state.partners.filter((p) => p.id !== sp.id);
  state.marriage = null;
  state.player.morale = clamp(state.player.morale - (isCheating ? 16 : 10), 15, 100);
  state.scandalLevel = clamp((state.scandalLevel || 0) + (isCheating ? 20 : 8), 0, 100);
  addHighlight(state, '天价离婚', `与【${exName}】结束婚姻（${reason}），财产分割 ${formatMoney(cost)}！`);
  addLog(state, `💔 离婚尘埃落定！与【${exName}】解除婚姻关系，支付财产分割 ${formatMoney(cost)}，恢复单身可重新结婚！`);
  return { ok: true, exName, cost, reason };
}

export function doMarriageAction(state, kind) {
  ensureFamilyState(state);
  const sp = getSpouse(state);
  if (!state.marriage || !sp) return { ok: false, reason: '需先结婚后才能解锁婚后互动！' };
  const cfgMap = {
    honeymoon: { cost: 250000, morale: 25, stamina: 15, aff: 18, susp: -25, fame: 10, followers: 24000, babyChance: 0.55, label: '浪漫蜜月旅行' },
    anniversary: { cost: 100000, morale: 18, stamina: 4, aff: 15, susp: -18, fame: 6, followers: 14000, scandal: -10, label: '结婚纪念日大礼' },
    family_dinner: { cost: 20000, morale: 12, stamina: 8, aff: 10, susp: -12, discipline: 5, label: '温馨家庭晚餐' },
    buy_bag: { cost: 180000, morale: 10, stamina: 0, aff: 22, susp: -22, label: '顶奢限量包/珠宝' },
    try_baby: { cost: 50000, morale: 14, stamina: -2, aff: 12, susp: -8, babyChance: 0.65, label: '备孕造人调理' },
  };
  const cfg = cfgMap[kind];
  if (!cfg) return { ok: false, reason: '未知互动' };
  const pregInfo = getPregnancyInfo(state, sp);
  if (kind === 'try_baby' && pregInfo) {
    return { ok: false, reason: `妻子【${sp.name}】已怀孕第 ${pregInfo.month}/10 月（预产期 ${pregInfo.dueDate}，剩 ${pregInfo.daysLeft} 天），孕期内不能备孕或亲密，请改为陪产检！` };
  }
  if (state.player.cash < cfg.cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cfg.cost)}）` };

  state.player.cash -= cfg.cost;
  state.player.morale = clamp(state.player.morale + cfg.morale, 15, 100);
  state.player.stamina = clamp(state.player.stamina + (cfg.stamina || 0), 20, 100);
  if (cfg.fame) state.player.fame += cfg.fame;
  if (cfg.followers) state.player.followers += cfg.followers;
  if (cfg.scandal) state.scandalLevel = clamp((state.scandalLevel || 0) + cfg.scandal, 0, 100);
  if (cfg.discipline) state.personality.discipline = clamp(state.personality.discipline + cfg.discipline, 10, 100);
  sp.affinity = clamp((sp.affinity || 70) + cfg.aff, 0, 100);
  sp.giftSpent = (sp.giftSpent || 0) + cfg.cost;
  state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + cfg.susp, 0, 100);

  let drama = null;
  if (cfg.babyChance && !pregInfo && !state.pendingDrama && (state.children || []).length < 8 && Math.random() < cfg.babyChance) {
    drama = queueBabyDrama(state, sp, true);
  }
  addLog(state, `💑 与妻子【${sp.name}】完成「${cfg.label}」（好感${sp.affinity} · 怀疑度${state.marriage.suspicion}%）${drama ? ' · 喜提孕事大惊喜！' : ''}`);
  return { ok: true, label: cfg.label, drama };
}

export function datePartner(state, partnerId) {
  ensureFamilyState(state);
  const pt = state.partners.find((x) => x.id === partnerId);
  if (!pt) return { ok: false, reason: '未找到该伴侣' };
  const pregInfo = getPregnancyInfo(state, pt);
  if (pregInfo) {
    return { ok: false, reason: `【${pt.name}】当前怀孕第 ${pregInfo.month}/10 月（预产期 ${pregInfo.dueDate}，剩 ${pregInfo.daysLeft} 天），无法与孕期伴侣亲密约会，请改点「产检」陪伴！` };
  }
  const cost = 50000;
  if (state.player.cash < cost) return { ok: false, reason: `存款不足（约会需 ${formatMoney(cost)}）` };
  state.player.cash -= cost;
  pt.dateCount = (pt.dateCount || 0) + 1;
  pt.giftSpent = (pt.giftSpent || 0) + cost;
  pt.affinity = clamp((pt.affinity || 60) + 14, 0, 100);

  const sp = getSpouse(state);
  let drama = null;
  if (sp && pt.id === sp.id) {
    state.player.morale = clamp(state.player.morale + 14, 15, 100);
    state.marriage.suspicion = Math.max(0, (state.marriage.suspicion || 0) - 12);
    if (!state.pendingDrama && Math.random() < 0.25) drama = queueBabyDrama(state, sp, true);
    addLog(state, `💕 与妻子【${sp.name}】甜蜜约会，感情升温（好感 ${pt.affinity} / 怀疑度 ${state.marriage.suspicion}%）。`);
    return { ok: true, msg: `与妻子【${sp.name}】度过甜蜜夜晚！`, drama };
  }

  state.player.morale = clamp(state.player.morale + 18, 15, 100);
  state.matchBuff = clamp((state.matchBuff || 0) + 1, 0, 3);
  if (sp) {
    const temperObj = PARTNER_TEMPERS.find((t) => t.id === sp.temperId) || PARTNER_TEMPERS[0];
    const isSecret = pt.status === '秘密情人';
    const suspGain = Math.round((isSecret ? 14 : 22) * temperObj.suspMult);
    state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + suspGain, 0, 100);
    const catchChance = clamp((isSecret ? 0.14 : 0.28) + (state.marriage.suspicion >= 70 ? 0.25 : 0), 0.08, 0.72);
    if (!state.pendingDrama && Math.random() < catchChance) {
      if (Math.random() < 0.35) {
        state.pendingDrama = {
          type: 'media_blackmail',
          title: '📸 狗仔私下敲诈：“不转 80万 底片直接发太阳报！”',
          desc: `你与【${pt.name}】约会离开酒店时被偷拍，狗仔发来水印样图勒索封口费！`,
          mistressId: pt.id,
          mistressName: pt.name,
          choices: [
            { id: 'pay_paps', label: '破财消灾，80万买断全部底片', sub: '零曝光，花边 -8，妻子毫无察觉', cost: 800000 },
            { id: 'expose_first', label: '拒付硬刚！发律师函赌一把', sub: '50% 吓退狗仔反转口碑；50% 照片见报触发婚内出轨！', cost: 0 },
          ],
        };
        drama = state.pendingDrama;
      } else {
        triggerCheatingCaught(state, sp, pt, '在私密餐厅约会被当场拍到');
        drama = state.pendingDrama;
      }
    } else if (!state.pendingDrama && Math.random() < 0.18) {
      drama = queueBabyDrama(state, pt, false);
    }
    addLog(state, `🔥 与【${pt.name}】(${pt.status})私会约会，士气爆棚（妻子怀疑度升至 ${state.marriage.suspicion}%）${drama ? ' · 突发大瓜！' : ''}`);
    return { ok: true, msg: drama ? '突发大瓜！快看上方事件处理！' : `与【${pt.name}】约会愉快（妻子怀疑度 ${state.marriage.suspicion}%）`, drama };
  }

  if (!state.pendingDrama && Math.random() < 0.18) drama = queueBabyDrama(state, pt, false);
  addLog(state, `💕 与女友【${pt.name}】甜蜜约会，好感升至 ${pt.affinity}！`);
  return { ok: true, msg: `与【${pt.name}】约会完成（好感 ${pt.affinity}）`, drama };
}

export function giftPartner(state, partnerId) {
  ensureFamilyState(state);
  const pt = state.partners.find((x) => x.id === partnerId);
  if (!pt) return { ok: false, reason: '未找到该伴侣' };
  const cost = 50000;
  if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
  state.player.cash -= cost;
  pt.affinity = clamp((pt.affinity || 60) + 16, 0, 100);
  pt.giftSpent = (pt.giftSpent || 0) + cost;
  const sp = getSpouse(state);
  let alertMsg = '';
  if (sp && pt.id === sp.id) {
    state.marriage.suspicion = Math.max(0, (state.marriage.suspicion || 0) - 10);
    alertMsg = `，怀疑度降至 ${state.marriage.suspicion}%`;
  } else if (sp && Math.random() < 0.22) {
    state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + 18, 0, 100);
    alertMsg = `（⚠️ 妻子查到了刷卡账单，怀疑度 +18 → ${state.marriage.suspicion}%！）`;
  }
  addLog(state, `🎁 给【${pt.name}】送上顶奢礼物，好感升至 ${pt.affinity}${alertMsg}`);
  return { ok: true, msg: `送礼成功！【${pt.name}】好感 ${pt.affinity}${alertMsg}` };
}

export function tryBabyWithPartner(state, partnerId) {
  ensureFamilyState(state);
  const pt = state.partners.find((x) => x.id === partnerId);
  if (!pt) return { ok: false, reason: '未找到该伴侣' };
  const pregInfo = getPregnancyInfo(state, pt);
  if (pregInfo) {
    return { ok: false, reason: `【${pt.name}】已怀孕第 ${pregInfo.month}/10 月（预产期 ${pregInfo.dueDate}，剩 ${pregInfo.daysLeft} 天），孕期内不能重复造人或亲密行为！` };
  }
  const sp = getSpouse(state);
  const isMarital = Boolean(sp && pt.id === sp.id);
  const cost = isMarital ? 50000 : 80000;
  if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
  state.player.cash -= cost;
  pt.affinity = clamp((pt.affinity || 65) + 10, 0, 100);
  const hit = Math.random() < (isMarital ? 0.65 : 0.45);
  let drama = null;
  if (hit && !state.pendingDrama) {
    drama = queueBabyDrama(state, pt, isMarital);
  }
  if (!isMarital && sp) {
    state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + 22, 0, 100);
    if (!drama && !state.pendingDrama && Math.random() < 0.30) {
      triggerCheatingCaught(state, sp, pt, '在私人医院产检窗口被撞见');
      drama = state.pendingDrama;
    }
  }
  const msg = drama
    ? `🚨 ${drama.title}`
    : (hit && state.pendingDrama
      ? `已有待处理的感情大瓜（先处理上方事件再备孕），好感 ${pt.affinity}`
      : `本次暂未怀上，再接再厉（好感 ${pt.affinity}）`);
  addLog(state, `👶 与【${pt.name}】备孕/共度春宵：${msg}`);
  return { ok: true, msg, drama };
}

// ==================== 经纪人博弈、罢训逼转会、家乡青训足校、双骄宿敌与二代继承开档 ====================
export function getActiveAgent(state) {
  return AGENTS_POOL.find((a) => a.id === state?.agentId) || AGENTS_POOL[0];
}

export function switchAgent(state, agentId) {
  const next = AGENTS_POOL.find((a) => a.id === agentId);
  if (!next) return { ok: false, reason: '未知经纪人' };
  if (state.agentId === next.id) return { ok: false, reason: `当前经纪人已是【${next.name}】` };
  const cost = 150000;
  if (state.player.cash < cost) return { ok: false, reason: `解约换经纪人需手续费 ${formatMoney(cost)}` };
  state.player.cash -= cost;
  state.agentId = next.id;
  if (state.relations) {
    state.relations.boss = clamp((state.relations.boss || 58) + next.bossHit, 10, 100);
    state.relations.fans = clamp((state.relations.fans || 52) + next.fanBonus, 10, 100);
  }
  addLog(state, `🐍 更换经纪人为【${next.name}】（佣金 ${Math.round(next.feePct * 100)}% / 周薪报价+${Math.round(next.wageBonus * 100)}%）。`);
  return { ok: true, agent: next };
}

export function forceTransferStrike(state) {
  if (state.struckSeason === state.seasonYear) {
    return { ok: false, reason: '本赛季你已经发动过罢训，高层拒绝再搭理，下赛季再试！' };
  }
  if (state.pendingTransfer) return { ok: false, reason: '你已有待生效预签合同，无需罢训。' };
  state.struckSeason = state.seasonYear;
  const oldClause = state.club.releaseClause || calcMarketValue(state) * 2;
  state.club.releaseClause = Math.max(5000000, Math.round((oldClause * 0.7) / 500000) * 500000);
  if (state.relations) {
    state.relations.boss = clamp((state.relations.boss || 58) - 20, 5, 100);
    state.relations.fans = clamp((state.relations.fans || 52) - 12, 5, 100);
  }
  state.personality.discipline = clamp((state.personality.discipline || 50) - 8, 5, 100);
  state.scandalLevel = clamp((state.scandalLevel || 0) + 18, 0, 100);
  state.player.scoutHeat = clamp((state.player.scoutHeat || 30) + 28, 0, 100);
  state.player.morale = clamp((state.player.morale || 70) - 6, 15, 100);
  maybeGenerateTransferOffers(state, true);
  addHighlight(state, '罢训逼宫', `在【${state.club.name}】删关注+拒训炮轰高层，强行迫使违约金降价 30%！`);
  addLog(state, `⚡ 发动罢训逼转会！违约金暴降 30%（现 ${formatMoney(state.club.releaseClause)}），已紧急吸引 ${state.transferOffers.length} 家球队问价！`);
  return { ok: true, newClause: state.club.releaseClause, offersCount: state.transferOffers.length };
}

export function getHomeAcademyCost(lv) {
  return Math.round(5000000 * Math.pow(1.65, lv));
}

export function upgradeHomeAcademy(state) {
  const emp = ensureEmpireState(state);
  const lv = emp.homeAcademyLv || 0;
  if (lv >= 10) return { ok: false, reason: '家乡青训足校已升至满级 Lv.10（世界造星工厂！）' };
  const cost = getHomeAcademyCost(lv);
  if (state.player.cash < cost) return { ok: false, reason: `扩建足校需 ${formatMoney(cost)}` };
  state.player.cash -= cost;
  emp.homeAcademyLv = lv + 1;
  state.nat.regPlayers = Number(((state.nat.regPlayers || 2) + 1.5 + lv * 0.4).toFixed(1));
  state.nat.investOvrBonus = clamp(Number(((state.nat.investOvrBonus || 0) + 0.8).toFixed(2)), 0, 22);
  syncNationalTeamMetrics(state);
  state.nat.fifaRank = Math.max(1, (state.nat.fifaRank || 60) - 2);
  state.player.fame += 18;
  addLog(state, `🏫 耗资 ${formatMoney(cost)} 扩建【${state.nat.name}家乡青训足校】至 Lv.${emp.homeAcademyLv}！国足实力+1、FIFA升至第 ${state.nat.fifaRank} 位！`);
  return { ok: true, lv: emp.homeAcademyLv, cost };
}

const ERA_RIVAL_GIANT_CLUBS = ['皇家马德里', '巴塞罗那', '曼彻斯特城', '拜仁慕尼黑', '巴黎圣日耳曼', '利物浦', '阿森纳', '国际米兰', '切尔西'];

function buildFreshEraRival(state, excludeNames = new Set()) {
  const cand = ERA_RIVAL_POOL.filter((r) => r.name !== state.player.name && !excludeNames.has(r.name));
  const r = pick(cand.length ? cand : ERA_RIVAL_POOL);
  // 彻底杜绝按主角金手指进球数镜像（如 1000+ 球 → 宿敌 850+ 球）！改按真实年龄曲线生成！
  const pAge = state.player?.age || 16;
  const rAge = excludeNames.size > 0 ? randInt(17, 19) : clamp(pAge + randInt(-1, 2), 16, 25);
  const seasonsPlayed = excludeNames.size > 0 ? 1 : Math.max(1, rAge - 16);
  const posRate = r.pos === 'ST' ? [20, 31] : /LW|RW/.test(r.pos) ? [15, 25] : r.pos === 'CAM' ? [12, 21] : [6, 13];
  const initGoals = excludeNames.size > 0 ? randInt(6, 18) : clamp(Math.round(seasonsPlayed * randInt(posRate[0], posRate[1]) * 0.9), 8, 420);
  const initAssists = excludeNames.size > 0 ? randInt(4, 12) : clamp(Math.round(seasonsPlayed * randInt(7, 14) * 0.9), 4, 220);
  return {
    name: r.name,
    club: r.club,
    pos: r.pos,
    nat: r.nat,
    age: rAge,
    ovr: excludeNames.size > 0 ? randInt(76, 82) : r.baseOvr,
    pa: r.pa,
    goals: initGoals,
    assists: initAssists,
    bdor: 0,
    ucl: 0,
    leagueTitles: 0,
    mv: Math.round((r.baseOvr >= 86 ? 110000000 : 65000000) * (0.9 + Math.random() * 0.25)),
    timeline: [],
    gen: excludeNames.size + 1,
    historyClubs: [r.club],
  };
}

export function ensureEraRival(state) {
  if (!state?.player) return null;
  if (state.eraRival && state.eraRival.name) {
    if (!state.eraRival.age) state.eraRival.age = clamp((state.player.age || 18), 16, 30);
    return state.eraRival;
  }
  state.eraRival = buildFreshEraRival(state);
  return state.eraRival;
}

function advanceEraRivalSeason(state, myRecord) {
  const rv = ensureEraRival(state);
  if (!rv) return;
  rv.age = (rv.age || 20) + 1;
  // 按位置与真实年龄曲线计算当季进球/助攻（严禁随主角金手指同步暴涨！）
  const [gLo, gHi] = rv.pos === 'ST' ? [22, 36] : /LW|RW/.test(rv.pos) ? [16, 28] : rv.pos === 'CAM' ? [12, 22] : [6, 14];
  const [aLo, aHi] = rv.pos === 'ST' ? [6, 13] : /LW|RW|CAM/.test(rv.pos) ? [10, 19] : [8, 17];
  const ageMult = rv.age <= 19 ? 0.65 : rv.age <= 23 ? 0.90 : rv.age <= 29 ? 1.08 : rv.age <= 32 ? 0.88 : rv.age <= 35 ? 0.62 : 0.38;
  const ovrMult = rv.ovr >= 92 ? 1.16 : rv.ovr >= 88 ? 1.06 : 0.92;
  const formRoll = 0.78 + Math.random() * 0.44;
  const sg = clamp(Math.round(randInt(gLo, gHi) * ageMult * ovrMult * formRoll), 3, 52);
  const sa = clamp(Math.round(randInt(aLo, aHi) * ageMult * ovrMult * formRoll), 2, 28);
  rv.goals += sg;
  rv.assists += sa;
  // 动态成长与衰老曲线
  if (rv.age <= 25 && rv.ovr < rv.pa) rv.ovr = Math.min(rv.pa, rv.ovr + randInt(0, 2));
  else if (rv.age >= 31) rv.ovr = Math.max(72, rv.ovr - (rv.age >= 34 ? randInt(1, 2) : (Math.random() < 0.65 ? 1 : 0)));
  // 动态转会：巅峰期有概率在五大豪门之间流动
  if (rv.age >= 21 && rv.age <= 31 && Math.random() < 0.16) {
    const dest = pick(ERA_RIVAL_GIANT_CLUBS.filter((c) => c !== rv.club));
    if (dest) {
      addLog(state, `🔄 【双骄动态】你的同代宿敌【${rv.name}】转会加盟【${dest}】！`);
      rv.club = dest;
      rv.historyClubs = [...(rv.historyClubs || []), dest].slice(-5);
    }
  }
  rv.mv = Math.round((rv.ovr >= 92 ? 175000000 : rv.ovr >= 88 ? 125000000 : rv.ovr >= 82 ? 70000000 : 32000000) * (rv.age >= 32 ? 0.48 : 1) * (0.9 + Math.random() * 0.2));
  const myWonBdor = (myRecord?.awards || []).some((a) => /金球/.test(a));
  if (!myWonBdor && rv.ovr >= 88 && rv.age <= 32 && Math.random() < 0.30) rv.bdor += 1;
  if (rv.age <= 34 && Math.random() < 0.22) rv.ucl += 1;
  if (rv.age <= 34 && Math.random() < 0.38) rv.leagueTitles += 1;
  rv.timeline = rv.timeline || [];
  rv.timeline.unshift({ year: myRecord?.year || state.seasonYear, myG: myRecord?.goals || 0, rvG: sg });
  rv.timeline = rv.timeline.slice(0, 8);
  // 老宿敌退役后动态交替给新生代超新星接棒！
  if (rv.age >= 37 || (rv.age >= 35 && rv.ovr <= 76)) {
    const retiredSet = new Set([...(state.pastEraRivals || []).map((x) => x.name), rv.name]);
    state.pastEraRivals = [...(state.pastEraRivals || []), { name: rv.name, goals: rv.goals, assists: rv.assists, bdor: rv.bdor, ucl: rv.ucl }].slice(-5);
    const nextRival = buildFreshEraRival(state, retiredSet);
    addLog(state, `👋 一代双骄落幕！【${rv.name}】在 ${rv.age} 岁挂靴（生涯 ${rv.goals}球 ${rv.assists}助）；新生代宿敌【${nextRival.name}】（${nextRival.club}）接过挑战旗帜！`);
    state.eraRival = nextRival;
  }
}

// 一键继承已认领子女（≥15岁）开启「第二代星二代生涯」
export function createLegacyHeirCareer(parentState, childId) {
  const ch = (parentState?.children || []).find((c) => c.id === childId && c.recognized);
  if (!ch) return { ok: false, reason: '未找到该已认领子女' };
  const cAge = ch.age ?? 0;
  if (cAge < 15) return { ok: false, reason: `【${ch.name}】当前 ${cAge} 岁，满 15 岁才可继承开启二代生涯！` };
  const natObj = NATIONALITIES.find((n) => n.name === parentState.nat?.name) || NATIONALITIES[0];
  ensureChildTalentMeta(ch);
  const heirPot = clamp(ch.talent, 54, 99);
  const isWeakHeir = heirPot <= 68;
  const acPool = heirPot >= 86
    ? ACADEMIES.filter((a) => a.rarity === 'SSR' || a.rarity === 'SR')
    : heirPot >= 74
      ? ACADEMIES.filter((a) => a.rarity === 'SR' || a.rarity === 'R')
      : ACADEMIES.filter((a) => a.rarity === 'R' || a.rarity === 'N');
  const academy = pick(acPool.length ? acPool : ACADEMIES);
  const family = FAMILY_BACKGROUNDS.find((f) => f.id === 'dynasty') || FAMILY_BACKGROUNDS[0];
  const pos = parentState.player?.position || 'ST';
  const next = createNewCareer({
    name: ch.name,
    natCode: natObj.code,
    position: pos,
    academy,
    family,
  });
  next.player.age = 16;
  next.player.potential = heirPot;
  if (isWeakHeir) {
    next.player.fame = Math.max(next.player.fame, 35);
    next.player.morale = 75;
    next.socialFeed = [{ id: `heir_troll_${Date.now()}`, author: '毒舌球迷热评', text: `【${parentState.player.name}】生了个草根太子爷？【${ch.name}】潜力评估才 ${heirPot}，靠爹拿的青训名额吧！`, resolved: false }];
  }
  // 16 岁二代星二代直接从 U17 梯队起步，杜绝超龄塞进 U15！
  next.club.squadLevel = 'U17';
  next.club.name = `${next.club.baseName}U17`;
  next.club.shortName = `${next.club.baseName.slice(0, 2)}U17`;
  const heirSeason = generateSeasonLeagueAndFixtures(next.club, next.seasonYear, next.player.age, next.nat, next.empire?.ownedClub, null, next.worldLeaguePools);
  next.standings = heirSeason.standings;
  next.fixtures = heirSeason.fixtures;
  next.player.statCaps = Object.fromEntries(ALL_STAT_KEYS.map((k) => [k, Math.min(99, heirPot + randInt(-2, 3))]));
  next.player.generation = (parentState.player?.generation || 1) + 1;
  const inheritCash = Math.round((parentState.player?.cash || 0) * 0.35);
  next.player.cash = Math.max(next.player.cash, inheritCash);
  next.assets = [...(parentState.assets || [])];
  if (parentState.empire) {
    next.empire = JSON.parse(JSON.stringify(parentState.empire));
  }
  const pHonors = parentState.honors || [];
  next.legacyRecords = {
    parentName: parentState.player.name,
    parentClub: parentState.club.name,
    goals: parentState.careerStats?.goals || 0,
    assists: parentState.careerStats?.assists || 0,
    apps: parentState.careerStats?.apps || 0,
    bdor: pHonors.filter((h) => /金球/.test(h.title || '')).length,
    ucl: pHonors.filter((h) => /欧冠/.test(h.title || '')).length,
    honors: pHonors.length,
  };
  next.nightlifeUnlocked = Boolean(parentState.nightlifeUnlocked);
  next.secretUnlocked = Boolean(parentState.secretUnlocked);
  ensureEraRival(next);
  addHighlight(next, isWeakHeir ? '废柴太子爷' : '星二代登场', isWeakHeir
    ? `顶着【${parentState.player.name}】之子的光环开局（潜力仅 ${heirPot}），全网嘲讽“虎父犬子”，誓要靠努力逆天改命！`
    : `背负传奇父亲【${parentState.player.name}】（${next.legacyRecords.goals}球/${next.legacyRecords.bdor}金球）之名开启第 ${next.player.generation} 代征程！`);
  addLog(next, isWeakHeir
    ? `🐶 废柴太子爷开局！继承 35% 遗产（${formatMoney(inheritCash)}），但初始潜力仅 ${heirPot}——逆袭打脸黑子就从今天开始！`
    : `👑 二代继承开启！继承父亲 35% 遗产（${formatMoney(inheritCash)}）、名下资产与私人俱乐部！潜力评估 ${heirPot}！`);
  return { ok: true, state: next, childName: ch.name };
}

// ==================== 足坛太太团 / 撬墙角修罗场（纯玩梗娱乐演绎） ====================
export function getWagTargets(state) {
  ensureFamilyState(state);
  const list = [...STAR_WAGS_POOL];
  // 额外动态关联一名当前俱乐部真实队友的虚构眷侣（触发“友妻门”更衣室大戏！）
  const mate = (state.club?.squad || []).find((p) => !p.isMe && p.age >= 24 && p.ovr >= 78);
  if (mate) {
    list.push({
      id: `wag_mate_${mate.origName || mate.name}`,
      name: `${mate.name.slice(0, 1)}太·克莱尔`,
      hubbyName: mate.name,
      hubbyClub: state.club.name,
      role: '更衣室队友眷侣',
      temperId: 'jealous',
      perk: '极高刺激 · 队友反目警告',
      riskBase: 0.60,
      isTeammateWag: true,
      desc: `现役队友【${mate.name}】的虚构眷侣（游戏玩梗），若被爆出全队更衣室当场撕裂！`,
    });
  }
  return list;
}

function addWagNemesis(state, wag) {
  if (!Array.isArray(state.nemeses)) state.nemeses = [];
  const exists = state.nemeses.some((n) => n.name === wag.hubbyName);
  if (!exists) {
    state.nemeses.unshift({
      name: wag.hubbyName,
      club: wag.hubbyClub,
      reason: `夺妻之仇（因 ${wag.name} 结怨，场上见必死磕！）`,
      heat: 100,
      date: state.date,
    });
  }
  if (state.nemesis === undefined || !state.nemesis) {
    state.nemesis = { name: wag.hubbyName, club: wag.hubbyClub, heat: 100, reason: `因 ${wag.name} 彻底反目！` };
  }
  // 若是现役队友，直接更衣室决裂！
  const allTeam = [...(state.club?.squad || []), ...(state.club?.bench || [])];
  const mate = allTeam.find((p) => !p.isMe && (p.origName || p.name) === wag.hubbyName);
  if (mate) {
    mate.affinity = 5;
    if (state.relations) state.relations.teammates = clamp(state.relations.teammates - 18, 10, 100);
  }
}

function finalizePoachWag(state, wag, reason = '撬墙角成功') {
  ensureFamilyState(state);
  const existing = state.partners.find((x) => x.wagId === wag.id || x.name === wag.name);
  if (!existing) {
    const pt = createPartnerObj(wag.name, wag.role, wag.perk, 84, state.marriage ? '秘密情人' : '正牌女友', state.seasonYear);
    pt.wagId = wag.id;
    pt.exHubbyName = wag.hubbyName;
    pt.temperId = wag.temperId || pt.temperId;
    pt.temperLabel = (PARTNER_TEMPERS.find((t) => t.id === pt.temperId) || PARTNER_TEMPERS[0]).label;
    if (wag.careerId) {
      pt.careerId = wag.careerId;
      pt.careerLv = wag.careerLv || 1;
      pt.prevCareerId = wag.careerId;
      pt._careerV2Migrated = true;
      ensurePartnerCareer(pt);
    }
    state.partners.unshift(pt);
  }
  state.wagStatus[wag.id] = { ...(state.wagStatus[wag.id] || {}), progress: 100, status: 'poached', lastYear: state.seasonYear };
  state.player.fame += 45;
  state.player.followers += wag.id === 'wag_cr7' ? 250000 : 120000;
  state.player.morale = clamp(state.player.morale + 22, 15, 100);
  state.scandalLevel = clamp((state.scandalLevel || 0) + 35, 0, 100);
  if (state.marriage) state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + 35, 0, 100);
  addWagNemesis(state, wag);
  addHighlight(state, '友妻门', `${reason}！把【${wag.hubbyName}】的眷侣【${wag.name}】挖到自己关系网，全网炸锅！`);
  const msg = `💥 轰动足坛！【${wag.name}】已加入你的关系网！与【${wag.hubbyName}】结下死仇（粉丝暴涨 +${wag.id === 'wag_cr7' ? '25万' : '12万'}）！`;
  addLog(state, msg);
  return { ok: true, poached: true, msg };
}

function triggerWagBusted(state, wag, sourceText = '深夜同框被狗仔捉个正着') {
  state.scandalLevel = clamp((state.scandalLevel || 0) + 28, 0, 100);
  state.wagStatus[wag.id] = { ...(state.wagStatus[wag.id] || {}), status: 'busted', lastYear: state.seasonYear };
  state.pendingDrama = {
    type: 'wag_busted',
    wagId: wag.id,
    wagName: wag.name,
    hubbyName: wag.hubbyName,
    title: `💥 世纪友妻门爆发！与【${wag.hubbyName}】眷侣偷情曝光！`,
    desc: `你与【${wag.hubbyName}】（${wag.hubbyClub}）的另一半【${wag.name}】${sourceText}！当事人连夜发文怒斥，全网吃瓜服务器瞬间崩溃！`,
    choices: [
      { id: 'wag_fight', label: `硬刚官宣夺爱！直接把【${wag.name}】拉进关系网`, sub: `与 ${wag.hubbyName} 彻底反目死磕 + 粉丝暴涨 + 花边+35`, cost: 0 },
      { id: 'wag_apologize', label: '发长文公开致歉 + 砸 80万 公关摆平', sub: '花边 -18，降温避风头，不激化全面战争', cost: 800000 },
      { id: 'wag_deny', label: '甩锅：“我们只是在谈商业代言合作！”', sub: '50% 蒙混过关；50% 被放聊天记录口碑暴跌！', cost: 0 },
    ],
  };
  return state.pendingDrama;
}

export function interactWag(state, wagId, action) {
  ensureFamilyState(state);
  const targets = getWagTargets(state);
  const wag = targets.find((w) => w.id === wagId);
  if (!wag) return { ok: false, reason: '未找到目标对象' };
  const st = state.wagStatus[wagId] || { progress: 0, status: 'stranger', dates: 0 };
  if (st.status === 'poached') return { ok: false, reason: `【${wag.name}】已在你的伴侣关系网中，去上方卡片约会/求婚即可！` };

  if (action === 'dm') {
    const cost = 20000;
    if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
    state.player.cash -= cost;
    st.progress = clamp((st.progress || 0) + randInt(18, 28), 0, 100);
    st.status = st.progress >= 65 ? 'affair' : 'flirting';
    st.dates = (st.dates || 0) + 1;
    state.wagStatus[wagId] = st;
    if (!state.pendingDrama && Math.random() < 0.14) {
      const drama = triggerWagBusted(state, wag, '私信截图被匿名号爆上热搜');
      return { ok: true, drama, msg: drama.title };
    }
    const msg = `💬 成功勾搭【${wag.name}】（进展 ${st.progress}%，${st.progress >= 65 ? '已可尝试强硬挖墙角！' : '关系升温中'}）`;
    addLog(state, msg);
    return { ok: true, msg };
  }

  if (action === 'dinner') {
    const cost = 120000;
    if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
    state.player.cash -= cost;
    st.progress = clamp((st.progress || 0) + randInt(26, 38), 0, 100);
    st.status = st.progress >= 65 ? 'affair' : 'flirting';
    st.dates = (st.dates || 0) + 1;
    state.wagStatus[wagId] = st;
    state.player.morale = clamp(state.player.morale + 16, 15, 100);
    state.matchBuff = clamp((state.matchBuff || 0) + 1, 0, 3);
    if (state.marriage) state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + 20, 0, 100);
    if (!state.pendingDrama && Math.random() < wag.riskBase * 0.62) {
      const drama = triggerWagBusted(state, wag, '在米其林私密包厢共进晚餐被偷拍');
      return { ok: true, drama, msg: drama.title };
    }
    const msg = `🍷 与【${wag.name}】隐秘晚宴大成功（进展 ${st.progress}%，士气+16）！`;
    addLog(state, msg);
    return { ok: true, msg };
  }

  if (action === 'poach') {
    if ((st.progress || 0) < 65) return { ok: false, reason: `需先私信/约会把进展刷到 ≥65%（当前 ${st.progress || 0}%）` };
    const cost = 500000;
    if (state.player.cash < cost) return { ok: false, reason: `存款不足（挖墙角安排豪礼需 ${formatMoney(cost)}）` };
    state.player.cash -= cost;
    if (Math.random() < 0.58) {
      return finalizePoachWag(state, wag, '豪礼强硬撬墙角成功');
    }
    const drama = triggerWagBusted(state, wag, '撬墙角送豪礼当场被抓现行');
    return { ok: true, drama, msg: drama.title };
  }

  return { ok: false, reason: '未知操作' };
}

// 执行隐藏场外生活项目（约会 / 后宫修罗场 / 意外怀孕 / 私生子 / 真实Buff）
export function doNightlifeActivity(state, itemId) {
  const item = NIGHTLIFE_ITEMS.find((x) => x.id === itemId);
  if (!item) return { ok: false, reason: '项目不存在' };
  if (state.player.cash < item.cost) return { ok: false, reason: `存款不足（需 ${formatMoney(item.cost)}）` };

  if (!state.partners) state.partners = [];
  if (!state.children) state.children = [];

  const p = state.player;
  p.cash -= item.cost;
  p.morale = clamp(p.morale + item.morale, 15, 100);
  p.stamina = clamp(p.stamina + item.stamina, 20, 100);
  p.fame += item.fame;
  p.followers += item.followers;
  state.personality.discipline = clamp(state.personality.discipline + item.discipline, 10, 100);
  state.personality.commercial = clamp(state.personality.commercial + 2, 10, 100);

  // 真实比赛收益：心情爆棚赋予短期状态加成（下场比赛评分/成功率提升）
  if (item.morale >= 14) state.matchBuff = clamp((state.matchBuff || 0) + 1, 0, 3);
  if (item.role.includes('营养师')) {
    p.injuryDays = Math.max(0, p.injuryDays - 3);
  }

  let newPartner = null;
  // 后宫模式：彻底取消人数上限！想要多少女友/绯闻对象都能收进关系网！
  if (item.romanceChance && Math.random() < item.romanceChance) {
    const used = new Set(state.partners.map((x) => x.name));
    const candidates = PARTNER_NAMES.filter((n) => !used.has(n));
    const pName = candidates.length
      ? pick(candidates)
      : `${pick(PARTNER_NAMES)}·${state.partners.length + 1}号`;
    const roleLabel = item.role && item.role !== '派对夜宵' && item.role !== '名流派对' ? item.role : pick(PARTNER_ROLES);
    newPartner = createPartnerObj(pName, roleLabel, item.perk || '士气加成', randInt(58, 84), state.marriage ? '秘密情人' : '绯闻', state.seasonYear);
    state.partners.unshift(newPartner);
    addLog(state, `💘 桃花运+1：结识【${newPartner.name}】（${newPartner.role}·${newPartner.temperLabel}），当前关系网共 ${state.partners.length} 人！`);
  }

  // 修罗场 / 婚内出轨抓包判定
  ensureFamilyState(state);
  const sp = getSpouse(state);
  let drama = null;
  if (sp && (newPartner || (item.id === 'secret_hotel' && state.partners.some((x) => x.id !== sp.id)))) {
    const other = newPartner || state.partners.find((x) => x.id !== sp.id);
    const temperObj = PARTNER_TEMPERS.find((t) => t.id === sp.temperId) || PARTNER_TEMPERS[0];
    state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + Math.round(18 * temperObj.suspMult), 0, 100);
    if (Math.random() < clamp(item.scandalChance + 0.15, 0.2, 0.72)) {
      triggerCheatingCaught(state, sp, other, `在「${item.name}」现场被狗仔抓拍实锤`);
      drama = state.pendingDrama;
    }
  } else if (state.partners.length >= 2 && item.scandalChance > 0.1 && Math.random() < 0.28) {
    const a = state.partners[0];
    const b = state.partners[1];
    drama = {
      type: 'harem_clash',
      title: '💥 后宫修罗场！两位佳人在门口撞见了！',
      desc: `狗仔蹲守拍到【${a.name}】和【${b.name}】先后出入你的公寓，两人当场在热搜开撕，粉丝评论区彻底炸锅！`,
      choices: [
        { id: 'pr_money', label: '砸 15万 公关费双双安抚', sub: '稳住两人关系 + 压下热搜', cost: 150000 },
        { id: 'keep_one', label: '官宣一位转正，体面分手另一位', sub: '减少修罗场风险，口碑回稳', cost: 0 },
        { id: 'ignore', label: '冷处理装死：“都是普通朋友”', sub: '不花钱，但花边热度暴涨、自律下降', cost: 0 },
      ],
    };
  } else if (item.babyChance && state.partners.length > 0 && Math.random() < item.babyChance) {
    const eligible = state.partners.filter((x) => !isPartnerPregnant(state, x));
    const mother = (newPartner && !isPartnerPregnant(state, newPartner)) ? newPartner : (eligible.length ? pick(eligible) : null);
    if (mother) drama = queueBabyDrama(state, mother, Boolean(sp && mother.id === sp.id));
  }

  if (drama) state.pendingDrama = drama;

  let scandal = false;
  if (Math.random() < item.scandalChance) {
    scandal = true;
    state.scandalLevel = clamp((state.scandalLevel || 0) + 12, 0, 100);
    p.morale = clamp(p.morale - 4, 15, 100);
    addLog(state, `📰 狗仔爆出你「${item.name}」的现场照片！花边热度 ${state.scandalLevel}/100。`);
    addHighlight(state, '绯闻头条', `因「${item.name}」登上花边小报头版，全网热议。`);
  } else {
    addLog(state, `完成【${item.name}】：士气+${item.morale}，粉丝+${item.followers.toLocaleString('zh-CN')}，下场状态加成已激活！`);
  }
  return { ok: true, item, scandal, newPartner, drama };
}

// 结算场外修罗场 / 意外怀孕事件
export function resolveDramaChoice(state, choiceId) {
  const d = state.pendingDrama;
  if (!d) return null;
  let msg = '';

  if (d.type === 'baby_news') {
    const isMarital = Boolean(d.isMarital);
    if (choiceId === 'acknowledge' || choiceId === 'grand_party') {
      const isGrand = choiceId === 'grand_party';
      if (isGrand) {
        const pay = Math.min(state.player.cash, 300000);
        state.player.cash -= pay;
      }
      const mother = (state.partners || []).find((x) => (d.motherId && x.id === d.motherId) || x.name === d.motherName);
      const dueDate = addDays(state.date, PREGNANCY_DAYS);
      if (mother) {
        mother.pregnant = true;
        mother.pregnantSince = state.date;
        mother.dueDate = dueDate;
        mother.pendingBaby = {
          babyName: d.babyName,
          motherName: d.motherName,
          isMarital,
          isGrand,
          recognized: true,
        };
      }
      state.player.fame += isGrand ? 16 : 6;
      state.player.followers += isGrand ? 45000 : 12000;
      state.player.morale = clamp(state.player.morale + (isGrand ? 16 : 8), 15, 100);
      if (!isMarital && state.marriage) {
        state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + 25, 0, 100);
        state.scandalLevel = clamp((state.scandalLevel || 0) + 12, 0, 100);
        msg = `已确认【${d.motherName}】孕情（预产期 ${dueDate}，怀胎十月后分娩），孕期内已禁用亲密/造人；妻子怀疑度 +25！`;
      } else {
        msg = `🤰 已官宣【${d.motherName}】进入 10 个月孕期（预产期 ${dueDate}）！期间无法亲密互动，推进日历满 10 个月平安降生！`;
      }
      addHighlight(state, isMarital ? '孕期喜讯' : '绯闻孕情', `【${d.motherName}】进入怀胎十月（预产期 ${dueDate}）！`);
    } else if (choiceId === 'abort') {
      const pay = Math.min(state.player.cash, isMarital ? 50000 : 80000);
      state.player.cash -= pay;
      state.player.morale = clamp(state.player.morale - 6, 15, 100);
      if (isMarital) {
        const sp = getSpouse(state);
        if (sp) sp.affinity = clamp(sp.affinity - 10, 0, 100);
      } else {
        state.personality.discipline = clamp(state.personality.discipline - 4, 10, 100);
        state.scandalLevel = clamp((state.scandalLevel || 0) + 10, 0, 100);
      }
      msg = `已协商处理并承担 ${formatMoney(pay)} 调养费用，无后续抚养费负担。`;
    } else {
      const pay = Math.min(state.player.cash, 350000);
      state.player.cash -= pay;
      state.scandalLevel = clamp((state.scandalLevel || 0) + 15, 0, 100);
      msg = `已支付 ${formatMoney(pay)} 签署保密协议，暂时平息风波，但花边风险上升。`;
    }
  } else if (d.type === 'cheating_caught') {
    const sp = getSpouse(state);
    const locked = Boolean(state.marriage?.noDivorce);
    if (choiceId === 'beg_forgive' && sp) {
      const pay = Math.min(state.player.cash, 500000);
      state.player.cash -= pay;
      if (locked || Math.random() < 0.55) {
        sp.affinity = clamp(sp.affinity - (locked ? 16 : 26), 20, 100);
        state.marriage.suspicion = locked ? 58 : 65;
        msg = locked
          ? `🔒 永不离婚保护生效！砸 ${formatMoney(pay)} 赔礼道歉后，妻子【${sp.name}】虽然生气但绝不离婚（好感 ${sp.affinity}）！`
          : `砸 ${formatMoney(pay)} 发长文诚恳道歉，妻子【${sp.name}】含泪原谅但好感大跌（${sp.affinity}）！`;
      } else {
        const dv = divorceSpouse(state, { isCheating: true, reason: '出轨求饶失败被起诉离婚' });
        msg = `虽砸 ${formatMoney(pay)} 求原谅仍被拒！【${dv.exName}】坚决离婚，分割 ${formatMoney(dv.cost)}！`;
      }
    } else if (choiceId === 'keep_marriage' || (choiceId === 'divorce_split' && locked)) {
      if (sp) sp.affinity = clamp(sp.affinity - 10, 20, 100);
      if (state.marriage) state.marriage.suspicion = 55;
      msg = `🔒 已凭「永不离婚」誓约强行保住婚姻，零财产分割，风波逐步平息！`;
    } else if (choiceId === 'divorce_split') {
      const dv = divorceSpouse(state, { isCheating: true, reason: '婚内出轨曝光离婚' });
      const m = state.partners.find((x) => x.id === d.mistressId);
      if (m) m.status = '正牌女友';
      msg = `与【${dv.exName}】办妥离婚（分割 ${formatMoney(dv.cost)}），现已恢复单身可再娶！`;
    } else {
      const pay = Math.min(state.player.cash, 1200000);
      state.player.cash -= pay;
      state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - 20);
      if (state.marriage) state.marriage.suspicion = locked ? 65 : 85;
      msg = `砸 ${formatMoney(pay)} 公关强压热搜，暂保婚姻，但妻子怀疑度高达 ${state.marriage?.suspicion ?? 85}%！`;
    }
  } else if (d.type === 'wife_ultimatum') {
    const sp = getSpouse(state);
    const locked = Boolean(state.marriage?.noDivorce);
    if (choiceId === 'cut_mistress') {
      const cutTarget = state.partners.find((x) => x.id === d.mistressId);
      if (cutTarget && cutTarget.pregnant && cutTarget.dueDate) {
        if (!Array.isArray(state.exPartners)) state.exPartners = [];
        state.exPartners.unshift({
          name: cutTarget.name,
          role: cutTarget.role || '女友',
          isExSpouse: false,
          splitCost: 0,
          reason: '断联时仍在孕期（待产）',
          date: state.date,
          pregnant: true,
          pregnantSince: cutTarget.pregnantSince,
          dueDate: cutTarget.dueDate,
          pendingBaby: cutTarget.pendingBaby || { motherName: cutTarget.name, isMarital: false, recognized: true },
        });
      }
      state.partners = state.partners.filter((x) => x.id !== d.mistressId);
      if (sp) sp.affinity = clamp(sp.affinity + 15, 0, 100);
      if (state.marriage) state.marriage.suspicion = 25;
      state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - 10);
      msg = cutTarget?.pregnant
        ? `已与【${d.mistressName}】断联（她仍怀着孩子，预产期 ${cutTarget.dueDate} 会平安分娩进入子女档案！），妻子【${sp?.name || ''}】态度软化！`
        : `已忍痛与【${d.mistressName}】断联，妻子【${sp?.name || ''}】态度软化！`;
    } else if (choiceId === 'refuse_divorce' && locked) {
      if (sp) sp.affinity = clamp(sp.affinity - 6, 20, 100);
      if (state.marriage) state.marriage.suspicion = 52;
      state.scandalLevel = clamp((state.scandalLevel || 0) + 10, 0, 100);
      msg = `🔒 已开启「永不离婚」誓约！零分割保住婚姻，同时保留了与【${d.mistressName}】的关系！`;
    } else if (choiceId === 'refuse_divorce') {
      const dv = divorceSpouse(state, { isCheating: true, reason: '拒绝断联第三者' });
      const m = state.partners.find((x) => x.id === d.mistressId);
      if (m) { m.status = '正牌女友'; m.affinity = clamp(m.affinity + 20, 0, 100); }
      msg = `硬刚护爱离婚！【${dv.exName}】分走 ${formatMoney(dv.cost)}，【${d.mistressName}】升任正牌女友！`;
    } else {
      const m = state.partners.find((x) => x.id === d.mistressId);
      if (m) m.status = '秘密情人';
      if (state.marriage) state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + 10, 0, 100);
      msg = `表面哄稳妻子，暗中将【${d.mistressName}】转入地下关系……`;
    }
  } else if (d.type === 'media_blackmail') {
    if (choiceId === 'pay_paps') {
      const pay = Math.min(state.player.cash, 800000);
      state.player.cash -= pay;
      state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - 8);
      msg = `已汇出 ${formatMoney(pay)} 买断底片，妻子毫无察觉！`;
    } else if (Math.random() < 0.50) {
      state.player.fame += 15;
      state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - 12);
      msg = '律师函硬刚大获全胜！狗仔删帖道歉，全网称赞你硬气！';
    } else {
      const sp = getSpouse(state);
      const m = state.partners.find((x) => x.id === d.mistressId);
      state.pendingDrama = null;
      if (sp && m) {
        triggerCheatingCaught(state, sp, m, '被狗仔彻底曝光酒店全套底片');
        addLog(state, '❌ 律师函反噬！狗仔直接甩出实锤高清底片！');
        return { msg: '❌ 律师函反噬！狗仔直接甩出实锤高清底片，请处理上方出轨风波！' };
      }
      msg = '照片被见报热议，花边热度上升！';
    }
  } else if (d.type === 'wag_busted') {
    const wag = getWagTargets(state).find((w) => w.id === d.wagId) || STAR_WAGS_POOL.find((w) => w.id === d.wagId);
    if (choiceId === 'wag_fight' && wag) {
      msg = finalizePoachWag(state, wag, '硬刚夺爱爆出世纪友妻门').msg;
    } else if (choiceId === 'wag_apologize') {
      const pay = Math.min(state.player.cash, 800000);
      state.player.cash -= pay;
      state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - 18);
      state.player.morale = clamp(state.player.morale - 8, 15, 100);
      msg = `连夜发长文道歉并砸 ${formatMoney(pay)} 摆平舆论，暂与【${d.wagName}】降温避风头。`;
    } else {
      if (Math.random() < 0.5) {
        state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - 10);
        msg = '甩锅“纯谈商业代言”居然有人信了！惊险过关！';
      } else {
        state.scandalLevel = clamp((state.scandalLevel || 0) + 25, 0, 100);
        if (state.relations) state.relations.fans = clamp(state.relations.fans - 8, 10, 100);
        msg = '翻车！媒体甩出聊天记录实锤，口碑暴跌、花边热度炸锅！';
      }
    }
  } else if (d.type === 'ex_reunion') {
    if (choiceId === 'reconcile') {
      ensureFamilyState(state);
      const rp = createPartnerObj(d.exName, d.isExSpouse ? '复婚旧爱' : '旧情难忘', '旧爱羁绊加成', 82, state.marriage ? '秘密情人' : '正牌女友', state.seasonYear);
      state.partners.unshift(rp);
      if (state.marriage) state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + 28, 0, 100);
      msg = `与前任【${d.exName}】重燃旧情${state.marriage ? '（⚠️ 妻子怀疑度 +28！）' : '，再续前缘！'}`;
    } else if (choiceId === 'pay_hush') {
      const pay = Math.min(state.player.cash, 300000);
      state.player.cash -= pay;
      state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - 8);
      msg = `已体面处理与【${d.exName}】的往事，花边热度下降。`;
    } else {
      state.scandalLevel = clamp((state.scandalLevel || 0) + 10, 0, 100);
      msg = `已读不回！前任发小作文内涵，热搜小火一把。`;
    }
  } else if (d.type === 'harem_clash') {
    if (choiceId === 'pr_money') {
      const pay = Math.min(state.player.cash, 150000);
      state.player.cash -= pay;
      state.scandalLevel = clamp((state.scandalLevel || 0) - 10, 0, 100);
      state.player.morale = clamp(state.player.morale + 8, 15, 100);
      msg = `砸出 ${formatMoney(pay)} 顶级公关费，成功把风波压成“聚会乌龙”，后宫重归平静！`;
    } else if (choiceId === 'keep_one') {
      if (state.partners.length >= 2) {
        const kept = state.partners[0];
        const dropped = state.partners.splice(1, 1)[0];
        kept.status = '正牌女友';
        kept.affinity = 92;
        msg = `已官宣【${kept.name}】转正，与【${dropped.name}】体面分手，口碑稳定回升。`;
      }
      state.scandalLevel = clamp((state.scandalLevel || 0) - 15, 0, 100);
    } else {
      state.scandalLevel = clamp((state.scandalLevel || 0) + 18, 0, 100);
      state.personality.discipline = clamp(state.personality.discipline - 6, 10, 100);
      msg = '装死冷处理！吃瓜网友刷爆热搜，花边热度暴涨。';
    }
  }
  state.pendingDrama = null;
  addLog(state, msg);
  return { msg };
}

// 利用名下已购置的房产/游艇/超跑举办专属奢华派对（房产越贵，排面越大、收益与花边越炸裂！）
export function hostPropertyParty(state, assetId) {
  if (!state.assets.includes(assetId)) return { ok: false, reason: '尚未购置该资产' };
  const partySpecs = {
    apt: { label: '公寓私人聚会', cost: 25000, morale: 16, fame: 4, followers: 8000, addPartners: 1, scandal: 10 },
    sport_car: { label: '超跑深夜车队炸街', cost: 40000, morale: 20, fame: 9, followers: 18000, addPartners: 1, scandal: 18 },
    gym: { label: '私密冰浴康复沙龙', cost: 18000, morale: 14, fame: 2, followers: 3000, addPartners: 0, scandal: 0 },
    villa: { label: '海景庄园泳池狂欢派对', cost: 120000, morale: 30, fame: 16, followers: 42000, addPartners: 2, scandal: 24 },
    supercar_fleet: { label: '车库超跑名流之夜', cost: 150000, morale: 28, fame: 20, followers: 48000, addPartners: 2, scandal: 22 },
    yacht: { label: '地中海游艇通宵狂欢', cost: 220000, morale: 36, fame: 26, followers: 68000, addPartners: 3, scandal: 30 },
    private_jet: { label: '私人飞机跨洲派对照', cost: 300000, morale: 40, fame: 32, followers: 88000, addPartners: 2, scandal: 28 },
    club_share: { label: '股东包厢庆功晚宴', cost: 80000, morale: 22, fame: 14, followers: 26000, addPartners: 1, scandal: 8 },
    foundation: { label: '年度公益慈善晚会', cost: 100000, morale: 24, fame: 30, followers: 65000, addPartners: 0, scandal: -20 },
    private_island: { label: '私人海岛电音狂欢节', cost: 800000, morale: 28, fame: 24, followers: 90000, addPartners: 2, scandal: 10 },
    watch_art_museum: { label: '名表孤品私享品鉴晚宴', cost: 600000, morale: 20, fame: 30, followers: 75000, addPartners: 0, scandal: 0 },
    skyline_tower: { label: '摩天大厦天际线晚会', cost: 1200000, morale: 24, fame: 36, followers: 120000, addPartners: 1, scandal: 4 },
    f1_team_stake: { label: 'F1围场VIP派对之夜', cost: 2000000, morale: 26, fame: 48, followers: 180000, addPartners: 1, scandal: 6 },
    media_group: { label: '全球体育传媒峰会酒会', cost: 2500000, morale: 22, fame: 55, followers: 220000, addPartners: 0, scandal: -12 },
    multi_club_group: { label: '多俱乐部集团赛季庆功宴', cost: 4000000, morale: 30, fame: 70, followers: 280000, addPartners: 0, scandal: -10 },
    named_wc_stadium: { label: '个人命名球场传奇盛典', cost: 8000000, morale: 35, fame: 120, followers: 480000, addPartners: 0, scandal: -25 },
  };
  const spec = partySpecs[assetId];
  if (!spec) return { ok: false, reason: '该资产暂不支持举办活动' };
  if (state.player.cash < spec.cost) return { ok: false, reason: `筹办费不足（需 ${formatMoney(spec.cost)}）` };

  state.player.cash -= spec.cost;
  state.player.morale = clamp(state.player.morale + spec.morale, 15, 100);
  state.player.fame += spec.fame;
  state.player.followers += spec.followers;
  state.matchBuff = 3;
  state.scandalLevel = clamp((state.scandalLevel || 0) + spec.scandal, 0, 100);
  if (assetId === 'gym') state.player.stamina = 100;

  let added = 0;
  if (spec.addPartners > 0 && state.nightlifeUnlocked) {
    if (!state.partners) state.partners = [];
    for (let i = 0; i < spec.addPartners; i++) {
      const used = new Set(state.partners.map((x) => x.name));
      const candidates = PARTNER_NAMES.filter((n) => !used.has(n));
      const pName = candidates.length ? pick(candidates) : `${pick(PARTNER_NAMES)}·${state.partners.length + 1}号`;
      state.partners.unshift({
        id: `pt_${Date.now()}_${i}_${randInt(10, 999)}`,
        name: pName,
        role: pick(PARTNER_ROLES),
        perk: `${spec.label}结识`,
        affinity: randInt(68, 92),
        status: '绯闻',
      });
      added += 1;
    }
  }
  addHighlight(state, '名流派对', `在名下资产举办【${spec.label}】，粉丝暴涨 +${spec.followers.toLocaleString('zh-CN')}！`);
  addLog(state, `🎉 举办【${spec.label}】（花费 ${formatMoney(spec.cost)}），士气+${spec.morale}，名气+${spec.fame}${added ? `，新结识 ${added} 位佳人` : ''}！`);
  return { ok: true, spec, added };
}

// 一键后宫集体派对（全员好感提升、拉满士气 Buff、并随机新收 1~2 人！）
export function hostHaremParty(state) {
  const cost = 200000;
  if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
  if (!state.partners) state.partners = [];
  state.player.cash -= cost;
  let pregSkipped = 0;
  state.partners.forEach((p) => {
    if (isPartnerPregnant(state, p)) { pregSkipped += 1; return; }
    p.affinity = clamp(p.affinity + randInt(6, 15), 0, 100);
  });
  const addCount = randInt(1, 2);
  for (let i = 0; i < addCount; i++) {
    const used = new Set(state.partners.map((x) => x.name));
    const candidates = PARTNER_NAMES.filter((n) => !used.has(n));
    const pName = candidates.length ? pick(candidates) : `${pick(PARTNER_NAMES)}·${state.partners.length + 1}号`;
    state.partners.unshift({
      id: `pt_${Date.now()}_${i}_${randInt(10, 999)}`,
      name: pName,
      role: pick(PARTNER_ROLES),
      perk: '群体狂欢加成',
      affinity: randInt(65, 90),
      status: '绯闻',
    });
  }
  state.player.morale = 100;
  state.player.fame += 12;
  state.player.followers += 36000;
  state.matchBuff = 3;
  state.scandalLevel = clamp((state.scandalLevel || 0) + 18, 0, 100);
  addLog(state, `👑 举办奢华后宫派对！新结识 ${addCount} 位佳人，当前共 ${state.partners.length} 人${pregSkipped ? `（${pregSkipped} 位孕期准妈妈在家安心静养未出席）` : ''}，下 3 场比赛 Buff 拉满！`);
  return { ok: true, added: addCount, total: state.partners.length };
}

// 花钱公关压下黑料 / 维护品牌形象
export function runPrCleanup(state) {
  const cost = 100000;
  if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
  state.player.cash -= cost;
  state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - 35);
  state.player.morale = clamp(state.player.morale + 6, 15, 100);
  addLog(state, `雇佣顶级危机公关团队，花边热度降至 ${state.scandalLevel}/100！`);
  return { ok: true, scandalLevel: state.scandalLevel };
}

// 管理后宫/女友关系：允许同时拥有多位女友（合法妻子仅限 1 位）
export function managePartner(state, partnerId, action) {
  ensureFamilyState(state);
  const idx = state.partners.findIndex((p) => p.id === partnerId);
  if (idx < 0) return { ok: false };
  const pt = state.partners[idx];
  if (pt.status === '正室妻子' && action !== 'breakup') {
    return { ok: false, msg: `【${pt.name}】是你的合法妻子，请使用婚后互动或离婚操作。` };
  }
  if (action === 'promote') {
    // 支持同时拥有多名「正牌女友」，不顶掉原有正牌女友，也不会影响合法妻子
    pt.status = '正牌女友';
    pt.affinity = Math.min(100, pt.affinity + 16);
    state.player.morale = clamp(state.player.morale + 8, 15, 100);
    if (state.marriage) state.marriage.suspicion = clamp((state.marriage.suspicion || 0) + 18, 0, 100);
    else state.scandalLevel = Math.max(0, (state.scandalLevel || 0) - 6);
    return { ok: true, msg: `【${pt.name}】已官宣成为你的正牌女友！${state.marriage ? '（⚠️ 妻子怀疑度 +18）' : ''}` };
  }
  if (action === 'secret') {
    pt.status = '秘密情人';
    pt.affinity = Math.min(100, pt.affinity + 8);
    return { ok: true, msg: `已将【${pt.name}】转入地下关系（秘密情人，街拍率降低）。` };
  }
  if (action === 'casual') {
    pt.status = '绯闻';
    return { ok: true, msg: `已将与【${pt.name}】的关系回调为普通绯闻。` };
  }
  if (action === 'breakup') {
    if (pt.status === '正室妻子') {
      return { ok: false, msg: '合法妻子不能直接“分手”，请点击「协议离婚」进行财产分割！' };
    }
    const alimony = pt.status === '正牌女友' ? Math.min(state.player.cash, 50000) : 0;
    state.player.cash -= alimony;
    state.exPartners.unshift({ name: pt.name, role: pt.role, isExSpouse: false, splitCost: alimony, reason: '和平分手', date: state.date });
    state.exPartners = state.exPartners.slice(0, 16);
    state.partners.splice(idx, 1);
    return { ok: true, msg: `已与【${pt.name}】分手${alimony ? `（分手费 ${formatMoney(alimony)}）` : ''}。` };
  }
  return { ok: false };
}

// 虚拟球赛波胆竞猜（仅针对其他联赛模拟场次，使用游戏内虚拟存款娱乐）
export function placeVirtualBet(state, stake, pickSide) {
  const amount = Math.round(Number(stake));
  if (!amount || amount <= 0) return { ok: false, reason: '金额无效' };
  if (state.player.cash < amount) return { ok: false, reason: `存款不足（需 ${formatMoney(amount)}）` };

  const matchups = [
    { home: '利物浦', away: '阿森纳', odds: { home: 2.05, draw: 3.35, away: 2.95 } },
    { home: 'AC米兰', away: '那不勒斯', odds: { home: 2.15, draw: 3.2, away: 2.8 } },
    { home: '多特蒙德', away: '莱比锡', odds: { home: 1.98, draw: 3.5, away: 3.1 } },
    { home: '皇社', away: '塞维利亚', odds: { home: 1.85, draw: 3.4, away: 3.6 } },
  ];
  const m = pick(matchups);
  const r = Math.random();
  const outcome = r < 0.44 ? 'home' : r < 0.72 ? 'draw' : 'away';
  const labelMap = { home: '主胜', draw: '平局', away: '客胜' };

  state.player.cash -= amount;
  const won = outcome === pickSide;
  const payout = won ? Math.round(amount * m.odds[pickSide]) : 0;
  if (won) state.player.cash += payout;
  if (!won) state.player.morale = clamp(state.player.morale - 3, 15, 100);
  state.personality.discipline = clamp(state.personality.discipline - 2, 10, 100);

  const rec = {
    match: `${m.home} vs ${m.away}`,
    pick: labelMap[pickSide],
    outcome: labelMap[outcome],
    stake: amount,
    profit: payout - amount,
    won,
    odds: m.odds[pickSide],
  };
  if (!state.betHistory) state.betHistory = [];
  state.betHistory.unshift(rec);
  state.betHistory = state.betHistory.slice(0, 6);
  addLog(state, `竞猜 ${rec.match} 押${rec.pick}（开${rec.outcome}）：${won ? `净赚 +${formatMoney(rec.profit)}` : `亏掉 -${formatMoney(amount)}`}。`);
  return { ok: true, rec };
}

// 赛前发布会发言：可拉高对手仇恨值、诞生「死敌俱乐部」与「一生之敌」
export const PRESS_QUOTES = [
  { id: 'humble', label: '🤫 低调谦逊', sub: '“对手很强，我们会拼尽全力。”（自律/团队小涨，零仇恨）', heatDelta: 0 },
  { id: 'respect', label: '🤝 致敬对手', sub: '“期待一场精彩对决。”（名气小涨，略微缓和死敌仇恨）', heatDelta: -15 },
  { id: 'trash', label: '🔥 狂放狠话', sub: '“他们防线慢得像蜗牛，今晚等着被我打爆！”（拉满仇恨+35，粉丝大涨，极易催生死敌/宿命对手！）', heatDelta: 35 },
  { id: 'blood', label: '🩸 死干到底！', sub: '“别想什么战术，见到仇敌直接干碎！”（仇恨+55 · 强制开启本场死干模式：高爆发碾压/高吃牌风险）', heatDelta: 55 },
];

export function isSeniorSquad(state) {
  const lv = state.club?.squadLevel || '一线队';
  return lv === '二队/B队' || lv === '一线队';
}

// 严格判定是否允许结成/升级仇敌关系：青年队、B队、国青/国奥及非历史德比的弱旅均不结仇！
export function isYouthOrReserveName(name = '') {
  return /(U15|U17|U19|U21|U23|二队|B队|青年队|足校|国少|国青|国奥|梯队)/.test(String(name || ''));
}

export function isHistoricDerbyName(clubName = '', oppName = '', fixtureType = '') {
  if (/(德比|双红会|京鲁大战|京沪大战|国家德比|世纪大战)/.test(String(fixtureType || ''))) return true;
  if (!clubName || !oppName) return false;
  return Boolean(getRealDerbyLabel(clubName, oppName, '一线队'));
}

const NAT_HISTORIC_DERBIES = [
  ['阿根廷', '巴西'], ['德国', '英格兰'], ['德国', '荷兰'], ['英格兰', '法国'],
  ['西班牙', '法国'], ['西班牙', '葡萄牙'], ['意大利', '德国'], ['意大利', '法国'],
  ['中国', '日本'], ['中国', '韩国'], ['日本', '韩国'], ['阿根廷', '乌拉圭'],
  ['巴西', '乌拉圭'], ['比利时', '荷兰'], ['美国', '墨西哥'],
];

function isNatHistoricDerby(natName = '', oppName = '') {
  const a = String(natName || '');
  const b = String(oppName || '');
  if (!a || !b) return false;
  return NAT_HISTORIC_DERBIES.some(([x, y]) => (a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x)));
}

export function canFormRivalry(state, fixtureOrOpp, explicitOppStr = null) {
  if (!state) return false;
  const fixture = typeof fixtureOrOpp === 'string' ? { oppName: fixtureOrOpp } : (fixtureOrOpp || {});
  const oppName = String(fixture.oppName || '');
  if (!oppName) return false;
  if (fixture.isYouthNatMatch || fixture.isYouthShowcase || isYouthOrReserveName(oppName)) {
    return false;
  }
  // 成年国家队赛事与成年俱乐部完全统一：开放赛前发布会、强敌对峙与国家德比恩怨！
  if (fixture.isNationalMatch) {
    if (isNatHistoricDerby(state.nat?.name || '', oppName)) return true;
    const myNatStr = Number(state.nat?.strength || 75);
    const oppStr = Number(explicitOppStr ?? fixture.oppStrength ?? 72);
    if (oppStr < 68 && myNatStr - oppStr >= 10) return false;
    if (myNatStr - oppStr >= 14) return false;
    return true;
  }
  if (!isSeniorSquad(state)) return false;
  if (isYouthOrReserveName(state.club?.name)) return false;
  if (isHistoricDerbyName(state.club?.name || '', oppName, fixture.type || '')) return true;
  const myStr = Number(state.club?.strength || 75);
  const oppStr = Number(explicitOppStr ?? fixture.oppStrength ?? getRealClubStrength(oppName, 72));
  if (oppStr < 72 && myStr - oppStr >= 8) return false;
  if (myStr - oppStr >= 12) return false;
  return true;
}

// 赛季末动态仇恨降温与旧恩怨出清（历史德比保持底温，久未交锋或降级变弱的非德比球队自然淡忘）
function decayRivalriesSeason(state) {
  if (!state?.rivals) return;
  if (!state.rivals.clubs || typeof state.rivals.clubs !== 'object') state.rivals.clubs = {};
  const myClub = state.club?.name || '';
  const myStr = Number(state.club?.strength || 75);
  const metThisSeason = new Set((state.fixtures || []).filter((f) => f && f.oppName).map((f) => f.oppName));
  Object.keys(state.rivals.clubs).forEach((opp) => {
    const entry = state.rivals.clubs[opp];
    if (!entry) { delete state.rivals.clubs[opp]; return; }
    if (isYouthOrReserveName(opp)) { delete state.rivals.clubs[opp]; return; }
    const isHist = isHistoricDerbyName(myClub, opp, '');
    const oppStr = getRealClubStrength(opp, 72);
    const isWeakNonDerby = !isHist && ((oppStr < 72 && myStr - oppStr >= 8) || myStr - oppStr >= 12);
    if (isWeakNonDerby) {
      entry.heat = Math.max(0, (entry.heat || 0) - 28);
    } else if (!metThisSeason.has(opp)) {
      entry.heat = Math.max(0, (entry.heat || 0) - 22);
    } else {
      entry.heat = Math.max(isHist ? 45 : 0, (entry.heat || 0) - 8);
    }
    if (isHist && (entry.heat || 0) < 45) entry.heat = 45;
    if (!isHist && (entry.heat || 0) <= 10) {
      delete state.rivals.clubs[opp];
    }
  });
  const nem = state.rivals.nemesis;
  if (nem && nem.clubName) {
    const stillEntry = state.rivals.clubs[nem.clubName];
    if (isYouthOrReserveName(nem.clubName) || !stillEntry || (stillEntry.heat || 0) < 30) {
      addLog(state, `⏳ 往日恩怨随时间淡去，与【${nem.clubName}·${nem.name}】的宿命对决告一段落，新的劲敌正等待诞生！`);
      state.rivals.nemesis = null;
    }
  }
}

function getFriendlyNamesSet(state) {
  const friendly = new Set();
  if (!state) return friendly;
  // 1) 商业合伙人 & 私人俱乐部兄弟联合老板
  (state.empire?.brotherBusinesses || []).forEach((b) => {
    if (b?.partnerName) friendly.add(b.partnerName);
  });
  (state.empire?.ownedClubs || (state.empire?.ownedClub ? [state.empire.ownedClub] : [])).forEach((oc) => {
    (oc?.partners || []).forEach((p) => {
      if (p?.isBrother && p?.name) friendly.add(p.name);
    });
  });
  // 2) 高友情好友（≥65）
  Object.entries(state.friendships || {}).forEach(([nm, aff]) => {
    if (nm && (Number(aff) || 0) >= 65) friendly.add(nm);
  });
  // 3) 当前俱乐部队友
  [...(state.club?.squad || []), ...(state.club?.bench || [])].forEach((tm) => {
    if (!tm || tm.isMe) return;
    if (tm.origName) friendly.add(tm.origName);
    if (tm.name) friendly.add(tm.name);
  });
  return friendly;
}

// 冰释前嫌：若某球星已成为商业合伙人/联合老板/好友/队友，自动解除「一生之敌」仇人身份！
export function clearNemesisIfFriendly(state, targetName = null, reasonTag = '冰释前嫌') {
  if (!state) return false;
  let cleared = false;
  const friendly = getFriendlyNamesSet(state);
  const shouldClear = (nm) => {
    if (!nm) return false;
    if (targetName && nm === targetName) return true;
    return friendly.has(nm);
  };
  const nem = state.rivals?.nemesis;
  if (nem && shouldClear(nem.name)) {
    const isPartner = (state.empire?.brotherBusinesses || []).some((b) => b?.partnerName === nem.name)
      || (state.empire?.ownedClubs || []).some((oc) => (oc?.partners || []).some((p) => p?.isBrother && p?.name === nem.name));
    if (nem.clubName && state.rivals.clubs?.[nem.clubName]) {
      const entry = state.rivals.clubs[nem.clubName];
      entry.heat = isPartner ? Math.min(entry.heat || 0, 35) : Math.max(0, (entry.heat || 0) - 25);
    }
    state.rivals.nemesis = null;
    cleared = true;
    addHighlight(state, reasonTag, `与【${nem.name}】从球场对手变成${isPartner ? '生意合伙人' : '场下好友'}，恩怨一笔勾销！`);
    addLog(state, `🤝 【${reasonTag}】既然已与【${nem.name}】${isPartner ? '合伙做生意' : '成为好友'}，昔日宿命仇敌关系自动解除！`);
  }
  if (state.nemesis && shouldClear(state.nemesis.name)) {
    state.nemesis = null;
    cleared = true;
  }
  return cleared;
}

export function applyPreMatchPress(state, fixture, quoteId) {
  if (!state.rivals) state.rivals = { clubs: {}, nemesis: null };
  const isAdultNat = Boolean(fixture?.isNationalMatch && !fixture?.isYouthNatMatch);
  // 青年梯队（U15 / U17 / U19）、青年国字号、对手青年/B队以及非历史德比的弱旅均不开启恩怨与死敌！
  if (!isAdultNat && !isSeniorSquad(state)) {
    state.personality.discipline = clamp(state.personality.discipline + 1, 10, 100);
    return { heat: 0, isRival: false, createdNemesis: null, msg: '青年赛以成长为主，暂不开启恩怨与死敌系统。', trashTalked: false };
  }
  const opp = fixture.oppName;
  const allowRivalry = canFormRivalry(state, fixture);
  if (!allowRivalry) {
    if (quoteId === 'humble' || quoteId === 'respect') {
      state.personality.discipline = clamp(state.personality.discipline + 1, 10, 100);
      return { heat: 0, isRival: false, createdNemesis: null, msg: '展现强者风度，无需与青年队/弱旅结怨。', trashTalked: false };
    }
    state.player.fame += 2;
    state.player.followers += 1500;
    return {
      heat: 0,
      isRival: false,
      createdNemesis: null,
      msg: `对手【${fixture.oppShort}】属于${isYouthOrReserveName(opp) ? '青年/预备队' : '非德比弱旅'}，没必要结下仇敌（未计入死敌名单）。`,
      trashTalked: false,
      allOutRival: false,
    };
  }
  const initHistHeat = (fixture.type.includes('德比') || (isAdultNat && isNatHistoricDerby(state.nat?.name || '', opp))) ? 45 : 0;
  if (!state.rivals.clubs[opp]) {
    state.rivals.clubs[opp] = { heat: initHistHeat, wins: 0, draws: 0, losses: 0, trashCount: 0 };
  }
  const clubRival = state.rivals.clubs[opp];
  let createdNemesis = null;
  let msg = '';

  if (quoteId === 'humble') {
    state.personality.discipline = clamp(state.personality.discipline + 1, 10, 100);
    msg = '赛前保持低调，教练满意点头。';
  } else if (quoteId === 'respect') {
    clubRival.heat = clamp(clubRival.heat - 15, 0, 100);
    state.player.fame += 1;
    state.personality.teamwork = clamp(state.personality.teamwork + 1, 10, 100);
    msg = `向${fixture.oppShort}致意，双方气氛融洽了一些。`;
  } else if (quoteId === 'trash' || quoteId === 'blood') {
    const isBlood = quoteId === 'blood';
    clubRival.heat = clamp(clubRival.heat + (isBlood ? 55 : 35), 0, 100);
    clubRival.trashCount += 1;
    state.player.fame += isBlood ? 6 : 4;
    state.player.followers += isBlood ? 6500 : 3800;
    state.personality.ambition = clamp(state.personality.ambition + (isBlood ? 5 : 3), 10, 100);
    state.personality.clutch = clamp(state.personality.clutch + (isBlood ? 4 : 2), 10, 100);
    const becameRival = clubRival.heat >= 50;
    msg = isBlood
      ? `🩸 死干宣战！不要想战术了，直接硬刚${fixture.oppShort}（仇恨 ${clubRival.heat}/100）！`
      : `🔥 狠话引爆热搜！粉丝 +3,800，${fixture.oppShort}仇恨值飙升至 ${clubRival.heat}${becameRival ? '（正式结为死敌！）' : ''}`;
    addLog(state, isBlood ? `赛前放话要与${fixture.oppShort}死干到底！仇恨值飙升至 ${clubRival.heat}/100。` : `赛前放狠话挑衅${fixture.oppShort}！仇恨值 ${clubRival.heat}/100。`);

    // 仇恨值 ≥ 50 时自动激怒对手王牌，诞生「一生之敌」（严格排除好友、生意合伙人、联合老板与队友！）
    if (becameRival && !state.rivals.nemesis) {
      const friendly = getFriendlyNamesSet(state);
      const baseKey = Object.keys(REAL_CLUB_PLAYERS).find((k) => opp.includes(k));
      const realOppRoster = baseKey ? REAL_CLUB_PLAYERS[baseKey] : null;
      const isCn = /足校|泰山|申花|海港|国安|浙江|星海|江州/.test(opp);
      let nemName = null;
      if (realOppRoster) {
        const oppCands = [...realOppRoster].reverse().filter((n) => n && n !== state.player.name && !friendly.has(n));
        nemName = oppCands[0] || null;
      } else {
        const starCands = REAL_STAR_POOL.filter((n) => n && n !== state.player.name && !friendly.has(n));
        if (!isCn && starCands.length && Math.random() < 0.7) {
          nemName = pick(starCands);
        } else {
          for (let t = 0; t < 12; t += 1) {
            const tryNm = isCn ? pick(CN_SURNAMES) + pick(CN_GIVEN) : pick(EURO_NAMES);
            if (!friendly.has(tryNm) && tryNm !== state.player.name) { nemName = tryNm; break; }
          }
        }
      }
      if (nemName) {
        const nemOvr = clamp(calcOvr(state.player) + randInt(2, 7), 56, 94);
        state.rivals.nemesis = {
          name: nemName,
          clubName: opp,
          position: state.player.position === 'GK' ? 'ST' : state.player.position,
          ovr: nemOvr,
          grudge: isBlood ? 85 : 70,
          myWins: 0,
          myLosses: 0,
          quote: isBlood ? `“疯子！那就球场上见血，谁怂谁孙子！”` : `“嘴炮谁不会？球场上我让你连球都摸不到！”`,
        };
        createdNemesis = state.rivals.nemesis;
        addHighlight(state, '宿命仇敌', `因赛前狠话激怒${opp}王牌【${nemName}】，正式结下一生之敌！`);
      }
    } else if (state.rivals.nemesis && state.rivals.nemesis.clubName === opp) {
      state.rivals.nemesis.grudge = clamp(state.rivals.nemesis.grudge + (isBlood ? 25 : 12), 0, 100);
    }
  }
  return {
    heat: clubRival.heat,
    isRival: clubRival.heat >= 50,
    createdNemesis,
    msg,
    trashTalked: quoteId === 'trash' || quoteId === 'blood',
    allOutRival: quoteId === 'blood',
  };
}

// NSS 经典快捷互动：喝能量饮料 / 请队友聚餐 / 球迷互动 / 购买战靴
export function drinkNrg(state) {
  const cost = 3500;
  if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
  if (state.player.stamina >= 100) return { ok: false, reason: '体能已经是满格状态！' };
  state.player.cash -= cost;
  state.player.stamina = clamp(state.player.stamina + 35, 0, 100);
  state.player.morale = clamp(state.player.morale + 4, 0, 100);
  addLog(state, `🥤 喝下一罐冰镇能量饮料 NRG，体能 +35（当前 ${state.player.stamina}）！`);
  return { ok: true, stamina: state.player.stamina };
}

export function nssSocialAction(state, kind) {
  if (!state.relations) state.relations = { boss: 58, teammates: 60, fans: 52, sponsors: 50 };
  if (kind === 'team_dinner') {
    const cost = 15000;
    if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
    state.player.cash -= cost;
    state.relations.teammates = clamp(state.relations.teammates + 12, 10, 100);
    state.player.morale = clamp(state.player.morale + 6, 15, 100);
    addLog(state, '🥩 请全队吃烤肉聚餐！队友默契 +12，比赛里更爱给你传球啦！');
    return { ok: true, msg: '队友默契 +12 · 士气 +6' };
  }
  if (kind === 'fan_sign') {
    state.relations.fans = clamp(state.relations.fans + 10, 10, 100);
    state.player.followers += 4500;
    state.player.fame += 2;
    addLog(state, '✍️ 赛后留下给小球迷签名合影！球迷口碑 +10，粉丝 +4,500！');
    return { ok: true, msg: '球迷口碑 +10 · 粉丝 +4,500' };
  }
  if (kind === 'boss_chat') {
    state.relations.boss = clamp(state.relations.boss + 10, 10, 100);
    state.personality.discipline = clamp(state.personality.discipline + 2, 10, 100);
    addLog(state, '📋 主动找主帅加练复盘战术！主帅信任 +10，首发更稳！');
    return { ok: true, msg: '主帅信任 +10 · 自律 +2' };
  }
  return { ok: false };
}

export function buyOrEquipBoots(state, bootsId) {
  const b = BOOTS_SHOP.find((x) => x.id === bootsId);
  if (!b) return { ok: false };
  if (!state.ownedBoots) state.ownedBoots = ['basic'];
  if (!state.ownedBoots.includes(bootsId)) {
    if (state.player.cash < b.cost) return { ok: false, reason: `存款不足（需 ${formatMoney(b.cost)}）` };
    state.player.cash -= b.cost;
    state.ownedBoots.push(bootsId);
    addLog(state, `👟 购入【${b.name}】（比赛关键球成功率 +${b.bonus}%）！`);
  }
  state.equippedBoots = bootsId;
  return { ok: true, boots: b };
}

// 解析俱乐部所属国家（统一复用 inferClubCountry，彻底杜绝意大利/日本/中乙球队误累算西班牙年限！）
export function getClubCountryName(club) {
  return inferClubCountry(club || {});
}

// 发起一场可玩国家队国际比赛（友谊赛 / 世预赛 / 亚洲杯 / 欧洲杯 / 美洲杯 / 世界杯！）
export function createNationalMatchFixture(state) {
  const n = state.nat;
  const age = state.player.age;
  const oppMap = {
    亚洲: [
      { name: '日本国家队', short: '日本', strength: 77 },
      { name: '韩国国家队', short: '韩国', strength: 75 },
      { name: '澳大利亚国家队', short: '袋鼠', strength: 73 },
      { name: '伊朗国家队', short: '伊朗', strength: 74 },
      { name: '沙特国家队', short: '沙特', strength: 71 },
    ],
    欧洲: [
      { name: '法国国家队', short: '法国', strength: 87 },
      { name: '西班牙国家队', short: '西班牙', strength: 86 },
      { name: '英格兰国家队', short: '英格兰', strength: 84 },
      { name: '德国国家队', short: '德国', strength: 83 },
      { name: '葡萄牙国家队', short: '葡萄牙', strength: 83 },
    ],
    南美: [
      { name: '阿根廷国家队', short: '阿根廷', strength: 87 },
      { name: '巴西国家队', short: '巴西', strength: 85 },
      { name: '乌拉圭国家队', short: '乌拉圭', strength: 80 },
      { name: '哥伦比亚国家队', short: '哥伦', strength: 79 },
    ],
    非洲: [
      { name: '摩洛哥国家队', short: '摩洛哥', strength: 79 },
      { name: '塞内加尔国家队', short: '塞内加尔', strength: 78 },
      { name: '尼日利亚国家队', short: '尼日利亚', strength: 78 },
      { name: '科特迪瓦国家队', short: '科特迪瓦', strength: 77 },
    ],
    北美: [
      { name: '美国国家队', short: '美国', strength: 77 },
      { name: '墨西哥国家队', short: '墨西哥', strength: 75 },
      { name: '加拿大国家队', short: '加拿大', strength: 74 },
    ],
  };
  const pool = (oppMap[n.label] || oppMap.欧洲).filter((o) => !o.name.includes(n.name));
  const opp = pick(pool) || { name: '巴西国家队', short: '巴西', strength: 84 };
  const isYouth = age < 18;
  const cupTitle = isYouth
    ? `${n.label === '亚洲' ? '亚青赛' : n.label === '非洲' ? '非青赛' : '欧青赛'}淘汰赛`
    : state.seasonYear % 4 === 2
      ? '世界杯小组关键战'
      : `${getConfedCupName(n.label)}焦点战`;

  return {
    id: `nat_${Date.now()}`,
    date: addDays(state.date, 3),
    oppName: opp.name,
    oppShort: opp.short,
    oppStrength: opp.strength - (isYouth ? 14 : 0),
    isHome: Math.random() < 0.5,
    type: cupTitle,
    isKey: true,
    isNationalMatch: true,
    played: false,
    skipped: false,
    result: null,
  };
}

// 统一读取玩家当前持有的全部国籍护照（兼容旧档 secondNatCode / originNatCode 与新版多国籍 extraNatCodes）
export function getPlayerNationalities(state) {
  if (!state?.nat) return [];
  const p = state.player || {};
  const map = state.leagueSeasonsByCountry || {};
  const activeCode = state.nat.code || p.natCode || '';
  const originCode = p.originNatCode || activeCode;
  const codeSet = new Set();
  [activeCode, originCode, p.secondNatCode, ...(Array.isArray(p.extraNatCodes) ? p.extraNatCodes : [])].forEach((c) => {
    if (c && NATIONALITIES.some((n) => n.code === c)) codeSet.add(c);
  });
  const list = [...codeSet].map((code) => {
    const n = NATIONALITIES.find((x) => x.code === code);
    return {
      ...n,
      isActive: code === activeCode,
      isOrigin: code === originCode,
      seasonsPlayed: map[n.name] || 0,
    };
  });
  list.sort((a, b) => (b.isActive ? 1 : 0) - (a.isActive ? 1 : 0) || (b.isOrigin ? 1 : 0) - (a.isOrigin ? 1 : 0));
  return list;
}

function syncPlayerExtraNats(state, extraCodes) {
  const p = state.player;
  const activeCode = state.nat?.code || p.natCode || '';
  const uniq = [];
  extraCodes.forEach((c) => {
    if (!c || c === activeCode || uniq.includes(c)) return;
    if (NATIONALITIES.some((n) => n.code === c)) uniq.push(c);
  });
  p.extraNatCodes = uniq;
  p.extraNatNames = uniq.map((c) => NATIONALITIES.find((n) => n.code === c)?.name || '').filter(Boolean);
  p.secondNatCode = uniq[0] || '';
  p.secondNatName = p.extraNatNames[0] || '';
}

// 取得新国籍护照（效力满 5 季即可申领，即使已锁定国家队也可持有欧盟/多国护照！）
export function getAcquirableNationalities(state) {
  const held = new Set(getPlayerNationalities(state).map((x) => x.code));
  const map = state.leagueSeasonsByCountry || {};
  return NATIONALITIES
    .filter((n) => !held.has(n.code) && (map[n.name] || 0) >= 5)
    .map((n) => ({ ...n, seasonsPlayed: map[n.name] || 0 }));
}

export function acquireNationality(state, natCode) {
  const target = NATIONALITIES.find((n) => n.code === natCode);
  if (!target) return { ok: false, reason: '国籍无效' };
  const held = getPlayerNationalities(state);
  if (held.some((x) => x.code === target.code)) {
    return { ok: false, reason: `你已拥有【${target.name}】国籍` };
  }
  const yrs = state.leagueSeasonsByCountry?.[target.name] || 0;
  if (yrs < 5) {
    return { ok: false, reason: `须在【${target.name}】联赛效力满 5 季才可申请入籍（当前 ${yrs} 季）` };
  }
  syncPlayerExtraNats(state, [...(state.player.extraNatCodes || []), state.player.secondNatCode, target.code]);
  addHighlight(state, '多国籍护照', `效力满 ${yrs} 季后正式取得【${target.name}】国籍，升级为 ${held.length + 1} 国籍球员！`);
  addLog(state, `🛂 入籍成功！你现持有 ${held.length + 1} 本护照：${getPlayerNationalities(state).map((x) => x.name).join(' / ')}${state.player.capTied ? `（国家队代表权仍锁定【${state.nat.name}】）` : '（未锁死前可自由切换代表队）'}！`);
  state.player.fame += 6;
  return { ok: true, natName: target.name, totalCount: held.length + 1 };
}

// 获取当前可申请归化/切换的国家列表（已持多国籍未锁死可直接切换；非持有国籍须在该国联赛效力满 5 季且未锁死！）
export function getNaturalizationOptions(state) {
  if (state.player.capTied || (state.player.age >= 18 && (state.nat?.caps || 0) >= 1)) return [];
  const map = state.leagueSeasonsByCountry || {};
  const heldCodes = new Set(getPlayerNationalities(state).map((x) => x.code));
  const opts = [];
  NATIONALITIES.forEach((nat) => {
    if (nat.name === state.nat.name) return;
    const isDual = heldCodes.has(nat.code);
    const yrs = map[nat.name] || 0;
    if (isDual || yrs >= 5) {
      opts.push({ ...nat, seasonsPlayed: yrs, isDual });
    }
  });
  return opts;
}

export function switchNationality(state, natCode) {
  if (state.player.capTied || (state.player.age >= 18 && (state.nat?.caps || 0) >= 1)) {
    state.player.capTied = true;
    return { ok: false, reason: `你已代表【${state.nat.name}】出战成年国际大赛，按 FIFA 规则已锁定唯一国家队，不可再更换！` };
  }
  const target = NATIONALITIES.find((n) => n.code === natCode);
  if (!target) return { ok: false, reason: '国家无效' };
  const oldName = state.nat.name;
  const oldCode = state.player.natCode || state.nat.code;
  const prevExtras = [...(state.player.extraNatCodes || []), state.player.secondNatCode, state.player.originNatCode, oldCode].filter(Boolean);
  if (!state.player.originNatCode) state.player.originNatCode = oldCode;
  state.player.natCode = target.code;
  state.nat = {
    ...target,
    caps: 0,
    goals: 0,
    assists: 0,
    investmentTotal: state.nat.investmentTotal || 0,
    investOvrBonus: 0,
  };
  // 永久保留原有全部国籍护照，只切换当前代表出战的国家队！
  syncPlayerExtraNats(state, prevExtras);
  syncNationalTeamMetrics(state);
  addHighlight(state, '国籍抉择', `确定以【${target.name}】作为当前效力国家队（原【${oldName}】等护照仍完整保留）！`);
  addLog(state, `🌍 已切换效力国家队：${oldName} → ${target.name}（FIFA第 ${target.fifaRank} 位 · 保留全部 ${getPlayerNationalities(state).length} 本国籍护照）。`);
  state.player.fame += 14;
  state.player.followers += 28000;
  return { ok: true, oldName, newName: target.name };
}

// 与具体队友互动：喝咖啡/单练、请客送礼、队内竞争叫板！
export function interactTeammate(state, tmId, kind) {
  const tm = [...(state.club.squad || []), ...(state.club.bench || [])].find((p) => p.id === tmId && !p.isMe);
  if (!tm) return { ok: false, reason: '未找到该队友' };
  if (tm.affinity === undefined) tm.affinity = 58;
  if (!state.friendships) state.friendships = {};

  if (kind === 'coffee') {
    tm.affinity = clamp(tm.affinity + 12, 0, 100);
    state.friendships[tm.origName || tm.name] = tm.affinity;
    if (state.relations) state.relations.teammates = clamp(state.relations.teammates + 2, 10, 100);
    addLog(state, `☕ 和队友【${tm.name}】加练传球并喝了杯咖啡，关系升至 ${tm.affinity}！`);
    return { ok: true, msg: `与【${tm.name}】关系 +12（当前 ${tm.affinity}）` };
  }
  if (kind === 'gift') {
    const cost = 8000;
    if (state.player.cash < cost) return { ok: false, reason: `存款不足（需 ${formatMoney(cost)}）` };
    state.player.cash -= cost;
    tm.affinity = clamp(tm.affinity + 20, 0, 100);
    state.friendships[tm.origName || tm.name] = tm.affinity;
    state.player.morale = clamp(state.player.morale + 4, 15, 100);
    if (state.relations) state.relations.teammates = clamp(state.relations.teammates + 4, 10, 100);
    addLog(state, `🎁 请【${tm.name}】吃大餐送球衣礼物，关系飙升至 ${tm.affinity}${tm.affinity >= 75 ? '（正式成为死党兄弟！）' : ''}！`);
    return { ok: true, msg: `与【${tm.name}】关系 +20${tm.affinity >= 75 ? ' · 死党兄弟！' : ''}` };
  }
  if (kind === 'clash') {
    tm.affinity = clamp(tm.affinity - 16, 0, 100);
    state.friendships[tm.origName || tm.name] = tm.affinity;
    state.personality.ambition = clamp(state.personality.ambition + 4, 10, 100);
    state.personality.clutch = clamp(state.personality.clutch + 3, 10, 100);
    addLog(state, `🔥 在训练赛里和【${tm.name}】硬刚较劲，火药味十足（关系降至 ${tm.affinity}，野心+4）！`);
    return { ok: true, msg: `与【${tm.name}】竞争升温（关系 ${tm.affinity}）` };
  }
  return { ok: false };
}

// 退役结算与生成「足球经理模式」教练档案
export function retirePlayer(state) {
  const cs = state.careerStats;
  const avgRating = cs.apps > 0 ? Number((cs.ratingSum / cs.apps).toFixed(2)) : 6.0;
  const ovr = calcOvr(state.player);
  const score = Math.round(
    cs.goals * 3.2 + cs.assists * 2.4 + cs.mvps * 12 + state.honors.length * 48 +
    state.player.fame * 2.2 + state.nat.caps * 4 + ovr * 3
  );

  let tier = 'C';
  let title = '绿茵追梦人';
  if (score >= 1200) { tier = 'S+'; title = '历史级足坛 GOAT'; }
  else if (score >= 820) { tier = 'S'; title = '一代传奇名宿'; }
  else if (score >= 520) { tier = 'A'; title = '世界级巨星'; }
  else if (score >= 280) { tier = 'B'; title = '五大联赛悍将'; }

  state.retired = true;
  // 若提前宣布《最后一舞》谢幕巡演，额外触发纪录片票房分成 + 加速雕像/退役球衣达成！
  let docRevenue = 0;
  if (state.farewellTour?.announcedSeason) {
    docRevenue = Math.round(5000000 + Math.min(25000000, score * 16000 + state.player.fame * 25000));
    state.player.cash += docRevenue;
    if ((state.club.seasonsAtClub || 1) >= 2 || state.player.fame >= 180) {
      state.club.shirtRetired = true;
      state.club.statueEarned = true;
    }
    addHighlight(state, '最后一舞', `个人纪录片《最后一舞》全球上线，分成 +${formatMoney(docRevenue)}，正式挂靴封神！`);
  }
  state.coachProfile.savedAt = state.date;
  state.coachProfile.preferredFormation = state.club.formation;
  state.coachProfile.coachingRep = Math.round(state.coachProfile.coachingRep + state.player.fame * 0.4 + state.honors.length * 10);

  const summary = {
    id: `coach_${Date.now()}`,
    name: state.player.name,
    academyName: state.player.academyName,
    familyName: state.player.familyName || '中产小康',
    lastClub: state.club.name,
    retireAge: state.player.age,
    position: POSITIONS[state.player.position]?.name || state.player.position,
    apps: cs.apps,
    goals: cs.goals,
    assists: cs.assists,
    mvps: cs.mvps,
    avgRating,
    honorsCount: state.honors.length,
    natCaps: state.nat.caps,
    cash: state.player.cash,
    followers: state.player.followers,
    score,
    tier,
    title,
    licenseLevel: state.coachProfile.licenseLevel,
    licenseName: LICENSE_LEVELS[state.coachProfile.licenseLevel].name,
    coachingRep: state.coachProfile.coachingRep,
    preferredFormation: state.club.formation,
    statueEarned: Boolean(state.club.statueEarned),
    shirtRetired: Boolean(state.club.shirtRetired),
    docRevenue,
    farewellTour: state.farewellTour ? { ...state.farewellTour } : null,
    ownedClubSnapshot: state.empire?.ownedClub
      ? JSON.parse(JSON.stringify(state.empire.ownedClub))
      : null,
    brothersList: getBrotherPartners(state).slice(0, 6),
  };
  state.retirementSummary = summary;
  return summary;
}
