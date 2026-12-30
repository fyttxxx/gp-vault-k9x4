// 足球经理（FM）深度主帅模式引擎
// 独立存档、165+ 俱乐部 / 1,880+ 真实球员、多线赛事（联赛+新欧冠瑞士轮+国内杯赛+超级杯+超级大世俱杯小组→淘汰赛）、
// 深度战术板、实时换人指挥、球探筛选、转会议价、AI主动报价、外租练级、设施扩建、教练组、财政账本、下课与全球帅位竞聘

import { REAL_SQUADS_FULL } from './realPlayersData.js?b=93d997a463';
import { REAL_SQUADS_EXTRA } from './realPlayersDataMore.js?b=93d997a463';
import { REAL_SQUADS_BATCH3 } from './realPlayersDataBatch3.js?b=93d997a463';
import { REAL_SQUADS_BATCH4 } from './realPlayersDataBatch4.js?b=93d997a463';
import { REAL_SQUADS_COMPLETE_A } from './realPlayersDataCompleteA.js?b=93d997a463';
import { REAL_SQUADS_COMPLETE_B } from './realPlayersDataCompleteB.js?b=93d997a463';
import { REAL_SQUADS_WORLD_C } from './realPlayersDataWorldC.js?b=93d997a463';
import { POSITIONS, calibrateRealPlayerOvr } from './config.js?b=93d997a463';
import { WORLD_LEAGUES } from './leagues.js?b=93d997a463';
import { LEAGUE_META_MAP, getCountryPyramid } from './leaguePyramids.js?b=93d997a463';
import { randInt, pick, clamp, formatMoney, getRealClubStrength } from './engine.js?b=93d997a463';

export const FM_ALL_SQUADS = {
  ...REAL_SQUADS_FULL,
  ...REAL_SQUADS_EXTRA,
  ...REAL_SQUADS_BATCH3,
  ...REAL_SQUADS_BATCH4,
  ...REAL_SQUADS_COMPLETE_A,
  ...REAL_SQUADS_COMPLETE_B,
  ...REAL_SQUADS_WORLD_C,
};

const FM_SAVE_KEY = 'green_pitch_fm_save_v1';

// ==================== 阵型 / 理念 / 微调滑块 ====================
export const FM_FORMATIONS = [
  { id: '4-3-3', label: '4-3-3 控球三叉戟', atk: 4, def: 1, slots: { GK: 1, CB: 3, CDM: 1, CM: 2, LW: 1, RW: 1, ST: 2 }, desc: '边锋爆破，攻守平衡经典阵' },
  { id: '4-2-3-1', label: '4-2-3-1 现代全能', atk: 3, def: 3, slots: { GK: 1, CB: 3, CDM: 2, CM: 1, CAM: 1, LW: 1, RW: 1, ST: 1 }, desc: '双后腰稳固，前腰自由串联' },
  { id: '4-4-2', label: '4-4-2 经典双锋', atk: 4, def: 2, slots: { GK: 1, CB: 4, CM: 2, LW: 1, RW: 1, ST: 2 }, desc: '简洁直接，快速两翼齐飞' },
  { id: '3-5-2', label: '3-5-2 翼卫狂潮', atk: 5, def: 0, slots: { GK: 1, CB: 3, CDM: 1, CM: 2, CAM: 1, LW: 1, ST: 2 }, desc: '中场人数碾压，翼卫往返狂奔' },
  { id: '5-3-2', label: '5-3-2 铁血防反', atk: -1, def: 6, slots: { GK: 1, CB: 5, CDM: 1, CM: 2, ST: 2 }, desc: '扎紧篱笆，专克豪门传控' },
  { id: '4-1-4-1', label: '4-1-4-1 窒息控场', atk: 2, def: 4, slots: { GK: 1, CB: 4, CDM: 1, CM: 2, LW: 1, RW: 1, ST: 1 }, desc: '单后腰扫荡，中场层层绞杀' },
];

export const FM_TACTICS = [
  { id: 'gegenpress', label: '⚡ 高位逼抢', atk: 5, def: 1, stamCost: 8, counters: ['tikitaka'], weakTo: ['counter'], desc: '前场疯抢就地反击，体能消耗大' },
  { id: 'tikitaka', label: '🧠 极致传控', atk: 3, def: 3, stamCost: 4, counters: ['parkbus'], weakTo: ['gegenpress'], desc: '短传渗透掌控球权，攻守最稳' },
  { id: 'counter', label: '🏹 防反利刃', atk: 2, def: 4, stamCost: 5, counters: ['gegenpress', 'nomercy'], weakTo: ['wingplay'], desc: '让出球权抓身后，专杀压上强队' },
  { id: 'parkbus', label: '🚌 铁血大巴', atk: -2, def: 7, stamCost: 4, counters: ['wingplay'], weakTo: ['tikitaka'], desc: '全员退守禁区，极限守平/偷鸡' },
  { id: 'wingplay', label: '🌪️ 两翼齐飞', atk: 4, def: 2, stamCost: 6, counters: ['counter'], weakTo: ['parkbus'], desc: '边路拉满下底传中，专打肋部空当' },
  { id: 'nomercy', label: '🚜 战车狂轰', atk: 8, def: -2, stamCost: 10, counters: ['parkbus'], weakTo: ['counter'], desc: '领先 3 球也不收手，狂轰滥炸！' },
];

export const FM_SLIDERS = [
  { key: 'tempo', label: '进攻节奏', low: '耐心慢倒', high: '闪电提速' },
  { key: 'directness', label: '传递方式', low: '短传渗透', high: '长传直吊' },
  { key: 'pressing', label: '压迫强度', low: '半场收缩', high: '全场疯抢' },
  { key: 'defLine', label: '防线高度', low: '深位退守', high: '高位造越位' },
  { key: 'tackling', label: '拼抢尺度', low: '文明避牌', high: '铁血飞铲' },
];

export const FM_TRAINING_FOCUSES = [
  { id: 'balanced', label: '⚖️ 均衡备战', desc: '全属性小幅成长，体能恢复适中', stamDelta: 7, famDelta: 3, growthBonus: 1 },
  { id: 'attack', label: '🎯 射门渗透', desc: '前场进攻球员成长加快，进球率小幅提升', stamDelta: 4, famDelta: 2, growthBonus: 1.5, tag: 'atk' },
  { id: 'defense', label: '🛡️ 防守站位', desc: '后防线默契与抢断提高，丢球率下降', stamDelta: 5, famDelta: 3, growthBonus: 1.5, tag: 'def' },
  { id: 'fitness', label: '🏃 体能拉练', desc: '全队快速恢复体能，降低下场受伤风险', stamDelta: 15, famDelta: 1, growthBonus: 0.6 },
  { id: 'tactics', label: '📋 战术磨合', desc: '战术熟练度暴涨 +9，减少生疏失误', stamDelta: 6, famDelta: 9, growthBonus: 0.8 },
  { id: 'youth', label: '🌱 青春特训', desc: '21岁以下小将潜力兑现速度翻倍！', stamDelta: 5, famDelta: 2, growthBonus: 1, tag: 'youth' },
  { id: 'rest', label: '🛌 轻训休整', desc: '体能大幅恢复 +22，全队士气 +4', stamDelta: 22, famDelta: 0, growthBonus: 0, moraleDelta: 4 },
];

export const FM_FACILITIES = [
  { key: 'stadium', label: '🏟️ 球场扩建', maxLv: 5, baseCost: 12000000, desc: '每级增加主场门票收入 +45%' },
  { key: 'training', label: '🏋️ 训练中心', maxLv: 5, baseCost: 9000000, desc: '每级加速全队 CA 成长与熟练度' },
  { key: 'medical', label: '🏥 医疗中心', maxLv: 5, baseCost: 7000000, desc: '每级降低伤病概率并加速复出' },
  { key: 'scouting', label: '🔭 球探网络', maxLv: 5, baseCost: 6000000, desc: '每级提高球探准确度并拓宽市场' },
  { key: 'academy', label: '🌱 青训基地', maxLv: 5, baseCost: 8500000, desc: '每级大幅提高提拔青训妖人 PA' },
];

export const FM_STAFF_ROLES = [
  { key: 'assistant', label: '🧠 首席助教', maxLv: 5, baseCost: 2500000, desc: '提升战术熟练度增长与临场加成' },
  { key: 'fitness', label: '💪 体能教练', maxLv: 5, baseCost: 2000000, desc: '降低比赛体能消耗并加快恢复' },
  { key: 'gkCoach', label: '🧤 门将教练', maxLv: 5, baseCost: 1800000, desc: '提高门将扑救稳定度，减少丢球' },
  { key: 'dof', label: '💼 体育总监', maxLv: 5, baseCost: 3000000, desc: '买人压价 4%/级，卖人溢价 5%/级' },
];

export const FM_LICENSES = [
  { lv: 1, name: '亚足联/欧足联 C级', short: 'C级', strBonus: 0, repBonus: 0, needWins: 0, cost: 0, desc: '基础执教资格，可执教中超/巴甲/荷甲等入门俱乐部' },
  { lv: 2, name: 'UEFA B级教练证', short: 'B级', strBonus: 0.6, repBonus: 5, needWins: 4, cost: 1500000, desc: '战力 +0.6 · 解锁葡超/荷甲/巴甲传统强队' },
  { lv: 3, name: 'UEFA A级教练证', short: 'A级', strBonus: 1.3, repBonus: 10, needWins: 10, cost: 3500000, desc: '战力 +1.3 · 解锁五大联赛劲旅帅位' },
  { lv: 4, name: 'UEFA Pro 职业级执照', short: 'Pro级', strBonus: 2.2, repBonus: 16, needWins: 20, cost: 8000000, desc: '战力 +2.2 · 解锁皇马/巴萨/曼城/拜仁等顶级豪门！' },
  { lv: 5, name: '欧足联传奇大师级', short: '大师级', strBonus: 3.2, repBonus: 24, needWins: 35, cost: 15000000, desc: '战力 +3.2 · 战术大师光环，声望威慑全球！' },
];

export function inferFmLicenseLv(licenseName = '') {
  const n = String(licenseName || '');
  if (/大师|传奇|Master/i.test(n)) return 5;
  if (/Pro|职业|Lv\.?4/i.test(n)) return 4;
  if (/A级|Lv\.?3/i.test(n)) return 3;
  if (/B级|Lv\.?2/i.test(n)) return 2;
  return 1;
}

export function getFmLicenseMeta(lv = 1) {
  return FM_LICENSES.find((l) => l.lv === clamp(Number(lv) || 1, 1, 5)) || FM_LICENSES[0];
}

export function getRequiredLicenseForClub(meta) {
  const minRep = meta?.minRep || 0;
  if (minRep >= 50) return 4; // 顶级豪门需 UEFA Pro 职业级执照
  if (minRep >= 30) return 3; // 五大联赛劲旅需 A 级
  if (minRep >= 15) return 2; // 洲际传统强队需 B 级
  return 1;
}

// ==================== 12支可执教真实国家队（支持与俱乐部双职位兼任！） ====================
export const FM_NATIONAL_TEAMS = [
  { name: '中国', conf: '亚洲', cup: '亚洲杯', fifaRank: 78, str: 67, minRep: 0, minLic: 1 },
  { name: '日本', conf: '亚洲', cup: '亚洲杯', fifaRank: 15, str: 77, minRep: 18, minLic: 2 },
  { name: '韩国', conf: '亚洲', cup: '亚洲杯', fifaRank: 23, str: 76, minRep: 16, minLic: 2 },
  { name: '葡萄牙', conf: '欧洲', cup: '欧洲杯', fifaRank: 7, str: 84, minRep: 35, minLic: 3 },
  { name: '荷兰', conf: '欧洲', cup: '欧洲杯', fifaRank: 8, str: 83, minRep: 32, minLic: 3 },
  { name: '意大利', conf: '欧洲', cup: '欧洲杯', fifaRank: 9, str: 83, minRep: 32, minLic: 3 },
  { name: '德国', conf: '欧洲', cup: '欧洲杯', fifaRank: 10, str: 85, minRep: 40, minLic: 3 },
  { name: '英格兰', conf: '欧洲', cup: '欧洲杯', fifaRank: 4, str: 86, minRep: 45, minLic: 4 },
  { name: '巴西', conf: '南美', cup: '美洲杯', fifaRank: 5, str: 85, minRep: 45, minLic: 4 },
  { name: '法国', conf: '欧洲', cup: '欧洲杯', fifaRank: 2, str: 85, minRep: 50, minLic: 4 },
  { name: '阿根廷', conf: '南美', cup: '美洲杯', fifaRank: 1, str: 84, minRep: 52, minLic: 4 },
  { name: '西班牙', conf: '欧洲', cup: '欧洲杯', fifaRank: 3, str: 85, minRep: 50, minLic: 4 },
];

export function buildFmNatSquad(natName, fm = null) {
  const fromWorld = [];
  const seen = new Set();
  // 优先纳入玩家当前俱乐部里同国籍的球员（包含提拔的妖人！）
  if (fm?.squad?.length) {
    fm.squad.filter((p) => p.nat === natName).forEach((p) => {
      seen.add(p.name);
      fromWorld.push({ name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, pa: p.pa, club: fm.clubName, starter: false });
    });
  }
  Object.entries(FM_ALL_SQUADS).forEach(([club, roster]) => {
    roster.forEach(([name, pos, age, ovr, pa, nat]) => {
      if (nat === natName && !seen.has(name)) {
        seen.add(name);
        const cal = calibrateRealPlayerOvr(ovr, pa, nat);
        fromWorld.push({ name, pos, age, ovr: cal.ovr, pa: cal.pa, club, starter: false });
      }
    });
  });
  fromWorld.sort((a, b) => b.ovr - a.ovr);
  const picked = fromWorld.slice(0, 18);
  // 若真实球员库某国不足 11 人，补足本土实力球员
  const meta = FM_NATIONAL_TEAMS.find((t) => t.name === natName) || { str: 70 };
  while (picked.length < 14) {
    const idx = picked.length + 1;
    const pos = pick(['GK', 'CB', 'CM', 'ST', 'LW', 'RW', 'CDM']);
    picked.push({ name: `${natName}国脚${pos}${idx}`, pos, age: randInt(21, 29), ovr: clamp(meta.str + randInt(-5, 3), 62, 82), pa: meta.str + 4, club: '国内联赛', starter: false });
  }
  picked.slice(0, 11).forEach((p) => { p.starter = true; });
  return picked;
}

export function getFmNatOffers(fm) {
  const rep = (fm?.rep || 15) + (fm?.trophies?.length || 0) * 6;
  const licLv = fm?.licenseLv || 1;
  return FM_NATIONAL_TEAMS.map((t) => ({
    ...t,
    eligible: rep >= t.minRep && licLv >= t.minLic,
    lockReason: licLv < t.minLic ? `需 ${getFmLicenseMeta(t.minLic).short} 执照` : '声望不足',
  }));
}

export function takeFmNatJob(fm, natName) {
  const meta = FM_NATIONAL_TEAMS.find((t) => t.name === natName);
  if (!meta) return { ok: false, reason: '未知国家队' };
  const squad = buildFmNatSquad(natName, fm);
  fm.natJob = {
    name: meta.name,
    conf: meta.conf,
    cupName: meta.cup,
    fifaRank: meta.fifaRank,
    str: meta.str,
    caps: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    squad,
    campaign: null,
    logs: [],
  };
  addFmLog(fm, `🌍 兼任官宣！正式出任【${meta.name}国家队】主教练（与 ${fm.clubName} 双职位兼任！）`);
  return { ok: true, natJob: fm.natJob };
}

export function resignFmNatJob(fm) {
  if (!fm.natJob) return false;
  const name = fm.natJob.name;
  fm.natJob = null;
  addFmLog(fm, `🚪 已卸任【${name}国家队】主教练职务，专注俱乐部执教。`);
  return true;
}

export function getFmOlympicCandidates(fm) {
  const nj = fm?.natJob;
  if (!nj) return { u23: [], overage: [], selected: [] };
  const pool = [...(nj.squad || [])];
  const seen = new Set(pool.map((p) => p.name));
  // 额外补入本国俱乐部/世界库里高顺位的 U23 新星与老将
  if (fm?.squad?.length) {
    fm.squad.filter((p) => p.nat === nj.name && !seen.has(p.name)).forEach((p) => {
      seen.add(p.name);
      pool.push({ name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, pa: p.pa, club: fm.clubName });
    });
  }
  const u23 = pool.filter((p) => (p.age || 24) <= 23).sort((a, b) => b.ovr - a.ovr);
  const overage = pool.filter((p) => (p.age || 24) >= 24).sort((a, b) => b.ovr - a.ovr);
  const selected = Array.isArray(nj.olympicOverage) ? nj.olympicOverage.slice(0, 3) : [];
  return { u23, overage, selected };
}

export function toggleFmOlympicOverage(fm, playerName) {
  const nj = fm?.natJob;
  if (!nj) return { ok: false, reason: '请先兼任国家队主教练' };
  if (!Array.isArray(nj.olympicOverage)) nj.olympicOverage = [];
  const idx = nj.olympicOverage.indexOf(playerName);
  if (idx >= 0) {
    nj.olympicOverage.splice(idx, 1);
    return { ok: true, added: false, selected: [...nj.olympicOverage] };
  }
  if (nj.olympicOverage.length >= 3) {
    return { ok: false, reason: '奥运男足最多只能挑选 3 名超龄球员！请先移出 1 人。' };
  }
  const cand = getFmOlympicCandidates(fm).overage.find((p) => p.name === playerName);
  if (!cand) return { ok: false, reason: '该球员不属于可征召的超龄（≥24岁）名单' };
  nj.olympicOverage.push(playerName);
  return { ok: true, added: true, selected: [...nj.olympicOverage] };
}

export function startFmNatCampaign(fm, tourType = 'cup') {
  const nj = fm.natJob;
  if (!nj) return { ok: false, reason: '请先接受某支国家队的执教邀约！' };
  const isOly = tourType === 'olympic';
  const label = isOly ? '奥运男足' : tourType === 'wc' ? '世界杯' : nj.cupName;
  const pool = FM_NATIONAL_TEAMS.filter((t) => t.name !== nj.name);
  const strCut = isOly ? 8 : 0;
  const groupOpps = shuffleFmArr(pool).slice(0, 3).map((t, idx) => ({
    id: `nat_g_${idx + 1}`, stage: 'group', label: `${label}小组第${idx + 1}轮`,
    oppName: isOly ? `${t.name}U23` : t.name, oppStr: Math.max(58, t.str - strCut), played: false, result: null,
  }));
  let overageNames = [];
  if (isOly) {
    const cands = getFmOlympicCandidates(fm);
    overageNames = cands.selected.length ? [...cands.selected] : cands.overage.slice(0, 3).map((p) => p.name);
    nj.olympicOverage = overageNames;
  }
  nj.campaign = {
    tourType, label, phase: 'group',
    isOlympic: isOly,
    overageNames,
    played: 0, won: 0, draw: 0, loss: 0, pts: 0, gd: 0,
    fixtures: groupOpps,
    beaten: [],
  };
  addFmLog(fm, isOly
    ? `🏅 率领【${nj.name}国奥U23】出征【奥运男足】！超龄三人组：${overageNames.join('、') || '暂无'}！`
    : `🏆 率领【${nj.name}国家队】出征【${label}】！小组赛抽签揭晓！`);
  return { ok: true, campaign: nj.campaign };
}

export function playFmNatMatch(fm, tacticOrder = 'balanced') {
  const nj = fm.natJob;
  const camp = nj?.campaign;
  if (!nj || !camp) return { ok: false, reason: '当前无进行中的国家队赛事' };
  const fix = camp.fixtures.find((f) => !f.played);
  if (!fix) return { ok: false, reason: '本届大赛已结束' };

  const starters = (nj.squad || []).filter((p) => p.starter);
  const squadAvg = starters.length ? starters.reduce((a, b) => a + b.ovr, 0) / starters.length : nj.str;
  const licBonus = (getFmLicenseMeta(fm.licenseLv || 1).strBonus || 0) * 0.65;
  const myStr = Math.round((squadAvg * 0.6 + nj.str * 0.4 + licBonus) * 10) / 10;
  const atkMod = tacticOrder === 'attack' ? 1.8 : tacticOrder === 'defend' ? -1.0 : 0.4;
  const defMod = tacticOrder === 'defend' ? 1.8 : tacticOrder === 'attack' ? -0.8 : 0.4;
  const diff = myStr - fix.oppStr + atkMod;
  const myG = Math.max(0, Math.round(Math.max(0, 1.2 + diff * 0.13) + (Math.random() - 0.38) * 1.8));
  const oppG = Math.max(0, Math.round(Math.max(0, 1.15 - (myStr - fix.oppStr + defMod) * 0.12) + (Math.random() - 0.38) * 1.7));

  fix.played = true;
  let shootout = null;
  let wonTie = myG > oppG;
  if (fix.stage !== 'group' && myG === oppG) {
    shootout = simulatePenaltyShootout(myStr, fix.oppStr);
    wonTie = shootout.won;
  }
  fix.result = { myG, oppG, wonTie, shootout };

  nj.caps += 1;
  if (myG > oppG) nj.wins += 1;
  else if (myG === oppG) nj.draws += 1;
  else nj.losses += 1;
  // 实时更新 FIFA 排名（奥运男足属国奥赛事，不影响成年队 FIFA 排名！）
  if (!camp.isOlympic) {
    if (myG > oppG) nj.fifaRank = Math.max(1, nj.fifaRank - (fix.oppStr >= myStr ? 3 : 1));
    else if (myG < oppG) nj.fifaRank = Math.min(180, nj.fifaRank + 2);
  }

  nj.logs.unshift(`${fix.label}：${myG}-${oppG} vs ${fix.oppName}${shootout ? `（点球 ${shootout.myScore}-${shootout.oppScore}）` : ''}`);
  if (nj.logs.length > 10) nj.logs.length = 10;

  let summaryMsg = `${fix.label}：${nj.name} ${myG} - ${oppG} ${fix.oppName}${shootout ? `（点球 ${shootout.myScore}-${shootout.oppScore}）` : ''}`;

  if (fix.stage === 'group') {
    camp.played += 1;
    camp.gd += (myG - oppG);
    if (myG > oppG) { camp.won += 1; camp.pts += 3; camp.beaten.push(fix.oppName); }
    else if (myG === oppG) { camp.draw += 1; camp.pts += 1; }
    else camp.loss += 1;

    if (camp.played >= 3) {
      if (camp.pts >= 4 || (camp.pts === 3 && camp.gd >= 0)) {
        const nextStage = camp.tourType === 'wc' ? 'r16' : 'qf';
        const nextLabel = nextStage === 'r16' ? `${camp.label}16强` : `${camp.label}8强`;
        const opp = pick(FM_NATIONAL_TEAMS.filter((t) => t.name !== nj.name && !camp.beaten.includes(t.name)));
        camp.phase = nextStage;
        const oStr = camp.isOlympic ? Math.max(58, opp.str - 8) : opp.str;
        camp.fixtures.push({ id: `nat_${nextStage}`, stage: nextStage, label: nextLabel, oppName: camp.isOlympic ? `${opp.name}U23` : opp.name, oppStr: oStr, played: false, result: null });
        summaryMsg += ` · 🎉 小组出线！下轮 vs ${camp.isOlympic ? `${opp.name}U23` : opp.name}！`;
      } else {
        camp.phase = 'eliminated';
        summaryMsg += ` · 💔 小组赛仅积 ${camp.pts} 分遗憾出局！`;
      }
    }
  } else if (fix.stage === 'bronze') {
    if (wonTie) {
      camp.phase = 'champion';
      const title = `🥉 ${camp.label}铜牌（国奥主帅）`;
      fm.trophies.push({ year: fm.seasonYear, club: `${nj.name}国奥`, title });
      fm.rep = clamp((fm.rep || 20) + 10, 0, 100);
      addFmLog(fm, `🥉 拼下奖牌！率【${nj.name}国奥】夺得【${title}】！`);
      summaryMsg += ` · 🥉 勇夺奥运铜牌！`;
    } else {
      camp.phase = 'eliminated';
      summaryMsg += ` · 💔 铜牌战惜败，获得奥运第 4 名。`;
    }
  } else if (!wonTie && camp.isOlympic && fix.stage === 'semi') {
    const opp = pick(FM_NATIONAL_TEAMS.filter((t) => t.name !== nj.name && !camp.beaten.includes(t.name)));
    camp.phase = 'bronze';
    camp.fixtures.push({ id: 'nat_bronze', stage: 'bronze', label: `${camp.label}铜牌战`, oppName: `${opp.name}U23`, oppStr: Math.max(58, opp.str - 8), played: false, result: null });
    summaryMsg += ` · 💔 半决赛惜败，将与 ${opp.name}U23 争夺铜牌！`;
  } else if (!wonTie && camp.isOlympic && fix.stage === 'final') {
    camp.phase = 'champion';
    const title = `🥈 ${camp.label}银牌（国奥主帅）`;
    fm.trophies.push({ year: fm.seasonYear, club: `${nj.name}国奥`, title });
    fm.rep = clamp((fm.rep || 20) + 12, 0, 100);
    addFmLog(fm, `🥈 遗憾屈居亚军！率【${nj.name}国奥】获得【${title}】！`);
    summaryMsg += ` · 🥈 斩获奥运银牌！`;
  } else if (!wonTie) {
    camp.phase = 'eliminated';
    summaryMsg += ` · 💔 止步${fix.label}！`;
  } else {
    camp.beaten.push(fix.oppName);
    const pool = FM_NATIONAL_TEAMS.filter((t) => t.name !== nj.name && !camp.beaten.includes(t.name));
    const sortDesc = [...(pool.length ? pool : FM_NATIONAL_TEAMS.filter((t) => t.name !== nj.name))].sort((a, b) => b.str - a.str);
    const strCut = camp.isOlympic ? 8 : 0;
    const fmtOpp = (o) => (camp.isOlympic ? `${o.name}U23` : o.name);
    if (fix.stage === 'r16') {
      const opp = pick(sortDesc.slice(0, Math.max(4, Math.floor(sortDesc.length * 0.7))));
      camp.phase = 'qf';
      camp.fixtures.push({ id: 'nat_qf', stage: 'qf', label: `${camp.label}8强`, oppName: fmtOpp(opp), oppStr: Math.max(58, opp.str - strCut), played: false, result: null });
      summaryMsg += ` · 🎉 晋级 8 强！对手 ${fmtOpp(opp)}`;
    } else if (fix.stage === 'qf') {
      const opp = pick(sortDesc.slice(0, Math.max(3, Math.floor(sortDesc.length * 0.55))));
      camp.phase = 'semi';
      camp.fixtures.push({ id: 'nat_sf', stage: 'semi', label: `${camp.label}半决赛`, oppName: fmtOpp(opp), oppStr: Math.max(58, opp.str - strCut), played: false, result: null });
      summaryMsg += ` · 🔥 杀入半决赛！对手 ${fmtOpp(opp)}`;
    } else if (fix.stage === 'semi') {
      const opp = pick(sortDesc.slice(0, Math.max(2, Math.floor(sortDesc.length * 0.4))));
      camp.phase = 'final';
      camp.fixtures.push({ id: 'nat_final', stage: 'final', label: `${camp.label}决赛`, oppName: fmtOpp(opp), oppStr: Math.max(58, opp.str - strCut), played: false, result: null });
      summaryMsg += ` · 👑 挺进决赛！决战 ${fmtOpp(opp)}`;
    } else if (fix.stage === 'final') {
      camp.phase = 'champion';
      const title = camp.isOlympic
        ? `🥇 ${camp.label}金牌（国奥主帅）`
        : camp.tourType === 'wc' ? '👑 世界杯冠军（国家队主帅）' : `🏆 ${camp.label}冠军（国家队主帅）`;
      fm.trophies.push({ year: fm.seasonYear, club: camp.isOlympic ? `${nj.name}国奥` : `${nj.name}国家队`, title });
      fm.rep = clamp((fm.rep || 20) + (camp.tourType === 'wc' ? 25 : camp.isOlympic ? 18 : 15), 0, 100);
      if (!camp.isOlympic) {
        nj.fifaRank = camp.tourType === 'wc' ? Math.min(nj.fifaRank, 6) : Math.min(nj.fifaRank, Math.max(8, nj.fifaRank - 8));
      }
      addFmLog(fm, `👑 举国欢庆！兼任主帅率【${nj.name}${camp.isOlympic ? '国奥' : ''}】夺得【${title}】！`);
      summaryMsg += ` · 👑 ${camp.isOlympic ? '奥运夺金封神！！' : '夺冠封神！！'}`;
    }
  }
  checkFmAchievements(fm);
  return { ok: true, msg: summaryMsg, wonTie, shootout };
}

export const FM_ACHIEVEMENTS = [
  { id: 'first_win', title: '执教首胜', desc: '拿下主帅生涯第 1 场胜利', check: (fm) => (fm.careerStats?.wins || 0) >= 1 },
  { id: 'wins_20', title: '战术大师', desc: '累计取得 20 场正式比赛胜利', check: (fm) => (fm.careerStats?.wins || 0) >= 20 },
  { id: 'league_champ', title: '联赛之王', desc: '率队夺得联赛冠军', check: (fm) => (fm.trophies || []).some((t) => /联赛冠军/.test(t.title)) },
  { id: 'euro_champ', title: '洲际霸主', desc: '率队夺得欧冠/亚冠/解放者杯冠军', check: (fm) => (fm.trophies || []).some((t) => /(欧冠|亚冠|解放者杯)冠军/.test(t.title)) },
  { id: 'cwc_champ', title: '世界之巅', desc: '夺得超级大世俱杯冠军', check: (fm) => (fm.trophies || []).some((t) => /世俱杯冠军/.test(t.title)) },
  { id: 'treble', title: '三冠王传说', desc: '单赛季夺得联赛 + 杯赛 + 洲际杯', check: (fm) => (fm.careerStats?.trebles || 0) >= 1 },
  { id: 'big_spend', title: '亿欧豪掷', desc: '单笔引援花费 ≥ 8,000 万', check: (fm) => (fm.careerStats?.biggestBuy || 0) >= 80000000 },
  { id: 'wonderkid', title: '伯乐慧眼', desc: '提拔或签下 PA ≥ 88 的妖人', check: (fm) => (fm.squad || []).some((p) => (p.pa || 0) >= 88 && p.age <= 21) },
  { id: 'journeyman', title: '环球名帅', desc: '执教过 ≥ 2 家不同俱乐部', check: (fm) => new Set((fm.jobHistory || []).map((h) => h.club)).size >= 2 },
  { id: 'goals_100', title: '攻势风暴', desc: '主帅生涯球队累计进球 ≥ 100', check: (fm) => (fm.careerStats?.goalsFor || 0) >= 100 },
];

// 真实联赛简称映射，统一复用 js/leagues.js 的 WORLD_LEAGUES（彻底消除球员/经理模式两张皮！）
const CORE_FM_CLUBS = [
  // 西甲
  { name: '巴塞罗那', league: '西甲', country: '西班牙', region: '欧洲', budget: 95000000, wageCap: 4200000, targetRank: 2, minRep: 55 },
  { name: '皇家马德里', league: '西甲', country: '西班牙', region: '欧洲', budget: 145000000, wageCap: 5000000, targetRank: 1, minRep: 65 },
  { name: '马德里竞技', league: '西甲', country: '西班牙', region: '欧洲', budget: 72000000, wageCap: 3000000, targetRank: 3, minRep: 40 },
  { name: '毕尔巴鄂竞技', league: '西甲', country: '西班牙', region: '欧洲', budget: 35000000, wageCap: 1500000, targetRank: 6, minRep: 20 },
  // 英超
  { name: '曼彻斯特城', league: '英超', country: '英格兰', region: '欧洲', budget: 165000000, wageCap: 5200000, targetRank: 1, minRep: 65 },
  { name: '利物浦', league: '英超', country: '英格兰', region: '欧洲', budget: 115000000, wageCap: 4300000, targetRank: 2, minRep: 55 },
  { name: '阿森纳', league: '英超', country: '英格兰', region: '欧洲', budget: 120000000, wageCap: 4000000, targetRank: 2, minRep: 50 },
  { name: '切尔西', league: '英超', country: '英格兰', region: '欧洲', budget: 130000000, wageCap: 4100000, targetRank: 4, minRep: 45 },
  { name: '曼联', league: '英超', country: '英格兰', region: '欧洲', budget: 105000000, wageCap: 4000000, targetRank: 4, minRep: 45 },
  { name: '布莱顿', league: '英超', country: '英格兰', region: '欧洲', budget: 48000000, wageCap: 1700000, targetRank: 7, minRep: 18 },
  // 德甲
  { name: '拜仁慕尼黑', league: '德甲', country: '德国', region: '欧洲', budget: 110000000, wageCap: 4200000, targetRank: 1, minRep: 58 },
  { name: '勒沃库森', league: '德甲', country: '德国', region: '欧洲', budget: 65000000, wageCap: 2300000, targetRank: 2, minRep: 35 },
  { name: '多特蒙德', league: '德甲', country: '德国', region: '欧洲', budget: 68000000, wageCap: 2500000, targetRank: 3, minRep: 35 },
  // 意甲
  { name: '国际米兰', league: '意甲', country: '意大利', region: '欧洲', budget: 65000000, wageCap: 3000000, targetRank: 1, minRep: 45 },
  { name: 'AC米兰', league: '意甲', country: '意大利', region: '欧洲', budget: 58000000, wageCap: 2600000, targetRank: 3, minRep: 35 },
  { name: '尤文图斯', league: '意甲', country: '意大利', region: '欧洲', budget: 62000000, wageCap: 2800000, targetRank: 3, minRep: 40 },
  { name: '那不勒斯', league: '意甲', country: '意大利', region: '欧洲', budget: 52000000, wageCap: 2200000, targetRank: 4, minRep: 30 },
  // 法甲
  { name: '巴黎圣日耳曼', league: '法甲', country: '法国', region: '欧洲', budget: 155000000, wageCap: 4800000, targetRank: 1, minRep: 55 },
  { name: '摩纳哥', league: '法甲', country: '法国', region: '欧洲', budget: 45000000, wageCap: 1800000, targetRank: 3, minRep: 20 },
  // 葡超 / 荷甲
  { name: '本菲卡', league: '葡超', country: '葡萄牙', region: '欧洲', budget: 42000000, wageCap: 1500000, targetRank: 1, minRep: 22 },
  { name: '波尔图', league: '葡超', country: '葡萄牙', region: '欧洲', budget: 32000000, wageCap: 1300000, targetRank: 2, minRep: 20 },
  { name: '葡萄牙体育', league: '葡超', country: '葡萄牙', region: '欧洲', budget: 36000000, wageCap: 1400000, targetRank: 1, minRep: 20 },
  { name: '阿贾克斯', league: '荷甲', country: '荷兰', region: '欧洲', budget: 38000000, wageCap: 1400000, targetRank: 1, minRep: 18 },
  { name: '埃因霍温', league: '荷甲', country: '荷兰', region: '欧洲', budget: 35000000, wageCap: 1300000, targetRank: 1, minRep: 18 },
  { name: '费耶诺德', league: '荷甲', country: '荷兰', region: '欧洲', budget: 28000000, wageCap: 1100000, targetRank: 2, minRep: 12 },
  // 沙特联 / 日职联 / 中超
  { name: '利雅得新月', league: '沙特联', country: '沙特', region: '亚洲', budget: 140000000, wageCap: 4500000, targetRank: 1, minRep: 35 },
  { name: '利雅得胜利', league: '沙特联', country: '沙特', region: '亚洲', budget: 125000000, wageCap: 4300000, targetRank: 2, minRep: 35 },
  { name: '神户胜利船', league: '日职联', country: '日本', region: '亚洲', budget: 20000000, wageCap: 900000, targetRank: 2, minRep: 10 },
  { name: '横滨水手', league: '日职联', country: '日本', region: '亚洲', budget: 18000000, wageCap: 850000, targetRank: 3, minRep: 8 },
  { name: '上海海港', league: '中超', country: '中国', region: '亚洲', budget: 18000000, wageCap: 850000, targetRank: 2, minRep: 0 },
  { name: '山东泰山', league: '中超', country: '中国', region: '亚洲', budget: 15000000, wageCap: 750000, targetRank: 3, minRep: 0 },
  { name: '上海申花', league: '中超', country: '中国', region: '亚洲', budget: 14000000, wageCap: 700000, targetRank: 3, minRep: 0 },
  // 巴甲 / 阿甲
  { name: '弗拉门戈', league: '巴甲', country: '巴西', region: '南美', budget: 48000000, wageCap: 1800000, targetRank: 1, minRep: 22 },
  { name: '帕尔梅拉斯', league: '巴甲', country: '巴西', region: '南美', budget: 44000000, wageCap: 1700000, targetRank: 2, minRep: 20 },
  { name: '桑托斯', league: '巴甲', country: '巴西', region: '南美', budget: 26000000, wageCap: 1100000, targetRank: 5, minRep: 10 },
  { name: '博卡青年', league: '阿甲', country: '阿根廷', region: '南美', budget: 24000000, wageCap: 1000000, targetRank: 2, minRep: 12 },
  { name: '河床', league: '阿甲', country: '阿根廷', region: '南美', budget: 30000000, wageCap: 1200000, targetRank: 1, minRep: 15 },
];

const CORE_CLUB_MAP = new Map(CORE_FM_CLUBS.map((c) => [c.name, c]));

export function getFmShortLeagueName(rawName = '') {
  const m = String(rawName).match(/\(([^)]+)\)/);
  if (m) return m[1].replace('J1', '');
  if (/韩国K([12])/.test(rawName)) return `K${rawName.match(/韩国K([12])/)[1]}`;
  return String(rawName).replace(/足球|职业|超级|甲级|乙级|联赛/g, '').trim() || rawName;
}

export function getFmLeagueMeta(leagueShortOrName = '西甲') {
  const q = String(leagueShortOrName || '西甲');
  const found = WORLD_LEAGUES.find((lg) =>
    lg.id === q || lg.name === q || lg.name.includes(q) || getFmShortLeagueName(lg.name) === q
  ) || WORLD_LEAGUES[0];
  return found;
}

const LEAGUE_FALLBACK_CLUBS = {
  葡超: ['卡萨皮亚', '阿马多拉', '埃斯托里尔', '阿维斯镇', '圣克拉拉', '葡萄牙国民', '马里迪莫', '通德拉'],
  荷甲: ['兹沃勒', '赫拉克勒斯', '格罗宁根', '威廉二世', '阿尔梅勒城', '布雷达', '坎布尔', '福伦丹'],
  沙特联: ['达马克', '阿科多', '哈萨征服', '沙特国民', '欧鲁巴赫', '利雅得体育', '阿哈森', '麦加统一'],
  巴甲: ['福塔莱萨', '巴甘蒂诺红牛', '瓦斯科达伽马', '戈亚尼亚竞技', '维多利亚', '尤文图德', '库亚巴', '克里西乌马', '沙佩科恩斯', '累西腓体育'],
  阿甲: ['飓风', '贝尔格拉诺', '防御与司法', '戈多伊克鲁斯', '班菲尔德', '蒂格雷', '科尔多瓦中央', '普拉滕斯', '巴拉卡斯中央', '萨米恩托', '科隆', '联合队', '阿特纳斯', '图库曼竞技', '里瓦达维亚独立', '拉普拉塔体操'],
  英冠: ['卡迪夫城', '斯旺西', '布里斯托尔城', '女王公园巡游者', '米尔沃尔', '布莱克本', '赫尔城', '普雷斯顿', '德比郡', '朴茨茅斯', '牛津联', '卢顿', '普利茅斯', '谢周三'],
  西乙: ['阿尔梅里亚', '加的斯', '特内里费', '阿尔巴塞特', '布尔戈斯', '卡斯蒂利亚', '埃瓦尔', '韦斯卡', '米兰德斯', '费罗尔', '卡斯特利翁', '科尔多瓦'],
  德乙: ['马格德堡', '卡尔斯鲁厄', '帕德博恩', '达姆施塔特', '菲尔特', '布伦瑞克', '乌尔姆', '埃弗斯堡', '普鲁士明斯特', '雷根斯堡', '沙尔克二队'],
  意乙: ['弗罗西诺内', '萨勒尼塔纳', '摩德纳', '雷吉亚纳', '南蒂罗尔', '卡坦扎罗', '巴里', '奇塔代拉', '科森扎', '切塞纳', '曼托瓦', '尤文斯塔比亚', '卡拉雷塞'],
  法乙: ['特鲁瓦', '亚眠', '拉瓦勒', '格勒诺布尔', '波城', '阿纳西', '罗德兹', '敦刻尔克', '克莱蒙', '马蒂格', '红星', '阿雅克肖'],
};

const LEAGUE_OPPONENTS = {
  西甲: ['皇家马德里', '巴塞罗那', '马德里竞技', '毕尔巴鄂竞技', '皇家社会', '比利亚雷亚尔', '皇家贝蒂斯', '塞维利亚', '瓦伦西亚', '塞尔塔', '赫罗纳', '奥萨苏纳'],
  英超: ['曼彻斯特城', '利物浦', '阿森纳', '切尔西', '热刺', '曼联', '纽卡斯尔联', '阿斯顿维拉', '布莱顿', '西汉姆联', '富勒姆', '布伦特福德'],
  德甲: ['拜仁慕尼黑', '勒沃库森', '多特蒙德', '莱比锡红牛', '斯图加特', '法兰克福', '沃尔夫斯堡', '门兴格拉德巴赫', '弗赖堡', '霍芬海姆', '云达不来梅', '美因茨'],
  意甲: ['国际米兰', 'AC米兰', '尤文图斯', '那不勒斯', '亚特兰大', '罗马', '拉齐奥', '佛罗伦萨', '博洛尼亚', '都灵', '乌迪内斯', '热那亚'],
  法甲: ['巴黎圣日耳曼', '摩纳哥', '马赛', '里尔', '里昂', '尼斯', '朗斯', '雷恩', '斯特拉斯堡', '南特', '图卢兹', '布雷斯特'],
  葡超: ['本菲卡', '波尔图', '葡萄牙体育', '布拉加', '吉马良斯', '法马利康', '博阿维斯塔', '吉尔维森特', '莫雷拉人', '里奥阿维', '法伦斯', '阿罗卡'],
  荷甲: ['阿贾克斯', '埃因霍温', '费耶诺德', '阿尔克马尔', '特温特', '乌得勒支', '海伦芬', '前进之鹰', '鹿特丹斯巴达', '奈梅亨', '福图纳锡塔德', '瓦尔韦克'],
  沙特联: ['利雅得新月', '利雅得胜利', '吉达联合', '吉达国民', '胡拜尔库迪西亚', '达曼协作', '利雅得青年', '布赖代合作', '赛哈特海湾', '费哈', '卡迪西亚', '迈季迈阿'],
  日职联: ['神户胜利船', '横滨水手', '川崎前锋', '浦和红钻', '大阪樱花', '鹿岛鹿角', '广岛三箭', 'FC东京', '大阪钢巴', '名古屋鲸八', '町田泽维亚', '柏太阳神'],
  中超: ['上海海港', '上海申花', '成都蓉城', '北京国安', '山东泰山', '天津津门虎', '浙江队', '河南队', '长春亚泰', '青岛西海岸', '武汉三镇', '深圳新鹏城'],
  巴甲: ['弗拉门戈', '帕尔梅拉斯', '桑托斯', '科林蒂安', '圣保罗', '弗鲁米嫩塞', '格雷米奥', '博塔弗戈', '米内罗竞技', '巴西国际', '克鲁塞罗', '巴伊亚'],
  阿甲: ['河床', '博卡青年', '竞技俱乐部', '独立队', '圣洛伦索', '萨斯菲尔德', '拉普拉塔大学生', '罗萨里奥中央', '拉努斯', '阿根廷青年人', '塔勒瑞斯', '纽维尔老男孩'],
};

// 全量构建 FM 可执教俱乐部名单（复用 30 大真实联赛全部球队！）
export const FM_SELECTABLE_CLUBS = (() => {
  const out = [];
  const seen = new Set();
  WORLD_LEAGUES.forEach((lg) => {
    const shortLg = getFmShortLeagueName(lg.name);
    const merged = [...(lg.sampleClubs || []), ...(LEAGUE_OPPONENTS[shortLg] || []), ...(LEAGUE_FALLBACK_CLUBS[shortLg] || [])];
    merged.forEach((name, idx) => {
      if (!name || seen.has(name) || name === '国际迈阿密') return;
      seen.add(name);
      const core = CORE_CLUB_MAP.get(name);
      if (core) {
        out.push({ ...core, teams: lg.teams, rounds: lg.rounds });
      } else {
        const pyrMeta = LEAGUE_META_MAP[lg.id];
        const tierRank = pyrMeta?.tierRank || (lg.tier >= 4 ? 1 : lg.tier === 3 ? 1 : lg.tier === 2 ? 2 : 3);
        const str = getRealClubStrength(name, pyrMeta?.baseStr || (lg.tier >= 4 ? 76 : lg.tier === 3 ? 71 : 62));
        const baseBudget = tierRank >= 6 ? 600000
          : tierRank === 5 ? 1200000
            : tierRank === 4 ? (lg.region === '亚洲' ? 800000 : 2400000)
              : tierRank === 3 ? (lg.region === '亚洲' ? 2200000 : 5200000)
                : tierRank === 2 ? (lg.region === '亚洲' ? 5000000 : 12000000)
                  : lg.tier >= 4 ? 32000000 : 16000000;
        const budget = Math.max(400000, Math.round((baseBudget * Math.max(0.6, (str - 42) / 24)) / 200000) * 200000);
        const wageCap = Math.max(80000, Math.round((budget * (tierRank >= 4 ? 0.14 : 0.05)) / 50000) * 50000);
        out.push({
          name,
          league: shortLg,
          country: lg.country,
          region: lg.region,
          tierRank,
          budget,
          wageCap,
          targetRank: Math.max(1, Math.min(lg.teams - 2, idx <= 2 ? 3 : idx <= 6 ? 6 : Math.round(lg.teams * 0.55))),
          minRep: Math.max(0, lg.tier >= 4 ? 10 : 0),
          teams: lg.teams,
          rounds: lg.rounds,
        });
      }
    });
  });
  return out;
})();

export function getFullFmLeagueClubs(leagueShortOrName, clubName = '') {
  const lg = getFmLeagueMeta(leagueShortOrName);
  const shortLg = getFmShortLeagueName(lg.name);
  const rawList = [...(lg.sampleClubs || []), ...(LEAGUE_OPPONENTS[shortLg] || []), ...(LEAGUE_FALLBACK_CLUBS[shortLg] || [])];
  const uniq = [];
  const seen = new Set();
  const pushName = (n) => {
    if (!n || n === '国际迈阿密' || seen.has(n)) return;
    seen.add(n);
    uniq.push(n);
  };
  if (clubName) pushName(clubName);
  rawList.forEach(pushName);
  // 若小联赛真实球队数仍未凑齐 lg.teams，补齐该国区域俱乐部名，确保轮次与真实联赛完全一致！
  let padIdx = 1;
  while (uniq.length < lg.teams) {
    pushName(`${lg.country}联${padIdx}号`);
    padIdx += 1;
  }
  return { clubs: uniq.slice(0, lg.teams), leagueMeta: lg, shortLg };
}

const EURO_CONT_POOL = [
  '皇家马德里', '巴塞罗那', '曼彻斯特城', '利物浦', '阿森纳', '切尔西', '拜仁慕尼黑', '勒沃库森',
  '多特蒙德', '莱比锡红牛', '国际米兰', 'AC米兰', '尤文图斯', '那不勒斯', '亚特兰大', '巴黎圣日耳曼',
  '摩纳哥', '马德里竞技', '本菲卡', '波尔图', '葡萄牙体育', '阿贾克斯', '埃因霍温', '费耶诺德',
  '布拉加', '阿尔克马尔', '罗马', '拉齐奥', '热刺', '曼联', '纽卡斯尔联', '阿斯顿维拉',
  '马赛', '里尔', '塞维利亚', '皇家社会',
];
const ASIA_CONT_POOL = ['利雅得新月', '利雅得胜利', '吉达联合', '吉达国民', '神户胜利船', '横滨水手', '川崎前锋', '浦和红钻', '鹿岛鹿角', '广岛三箭', 'FC东京', '上海海港', '上海申花', '山东泰山', '成都蓉城', '北京国安'];
const SA_CONT_POOL = ['弗拉门戈', '帕尔梅拉斯', '桑托斯', '科林蒂安', '圣保罗', '弗鲁米嫩塞', '博塔弗戈', '米内罗竞技', '格雷米奥', '巴西国际', '河床', '博卡青年', '竞技俱乐部', '独立队', '圣洛伦索', '萨斯菲尔德'];
const CWC_EURO_ELITE = [
  '皇家马德里', '巴塞罗那', '曼彻斯特城', '拜仁慕尼黑', '利物浦', '阿森纳', '国际米兰', '巴黎圣日耳曼', '切尔西', '多特蒙德', '马德里竞技', '尤文图斯',
];
const CWC_POOL = [
  ...CWC_EURO_ELITE, 'AC米兰', '本菲卡', '波尔图', '弗拉门戈', '帕尔梅拉斯', '河床', '博卡青年', '博塔弗戈',
  '弗鲁米嫩塞', '利雅得新月', '利雅得胜利', '神户胜利船', '浦和红钻', '迈阿密国际',
];

function pickFmCwcOpp(stage, myClubName, beatenList = []) {
  const beaten = new Set([myClubName, ...(beatenList || [])]);
  const pool = CWC_POOL.filter((n) => !beaten.has(n));
  const fallback = CWC_POOL.filter((n) => n !== myClubName);
  const avail = pool.length ? pool : fallback;
  const elites = avail.filter((n) => CWC_EURO_ELITE.includes(n));
  const others = avail.filter((n) => !CWC_EURO_ELITE.includes(n));
  const r = Math.random();
  if (stage === 'final' && r < 0.92 && elites.length) return pick(elites);
  if (stage === 'semi' && r < 0.86 && elites.length) return pick(elites);
  if (stage === 'qf' && r < 0.72 && elites.length) return pick(elites);
  if (stage === 'r16' && r < 0.55 && elites.length) return pick(elites);
  return pick(others.length ? others : avail);
}

const CUP_NAMES = {
  西甲: '国王杯', 英超: '足总杯', 德甲: '德国杯', 意甲: '意大利杯', 法甲: '法国杯',
  葡超: '葡萄牙杯', 荷甲: '荷兰杯', 沙特联: '沙王杯', 日职联: '天皇杯', 中超: '足协杯',
  巴甲: '巴西杯', 阿甲: '阿根廷杯',
};
const SUPERCUP_NAMES = {
  西甲: '西超杯', 英超: '社区盾', 德甲: '德超杯', 意甲: '意超杯', 法甲: '法超杯',
  葡超: '葡超杯', 荷甲: '克鲁伊夫盾', 沙特联: '沙超杯', 日职联: '日超杯', 中超: '中超杯',
  巴甲: '巴超杯', 阿甲: '阿超杯',
};

// ==================== 22 个丰富主帅事件 ====================
const FM_EVENTS = [
  {
    id: 'fm_star_late',
    title: '王牌主力连续两天训练迟到！',
    desc: (s, p) => `【${p?.name || '球队核心'}】沉迷凌晨打游戏，助教建议你立刻表态立威。`,
    choices: [
      { label: '⚡ 当众吹风机怒斥 + 罚款 2 周周薪', sub: '纪律↑ 信任+6 · 声望+3 · 罚款进账', eff: { trust: 6, morale: -4, rep: 3, budget: 250000 }, msg: '全队被你的气场震住，第二天没一个人敢迟到！' },
      { label: '🤝 私下约聊给个台阶下', sub: '士气+9 · 信任+1', eff: { trust: 1, morale: 9, rep: 1 }, msg: '主力感动致歉，承诺下场用进球回报你的信任！' },
    ],
  },
  {
    id: 'fm_owner_boost',
    title: '俱乐部主席深夜来电：追加引援预算！',
    desc: () => '“教练，干得不错！董事会决定临时批一笔特别资金，去把你想买的人带回来！”',
    choices: [
      { label: '💰 全额充入转会预算', sub: '预算 +1,600 万', eff: { budget: 16000000, trust: 4 }, msg: '转会账户瞬间宽裕了不少！赶紧去市场淘宝吧！' },
      { label: '🏟️ 拿出部分奖金激励更衣室', sub: '预算 +800 万 + 全队士气 +12', eff: { budget: 8000000, morale: 12, trust: 5 }, msg: '球员们欢呼雀跃，下一场跑动距离直接拉满！' },
    ],
  },
  {
    id: 'fm_press_attack',
    title: '名嘴炮轰你的战术“太保守、不好看”',
    desc: () => '发布会现场镜头怼到你脸上，记者追问：“你打算怎么回应外界的质疑？”',
    choices: [
      { label: '🔥 冷笑回怼：“奖杯才是唯一真理！”', sub: '声望+6 · 信任+4 · 士气+5', eff: { rep: 6, trust: 4, morale: 5 }, msg: '这段霸气金句登上热搜，球迷刷屏“教练太帅了”！' },
      { label: '📊 冷静拿出数据和跑动指标说话', sub: '声望+3 · 熟练度+5', eff: { rep: 3, trust: 2, fam: 5 }, msg: '专业回应赢得业内一致认可，战术执行更坚定。' },
    ],
  },
  {
    id: 'fm_youth_gem',
    title: '青训总监狂奔汇报：“梯队冒出一个 17 岁妖人！”',
    desc: () => '这名小将脚下技术极其惊艳，总监问你要不要立刻提拔进一线队练级？',
    choices: [
      { label: '🌟 立即提拔进一线队！', sub: '新增 17 岁高潜小将', eff: { addYouth: true, rep: 3, trust: 4 }, msg: '球迷盛赞你敢于启用新人，青春风暴正式刮起！' },
      { label: '📦 留在梯队再打磨半年', sub: '预算 +180 万青训补贴', eff: { budget: 1800000, trust: 2 }, msg: '沉稳的规划得到青训部门一致认同。' },
    ],
  },
  {
    id: 'fm_board_ultimatum',
    title: '董事会发出内部黄牌预警',
    desc: () => '主席敲着桌子：“最近状态起伏很大，我希望看到更稳定的成绩和更衣室控制力！”',
    choices: [
      { label: '✍️ 立下军令状：近期必拿连胜', sub: '士气+10 · 信任+6（输球压力大）', eff: { morale: 10, trust: 6, rep: 2 }, msg: '全队感受到了破釜沉舟的紧迫感！' },
      { label: '🛡️ 请求宽容时间磨合战术', sub: '熟练度+6 · 信任+2', eff: { fam: 6, trust: 2 }, msg: '董事会勉强同意给你多几轮考察时间。' },
    ],
  },
  {
    id: 'fm_mutiny',
    title: '更衣室小团体私下抱怨训练量太大！',
    desc: (s, p) => `【${p?.name || '老将'}】代表几名替补敲开办公室门，希望减少高强度折返跑。`,
    choices: [
      { label: '🛌 顺水推舟放一天假 + 聚餐', sub: '全队体能+10 · 士气+8', eff: { stam: 10, morale: 8, trust: -1 }, msg: '一顿烤肉局化解了全部不满，更衣室笑声不断！' },
      { label: '💪 铁腕拒绝：“想赢球就得练！”', sub: '熟练度+6 · 信任+5 · 士气-4', eff: { fam: 6, trust: 5, morale: -4 }, msg: '老将们默默回去加练，队内竞争氛围拉满。' },
    ],
  },
  {
    id: 'fm_ffp_warn',
    title: '财务主管报告：欧足联/联赛财政审查在即',
    desc: () => '为了避免扣分或转会禁令，俱乐部必须证明收支平衡。',
    choices: [
      { label: '📉 砍掉非核心商业开支省出空间', sub: '现金 +600 万 · 士气-2', eff: { cash: 6000000, morale: -2, trust: 5 }, msg: '财务报表瞬间漂漂亮亮，顺利通过审查！' },
      { label: '🤝 亲自游说本地企业补签赞助', sub: '预算 +450 万 · 声望+3', eff: { budget: 4500000, rep: 3, trust: 4 }, msg: '你的人脉替俱乐部拉来了紧急胸前袖标赞助！' },
    ],
  },
  {
    id: 'fm_billionaire',
    title: '传闻中东财团有意注资合作！',
    desc: () => '经纪人带着神秘投资人现身看台，赛后邀请你共进晚餐探讨未来 5 年蓝图。',
    choices: [
      { label: '🚀 描绘宏伟欧冠/世俱杯蓝图', sub: '转会预算 +2,500 万 · 声望+4', eff: { budget: 25000000, rep: 4, trust: 5 }, msg: '投资人拍案叫绝，首笔商业赞助款次日到账！' },
      { label: '🏗️ 要求优先砸钱升级青训与训练基地', sub: '现金 +1,400 万 · 信任+6', eff: { cash: 14000000, budget: 10000000, trust: 6 }, msg: '主席感动称赞你是百年一遇的长期主义主帅！' },
    ],
  },
  {
    id: 'fm_rival_banter',
    title: '死敌主帅赛前发布会上公开嘲讽你！',
    desc: () => '“他们的战术过时了，明天在我们的主场他们连球门都找不到。”',
    choices: [
      { label: '🔥 原话贴到更衣室白板激励全队！', sub: '全队士气+11 · 声望+4', eff: { morale: 11, rep: 4 }, msg: '球员们眼睛都红了，誓要在球场上让对方闭嘴！' },
      { label: '😎 优雅回应：“球场见真章。”', sub: '信任+5 · 熟练度+4', eff: { trust: 5, fam: 4, rep: 2 }, msg: '风度完胜对手，媒体一片好评！' },
    ],
  },
  {
    id: 'fm_sponsor_bet',
    title: '球衣赞助商提出对赌奖金条款',
    desc: () => '“只要全队近期踢出更具观赏性的攻势足球，我们马上发放推广红利！”',
    choices: [
      { label: '⚡ 拍胸脯答应主打进攻！', sub: '预算 +700 万 · 士气+4', eff: { budget: 7000000, morale: 4 }, msg: '赞助商立刻打款第一笔推广费！' },
      { label: '🧠 坚持务实足球，稳健优先', sub: '信任+4 · 熟练度+4', eff: { trust: 4, fam: 4 }, msg: '球迷理解你的务实哲学，稳扎稳打。' },
    ],
  },
  {
    id: 'fm_nightclub',
    title: '八卦小报偷拍到球员深夜现身派对！',
    desc: (s, p) => `【${p?.name || '年轻新星'}】戴着墨镜进出酒吧的照片上了头版，球迷吵翻了天。`,
    choices: [
      { label: '🔒 冷处理保护球员 + 私下加练惩罚', sub: '士气+5 · 体能小幅变化', eff: { morale: 5, rep: 2, stam: -3 }, msg: '事件很快平息，球员感激你的护短。' },
      { label: '⚖️ 官宣队内禁赛警示', sub: '信任+6 · 声望+4 · 士气-4', eff: { trust: 6, rep: 4, morale: -4 }, msg: '媒体大赞你铁腕治军，不姑息任何散漫！' },
    ],
  },
  {
    id: 'fm_sa_scout',
    title: '南美首席球探紧急发来录像带',
    desc: () => '巴西圣保罗郊区发现一名灵气十足的边锋少年，只需要支付一笔违约金培养费。',
    choices: [
      { label: '✍️ 果断掏 450 万签下彩票！', sub: '预算 -450 万 · 新增南美妖童', eff: { budget: -4500000, addSaYouth: true, rep: 3 }, msg: '南美新星火速飞抵基地报到！' },
      { label: '👀 先列入球探名单持续观察', sub: '熟练度+3 · 稳健零风险', eff: { fam: 3, trust: 2 }, msg: '预算保持健康，等待更好的出手时机。' },
    ],
  },
  {
    id: 'fm_injury_wave',
    title: '连续一周双赛，队医发出疲劳红灯！',
    desc: () => '多名主力肌酸激酶指数偏高，队医强烈建议马上安排恢复理疗。',
    choices: [
      { label: '🧊 花 120 万请顶级冰浴理疗团队', sub: '预算 -120 万 · 全队体能+18', eff: { budget: -1200000, stam: 18, trust: 2 }, msg: '球员们睡了一觉醒来腿轻得像装了弹簧！' },
      { label: '🔄 内部轮换调整，省钱应对', sub: '全队体能+7 · 替补士气+6', eff: { stam: 7, morale: 6 }, msg: '板凳球员摩拳擦掌，随时准备证明自己！' },
    ],
  },
  {
    id: 'fm_fan_banner',
    title: '死忠球迷在训练基地外拉起巨型横幅声援！',
    desc: () => '“永远站在主帅身后！”——几千名球迷高唱队歌为你鼓劲。',
    choices: [
      { label: '📸 主动走出大门与球迷合影谢场', sub: '士气+10 · 声望+5 · 信任+4', eff: { morale: 10, rep: 5, trust: 4 }, msg: '视频狂揽百万点赞，主场氛围飙至顶点！' },
      { label: '🎁 回赠全队签名球衣与下一场门票折扣', sub: '预算 -50 万 · 士气+14 · 声望+7', eff: { budget: -500000, morale: 14, rep: 7 }, msg: '球迷热泪盈眶，主场成了令对手胆寒的魔鬼地狱！' },
    ],
  },
  {
    id: 'fm_ref_error',
    title: '上一轮的争议判罚仍在发酵',
    desc: () => '足协准备召开听证会，记者问你是否公开质疑裁判委员会。',
    choices: [
      { label: '🎙️ 火力全开炮轰黑哨！', sub: '罚款 80 万 · 士气+12 · 声望+5', eff: { budget: -800000, morale: 12, rep: 5 }, msg: '虽被罚了款，但全队为你挡枪的霸气彻底燃爆！' },
      { label: '🤐 冷静避谈，把精力放回球场', sub: '信任+5 · 熟练度+3', eff: { trust: 5, fam: 3 }, msg: '避免了禁赛处罚，稳稳拿下舆论主动权。' },
    ],
  },
  {
    id: 'fm_agent_raise',
    title: '经纪人施压：主力合同年想大幅涨薪！',
    desc: (s, p) => `【${p?.name || '核心主力'}】的经纪人放出风声“已有豪门接触”，暗示你赶紧续约。`,
    choices: [
      { label: '💼 答应涨薪安抚核心', sub: '士气+8 · 信任+2', eff: { morale: 8, trust: 2 }, msg: '球员满意一笑，立刻在训练中加倍拼命！' },
      { label: '❄️ 强硬回绝：“踢出数据再谈！”', sub: '信任+5 · 士气-3 · 声望+3', eff: { trust: 5, morale: -3, rep: 3 }, msg: '俱乐部结构得到维护，没有谁能绑架球队！' },
    ],
  },
  {
    id: 'fm_tv_bonus',
    title: '电视转播收视率破纪录！',
    desc: () => '联赛官方通知：你们极具观赏性的比赛风格带来了额外的转播分红。',
    choices: [
      { label: '💵 纳入转会资金池', sub: '现金/预算 +900 万', eff: { budget: 9000000, cash: 9000000, trust: 3 }, msg: '俱乐部账面再添一笔漂亮进账！' },
      { label: '🎉 拿一部分发团队奖金', sub: '预算 +550 万 · 士气+10', eff: { budget: 5500000, cash: 5500000, morale: 10 }, msg: '更衣室士气爆棚！' },
    ],
  },
  {
    id: 'fm_legend_visit',
    title: '俱乐部传奇名宿突访训练场！',
    desc: () => '老队长站在场边看完了整堂训练课，赛后主动找你交流进攻跑位心得。',
    choices: [
      { label: '🧠 虚心请教战术细节', sub: '熟练度+8 · 声望+3', eff: { fam: 8, rep: 3, morale: 4 }, msg: '名宿在专栏里盛赞你谦逊又极具足球智慧！' },
      { label: '🎤 请他给全队做赛前演讲', sub: '士气+12 · 信任+4', eff: { morale: 12, trust: 4 }, msg: '传奇的热血演讲让小将们听得浑身鸡皮疙瘩！' },
    ],
  },
  {
    id: 'fm_tactical_leak',
    title: '疑似有人把你的首发战术泄露给媒体！',
    desc: () => '比赛日前一天，本地小报竟然精准爆出了你的阵型和两个关键奇兵。',
    choices: [
      { label: '🕵️ 彻底排查并改变训练分组', sub: '信任+4 · 熟练度+5', eff: { trust: 4, fam: 5 }, msg: '你顺手玩了招“声东击西”，把对手教练晃晕了！' },
      { label: '😐 不予理会，靠硬实力碾压', sub: '士气+5 · 声望+3', eff: { morale: 5, rep: 3 }, msg: '“知道了又怎样，防得住吗？”' },
    ],
  },
  {
    id: 'fm_charity_day',
    title: '俱乐部社区公益足球日邀请',
    desc: () => '市长与当地青少儿机构希望你带 5 名主力参加慈善教学赛。',
    choices: [
      { label: '❤️ 全力参与并赠送装备', sub: '声望+6 · 信任+5 · 士气+6', eff: { rep: 6, trust: 5, morale: 6 }, msg: '全城媒体头版赞誉，球队商业口碑飙升！' },
      { label: '🏃 派年轻小将代表出席', sub: '体能+4 · 声望+2', eff: { stam: 4, rep: 2 }, msg: '既兼顾了备战又露了脸，稳妥！' },
    ],
  },
];

// ==================== 通用计算函数 ====================
export function estimatePlayerFee(ovr, age = 25) {
  const base = Math.pow(Math.max(55, ovr) - 52, 2.35) * 14000;
  const ageMult = age <= 21 ? 1.35 : age <= 25 ? 1.15 : age <= 29 ? 1.0 : age <= 32 ? 0.65 : 0.35;
  return Math.min(220000000, Math.max(1500000, Math.round((base * ageMult) / 500000) * 500000));
}

export function estimatePlayerWage(ovr, age = 25) {
  const base = Math.pow(Math.max(50, ovr) - 48, 2.05) * 210;
  const ageMult = age <= 20 ? 0.55 : age <= 24 ? 0.85 : age <= 30 ? 1.05 : 0.8;
  return Math.max(5000, Math.round((base * ageMult) / 1000) * 1000);
}

export function getFmWindowStatus(fm) {
  const round = currentFmRound(fm);
  const seasonLen = Math.max(22, (fm.fixtures || []).filter((f) => f.comp === 'league').length || 22);
  if (round <= 4) return { open: true, type: 'summer', label: '夏窗开启（季初补强）', badge: '🟢 夏窗开放' };
  if (round === 5) return { open: true, type: 'summer', deadline: true, label: '夏窗关窗日！最后疯狂', badge: '🔥 压哨日' };
  if (round >= Math.floor(seasonLen * 0.45) && round <= Math.floor(seasonLen * 0.55) + 1) {
    return { open: true, type: 'winter', deadline: round === Math.floor(seasonLen * 0.55) + 1, label: '冬窗开启（半程抢人）', badge: '❄️ 冬窗开放' };
  }
  return { open: false, type: 'closed', label: '转会窗关闭（仍可免签自由人/派球探筛选）', badge: '🔒 转会关闭' };
}

export function saveFmGame(fm) {
  try {
    localStorage.setItem(FM_SAVE_KEY, JSON.stringify(fm));
    return true;
  } catch {
    return false;
  }
}

export function loadFmGame() {
  try {
    const raw = localStorage.getItem(FM_SAVE_KEY);
    if (!raw) return null;
    const fm = JSON.parse(raw);
    return migrateFmSave(fm);
  } catch {
    return null;
  }
}

export function clearFmGame() {
  try {
    localStorage.removeItem(FM_SAVE_KEY);
  } catch { /* ignore */ }
}

function getClubMeta(clubName) {
  return FM_SELECTABLE_CLUBS.find((c) => c.name === clubName) || {
    name: clubName, league: '西甲', country: '西班牙', region: '欧洲', budget: 40000000, wageCap: 1600000, targetRank: 5, minRep: 0,
  };
}

function addFmLedger(fm, label, amount) {
  if (!fm.finances) return;
  if (!fm.finances.ledger) fm.finances.ledger = [];
  fm.finances.ledger.unshift({ year: fm.seasonYear, round: currentFmRound(fm), label, amount: Math.round(amount) });
  if (fm.finances.ledger.length > 24) fm.finances.ledger.length = 24;
  fm.finances.balance = Math.round((fm.finances.balance || 0) + amount);
}

function addFmLog(fm, text) {
  if (!fm.newsLog) fm.newsLog = [];
  fm.newsLog.unshift({ id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, round: currentFmRound(fm), text });
  if (fm.newsLog.length > 24) fm.newsLog.length = 24;
}

function ensureFmDefaults(fm) {
  const meta = getClubMeta(fm.clubName);
  if (!fm.country) fm.country = meta.country || '西班牙';
  if (!fm.region) fm.region = meta.region || '欧洲';
  if (!fm.sliders) fm.sliders = { tempo: 3, directness: 3, pressing: 3, defLine: 3, tackling: 3 };
  if (fm.familiarity === undefined) fm.familiarity = 62;
  if (!fm.trainingFocus) fm.trainingFocus = 'balanced';
  if (!fm.facilities) fm.facilities = { stadium: 2, training: 2, medical: 2, scouting: 2, academy: 2 };
  if (!fm.staff) fm.staff = { assistant: 1, fitness: 1, gkCoach: 1, dof: 1 };
  if (!fm.finances) {
    fm.finances = {
      balance: Math.round((fm.budget || 30000000) * 1.4),
      wageCap: meta.wageCap || 2000000,
      ledger: [{ year: fm.seasonYear || 2026, round: 0, label: '新赛季初始资金与赞助拨款', amount: fm.budget || 30000000 }],
    };
  }
  if (!fm.careerStats) fm.careerStats = { matches: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, biggestBuy: 0, trebles: 0 };
  if (!fm.jobHistory) fm.jobHistory = [{ club: fm.clubName, league: fm.league, fromYear: fm.seasonYear || 2026, toYear: null, reason: '现任主帅' }];
  if (!fm.incomingOffers) fm.incomingOffers = [];
  if (!fm.worldTransfers) fm.worldTransfers = [];
  if (!fm.newsLog) fm.newsLog = [];
  if (!fm.status) fm.status = 'active';
  if (!fm.trophies) fm.trophies = [];
  if (!fm.loanedOut) fm.loanedOut = [];
  if (!fm.achievementsUnlocked) fm.achievementsUnlocked = [];
  if (!fm.licenseLv) {
    fm.licenseLv = inferFmLicenseLv(fm.licenseName);
    fm.licenseName = getFmLicenseMeta(fm.licenseLv).name;
  }
  (fm.squad || []).forEach((p, idx) => {
    if (!p.id) p.id = `fm_${idx}_${p.name}`;
    if (p.wage === undefined) p.wage = estimatePlayerWage(p.ovr, p.age);
    if (p.contractYears === undefined) p.contractYears = randInt(2, 4);
    if (p.releaseClause === undefined) p.releaseClause = Math.round(estimatePlayerFee(p.ovr, p.age) * 1.9);
    if (p.value === undefined) p.value = estimatePlayerFee(p.ovr, p.age);
    if (p.goals === undefined) p.goals = 0;
    if (p.assists === undefined) p.assists = 0;
    if (p.apps === undefined) p.apps = 0;
    if (p.ratingSum === undefined) p.ratingSum = 0;
    if (p.yellow === undefined) p.yellow = 0;
    if (p.red === undefined) p.red = 0;
    if (p.injuryDays === undefined) p.injuryDays = 0;
    if (p.suspGames === undefined) p.suspGames = 0;
    if (p.morale === undefined) p.morale = 75;
    if (p.stamina === undefined) p.stamina = 96;
    if (!p.nat) p.nat = meta.country || '未知';
    if (!p.originClub) p.originClub = fm.clubName;
  });
  if (!fm.squad.some((p) => p.captain) && fm.squad.length) {
    const cap = [...fm.squad].sort((a, b) => (b.ovr + (b.age >= 26 ? 3 : 0)) - (a.ovr + (a.age >= 26 ? 3 : 0)))[0];
    if (cap) cap.captain = true;
  }
  return fm;
}

function migrateFmSave(fm) {
  if (!fm || !fm.clubName) return null;
  ensureFmDefaults(fm);
  // 旧存档升级：若赛程无 comp 字段，标记为 league 并补齐欧战/杯赛！
  if (fm.fixtures && fm.fixtures.length && !fm.fixtures[0].comp) {
    fm.fixtures.forEach((f, idx) => {
      f.comp = 'league';
      f.compLabel = '联赛';
      f.matchNo = f.matchNo || idx + 1;
      f.dateLabel = `第${f.round}轮`;
    });
    const extra = buildFmExtraCompetitions(fm.clubName, fm.league, fm.region, fm.seasonYear || 2026);
    fm.euroCampaign = extra.euroCampaign;
    fm.cupCampaign = extra.cupCampaign;
    fm.cwcCampaign = extra.cwcCampaign;
    fm.fixtures.push(...extra.fixtures.filter((x) => x.comp !== 'supercup'));
    fm.fixtures.sort((a, b) => (a.sortKey || 100 + (a.round || 0) * 10) - (b.sortKey || 100 + (b.round || 0) * 10));
    fm.subTab = fm.subTab || 'overview';
  }
  return fm;
}

function buildFmSquad(clubName, meta) {
  const raw = FM_ALL_SQUADS[clubName];
  if (raw && raw.length) {
    const players = raw.map(([name, pos, age, ovr, pa, nat], idx) => {
      const cal = calibrateRealPlayerOvr(ovr, pa, nat);
      return {
        id: `fm_${clubName}_${idx}_${name}`,
        name,
        pos,
        age,
        ovr: cal.ovr,
        pa: cal.pa,
        nat: nat || meta.country || '未知',
        originClub: clubName,
        starter: false,
        captain: false,
        morale: 76,
        stamina: 96,
        injuryDays: 0,
      suspGames: 0,
        wage: estimatePlayerWage(cal.ovr, age),
        contractYears: randInt(2, 5),
        value: estimatePlayerFee(cal.ovr, age),
        releaseClause: Math.round(estimatePlayerFee(cal.ovr, age) * (cal.ovr >= 85 ? 2.4 : 1.9)),
        goals: 0,
        assists: 0,
        apps: 0,
        ratingSum: 0,
        yellow: 0,
        red: 0,
        demand: null,
        real: true,
      };
    });
    // 若该俱乐部真实收录名单不足 16 人（如横滨水手/帕尔梅拉斯/博卡青年/河床等），自动补齐本土无数字真实感轮换球员（含至少 1 名门将）！
    const baseStr = getRealClubStrength(clubName, 74);
    const localPool = {
      日本: ['佐藤翔太', '高桥大辉', '渡边健太', '伊藤悠斗', '山本陆', '中村翼', '加藤亮太', '吉田航平', '清水海斗', '井上智也'],
      巴西: ['卡洛斯·席尔瓦', '拉斐尔·桑托斯', '佩德罗·利马', '古斯塔沃·科斯塔', '卢卡斯·奥利维拉', '马修斯·费雷拉', '蒂亚戈·阿尔维斯', '加布里埃尔·索萨', '安德烈·戈麦斯', '布鲁诺·罗德里格斯'],
      阿根廷: ['马蒂亚斯·洛佩斯', '圣地亚哥·戈麦斯', '尼古拉斯·罗梅罗', '托马斯·佩雷斯', '法昆多·迪亚斯', '胡安·费尔南德斯', '卢西亚诺·莫雷诺', '弗朗科·马丁内斯', '巴伦廷·卡斯特罗', '纳韦尔·鲁伊斯'],
    }[meta.country] || ['马尔科·席尔瓦', '卢卡斯·马丁', '大卫·费尔南', '卡洛斯·佩雷斯', '安德烈·罗西', '阿德里安·洛佩斯', '托马斯·韦伯', '马泰奥·加西亚', '米克尔·鲁伊斯', '丹尼尔·托雷斯'];
    const fillPos = ['GK', 'CB', 'CB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST', 'CB', 'CM', 'ST'];
    let fi = 0;
    while (players.length < 16 || !players.some((p) => p.pos === 'GK')) {
      const needGk = !players.some((p) => p.pos === 'GK');
      const pos = needGk ? 'GK' : fillPos[fi % fillPos.length];
      const baseN = localPool[fi % localPool.length];
      const name = players.some((p) => p.name === baseN) ? `${baseN}·${['小', '二', '青', '新'][fi % 4]}` : baseN;
      const ovr = clamp(baseStr - randInt(2, 8), 62, 80);
      const age = randInt(19, 27);
      players.push({
        id: `fm_${clubName}_fill_${fi}_${name}`,
        name, pos, age, ovr, pa: ovr + randInt(2, 7),
        nat: meta.country || '未知', originClub: `${clubName}青训`,
        starter: false, captain: false, morale: 74, stamina: 95,
        injuryDays: 0, suspGames: 0, wage: estimatePlayerWage(ovr, age),
        contractYears: randInt(2, 4), value: estimatePlayerFee(ovr, age),
        releaseClause: Math.round(estimatePlayerFee(ovr, age) * 1.9),
        goals: 0, assists: 0, apps: 0, ratingSum: 0, yellow: 0, red: 0, demand: null, real: false,
      });
      fi += 1;
      if (fi > 16) break;
    }
    const sorted = autoPickBestXIArray(players, '4-3-3');
    const cap = [...sorted].filter((p) => p.starter).sort((a, b) => (b.ovr + (b.age >= 26 ? 3 : 0)) - (a.ovr + (a.age >= 26 ? 3 : 0)))[0];
    if (cap) cap.captain = true;
    return sorted;
  }
  const baseStr = getRealClubStrength(clubName, meta?.tierRank >= 4 ? 50 : meta?.tierRank === 3 ? 58 : 70);
  const FM_NATURAL_NAMES = {
    中国: { f: ['张', '李', '王', '刘', '陈', '杨', '赵', '黄', '周', '吴', '徐', '孙', '马', '朱', '胡', '林', '郭', '何'], l: ['宇航', '浩然', '子轩', '俊杰', '铭泽', '博雅', '天宇', '嘉诚', '伟豪', '明凯', '文昊', '旭东', '思远', '致远', '振宇', '晓明'] },
    英格兰: { f: ['杰克', '哈里', '奥利弗', '乔治', '查理', '利奥', '阿尔菲', '汤姆', '山姆', '本', '卢克', '詹姆斯'], l: ['史密斯', '琼斯', '泰勒', '布朗', '威尔逊', '埃文斯', '托马斯', '罗伯茨', '沃克', '赖特', '罗宾逊', '霍尔'] },
    西班牙: { f: ['卢卡斯', '马特奥', '巴勃罗', '阿尔瓦罗', '乌戈', '塞尔吉', '哈维', '伊ker', '劳尔', '迭戈', '卡洛斯', '尼科'], l: ['加西亚', '洛佩斯', '桑切斯', '鲁伊斯', '莫雷诺', '迪亚斯', '费尔南', '托雷斯', '拉莫斯', '索莱尔', '维加', '米拉'] },
    德国: { f: ['卢卡', '芬恩', '约纳斯', '蒂姆', '扬', '马克斯', '保罗', '尼克', '托比', '拉尔斯', '菲利普', '扬尼克'], l: ['穆勒', '施密特', '施奈德', '菲舍尔', '韦伯', '迈尔', '瓦格纳', '贝克尔', '霍夫曼', '克劳斯', '沃尔夫', '科赫'] },
    意大利: { f: ['马泰奥', '洛伦佐', '莱昂', '费德', '西蒙', '安德烈', '达维德', '法比奥', '里卡多', '托马索'], l: ['罗西', '鲁索', '费拉里', '埃斯波', '比安奇', '科伦坡', '里奇', '马里诺', '格雷科', '布鲁诺'] },
    法国: { f: ['雨果', '卢卡斯', '加布', '莱奥', '泰奥', '拉斐尔', '路易斯', '亚当', '诺阿', '朱尔斯'], l: ['马丁', '贝尔纳', '杜邦', '莫罗', '西蒙', '罗兰', '米歇尔', '加西亚', '勒菲弗', '吉拉德'] },
    日本: { f: ['佐藤', '高桥', '渡边', '伊藤', '山本', '中村', '小林', '加藤', '吉田', '山田', '清水', '井上'], l: ['翔太', '大辉', '健太', '悠斗', '陆', '翼', '亮太', '航平', '海斗', '智也', '莲', '阳向'] },
    韩国: { f: ['金', '李', '朴', '崔', '郑', '姜', '赵', '尹', '张', '林'], l: ['敏俊', '智勋', '泰宇', '俊宇', '道贤', '成民', '建宇', '在熙', '东铉', '秀赫'] },
    巴西: { f: ['卡洛斯', '拉斐尔', '佩德罗', '古斯塔沃', '卢卡斯', '马修斯', '蒂亚戈', '布鲁诺', '维尼', '若昂'], l: ['席尔瓦', '桑托斯', '利马', '科斯塔', '奥利维拉', '费雷拉', '阿尔维斯', '索萨', '戈麦斯', '罗查'] },
    阿根廷: { f: ['马蒂亚斯', '圣地亚哥', '尼古拉斯', '托马斯', '法昆多', '胡安', '卢西亚诺', '弗朗科'], l: ['洛佩斯', '戈麦斯', '罗梅罗', '佩雷斯', '迪亚斯', '莫雷诺', '卡斯特罗', '鲁伊斯'] },
  };
  const nBank = FM_NATURAL_NAMES[meta?.country] || FM_NATURAL_NAMES.英格兰;
  const isAsianSingle = meta?.country === '中国' || meta?.country === '日本' || meta?.country === '韩国';
  const usedNames = new Set();
  const posList = ['GK', 'CB', 'CB', 'CB', 'CDM', 'CM', 'CM', 'CAM', 'LW', 'RW', 'ST', 'GK', 'CB', 'CM', 'ST', 'LW', 'RW', 'CDM'];
  const players = posList.map((pos, idx) => {
    const ovr = clamp(baseStr - (idx < 11 ? randInt(-2, 3) : randInt(3, 7)), 43, 86);
    const age = idx < 11 ? randInt(21, 30) : randInt(17, 24);
    let nm = '';
    for (let t = 0; t < 20; t++) {
      const f = pick(nBank.f).replace('伊ker', '伊克尔');
      const l = pick(nBank.l);
      const cand = isAsianSingle ? `${f}${l}` : `${f}·${l}`;
      if (!usedNames.has(cand)) { nm = cand; break; }
    }
    if (!nm) nm = `${pick(nBank.f)}${pick(nBank.l)}`;
    usedNames.add(nm);
    const rawWage = estimatePlayerWage(ovr, age);
    const wage = ovr < 54 ? randInt(600, 2200) : ovr < 62 ? randInt(2000, 6500) : rawWage;
    return {
      id: `fm_${clubName}_gen_${idx}`,
      name: nm,
      pos, age, ovr, pa: clamp(ovr + (age <= 20 ? randInt(5, 14) : randInt(1, 6)), ovr, 85), nat: meta.country || '未知',
      originClub: clubName, starter: idx < 11, captain: idx === 5,
      morale: 74, stamina: 95, injuryDays: 0, suspGames: 0,
      wage, contractYears: randInt(2, 4),
      value: ovr < 55 ? randInt(80000, 450000) : ovr < 63 ? randInt(350000, 1500000) : estimatePlayerFee(ovr, age),
      releaseClause: Math.round((ovr < 55 ? 600000 : estimatePlayerFee(ovr, age)) * 1.9),
      goals: 0, assists: 0, apps: 0, ratingSum: 0, yellow: 0, red: 0, demand: null, real: false,
    };
  });
  return players;
}

function autoPickBestXIArray(players, formationId = '4-3-3') {
  const form = FM_FORMATIONS.find((f) => f.id === formationId) || FM_FORMATIONS[0];
  players.forEach((p) => { p.starter = false; });
  const avail = players.filter((p) => (p.injuryDays || 0) <= 0 && (p.suspGames || 0) <= 0);
  const scoreFn = (p) => p.ovr * 1.0 + (p.stamina || 90) * 0.08 + (p.morale || 70) * 0.04;
  const used = new Set();
  const picked = [];
  // 先保证至少 1 门将
  const gk = avail.filter((p) => p.pos === 'GK').sort((a, b) => scoreFn(b) - scoreFn(a))[0];
  if (gk) { gk.starter = true; used.add(gk.id); picked.push(gk); }
  // 按阵型需求挑选位置最佳球员
  Object.entries(form.slots).forEach(([pos, need]) => {
    if (pos === 'GK') return;
    const cands = avail.filter((p) => !used.has(p.id) && p.pos === pos).sort((a, b) => scoreFn(b) - scoreFn(a));
    for (let i = 0; i < need && cands[i] && picked.length < 11; i++) {
      cands[i].starter = true; used.add(cands[i].id); picked.push(cands[i]);
    }
  });
  // 剩余席位按综合战力补足
  const rest = avail.filter((p) => !used.has(p.id) && p.pos !== 'GK').sort((a, b) => scoreFn(b) - scoreFn(a));
  for (const p of rest) {
    if (picked.length >= 11) break;
    p.starter = true; used.add(p.id); picked.push(p);
  }
  return players;
}

export function autoPickBestXI(fm) {
  autoPickBestXIArray(fm.squad, fm.formationId);
  addFmLog(fm, `📋 助教已按【${fm.formationId}】与体能/伤停状态排定最佳首发 11 人！`);
  return fm.squad.filter((p) => p.starter);
}

// ==================== 多线赛事构建器 ====================
function getContPoolByRegion(region, clubName) {
  const src = region === '亚洲' ? ASIA_CONT_POOL : region === '南美' ? SA_CONT_POOL : EURO_CONT_POOL;
  return src.filter((n) => n !== clubName);
}

function getContCupLabel(region, clubStrength) {
  if (region === '亚洲') return '亚冠精英';
  if (region === '南美') return '南美解放者杯';
  return clubStrength >= 78 ? '欧冠' : '欧联杯';
}

function buildFmExtraCompetitions(clubName, league, region, seasonYear, totalRounds = 38) {
  const { clubs: fullDom, leagueMeta } = getFullFmLeagueClubs(league, clubName);
  const pyrMeta = LEAGUE_META_MAP[leagueMeta?.id];
  const isTopFlight = !pyrMeta || pyrMeta.tierRank === 1;
  const opps = fullDom.filter((n) => n !== clubName);
  const myStr = getRealClubStrength(clubName, pyrMeta?.baseStr || 76);
  const cupLabel = CUP_NAMES[league] || `${leagueMeta?.country || ''}杯赛`;
  const superLabel = SUPERCUP_NAMES[league] || '超级杯';
  const contLabel = getContCupLabel(region, myStr);
  const contPool = getContPoolByRegion(region, clubName);
  const fixtures = [];

  // 1) 季前超级杯（仅顶级联赛俱乐部参与！低级别业余/乙丙级球队不再乱踢超级杯！）
  if (isTopFlight) {
    const topDom = [...opps].sort((a, b) => getRealClubStrength(b, 75) - getRealClubStrength(a, 75)).slice(0, Math.min(5, opps.length));
    const scOpp = pick(topDom.length ? topDom : opps) || '劲敌';
    fixtures.push({
      id: `fm_sc_${seasonYear}`,
      comp: 'supercup', compLabel: superLabel, round: 0, sortKey: 5,
      dateLabel: `${seasonYear} 季前`, oppName: scOpp, oppStrength: getRealClubStrength(scOpp, 79),
      isHome: Math.random() < 0.5, isKey: true, stage: 'final', trophyName: `🏅 ${superLabel}冠军`,
      played: false, result: null,
    });
  }

  // 2) 洲际赛瑞士轮 / 小组赛（仅顶级联赛且具欧冠/亚冠/解放者杯资格的联赛参与！）
  let euroCampaign = null;
  if (isTopFlight) {
    const contGames = region === '欧洲' ? 8 : 6;
    const contShuffled = [...contPool].sort(() => Math.random() - 0.5).slice(0, contGames);
    contShuffled.forEach((opp, idx) => {
      const slotRound = Math.max(2, Math.round(totalRounds * (0.08 + idx * (0.50 / Math.max(1, contGames - 1)))));
      fixtures.push({
        id: `fm_cont_${seasonYear}_g${idx + 1}`,
        comp: 'cont_group', compLabel: `${contLabel}第${idx + 1}轮`, round: idx + 1,
        sortKey: slotRound * 10 + 4,
        dateLabel: `${contLabel} ${idx + 1}/${contGames}`,
        oppName: opp, oppStrength: getRealClubStrength(opp, 77),
        isHome: idx % 2 === 0, isKey: true, stage: 'group', cupLabel: contLabel,
        played: false, result: null,
      });
    });
    euroCampaign = {
      year: seasonYear, cupLabel: contLabel, totalGroup: contGames, phase: 'group',
      played: 0, won: 0, draw: 0, loss: 0, pts: 0, gf: 0, ga: 0, gd: 0, estRank: 18, beatenOpps: [],
    };
  }

  // 3) 国内杯赛 16 强（赢了动态抽 8 强 → 半决赛 → 决赛！）
  const cupOpp = pick(opps);
  fixtures.push({
    id: `fm_cup_${seasonYear}_r16`,
    comp: 'cup', compLabel: `${cupLabel}16强`, round: 1, sortKey: Math.round(totalRounds * 0.28) * 10 + 6,
    dateLabel: `${cupLabel} 16强`, oppName: cupOpp, oppStrength: getRealClubStrength(cupOpp, pyrMeta?.baseStr || 74),
    isHome: true, isKey: true, stage: 'r16', cupLabel,
    played: false, result: null,
  });

  // 4) 超级大世俱杯（32队，仅顶级强队参与！）
  let cwcCampaign = null;
  const cwcYear = seasonYear + 1;
  if (isTopFlight && cwcYear % 4 === 1 && myStr >= 74) {
    const cwcOpps = CWC_POOL.filter((n) => n !== clubName).sort(() => Math.random() - 0.5).slice(0, 3);
    cwcOpps.forEach((opp, idx) => {
      fixtures.push({
        id: `fm_cwc_${cwcYear}_g${idx + 1}`,
        comp: 'cwc_group', compLabel: `世俱杯小组第${idx + 1}轮`, round: idx + 1,
        sortKey: (totalRounds + 2) * 10 + idx * 4,
        dateLabel: `${cwcYear} 世俱杯 G${idx + 1}`,
        oppName: opp, oppStrength: getRealClubStrength(opp, 79),
        isHome: idx !== 1, isKey: true, stage: 'group', cupLabel: '超级大世俱杯', tourYear: cwcYear,
        played: false, result: null,
      });
    });
    cwcCampaign = { year: cwcYear, group: pick(['A组', 'B组', 'C组', 'D组', 'E组', 'F组', 'G组', 'H组']), phase: 'group', played: 0, won: 0, draw: 0, loss: 0, pts: 0, gf: 0, ga: 0, gd: 0, beatenOpps: [] };
  }

  return {
    fixtures,
    euroCampaign,
    cupCampaign: { year: seasonYear, cupLabel, phase: 'r16', beatenOpps: [] },
    cwcCampaign,
  };
}

function shuffleFmArr(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// 洲际赛淘汰赛逐轮变强抽签（保留 12%–20% 黑马爆冷概率！）
function pickProgressiveContOpp(pool, stage, beatenNames = []) {
  const beaten = new Set(beatenNames || []);
  const fresh = pool.filter((n) => !beaten.has(n));
  const base = fresh.length ? fresh : pool;
  const sorted = base.map((name) => ({ name, str: getRealClubStrength(name, 77) })).sort((a, b) => a.str - b.str);
  const n = sorted.length;
  const slice = (lo, hi) => sorted.slice(Math.max(0, Math.floor(n * lo)), Math.max(Math.floor(n * lo) + 1, Math.ceil(n * hi)));
  const cfg = {
    r16: { normal: [0.25, 0.72], darkChance: 0.20, dark: [0.0, 0.35] },
    qf: { normal: [0.55, 0.88], darkChance: 0.16, dark: [0.22, 0.56] },
    semi: { normal: [0.74, 1.0], darkChance: 0.14, dark: [0.40, 0.74] },
    final: { normal: [0.80, 1.0], darkChance: 0.12, dark: [0.50, 0.80] },
  }[stage] || { normal: [0.4, 0.9], darkChance: 0.15, dark: [0.1, 0.5] };
  const isDarkHorse = Math.random() < cfg.darkChance;
  const bucket = isDarkHorse ? slice(cfg.dark[0], cfg.dark[1]) : slice(cfg.normal[0], cfg.normal[1]);
  const chosen = pick(bucket.length ? bucket : sorted);
  return { name: chosen.name, str: chosen.str, isDarkHorse };
}

function buildFmSeason(clubName, league, region, seasonYear) {
  const { clubs: allTeams, leagueMeta } = getFullFmLeagueClubs(league, clubName);
  const opps = shuffleFmArr(allTeams.filter((n) => n !== clubName));
  const standings = allTeams.map((name) => ({
    name,
    str: getRealClubStrength(name, 75),
    p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0,
  }));

  const fixtures = [];
  const targetRounds = leagueMeta.rounds || opps.length * 2;
  const flipHome = Math.random() < 0.5 ? 0 : 1;
  const firstHalf = shuffleFmArr(opps).map((opp, idx) => ({ opp, isHome: (idx + flipHome) % 2 === 0 }));
  const firstHomeMap = new Map(firstHalf.map((e) => [e.opp, e.isHome]));
  firstHalf.forEach(({ opp, isHome }, idx) => {
    const r = idx + 1;
    fixtures.push({
      id: `fm_lg_${seasonYear}_r${r}`, comp: 'league', compLabel: '联赛',
      round: r, sortKey: r * 10, dateLabel: `联赛 第${r}/${targetRounds}轮`,
      oppName: opp, oppStrength: getRealClubStrength(opp, 75), isHome,
      played: false, result: null,
    });
  });
  // 若真实轮次超过单循环（如西甲/英超/意甲/日职联/巴甲 38轮、德甲/法甲/葡超/荷甲/沙特联 34轮、中超 30轮），生成主客场双循环！
  if (targetRounds > opps.length) {
    const secondNeeded = targetRounds - opps.length;
    const secondPool = shuffleFmArr(opps);
    for (let idx = 0; idx < secondNeeded; idx++) {
      const opp = secondPool[idx % secondPool.length];
      const r = idx + 1 + opps.length;
      fixtures.push({
        id: `fm_lg_${seasonYear}_r${r}`, comp: 'league', compLabel: '联赛',
        round: r, sortKey: r * 10, dateLabel: `联赛 第${r}/${targetRounds}轮`,
        oppName: opp, oppStrength: getRealClubStrength(opp, 75), isHome: !firstHomeMap.get(opp),
        played: false, result: null,
      });
    }
  }

  const extra = buildFmExtraCompetitions(clubName, league, region, seasonYear, targetRounds);
  fixtures.push(...extra.fixtures);
  fixtures.sort((a, b) => (a.sortKey || 0) - (b.sortKey || 0));

  return {
    standings, fixtures,
    euroCampaign: extra.euroCampaign,
    cupCampaign: extra.cupCampaign,
    cwcCampaign: extra.cwcCampaign,
  };
}

// ==================== FM 化学反应 / 冲刺目标 / 全联赛金靴竞逐 / 赛后热评 ====================
export function getFmChemistry(fm) {
  const starters = (fm.squad || []).filter((p) => p.starter);
  const badges = [];
  let bonus = 0;
  const attackers = starters.filter((p) => /ST|LW|RW|CAM/.test(p.pos)).sort((a, b) => (b.goals + b.ovr * 0.1) - (a.goals + a.ovr * 0.1));
  if (attackers.length >= 2) {
    const a1 = attackers[0];
    const a2 = attackers[1];
    if ((a1.goals + a2.goals) >= 6 || (a1.ovr >= 84 && a2.ovr >= 84)) {
      badges.push({ label: `🔥 黄金双枪（${a1.name}×${a2.name}）`, bonus: 1.8 });
      bonus += 1.8;
    }
  }
  const hasVet = starters.some((p) => p.age >= 30);
  const hasKid = starters.some((p) => p.age <= 21);
  if (hasVet && hasKid) {
    badges.push({ label: '🤝 老带新传帮带', bonus: 0.6 });
    bonus += 0.6;
  }
  const natCnt = new Map();
  starters.forEach((p) => { if (p.nat) natCnt.set(p.nat, (natCnt.get(p.nat) || 0) + 1); });
  const topNat = [...natCnt.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topNat && topNat[1] >= 4) {
    badges.push({ label: `🌍 ${topNat[0]}帮核心(${topNat[1]}人)`, bonus: 0.8 });
    bonus += 0.8;
  }
  return { badges, bonus: Math.round(bonus * 10) / 10 };
}

export function buildFmGoals(fm) {
  const goals = [];
  const rank = fm.standings.findIndex((t) => t.name === fm.clubName) + 1;
  const me = fm.standings.find((t) => t.name === fm.clubName);
  const leader = fm.standings[0];
  if (rank > 1 && me && leader) {
    const gap = Math.max(1, leader.pts - me.pts);
    goals.push({
      label: `追赶榜首【${leader.name}】`,
      text: `当前第 ${rank} · 差 ${gap} 分`,
      pct: clamp(Math.round((me.pts / Math.max(1, leader.pts)) * 100), 5, 98),
    });
  } else {
    goals.push({
      label: `👑 卫冕${fm.league}榜首王座`,
      text: `当前第 1 名！${me?.pts || 0} 分`,
      pct: 100,
    });
  }
  const curLic = getFmLicenseMeta(fm.licenseLv || 1);
  if (curLic.lv < 5) {
    const nxt = getFmLicenseMeta(curLic.lv + 1);
    const wins = fm.careerStats?.wins || 0;
    goals.push({
      label: `🎓 冲刺【${nxt.short}】执教执照`,
      text: `${wins}/${nxt.needWins} 胜`,
      pct: clamp(Math.round((wins / Math.max(1, nxt.needWins)) * 100), 5, 100),
    });
  }
  const ws = fm.winStreak || 0;
  goals.push({
    label: ws >= 3 ? `🌋 延续 ${ws} 连胜狂飙！` : '🔥 冲击 4 连胜势不可挡',
    text: ws >= 4 ? `势不可挡(+2.2战力)` : `${ws}/4 连胜`,
    pct: clamp(Math.round((ws / Math.max(4, ws)) * 100), 5, 100),
  });
  return goals.slice(0, 3);
}

// 赛前 3 选 1 针对性指令
export const FM_PREMATCH_FOCUS = [
  { id: 'balanced', label: '⚖️ 常规备战', atk: 0, def: 0, desc: '体能消耗平稳，按平时节奏出击' },
  { id: 'manmark', label: '🎯 死掐王牌', atk: -0.4, def: 2.2, desc: '专人盯防对手核心，失球风险骤降！' },
  { id: 'setpiece', label: '📐 定位球特训', atk: 1.9, def: 0.4, desc: '演练角球与任意球套路，破门率↑' },
  { id: 'rally', label: '🔥 更衣室誓师', atk: 1.5, def: 1.2, desc: '全队开场鸡血拉满（体能消耗略高）' },
];

export function getFmPlayerFormArrow(p) {
  const avg = p.apps ? p.ratingSum / p.apps : 6.8;
  const mor = p.morale || 72;
  const score = avg + (mor - 72) * 0.03 + (p.goals || 0) * 0.06;
  if (score >= 7.8) return { icon: '↗↗', cls: 'good', label: '爆棚' };
  if (score >= 7.2) return { icon: '↗', cls: 'good', label: '上升' };
  if (score >= 6.45) return { icon: '→', cls: '', label: '稳定' };
  if (score >= 5.9) return { icon: '↘', cls: 'bad', label: '低迷' };
  return { icon: '↙↙', cls: 'bad', label: '冰点' };
}

export function setFmPreMatchFocus(fm, focusId) {
  const f = FM_PREMATCH_FOCUS.find((x) => x.id === focusId) || FM_PREMATCH_FOCUS[0];
  fm.preMatchFocus = f.id;
  return f;
}

export function bulkRenewExpiringFm(fm) {
  const exp = (fm.squad || []).filter((p) => (p.contractYears || 2) <= 1);
  if (!exp.length) return { ok: false, reason: '目前没有合同剩 1 年内到期的球员！' };
  let totalCost = 0;
  let renewed = 0;
  exp.sort((a, b) => b.ovr - a.ovr).forEach((p) => {
    const signBonus = Math.round(p.wage * 5);
    if (fm.budget >= signBonus) {
      fm.budget -= signBonus;
      totalCost += signBonus;
      p.wage = Math.round(p.wage * 1.12);
      p.contractYears = 4;
      p.morale = clamp((p.morale || 72) + 10, 25, 100);
      p.demand = null;
      renewed += 1;
    }
  });
  if (!renewed) return { ok: false, reason: '预算不足以支付续约签字费！' };
  addFmLedger(fm, `批量续约 ${renewed} 名到期球员`, -totalCost);
  addFmLog(fm, `✍️ 一键完成 ${renewed} 名到期主力续约（总签字费 ${formatMoney(totalCost)}）！`);
  return { ok: true, count: renewed, cost: totalCost };
}

// 欧冠 36 队瑞士轮实时模拟积分榜（展示自己所在位置 + 前8直通/9-24附加赛/25-36淘汰）
export function buildFmEuroSwissTable(fm) {
  const ec = fm.euroCampaign;
  if (!ec || fm.region !== '欧洲') return null;
  const played = ec.played || 0;
  const pool = EURO_CONT_POOL.filter((n) => n !== fm.clubName).slice(0, 11);
  const rows = [
    { name: fm.clubName, p: played, gd: ec.gd || 0, pts: ec.pts || 0, isMe: true },
    ...pool.map((name, idx) => {
      const str = getRealClubStrength(name, 77);
      const p = Math.max(0, played);
      const ppg = clamp(0.8 + (str - 72) * 0.12 + Math.sin((fm.seasonYear || 2026) * 3 + idx * 5) * 0.25, 0.5, 2.5);
      const pts = Math.round(p * ppg);
      const gd = Math.round(pts - p * 1.25);
      return { name, p, gd, pts, isMe: false };
    }),
  ].sort((a, b) => b.pts - a.pts || b.gd - a.gd);
  return rows;
}

// 年度真实金球奖 + 金童奖评选（综合进球/助攻/评分/冠军，随年份动态更替！）
export function runFmBallonDor(fm) {
  if (!fm.ballonDorHistory) fm.ballonDorHistory = [];
  const yr = fm.seasonYear;
  const myChampBonus = (fm.trophies || []).filter((t) => t.year === yr && t.club === fm.clubName).length * 22;
  const candidates = (fm.squad || [])
    .filter((p) => (p.apps || 0) >= 4)
    .map((p) => {
      const avg = p.apps ? p.ratingSum / p.apps : 6.5;
      const score = (p.goals || 0) * 3.1 + (p.assists || 0) * 2.2 + (avg - 6.0) * 18 + (p.ovr - 75) * 1.6 + myChampBonus;
      return { name: p.name, club: fm.clubName, age: p.age, pos: p.pos, goals: p.goals || 0, assists: p.assists || 0, score: Math.round(score), isMine: true };
    });
  // 按年份演进：2029+ 新世代接棒（避免 45 岁老将霸榜！）
  const ageOffset = Math.max(0, yr - 2026);
  const aiStars = [
    ['姆巴佩', '皇家马德里', 27 + ageOffset, 102],
    ['哈兰德', '曼彻斯特城', 26 + ageOffset, 100],
    ['亚马尔', '巴塞罗那', 19 + ageOffset, 84 + ageOffset * 5],
    ['贝林厄姆', '皇家马德里', 23 + ageOffset, 92 + ageOffset * 2],
    ['维尼修斯', '皇家马德里', 26 + ageOffset, 94],
    ['维尔茨', '勒沃库森', 23 + ageOffset, 86 + ageOffset * 3],
    ['萨卡', '阿森纳', 25 + ageOffset, 88],
  ].filter(([n]) => !fm.squad.some((p) => p.name === n)).map(([name, club, age, base]) => {
    const decline = age >= 33 ? (age - 32) * 8 : 0;
    const score = Math.round(base - decline + randInt(-14, 18));
    return { name, club, age, pos: 'FW', goals: randInt(16, 36), assists: randInt(5, 16), score, isMine: false };
  });
  const top5 = [...candidates, ...aiStars].sort((a, b) => b.score - a.score).slice(0, 5);
  const winner = top5[0];
  const goldenBoy = [...candidates, ...aiStars].filter((c) => c.age <= 21).sort((a, b) => b.score - a.score)[0] || null;
  if (winner?.isMine) {
    fm.trophies.push({ year: yr, club: fm.clubName, title: `🌟 金球奖（${winner.name}）` });
    fm.rep = clamp((fm.rep || 20) + 10, 0, 100);
    addFmLog(fm, `🌟 震撼足坛！你麾下的【${winner.name}】力压群雄夺得 ${yr} 年度金球奖！`);
  }
  const entry = { year: yr, winner, top5, goldenBoy };
  fm.ballonDorHistory.unshift(entry);
  return entry;
}

export function getFmLeagueTopScorers(fm) {
  const round = Math.max(1, currentFmRound(fm));
  const ageShift = Math.max(0, (fm.seasonYear || 2026) - 2026);
  const map = {
    西甲: [['姆巴佩', '皇家马德里', 0.88, 27], ['莱万多夫斯基', '巴塞罗那', 0.80, 38], ['亚马尔', '巴塞罗那', 0.45, 19], ['维尼修斯', '皇家马德里', 0.60, 26], ['格列兹曼', '马德里竞技', 0.52, 35]],
    英超: [['哈兰德', '曼彻斯特城', 0.94, 26], ['萨拉赫', '利物浦', 0.76, 34], ['伊萨克', '纽卡斯尔联', 0.62, 27], ['萨卡', '阿森纳', 0.56, 25]],
    德甲: [['凯恩', '拜仁慕尼黑', 0.90, 33], ['吉拉西', '多特蒙德', 0.68, 30], ['穆西亚拉', '拜仁慕尼黑', 0.50, 23], ['维尔茨', '勒沃库森', 0.46, 23]],
    意甲: [['劳塔罗', '国际米兰', 0.74, 29], ['弗拉霍维奇', '尤文图斯', 0.62, 26], ['卢卡库', '那不勒斯', 0.58, 33], ['普利西奇', 'AC米兰', 0.48, 28]],
    法甲: [['登贝莱', '巴黎圣日耳曼', 0.64, 29], ['巴尔科拉', '巴黎圣日耳曼', 0.56, 24], ['戴维', '里尔', 0.58, 26], ['格林伍德', '马赛', 0.54, 25]],
    中超: [['武磊', '上海海港', 0.82, 35], ['克雷桑', '山东泰山', 0.66, 30], ['法比奥', '北京国安', 0.62, 34], ['安德烈', '上海申花', 0.55, 29]],
  };
  const myNames = new Set((fm.squad || []).map((p) => p.name));
  const aiRivals = (map[fm.league] || map['西甲'])
    .filter(([n]) => !myNames.has(n))
    .map(([name, club, rate, baseAge], idx) => {
      const ageNow = baseAge + ageShift;
      const ageMod = ageNow >= 36 ? 0.52 : ageNow >= 33 ? 0.74 : ageNow <= 22 ? 1.18 : 1.0;
      return {
        name: ageNow >= 39 ? `${name}(退役新星接棒)` : name,
        club,
        goals: Math.max(0, Math.round(round * rate * ageMod + Math.sin(fm.seasonYear * 5 + idx * 9) * 1.4)),
        isMine: false,
      };
    });
  const mine = (fm.squad || [])
    .filter((p) => (p.goals || 0) > 0)
    .sort((a, b) => b.goals - a.goals)
    .slice(0, 3)
    .map((p) => ({ name: p.name, club: fm.clubName, goals: p.goals, isMine: true }));
  return [...mine, ...aiRivals].sort((a, b) => b.goals - a.goals || Number(b.isMine) - Number(a.isMine)).slice(0, 7);
}

export function buildFmPostMatchBuzz(fm, lm) {
  const diff = (lm.myGoals || 0) - (lm.oppGoals || 0);
  const wonSo = Boolean(lm.shootout?.won);
  if (lm.shootout) {
    return wonSo
      ? [
        { user: '心脏病球迷', text: `点球大战差点没把我送走！${fm.clubName}这命太硬了，今晚不睡了！` },
        { user: '门神粉丝', text: `门将今晚封神！教练排的心理战绝了，给队医加鸡腿！` },
        { user: '懂球老哥', text: `这才是足球！！刺激到手指都在抖，赶紧开下一轮！` },
      ]
      : [
        { user: '深夜破防', text: `十二码点球一脚飞上看台，这谁顶得住啊…心疼主帅一秒！` },
        { user: '理性复盘', text: `能拖到点球已经拼光子弹了，联赛还有戏，抬起头干回来！` },
        { user: '热搜观察员', text: `点球大战输球最扎心，估计今晚更衣室静得能听见针掉地上。` },
      ];
  }
  if (diff >= 3) {
    return [
      { user: '宇宙队吹', text: `${lm.myGoals}-${lm.oppGoals} 血洗 ${lm.oppName}！！${fm.coachName}这战术简直降维打击！` },
      { user: '客队球迷已退群', text: `别打了别打了，再踢明天报纸头版连比分都排不下了！` },
      { user: '战术板分析师', text: `这场转换速度快到窒息，连胜势头挡都挡不住，三冠王有戏！` },
    ];
  }
  if (diff > 0) {
    return [
      { user: '南看台死忠', text: `拿下三分就是硬道理！尤其是 70 分钟后的换人调整太毒辣了！` },
      { user: '熬夜党', text: `心脏坐过山车，看到终场哨响那一秒我直接拍桌喊出声！` },
      { user: '新闻联播体', text: `记者盛赞：${fm.clubName}正在 ${fm.coachName} 手里重塑豪门铁血基因！` },
    ];
  }
  if (diff < 0) {
    return [
      { user: '暴躁老哥', text: `输给 ${lm.oppName} 实在咽不下这口气！战术是不是被对面摸透了？` },
      { user: '主席台秘书', text: `董事会包厢里脸色都不太好看，下一场要是再输可真悬了…` },
      { user: '死忠鼓励派', text: `骂完还是得看下一场！赶紧调整阵容，把气撒在下一个对手头上！` },
    ];
  }
  return [
    { user: '中立吃瓜', text: `打得火星撞地球！双方主帅斗法看得太过瘾了，值回票价！` },
    { user: '云助教', text: `差一点就绝杀了！下次 70 分钟早点上奇兵估计就能带走三分！` },
    { user: '积分党', text: `平局总比输球强，争冠道路上每一分都是救命稻草！` },
  ];
}

export function calcFmTeamStrength(fm) {
  const starters = (fm.squad || []).filter((p) => p.starter && (p.injuryDays || 0) <= 0 && (p.suspGames || 0) <= 0);
  const pool = starters.length ? starters : (fm.squad || []).slice(0, 11);
  if (!pool.length) return 70;
  const avgOvr = pool.reduce((a, b) => a + b.ovr, 0) / pool.length;
  const avgMor = pool.reduce((a, b) => a + (b.morale || 72), 0) / pool.length;
  const avgStam = pool.reduce((a, b) => a + (b.stamina || 90), 0) / pool.length;
  const famBonus = ((fm.familiarity || 60) - 55) * 0.08;
  const capBonus = pool.some((p) => p.captain) ? 0.6 : 0;
  const missingPen = Math.max(0, 11 - starters.length) * 2.2;
  const gkCoachBonus = ((fm.staff?.gkCoach || 1) - 1) * 0.35;
  const licBonus = getFmLicenseMeta(fm.licenseLv || 1).strBonus || 0;
  const chemBonus = getFmChemistry(fm).bonus || 0;
  return Math.round((avgOvr + (avgMor - 70) * 0.08 + (avgStam - 85) * 0.09 + famBonus + capBonus + gkCoachBonus + licBonus + chemBonus - missingPen) * 10) / 10;
}

export function calcWageBill(fm) {
  return (fm.squad || []).reduce((sum, p) => sum + (p.wage || 0), 0);
}

// ==================== 球探搜索 & 转会市场 ====================
export function getFmAllWorldPlayers(excludeClub = '') {
  const list = [];
  Object.entries(FM_ALL_SQUADS).forEach(([club, roster]) => {
    if (club === excludeClub) return;
    roster.forEach(([name, pos, age, ovr, pa, nat]) => {
      const cal = calibrateRealPlayerOvr(ovr, pa, nat);
      list.push({
        id: `mkt_${club}_${name}`,
        name, club, pos, age, ovr: cal.ovr, pa: cal.pa, nat: nat || '未知',
        fee: estimatePlayerFee(cal.ovr, age),
        wage: estimatePlayerWage(cal.ovr, age),
        isFree: false,
        real: true,
      });
    });
  });
  return list;
}

export function searchFmScoutPool(fm, filters = {}) {
  const { keyword = '', pos = 'ALL', minOvr = 60, maxAge = 40, maxFee = 300000000, wonderkidOnly = false, freeOnly = false, limit = 25 } = filters;
  const existing = new Set((fm.squad || []).map((p) => p.name));
  const dofDisc = 1 - ((fm.staff?.dof || 1) - 1) * 0.04;
  let pool = [];
  if (!freeOnly) {
    pool = getFmAllWorldPlayers(fm.clubName).map((p) => ({
      ...p,
      fee: Math.max(1000000, Math.round((p.fee * dofDisc) / 500000) * 500000),
    }));
  }
  // 附带一批自由球员（免签！）
  const freePool = (fm.freeAgents || []);
  pool = [...freePool, ...pool];

  const kw = String(keyword || '').trim().toLowerCase();
  return pool
    .filter((p) => {
      if (existing.has(p.name)) return false;
      if (freeOnly && !p.isFree) return false;
      if (pos && pos !== 'ALL' && p.pos !== pos) return false;
      if (p.ovr < Number(minOvr || 0)) return false;
      if (p.age > Number(maxAge || 99)) return false;
      if (!p.isFree && p.fee > Number(maxFee || 999999999)) return false;
      if (wonderkidOnly && (p.pa - p.ovr < 7 || p.age > 22)) return false;
      if (kw && !(`${p.name} ${p.club} ${p.nat} ${p.pos}`.toLowerCase().includes(kw))) return false;
      return true;
    })
    .sort((a, b) => (wonderkidOnly ? (b.pa - a.pa) : (b.ovr - a.ovr)))
    .slice(0, limit);
}

function generateFreeAgents(count = 8) {
  const pool = getFmAllWorldPlayers('').filter((p) => p.ovr >= 68 && p.ovr <= 82).sort(() => Math.random() - 0.5).slice(0, count);
  return pool.map((p, i) => ({
    ...p,
    id: `free_${Date.now()}_${i}_${p.name}`,
    club: '自由球员（免签）',
    fee: 0,
    isFree: true,
    wage: Math.round(p.wage * 1.1),
  }));
}

export function refreshFmMarket(fm) {
  const existing = new Set((fm.squad || []).map((p) => p.name));
  const scoutLv = fm.facilities?.scouting || 2;
  const dofDisc = 1 - ((fm.staff?.dof || 1) - 1) * 0.04;
  const lgMeta = getFmLeagueMeta(fm.league);
  const pyrMeta = LEAGUE_META_MAP[lgMeta?.id];
  const tierRank = pyrMeta?.tierRank || 1;
  const minOvr = tierRank >= 5 ? 45 : tierRank === 4 ? 50 : tierRank === 3 ? 56 : tierRank === 2 ? 62 : 70;
  const maxOvr = tierRank >= 5 ? 62 : tierRank === 4 ? 66 : tierRank === 3 ? 72 : fm.budget < 20000000 ? 78 : fm.budget < 50000000 ? 84 : 93;
  const pool = getFmAllWorldPlayers(fm.clubName).filter((p) => !existing.has(p.name));
  const shuffled = pool.sort(() => Math.random() - 0.5);
  const picks = [];
  const maxShow = 8 + Math.min(4, scoutLv);
  for (const p of shuffled) {
    if (picks.length >= maxShow) break;
    if (p.ovr >= minOvr && p.ovr <= maxOvr && p.fee <= Math.max(fm.budget * 1.4, 2500000)) {
      const fee = Math.max(150000, Math.round((p.fee * dofDisc) / 100000) * 100000);
      picks.push({ ...p, fee, isScouted: true });
    }
  }
  fm.market = picks;
  fm.freeAgents = generateFreeAgents(6);
  return picks;
}

// ==================== 创建 / 跳槽 / 解雇 ====================
export function createFmCareer({ clubName, coachName = '主教练', licenseName = '欧足联 Pro 级执照', coachingRep = 20, preferredFormation = '4-3-3', ownedClubSnapshot = null, brothersList = [] }) {
  const isOwned = Boolean(ownedClubSnapshot && ownedClubSnapshot.name);
  const meta = isOwned
    ? (() => {
        const ocCountry = ownedClubSnapshot.country || '西班牙';
        const cp = getCountryPyramid(ocCountry);
        const ocPool = ownedClubSnapshot.leaguePool && LEAGUE_META_MAP[ownedClubSnapshot.leaguePool]
          ? ownedClubSnapshot.leaguePool
          : cp.chain[Math.min(cp.chain.length - 1, Math.max(0, ownedClubSnapshot.leagueIdx || 0))];
        const pm = LEAGUE_META_MAP[ocPool];
        const tierRank = pm?.tierRank || 1;
        const budget = Math.max(400000, Number(ownedClubSnapshot.clubBudget) || (tierRank >= 4 ? 1200000 : tierRank === 3 ? 3500000 : 12000000));
        return {
          name: ownedClubSnapshot.name,
          league: pm?.short || getFmShortLeagueName(pm?.name || '西甲'),
          country: ocCountry,
          region: cp.region,
          tierRank,
          budget,
          wageCap: Math.max(100000, Math.round(budget * (tierRank >= 4 ? 0.14 : 0.06))),
          targetRank: tierRank === 1 ? 8 : 5,
        };
      })()
    : getClubMeta(clubName);
  let squad = buildFmSquad(meta.name, meta);
  if (isOwned && Array.isArray(ownedClubSnapshot.roster) && ownedClubSnapshot.roster.length >= 11) {
    const sorted = [...ownedClubSnapshot.roster].sort((a, b) => (b.ovr || 60) - (a.ovr || 60));
    squad = sorted.slice(0, 22).map((rp, idx) => ({
      id: `fm_own_${idx}_${rp.name}`,
      name: rp.name,
      pos: rp.pos || 'CM',
      age: rp.age || 23,
      ovr: rp.ovr || 72,
      pa: Math.max(rp.ovr || 72, rp.pa || 80),
      nat: rp.nat || '西班牙',
      starter: idx < 11,
      stamina: 92,
      morale: 86,
      form: 7.1,
      goals: 0,
      assists: 0,
      apps: 0,
      ratingSum: 0,
      wage: Math.round(Math.max(15000, (rp.ovr || 70) * 1400)),
      contractYears: 3,
      injuryDays: 0,
      suspGames: 0,
      isCaptain: idx === 0,
    }));
  }
  const seasonYear = 2026;
  const season = buildFmSeason(meta.name, meta.league, meta.region, seasonYear);
  const fm = {
    version: 2,
    status: 'active',
    isOwnedLegacy: isOwned,
    formerBrothers: Array.isArray(brothersList) ? brothersList : [],
    hiredBrothers: [],
    coachName,
    licenseLv: inferFmLicenseLv(licenseName),
    licenseName: getFmLicenseMeta(inferFmLicenseLv(licenseName)).name,
    rep: Math.max(15, coachingRep || 20),
    clubName: meta.name,
    league: meta.league,
    country: meta.country,
    region: meta.region,
    budget: meta.budget,
    targetRank: meta.targetRank,
    boardTrust: isOwned ? 98 : 74,
    seasonYear,
    formationId: preferredFormation || '4-3-3',
    tacticId: 'tikitaka',
    sliders: { tempo: 3, directness: 3, pressing: 3, defLine: 3, tackling: 3 },
    familiarity: 64,
    trainingFocus: 'balanced',
    facilities: { stadium: meta.budget >= 80000000 ? 3 : 2, training: meta.budget >= 80000000 ? 3 : 2, medical: 2, scouting: 2, academy: 2 },
    staff: { assistant: meta.budget >= 80000000 ? 2 : 1, fitness: 1, gkCoach: 1, dof: 1 },
    finances: {
      balance: Math.round(meta.budget * 1.45),
      wageCap: meta.wageCap || 2000000,
      ledger: [{ year: seasonYear, round: 0, label: '董事会赛季启动预算', amount: meta.budget }],
    },
    squad,
    loanedOut: [],
    standings: season.standings,
    fixtures: season.fixtures,
    euroCampaign: season.euroCampaign,
    cupCampaign: season.cupCampaign,
    cwcCampaign: season.cwcCampaign,
    market: [],
    freeAgents: [],
    scoutFilters: { keyword: '', pos: 'ALL', minOvr: 68, maxAge: 35, maxFee: 150000000, wonderkidOnly: false, freeOnly: false },
    incomingOffers: [],
    worldTransfers: [],
    newsLog: [{ id: 'init', round: 0, text: `🎉 正式上任【${meta.name}】主教练！董事会本季目标：联赛前 ${meta.targetRank} 名。` }],
    trophies: [],
    history: [],
    careerStats: { matches: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, biggestBuy: 0, trebles: 0 },
    jobHistory: [{ club: meta.name, league: meta.league, fromYear: seasonYear, toYear: null, reason: '现任主帅' }],
    achievementsUnlocked: [],
    pendingEvent: null,
    liveMatch: null,
    seasonSummary: null,
    firedInfo: null,
    lastMatchReport: null,
    logs: [],
    youthPromotedThisSeason: false,
    subTab: 'overview',
  };
  autoPickBestXIArray(fm.squad, fm.formationId);
  refreshFmMarket(fm);
  return fm;
}

export function studyFmLicense(fm) {
  const curLv = fm.licenseLv || inferFmLicenseLv(fm.licenseName);
  if (curLv >= 5) return { ok: false, reason: '你已获得最高级【欧足联传奇大师级】执教执照！' };
  const next = getFmLicenseMeta(curLv + 1);
  const wins = fm.careerStats?.wins || 0;
  if (wins < next.needWins) return { ok: false, reason: `需要主帅生涯累计 ${next.needWins} 胜（当前 ${wins} 胜）才能报考！` };
  if (fm.budget < next.cost) return { ok: false, reason: `进修考证学费需要 ${formatMoney(next.cost)}，预算不足！` };
  fm.budget -= next.cost;
  fm.licenseLv = next.lv;
  fm.licenseName = next.name;
  fm.rep = clamp((fm.rep || 15) + next.repBonus, 0, 100);
  addFmLedger(fm, `考取${next.name}学费`, -next.cost);
  addFmLog(fm, `🎓 喜报！高分通过考核，荣获【${next.name}】（战力加成 +${next.strBonus}，声望 +${next.repBonus}）！`);
  checkFmAchievements(fm);
  return { ok: true, license: next };
}

export function getFmJobOffers(fm) {
  const rep = fm?.rep || 15;
  const trophyBonus = (fm?.trophies?.length || 0) * 6;
  const effectiveRep = rep + trophyBonus;
  const myLicLv = fm?.licenseLv || inferFmLicenseLv(fm?.licenseName);
  return FM_SELECTABLE_CLUBS
    .filter((c) => c.name !== fm?.clubName)
    .map((c) => {
      const needLic = getRequiredLicenseForClub(c);
      const licOk = myLicLv >= needLic;
      const repOk = effectiveRep >= (c.minRep || 0);
      const firedFallback = fm?.status === 'fired' && c.minRep <= 25;
      return {
        ...c,
        needLic,
        needLicShort: getFmLicenseMeta(needLic).short,
        licOk,
        repOk,
        eligible: (licOk && repOk) || firedFallback,
        lockReason: !licOk ? `需 ${getFmLicenseMeta(needLic).short} 执照` : '声望不足',
        strength: getRealClubStrength(c.name, 76),
      };
    })
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.budget - a.budget);
}

export function switchFmJob(fm, newClubName, reason = '跳槽履新') {
  const meta = getClubMeta(newClubName);
  const old = fm.jobHistory?.[fm.jobHistory.length - 1];
  if (old && !old.toYear) {
    old.toYear = fm.seasonYear;
    old.reason = fm.status === 'fired' ? '解雇下课' : reason;
  }
  const seasonYear = fm.seasonYear;
  const season = buildFmSeason(meta.name, meta.league, meta.region, seasonYear);
  fm.status = 'active';
  fm.firedInfo = null;
  fm.clubName = meta.name;
  fm.league = meta.league;
  fm.country = meta.country;
  fm.region = meta.region;
  fm.budget = meta.budget;
  fm.targetRank = meta.targetRank;
  fm.boardTrust = 72;
  fm.familiarity = 50;
  fm.squad = buildFmSquad(meta.name, meta);
  fm.loanedOut = [];
  fm.standings = season.standings;
  fm.fixtures = season.fixtures;
  fm.euroCampaign = season.euroCampaign;
  fm.cupCampaign = season.cupCampaign;
  fm.cwcCampaign = season.cwcCampaign;
  fm.incomingOffers = [];
  fm.pendingEvent = null;
  fm.liveMatch = null;
  fm.seasonSummary = null;
  fm.youthPromotedThisSeason = false;
  fm.finances = {
    balance: Math.round(meta.budget * 1.4),
    wageCap: meta.wageCap || 2000000,
    ledger: [{ year: seasonYear, round: 0, label: `入主【${meta.name}】初始预算`, amount: meta.budget }],
  };
  fm.jobHistory.push({ club: meta.name, league: meta.league, fromYear: seasonYear, toYear: null, reason: '现任主帅' });
  refreshFmMarket(fm);
  addFmLog(fm, `✈️ 走马上任【${meta.name}】主教练！新东家期待你带队重返巅峰！`);
  checkFmAchievements(fm);
  return meta;
}

export function resignFmClub(fm) {
  fm.status = 'fired';
  fm.firedInfo = { reason: '主动辞职，进入全球帅位竞聘市场寻找下一站！', club: fm.clubName, year: fm.seasonYear };
  fm.subTab = 'jobs';
  addFmLog(fm, `🚪 你主动辞去了【${fm.clubName}】主教练一职！`);
  return fm.firedInfo;
}

// ==================== 阵容 / 更衣室 / 战术操作 ====================
export function toggleFmStarter(fm, playerId) {
  const p = fm.squad.find((x) => x.id === playerId);
  if (!p) return { ok: false, reason: '未找到球员' };
  if (!p.starter && (p.injuryDays || 0) > 0) return { ok: false, reason: `${p.name} 受伤中（还需 ${p.injuryDays} 天）` };
  if (!p.starter && (p.suspGames || 0) > 0) return { ok: false, reason: `${p.name} 红牌停赛（剩 ${p.suspGames} 场）` };
  const starters = fm.squad.filter((x) => x.starter);
  if (!p.starter && starters.length >= 11) {
    return { ok: false, reason: '首发已满 11 人，请先将一名主力撤下替补席' };
  }
  p.starter = !p.starter;
  return { ok: true, name: p.name, starter: p.starter };
}

export function setFmCaptain(fm, playerId) {
  const p = fm.squad.find((x) => x.id === playerId);
  if (!p) return { ok: false };
  fm.squad.forEach((x) => { x.captain = x.id === playerId; });
  p.morale = clamp((p.morale || 72) + 8, 25, 100);
  addFmLog(fm, `©️ 任命【${p.name}】为球队新任队长！全队士气小幅提振。`);
  return { ok: true, name: p.name };
}

export function renewFmPlayer(fm, playerId) {
  const p = fm.squad.find((x) => x.id === playerId);
  if (!p) return { ok: false, reason: '未找到球员' };
  const signBonus = Math.round(p.wage * 6);
  const newWage = Math.round(p.wage * 1.15);
  if (fm.budget < signBonus) return { ok: false, reason: `签字费需要 ${formatMoney(signBonus)}，预算不足` };
  fm.budget -= signBonus;
  p.wage = newWage;
  p.contractYears = clamp((p.contractYears || 2) + 3, 3, 5);
  p.releaseClause = Math.round(estimatePlayerFee(p.ovr, p.age) * 2.5);
  p.morale = clamp((p.morale || 70) + 12, 25, 100);
  p.demand = null;
  addFmLedger(fm, `续约 ${p.name} 签字费`, -signBonus);
  addFmLog(fm, `✍️ 与【${p.name}】续约至 ${p.contractYears} 年！周薪 ${formatMoney(newWage)}，违约金 ${formatMoney(p.releaseClause)}。`);
  return { ok: true, name: p.name, wage: newWage, years: p.contractYears };
}

export function loanOutFmPlayer(fm, playerId) {
  const p = fm.squad.find((x) => x.id === playerId);
  if (!p) return { ok: false, reason: '未找到球员' };
  if (p.starter) return { ok: false, reason: '请先将其移至替补席再外租' };
  if (fm.squad.length <= 14) return { ok: false, reason: '阵容人数已达下限（14人），无法继续外租' };
  const loanFee = Math.round(Math.min(5000000, p.value * 0.08));
  fm.squad = fm.squad.filter((x) => x.id !== playerId);
  fm.loanedOut.push({
    ...p,
    starter: false,
    loanClub: pick(['布莱顿', '皇家社会', '莱比锡红牛', '阿贾克斯', '本菲卡', '亚特兰大', '摩纳哥', '塞维利亚']),
    loanGames: 0,
  });
  fm.budget += loanFee;
  addFmLedger(fm, `外租 ${p.name} 租借费`, loanFee);
  addFmLog(fm, `📤 将【${p.name}】(CA ${p.ovr}/PA ${p.pa}) 外租练级，收取租借费 ${formatMoney(loanFee)}，季末自动回归并大幅成长！`);
  return { ok: true, name: p.name, fee: loanFee };
}

export function recallFmLoan(fm, playerId) {
  const p = (fm.loanedOut || []).find((x) => x.id === playerId);
  if (!p) return { ok: false };
  fm.loanedOut = fm.loanedOut.filter((x) => x.id !== playerId);
  delete p.loanClub;
  delete p.loanGames;
  fm.squad.push(p);
  addFmLog(fm, `📥 提前召回外租球员【${p.name}】(当前 CA ${p.ovr})！`);
  return { ok: true, name: p.name };
}

export function resolveFmDemand(fm, playerId, action) {
  const p = fm.squad.find((x) => x.id === playerId);
  if (!p || !p.demand) return { ok: false };
  if (action === 'promise') {
    p.morale = clamp((p.morale || 70) + 10, 25, 100);
    p.demand = null;
    addFmLog(fm, `🤝 你承诺给【${p.name}】更多出场机会，球员重拾干劲。`);
    return { ok: true, msg: `安抚了 ${p.name}，士气 +10` };
  }
  if (action === 'sell') {
    return sellFmPlayer(fm, playerId);
  }
  return { ok: false };
}

export function setFmFormation(fm, formationId) {
  if (fm.formationId === formationId) return false;
  fm.formationId = formationId;
  fm.familiarity = clamp((fm.familiarity || 60) - 6, 30, 100);
  addFmLog(fm, `📐 切换阵型为【${formationId}】，战术熟练度短期波动至 ${fm.familiarity}。`);
  return true;
}

export function setFmSlider(fm, key, value) {
  if (!fm.sliders) fm.sliders = { tempo: 3, directness: 3, pressing: 3, defLine: 3, tackling: 3 };
  fm.sliders[key] = clamp(Number(value) || 3, 1, 5);
  return fm.sliders[key];
}

export function setFmTrainingFocus(fm, focusId) {
  const f = FM_TRAINING_FOCUSES.find((x) => x.id === focusId);
  if (!f) return null;
  fm.trainingFocus = f.id;
  addFmLog(fm, `🏋️ 训练重点调整为【${f.label}】。`);
  return f;
}

// ==================== 针对性「死盯对面大腿」战术指令 ====================
export const FM_MAN_MARK_OPTIONS = [
  { id: 'none', label: '均衡站位', desc: '维持标准区域防守，无额外犯规风险。', oppAtkMod: 0, yellowRisk: 0 },
  { id: 'mark_st', label: '🔒 死盯头号射手', desc: '中卫贴身缠斗对方锋霸，敌方预期进球 -14%（吃牌略升）。', oppAtkMod: 1.4, yellowRisk: 0.08 },
  { id: 'mark_cam', label: '✂️ 绞杀中场核心', desc: '双后腰切断直塞源头，敌方预期进球 -11%。', oppAtkMod: 1.1, yellowRisk: 0.06 },
  { id: 'mark_wing', label: '🧱 锁死边路爆点', desc: '边后卫协防包夹边锋，敌方预期进球 -9%。', oppAtkMod: 0.9, yellowRisk: 0.05 },
];

export function setFmManMark(fm, mode = 'none') {
  if (!FM_MAN_MARK_OPTIONS.some((o) => o.id === mode)) return { ok: false, reason: '未知盯防模式' };
  fm.manMarkMode = mode;
  return { ok: true, mode };
}

// ==================== 球探盲盒抽卡（迷雾误差 PA 区间，出场 5 次揭晓真实天赋！） ====================
const BLINDBOX_NAMES = {
  南美: ['蒂亚戈·科斯塔', '马修斯·奥利维拉', '费利佩·桑托斯', '卢卡斯·罗梅罗', '圣地亚哥·迪亚斯', '尼古拉斯·莫雷诺', '恩佐·卡斯特罗', '若昂·维尼修斯'],
  非洲: ['易卜拉欣·特拉奥雷', '马马杜·迪亚洛', '阿卜杜拉·科内', '塞缪尔·奥科查', '尤素夫·恩迪亚耶', '穆罕默德·卡马拉', '维克托·埃托', '奥斯曼·西塞'],
  东亚: ['林浩宇', '陈致远', '张思齐', '王泽宇', '佐藤莲', '高桥阳向', '渡边陆', '金泰宇', '朴建宇'],
  欧洲低级: ['杰克·罗宾逊', '卢卡·韦伯', '巴勃罗·维加', '马泰奥·科伦坡', '雨果·杜邦', '芬恩·施密特', '汤姆·霍尔', '达维德·里奇'],
};

export function getFmBlindboxCost(fm) {
  const lgMeta = getFmLeagueMeta(fm.league);
  const tr = LEAGUE_META_MAP[lgMeta?.id]?.tierRank || 1;
  return tr >= 5 ? 180000 : tr === 4 ? 320000 : tr === 3 ? 600000 : tr === 2 ? 1000000 : 1800000;
}

export function scoutFmBlindbox(fm, region = '南美') {
  const cost = getFmBlindboxCost(fm);
  if ((fm.budget || 0) < cost) return { ok: false, reason: `球探差旅经费不足（需 ${formatMoney(cost)}）` };
  fm.budget -= cost;
  addFmLedger(fm, `球探盲盒考察（${region}）`, -cost);
  const lgMeta = getFmLeagueMeta(fm.league);
  const tr = LEAGUE_META_MAP[lgMeta?.id]?.tierRank || 1;
  const baseStr = LEAGUE_META_MAP[lgMeta?.id]?.baseStr || 72;
  const bank = BLINDBOX_NAMES[region] || BLINDBOX_NAMES.南美;
  const posList = ['ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'CB', 'LB', 'RB', 'GK'];
  const used = new Set((fm.squad || []).map((p) => p.name));
  const prospects = [];
  for (let i = 0; i < 3; i++) {
    let nm = pick(bank);
    if (used.has(nm)) nm = `${nm}·新星`;
    used.add(nm);
    const age = randInt(16, 20);
    const ovr = clamp(baseStr - randInt(4, 14) + randInt(-2, 4), 45, 76);
    const isBoom = Math.random() < 0.28;
    const truePa = clamp(ovr + (isBoom ? randInt(18, 32) : randInt(6, 16)), ovr + 4, 95);
    const fogLo = clamp(truePa - randInt(6, 11), ovr, 90);
    const fogHi = clamp(truePa + randInt(5, 10), fogLo + 8, 97);
    const fee = tr >= 4 ? randInt(150000, 650000) : tr === 3 ? randInt(400000, 1500000) : randInt(1200000, 4800000);
    prospects.push({
      id: `fog_${Date.now()}_${i}_${randInt(10, 999)}`,
      name: nm,
      pos: pick(posList),
      age,
      region,
      nat: region === '南美' ? pick(['巴西', '阿根廷', '乌拉圭', '哥伦比亚']) : region === '非洲' ? pick(['塞内加尔', '尼日利亚', '科特迪瓦', '摩洛哥']) : region === '东亚' ? pick(['中国', '日本', '韩国']) : pick(['英格兰', '西班牙', '德国', '法国']),
      ovr,
      truePa,
      fogLo,
      fogHi,
      fee,
    });
  }
  fm.blindboxProspects = prospects;
  addFmLog(fm, `🎁 球探从【${region}】发回 3 份盲盒迷雾报告！真实潜力将在出场满 5 次后揭晓！`);
  return { ok: true, prospects, cost };
}

export function signFmBlindboxPlayer(fm, prospectId) {
  const list = fm.blindboxProspects || [];
  const pr = list.find((x) => x.id === prospectId);
  if (!pr) return { ok: false, reason: '未找到该盲盒新星' };
  if (fm.budget < pr.fee) return { ok: false, reason: `签下 ${pr.name} 需 ${formatMoney(pr.fee)}` };
  fm.budget -= pr.fee;
  addFmLedger(fm, `盲盒签下 ${pr.name}`, -pr.fee);
  fm.squad.unshift({
    id: `fm_fog_${Date.now()}_${pr.name}`,
    name: pr.name, pos: pr.pos, age: pr.age, ovr: pr.ovr, pa: pr.truePa,
    nat: pr.nat, originClub: `${pr.region}球探盲盒`,
    starter: false, captain: false, morale: 85, stamina: 98, injuryDays: 0, suspGames: 0,
    wage: pr.ovr < 55 ? randInt(800, 2600) : estimatePlayerWage(pr.ovr, pr.age),
    contractYears: 4, value: pr.fee, releaseClause: pr.fee * 3,
    goals: 0, assists: 0, apps: 0, ratingSum: 0, yellow: 0, red: 0, demand: null, real: false,
    isFogHidden: true, fogRange: `${pr.fogLo}~${pr.fogHi}?`,
  });
  fm.blindboxProspects = list.filter((x) => x.id !== prospectId);
  addFmLog(fm, `🎲 豪赌签下盲盒新星【${pr.name}】(${pr.pos}·${pr.age}岁·CA ${pr.ovr}·预估PA ${pr.fogLo}~${pr.fogHi}?)，踢满 5 场揭晓真实天赋！`);
  return { ok: true, player: pr };
}

function revealFmFogProspects(fm) {
  (fm.squad || []).forEach((p) => {
    if (p.isFogHidden && (p.apps || 0) >= 5) {
      p.isFogHidden = false;
      const gap = p.pa - p.ovr;
      const verdict = gap >= 20 ? '🌟👑 刮出 SSR 超级巨星胚子！！' : gap >= 12 ? '✨ 潜力不俗，值得重点培养！' : '😅 略逊预期，稳妥培养或高抛套现吧。';
      addFmLog(fm, `🔎 盲盒揭晓！【${p.name}】出场满 5 次，真实潜力确定为 PA ${p.pa}（现 ${p.ovr}）——${verdict}`);
    }
  });
}

// ==================== 转会买卖 / 二转分成 / AI 截胡竞价 ====================
export function buyFmPlayer(fm, targetId, bidMult = 1.0, opts = {}) {
  const win = getFmWindowStatus(fm);
  const allCand = [...(fm.market || []), ...(fm.freeAgents || []), ...getFmAllWorldPlayers(fm.clubName)];
  const p = allCand.find((x) => x.id === targetId);
  if (!p) return { ok: false, reason: '目标球员已从市场下架' };
  if (!p.isFree && !win.open) return { ok: false, reason: '当前转会窗已关闭！可先签自由球员，或等夏/冬窗开启。' };
  if (fm.squad.some((x) => x.name === p.name)) return { ok: false, reason: '该球员已在你的阵中' };

  const dofDisc = 1 - ((fm.staff?.dof || 1) - 1) * 0.04;
  const sellOnPct = opts.sellOnPct ? Number(opts.sellOnPct) : 0;
  const baseFee = p.isFree ? 0 : Math.max(150000, Math.round((estimatePlayerFee(p.ovr, p.age) * dofDisc) / 100000) * 100000);
  const effMult = sellOnPct > 0 ? 0.75 : bidMult;
  const finalFee = p.isFree ? 0 : (opts.overrideFee !== undefined ? Math.round(opts.overrideFee / 100000) * 100000 : Math.round((baseFee * effMult) / 100000) * 100000);

  if (fm.budget < finalFee) return { ok: false, reason: `转会预算不足！需要 ${formatMoney(finalFee)}` };

  // 高潜妖人可能遭遇 AI 豪门截胡竞价（可加价反截胡或放弃！）
  if (!p.isFree && !opts.skipHijack && (p.pa || p.ovr) >= 82 && Math.random() < 0.20) {
    const rival = pick(['切尔西', '多特蒙德', '曼城', '拜仁慕尼黑', '巴黎圣日耳曼', '阿森纳'].filter((c) => c !== fm.clubName));
    const counterFee = Math.round((finalFee * 1.15) / 100000) * 100000;
    fm.pendingHijack = { targetId: p.id, name: p.name, rival, origFee: finalFee, counterFee, sellOnPct };
    addFmLog(fm, `🚨 【转会截胡】${rival} 半路杀出抢购【${p.name}】！加价至 ${formatMoney(counterFee)} 可强行反截胡！`);
    return { ok: false, hijacked: true, hijack: fm.pendingHijack, reason: `🚨 ${rival} 半路截胡【${p.name}】！请在市场顶部选择反截胡或放弃。` };
  }

  // 谈判成功率（压价 0.88 有拒单风险；二转分成 75%首付+20%二转更容易打动卖家！）
  if (!p.isFree && bidMult < 0.99 && sellOnPct === 0) {
    const acceptChance = bidMult >= 0.92 ? 0.55 : 0.28;
    if (Math.random() > acceptChance) {
      addFmLog(fm, `❌ 【${p.club}】拒绝了你对【${p.name}】的压价报价（${formatMoney(finalFee)}），建议原价或附带二转分成！`);
      return { ok: false, reason: `${p.club} 认为报价过低（拒绝了 ${formatMoney(finalFee)}）！试试二转分成或原价报价。` };
    }
  }

  fm.budget -= finalFee;
  const newPlayer = {
    id: `fm_buy_${Date.now()}_${p.name}`,
    name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, pa: p.pa, nat: p.nat || '未知',
    originClub: p.club, starter: false, captain: false,
    morale: 84, stamina: 98, injuryDays: 0, suspGames: 0,
    wage: p.wage || estimatePlayerWage(p.ovr, p.age),
    contractYears: 4, value: baseFee || estimatePlayerFee(p.ovr, p.age),
    releaseClause: Math.round((baseFee || estimatePlayerFee(p.ovr, p.age)) * 2.4),
    sellOnPct,
    goals: 0, assists: 0, apps: 0, ratingSum: 0, yellow: 0, red: 0, demand: null, real: true,
  };
  fm.squad.unshift(newPlayer);
  fm.market = (fm.market || []).filter((x) => x.id !== targetId && x.name !== p.name);
  fm.freeAgents = (fm.freeAgents || []).filter((x) => x.id !== targetId && x.name !== p.name);
  fm.careerStats.biggestBuy = Math.max(fm.careerStats.biggestBuy || 0, finalFee);
  fm.rep = clamp((fm.rep || 15) + (p.ovr >= 85 ? 3 : 1), 0, 100);
  if (finalFee > 0) addFmLedger(fm, `引援签下 ${p.name}${sellOnPct ? `(含${sellOnPct}%二转)` : ''}`, -finalFee);
  fm.worldTransfers.unshift({ text: `🟢 ${fm.clubName} ${p.isFree ? '免签' : `${formatMoney(finalFee)}${sellOnPct ? `+${sellOnPct}%二转` : ''}`} 签下 ${p.name}（自 ${p.club}）`, round: currentFmRound(fm) });
  if (fm.worldTransfers.length > 14) fm.worldTransfers.length = 14;
  addFmLog(fm, `🎉 官宣！${p.isFree ? '免签' : `斥资 ${formatMoney(finalFee)}${sellOnPct ? `（附带 ${sellOnPct}% 二转分成条款）` : ''}`} 签下【${p.name}】(${p.pos} · CA ${p.ovr}/PA ${p.pa})！`);
  checkFmAchievements(fm);
  return { ok: true, player: { ...newPlayer, fee: finalFee } };
}

export function resolveFmHijack(fm, accept = false) {
  const hj = fm.pendingHijack;
  if (!hj) return { ok: false, reason: '当前无待处理截胡竞价' };
  fm.pendingHijack = null;
  if (!accept) {
    fm.market = (fm.market || []).filter((x) => x.id !== hj.targetId);
    addFmLog(fm, `🚶 已放弃竞逐【${hj.name}】，${hj.rival} 抢下该目标。`);
    return { ok: true, msg: `已放弃【${hj.name}】，转向其他目标吧！` };
  }
  const res = buyFmPlayer(fm, hj.targetId, hj.counterFee / Math.max(1, hj.origFee), { skipHijack: true, sellOnPct: hj.sellOnPct || 0, overrideFee: hj.counterFee });
  if (res.ok) addFmLog(fm, `🔥 强势反截胡！从 ${hj.rival} 口中虎口夺食签下【${hj.name}】！`);
  return res;
}

export function sellFmPlayer(fm, playerId, customFee = null) {
  const idx = fm.squad.findIndex((x) => x.id === playerId);
  if (idx < 0) return { ok: false, reason: '未找到球员' };
  if (fm.squad.length <= 13) return { ok: false, reason: '一线队至少保留 13 名球员！' };
  const p = fm.squad[idx];
  const dofBonus = 1 + ((fm.staff?.dof || 1) - 1) * 0.05;
  const grossFee = customFee ? Math.round(customFee) : Math.round((estimatePlayerFee(p.ovr, p.age) * 0.92 * dofBonus) / 500000) * 500000;
  const sellOnCut = p.sellOnPct ? Math.round(grossFee * (p.sellOnPct / 100)) : 0;
  const fee = Math.max(0, grossFee - sellOnCut);
  const wasStarter = p.starter;
  const wasCap = p.captain;
  fm.squad.splice(idx, 1);
  fm.budget += fee;
  addFmLedger(fm, `出售 ${p.name}${sellOnCut ? `(扣二转${formatMoney(sellOnCut)})` : ''}`, fee);
  if (wasStarter) {
    const sub = fm.squad.find((x) => !x.starter && (x.injuryDays || 0) <= 0);
    if (sub) sub.starter = true;
  }
  if (wasCap && fm.squad.length) fm.squad[0].captain = true;
  const buyer = pick(['切尔西', '巴黎圣日耳曼', '利雅得新月', '曼联', '多特蒙德', 'AC米兰', '托特纳姆热刺', '尤文图斯']);
  fm.worldTransfers.unshift({ text: `🔴 ${p.name} ${formatMoney(fee)} 离队（→ ${buyer}）`, round: currentFmRound(fm) });
  if (fm.worldTransfers.length > 14) fm.worldTransfers.length = 14;
  addFmLog(fm, `💸 官方：出售【${p.name}】至 ${buyer}，回收资金 ${formatMoney(fee)}！`);
  return { ok: true, name: p.name, fee, buyer };
}

export function respondIncomingOffer(fm, offerId, decision) {
  const idx = (fm.incomingOffers || []).findIndex((o) => o.id === offerId);
  if (idx < 0) return { ok: false, reason: '报价已失效' };
  const offer = fm.incomingOffers[idx];
  const p = fm.squad.find((x) => x.id === offer.playerId);
  fm.incomingOffers.splice(idx, 1);
  if (!p) return { ok: false, reason: '该球员已不在队中' };
  if (decision === 'accept') {
    const res = sellFmPlayer(fm, p.id, offer.fee);
    return res.ok ? { ok: true, msg: `接受 ${offer.club} 报价，${p.name} 离队，入账 ${formatMoney(offer.fee)}！` } : res;
  }
  if (decision === 'counter') {
    const raised = Math.round((offer.fee * 1.25) / 500000) * 500000;
    if (Math.random() < 0.52) {
      const res = sellFmPlayer(fm, p.id, raised);
      return res.ok ? { ok: true, msg: `🔥 ${offer.club} 咬牙加价至 ${formatMoney(raised)} 敲定 ${p.name}！` } : res;
    }
    p.morale = clamp((p.morale || 72) - 4, 25, 100);
    return { ok: true, msg: `${offer.club} 嫌加价太高撤回了报价，${p.name} 留在队中！` };
  }
  p.morale = clamp((p.morale || 72) + 5, 25, 100);
  addFmLog(fm, `🔒 你强硬拒绝了【${offer.club}】对【${p.name}】${formatMoney(offer.fee)} 的求购！`);
  return { ok: true, msg: `已拒绝 ${offer.club} 的报价，${p.name} 成为非卖品（士气+5）` };
}

export function promoteFmYouthPlayer(fm) {
  if (fm.youthPromotedThisSeason) return { ok: false, reason: '本赛季青训名额已提拔，下赛季再来！' };
  const acLv = fm.facilities?.academy || 2;
  const giantClub = fm.budget >= 55000000 || ['巴塞罗那', '皇家马德里', '利物浦', '曼彻斯特城', '拜仁慕尼黑', '巴黎圣日耳曼', '阿森纳', '阿贾克斯', '本菲卡'].includes(fm.clubName);
  const pos = pick(['ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'CB']);
  const cnNames = ['陈子扬', '周明远', '林浩宇', '徐天一', '王致远', '张承泽', '刘骏驰'];
  const euNames = ['马尔克·比达尔', '卢卡斯·费尔南', '雨果·莫雷尔', '达维德·罗西', '莱昂·韦伯', '恩佐·马丁', '加比·席尔瓦', '蒂亚戈·科斯塔'];
  const name = /海港|泰山|申花/.test(fm.clubName) ? pick(cnNames) : pick(euNames);
  const acBonus = (acLv - 2) * 2;
  const r = Math.random();
  let ovr, pa;
  if (giantClub) {
    if (r < 0.04 + acLv * 0.015) { ovr = randInt(69, 73); pa = randInt(88, 93); }
    else if (r < 0.25) { ovr = randInt(64, 68); pa = randInt(80, 86); }
    else if (r < 0.65) { ovr = randInt(59, 64); pa = randInt(74, 79); }
    else { ovr = randInt(54, 60); pa = randInt(67, 73); }
  } else {
    if (r < 0.06 + acLv * 0.012) { ovr = randInt(62, 67); pa = randInt(78 + Math.min(4, acBonus), 85); }
    else if (r < 0.38) { ovr = randInt(57, 62); pa = randInt(70, 77); }
    else { ovr = randInt(51, 56); pa = randInt(62, 69); }
  }
  const youngster = {
    id: `fm_youth_${Date.now()}`, name, pos, age: randInt(16, 18), ovr, pa: Math.max(ovr + 2, pa),
    nat: fm.country || '本土', originClub: `${fm.clubName}青训`, starter: false, captain: false,
    morale: 86, stamina: 99, injuryDays: 0, suspGames: 0,
    wage: estimatePlayerWage(ovr, 17), contractYears: 4,
    value: estimatePlayerFee(ovr, 17), releaseClause: Math.round(estimatePlayerFee(pa, 17) * 2.0),
    goals: 0, assists: 0, apps: 0, ratingSum: 0, yellow: 0, red: 0, demand: null, real: false, isYouth: true,
  };
  fm.squad.push(youngster);
  fm.youthPromotedThisSeason = true;
  addFmLog(fm, `🌱 青训营提拔【${name}】(17岁 · CA ${ovr}/PA ${youngster.pa}) 进入一线队！`);
  checkFmAchievements(fm);
  return { ok: true, player: youngster };
}

// ==================== 设施扩建 / 教练组招聘 ====================
export function upgradeFmFacility(fm, key) {
  const def = FM_FACILITIES.find((f) => f.key === key);
  if (!def) return { ok: false, reason: '无效设施' };
  const lv = fm.facilities?.[key] || 1;
  if (lv >= def.maxLv) return { ok: false, reason: '已升至满级 Lv.5' };
  const cost = Math.round(def.baseCost * Math.pow(1.48, lv - 1));
  if (fm.budget < cost) return { ok: false, reason: `扩建需要 ${formatMoney(cost)}，预算不足` };
  fm.budget -= cost;
  fm.facilities[key] = lv + 1;
  addFmLedger(fm, `扩建${def.label} → Lv.${lv + 1}`, -cost);
  addFmLog(fm, `🏗️ 【${def.label}】成功扩建至 Lv.${lv + 1}！`);
  return { ok: true, label: def.label, level: lv + 1, cost };
}

export function hireBrotherAsFmStaff(fm, brotherName) {
  if (!fm) return { ok: false, reason: '无效执教存档' };
  if (!Array.isArray(fm.hiredBrothers)) fm.hiredBrothers = [];
  if (fm.hiredBrothers.includes(brotherName)) return { ok: false, reason: `【${brotherName}】已在你的教练组任职` };
  const cost = 4000000;
  if (fm.budget < cost) return { ok: false, reason: `转会/行政预算不足（需 ${formatMoney(cost)}）` };
  fm.budget -= cost;
  fm.hiredBrothers.push(brotherName);
  fm.staff.assistant = Math.min(5, (fm.staff.assistant || 1) + 1);
  fm.boardTrust = clamp((fm.boardTrust || 70) + 5, 0, 100);
  (fm.squad || []).forEach((p) => { p.morale = clamp((p.morale || 75) + 8, 10, 100); });
  addFmLedger(fm, `聘请老友【${brotherName}】任助教`, -cost);
  addFmLog(fm, `🫂 【传奇重聚】聘请前作好兄弟【${brotherName}】出任助理教练，助教等级提升、全队士气 +8！`);
  return { ok: true, name: brotherName };
}

export function upgradeFmStaff(fm, key) {
  const def = FM_STAFF_ROLES.find((s) => s.key === key);
  if (!def) return { ok: false, reason: '无效职位' };
  const lv = fm.staff?.[key] || 1;
  if (lv >= def.maxLv) return { ok: false, reason: '已是世界顶级 Lv.5' };
  const cost = Math.round(def.baseCost * Math.pow(1.5, lv - 1));
  if (fm.budget < cost) return { ok: false, reason: `签约升级需要 ${formatMoney(cost)}，预算不足` };
  fm.budget -= cost;
  fm.staff[key] = lv + 1;
  addFmLedger(fm, `升级${def.label} → Lv.${lv + 1}`, -cost);
  addFmLog(fm, `👔 聘请更强的【${def.label}】(Lv.${lv + 1}) 加盟教练组！`);
  return { ok: true, label: def.label, level: lv + 1, cost };
}

export function fmTeamTalk(fm, kind) {
  const deltas = {
    motivate: { morale: 7, trust: 1, msg: '🗣️ 更衣室演讲燃爆全场，球员士气 +7！' },
    hairdryer: { morale: 4, trust: 3, fam: 3, msg: '💨 吹风机训话震耳欲聋，纪律拉满！' },
    chill: { morale: 6, stam: 5, msg: '☕ 放松喝茶减压，全队体能 +5、士气 +6！' },
    humor: { morale: 8, trust: 1, msg: '😂 幽默段子让更衣室笑翻天，压力一扫而空！' },
  };
  const d = deltas[kind] || deltas.motivate;
  fm.squad.forEach((p) => {
    p.morale = clamp((p.morale || 72) + (d.morale || 0), 25, 100);
    if (d.stam) p.stamina = clamp((p.stamina || 90) + d.stam, 40, 100);
  });
  fm.boardTrust = clamp((fm.boardTrust || 70) + (d.trust || 0), 0, 100);
  if (d.fam) fm.familiarity = clamp((fm.familiarity || 60) + d.fam, 30, 100);
  return { ok: true, msg: d.msg };
}

// ==================== 战术克制 / 连胜势头 / 赛前情报 ====================
export function getOppTacticId(fixture) {
  if (!fixture) return 'counter';
  if (fixture.oppTacticId) return fixture.oppTacticId;
  const s = fixture.oppStrength || 75;
  const n = String(fixture.oppName || '');
  if (/巴塞|曼城|阿森纳|巴黎|拜仁|皇马/.test(n)) return 'tikitaka';
  if (/利物浦|勒沃库森|多特|莱比锡|热刺/.test(n)) return 'gegenpress';
  if (/马德里竞技|马竞|国米|尤文|罗马/.test(n)) return 'parkbus';
  return s >= 81 ? 'tikitaka' : s >= 76 ? 'gegenpress' : 'counter';
}

export function evaluateTacticMatchup(myTacticId, oppTacticId) {
  const myTac = FM_TACTICS.find((t) => t.id === myTacticId) || FM_TACTICS[0];
  const oppTac = FM_TACTICS.find((t) => t.id === oppTacticId) || FM_TACTICS[2];
  if ((myTac.counters || []).includes(oppTac.id)) {
    return { status: 'advantage', mod: 3.6, label: `🟢 战术克制对手（${myTac.label} 克 ${oppTac.label} · 战力 +3.6）` };
  }
  if ((myTac.weakTo || []).includes(oppTac.id)) {
    return { status: 'disadvantage', mod: -3.0, label: `🔴 被对手克制（${oppTac.label} 克 ${myTac.label} · 战力 -3.0）` };
  }
  return { status: 'even', mod: 0, label: `⚪ 战术势均力敌（对手：${oppTac.label}）` };
}

export function getFmMomentumInfo(fm) {
  const w = fm?.winStreak || 0;
  const l = fm?.lossStreak || 0;
  if (w >= 4) return { tag: 'godlike', mod: 2.2, label: `🌋 ${w}连胜！势不可挡 (+2.2战力)` };
  if (w >= 2) return { tag: 'hot', mod: 1.2, label: `🔥 ${w}连胜！状态火热 (+1.2战力)` };
  if (l >= 3) return { tag: 'crisis', mod: -1.8, label: `🧊 ${l}连败！下课危机 (-1.8战力)` };
  if (l >= 2) return { tag: 'cold', mod: -0.9, label: `⚠️ ${l}连败，急需止血` };
  return { tag: 'normal', mod: 0, label: '平稳备战' };
}

export function getOpponentScouting(fm, fixture) {
  if (!fixture) return null;
  const myStr = calcFmTeamStrength(fm);
  const oppTacticId = getOppTacticId(fixture);
  const oppTacObj = FM_TACTICS.find((t) => t.id === oppTacticId) || FM_TACTICS[2];
  const matchup = evaluateTacticMatchup(fm.tacticId, oppTacticId);
  const recTacObj = FM_TACTICS.find((t) => (t.counters || []).includes(oppTacticId)) || FM_TACTICS[0];
  const diff = Math.round((myStr + matchup.mod - fixture.oppStrength) * 10) / 10;
  return {
    myStr,
    oppStr: fixture.oppStrength,
    diff,
    oppTacticId,
    matchup,
    outlook: diff >= 5 ? '优势明显' : diff >= 0 ? '势均力敌' : diff >= -5 ? '硬仗考验' : '以弱抗强',
    oppStyleLabel: oppTacObj.label,
    recommendTactic: recTacObj.label,
    recTacticId: recTacObj.id,
  };
}

// ==================== 比赛引擎（实时事件 + 手动换人 + 战术调整 + 球员评分） ====================
export function currentFmRound(fm) {
  return (fm.fixtures || []).filter((f) => f.comp === 'league' && f.played).length;
}

export function getNextFmFixture(fm) {
  return (fm.fixtures || []).find((f) => !f.played) || null;
}

function getSliderMods(fm) {
  const s = fm.sliders || { tempo: 3, directness: 3, pressing: 3, defLine: 3, tackling: 3 };
  return {
    atk: (s.tempo - 3) * 0.7 + (s.directness - 3) * 0.3 + (s.pressing - 3) * 0.6,
    def: (3 - s.defLine) * 0.6 + (s.tackling - 3) * 0.5 + (s.pressing - 3) * 0.3,
    stam: Math.max(0, s.tempo - 3) * 1.2 + Math.max(0, s.pressing - 3) * 1.8,
    cardRisk: Math.max(0, s.tackling - 3) * 0.04,
  };
}

function generateHalfEvents(fm, fixture, startMin, endMin, myG, oppG) {
  const events = [];
  const starters = fm.squad.filter((p) => p.starter);
  const scorersPool = starters.filter((p) => p.pos !== 'GK');
  const pool = scorersPool.length ? scorersPool : starters;
  const scorers = [];
  const assisters = [];

  for (let i = 0; i < myG; i++) {
    const min = randInt(startMin + 1, endMin - 1);
    const sc = pick(pool.filter((p) => /ST|LW|RW|CAM/.test(p.pos)).length && Math.random() < 0.78 ? pool.filter((p) => /ST|LW|RW|CAM/.test(p.pos)) : pool);
    const as = pool.filter((p) => p.id !== sc?.id);
    const ast = as.length && Math.random() < 0.7 ? pick(as) : null;
    if (sc) scorers.push(sc.id);
    if (ast) assisters.push(ast.id);
    const verbs = ['冷静推射远角', '禁区抢点凌空抽射', '内切弧线球挂死角', '头球泰山压顶破门', '单刀过掉门将推空门'];
    events.push({ min, type: 'goal', side: 'my', text: `${min}' ⚽ 进球！${sc?.name || '我方前锋'}${pick(verbs)}${ast ? `（${ast.name} 助攻）` : ''}！` });
  }
  for (let i = 0; i < oppG; i++) {
    const min = randInt(startMin + 1, endMin - 1);
    events.push({ min, type: 'opp_goal', side: 'opp', text: `${min}' 😰 失球！${fixture.oppName} 抓住防线空当反击破门。` });
  }
  if (Math.random() < 0.45 && starters.length) {
    const p = pick(starters);
    const min = randInt(startMin + 2, endMin - 2);
    events.push({ min, type: 'chance', side: 'my', text: `${min}' ⚡ 险情：${p.name} 一脚爆射击中横梁弹出！全场抱头惊呼！` });
  }
  if (Math.random() < 0.25 + (getSliderMods(fm).cardRisk || 0) && starters.length) {
    const p = pick(starters);
    const min = randInt(startMin + 2, endMin - 2);
    events.push({ min, type: 'yellow', side: 'my', playerId: p.id, text: `${min}' 🟨 黄牌：${p.name} 战术犯规被裁判警告。` });
  }
  return { events: events.sort((a, b) => a.min - b.min), scorers, assisters };
}

// 生成真实点球大战 5 轮剧本（告别“随机算个输赢”）
function simulatePenaltyShootout(myTeamStr, oppStr) {
  const myKicks = [];
  const oppKicks = [];
  let myScore = 0;
  let oppScore = 0;
  const myP = clamp(0.74 + (myTeamStr - oppStr) * 0.01, 0.62, 0.86);
  const oppP = clamp(0.74 - (myTeamStr - oppStr) * 0.01, 0.62, 0.86);
  for (let i = 0; i < 5; i++) {
    const mHit = Math.random() < myP;
    const oHit = Math.random() < oppP;
    myKicks.push(mHit); if (mHit) myScore++;
    oppKicks.push(oHit); if (oHit) oppScore++;
  }
  while (myScore === oppScore) {
    const mHit = Math.random() < myP;
    const oHit = Math.random() < oppP;
    myKicks.push(mHit); if (mHit) myScore++;
    oppKicks.push(oHit); if (oHit) oppScore++;
  }
  return { won: myScore > oppScore, myScore, oppScore, myKicks, oppKicks };
}

export function startFmMatch(fm) {
  if (fm.status === 'fired') return null;
  const fixture = getNextFmFixture(fm);
  if (!fixture) return null;
  const oppTacticId = getOppTacticId(fixture);
  const matchup = evaluateTacticMatchup(fm.tacticId, oppTacticId);
  const mom = getFmMomentumInfo(fm);
  const form = FM_FORMATIONS.find((f) => f.id === fm.formationId) || FM_FORMATIONS[0];
  const tac = FM_TACTICS.find((t) => t.id === fm.tacticId) || FM_TACTICS[0];
  const pmf = FM_PREMATCH_FOCUS.find((x) => x.id === (fm.preMatchFocus || 'balanced')) || FM_PREMATCH_FOCUS[0];
  const sm = getSliderMods(fm);
  const mm = FM_MAN_MARK_OPTIONS.find((x) => x.id === (fm.manMarkMode || 'none')) || FM_MAN_MARK_OPTIONS[0];
  const myStr = calcFmTeamStrength(fm);
  const diff = (myStr + mom.mod + matchup.mod + (fixture.isHome ? 2.5 : -1.5) + form.atk * 0.4 + tac.atk * 0.55 + pmf.atk + sm.atk + ((fm.staff?.assistant || 1) - 1) * 0.6) - fixture.oppStrength;
  const oppDefEdge = form.def * 0.45 + tac.def * 0.5 + pmf.def + sm.def + mm.oppAtkMod;
  const htMy = Math.max(0, Math.round(Math.max(0, 0.72 + diff * 0.08) + (Math.random() - 0.35) * 1.35));
  const htOpp = Math.max(0, Math.round(Math.max(0, 0.72 - diff * 0.06 - oppDefEdge * 0.07) + (Math.random() - 0.35) * 1.25));
  const h1 = generateHalfEvents(fm, fixture, 0, 45, htMy, htOpp);
  // 真实红牌风云：高拼抢强度可能罚下一人，让 10 打 11 刺激感飙升！
  let redEvents = [];
  let myRed = 0;
  let oppRed = 0;
  if (Math.random() < 0.07 + Math.max(0, (fm.sliders?.tackling || 3) - 3) * 0.04) {
    if (Math.random() < 0.48) {
      myRed = 1;
      const culprit = pick(fm.squad.filter((p) => p.starter && p.pos !== 'GK'));
      redEvents.push({ min: randInt(18, 43), type: 'opp_goal', text: `🟥 红牌风云！${culprit?.name || '我方球员'}飞铲放倒单刀被直红罚下！我方陷入 10 打 11 苦战！` });
    } else {
      oppRed = 1;
      redEvents.push({ min: randInt(18, 43), type: 'goal', text: `🟥 对手崩溃！${fixture.oppName}中卫恶意犯规直红离场！我方 11 打 10 多一人优势！` });
    }
  }
  // 真实体能消耗：上半场 45 分钟让首发体能直观下降 12~19 点（逼抢更累！），替补保留满体能！
  const tacCost1 = Math.round((tac.stamCost || 6) * 1.45 + 6);
  const liveStamina = {};
  fm.squad.forEach((p) => {
    const base = p.stamina ?? 94;
    liveStamina[p.id] = p.starter ? clamp(base - randInt(tacCost1 - 2, tacCost1 + 4), 45, 96) : clamp(base, 88, 100);
  });
  const poss = clamp(Math.round(50 + diff * 1.4 + (oppRed - myRed) * 8 + (tac.id === 'tikitaka' ? 8 : tac.id === 'parkbus' ? -12 : 0)), 24, 76);
  const myShots = Math.max(htMy + 1, Math.round(4 + diff * 0.3 + oppRed * 3 - myRed * 2 + randInt(0, 4)));
  const oppShots = Math.max(htOpp + 1, Math.round(4 - diff * 0.25 + myRed * 3 - oppRed * 2 + randInt(0, 4)));
  const myXg = Math.round((myShots * (0.12 + Math.random() * 0.08) + htMy * 0.35) * 100) / 100;
  const oppXg = Math.round((oppShots * (0.11 + Math.random() * 0.07) + htOpp * 0.35) * 100) / 100;

  fm.liveMatch = {
    fixtureId: fixture.id,
    compLabel: fixture.compLabel,
    oppName: fixture.oppName,
    oppStrength: fixture.oppStrength,
    oppTacticId,
    isHome: fixture.isHome,
    phase: 'halftime',
    minute: 45,
    myGoals: htMy,
    oppGoals: htOpp,
    myShots,
    oppShots,
    myXg,
    oppXg,
    myRed,
    oppRed,
    possession: poss,
    matchupLabel: matchup.label,
    matchupMod: matchup.mod,
    liveTacticId: fm.tacticId,
    liveStamina,
    subsUsed: 0,
    subsMade: [],
    subbedOutIds: [],
    clutchNote: null,
    scorers: h1.scorers,
    assisters: h1.assisters,
    yellows: h1.events.filter((e) => e.type === 'yellow' && e.playerId).map((e) => e.playerId),
    events: [
      { min: 0, type: 'tactic', text: `0' 裁判鸣哨开球！${pmf.label} · ${matchup.label}` },
      ...h1.events,
      ...redEvents,
    ],
    summaryLine: `半场 45' 结束：${htMy} - ${htOpp} vs ${fixture.oppName}`,
    playerRatings: [],
    shootout: null,
  };
  return fm.liveMatch;
}

export function applyFmLiveTactic(fm, tacticId) {
  if (!fm.liveMatch || fm.liveMatch.phase === 'fulltime') return { ok: false };
  const tac = FM_TACTICS.find((t) => t.id === tacticId);
  if (!tac) return { ok: false };
  fm.liveMatch.liveTacticId = tacticId;
  const matchup = evaluateTacticMatchup(tacticId, fm.liveMatch.oppTacticId || 'counter');
  fm.liveMatch.matchupLabel = matchup.label;
  fm.liveMatch.matchupMod = matchup.mod;
  fm.liveMatch.events.push({ min: fm.liveMatch.minute || 45, type: 'tactic', text: `📋 场边换阵：切换【${tac.label}】→ ${matchup.label}` });
  return { ok: true, label: tac.label, matchup };
}

export function applyFmSub(fm, outId, inId) {
  const lm = fm.liveMatch;
  if (!lm || lm.phase === 'fulltime') return { ok: false, reason: '当前不在比赛中' };
  if ((lm.subsUsed || 0) >= 5) return { ok: false, reason: '本场 5 个换人名额已用完！' };
  if (!lm.subbedOutIds) lm.subbedOutIds = [];
  const outP = fm.squad.find((x) => x.id === outId && x.starter);
  const inP = fm.squad.find((x) => x.id === inId && !x.starter && !lm.subbedOutIds.includes(x.id) && (x.injuryDays || 0) <= 0 && (x.suspGames || 0) <= 0);
  if (!outP || !inP) return { ok: false, reason: '请选择有效的主力与未出场的可用替补' };
  outP.starter = false;
  inP.starter = true;
  lm.subsUsed = (lm.subsUsed || 0) + 1;
  lm.subsMade.push({ outId, inId, outName: outP.name, inName: inP.name });
  lm.subbedOutIds.push(outId);
  const min = lm.minute || 65;
  const outStam = lm.liveStamina?.[outId] ?? outP.stamina;
  const inStam = lm.liveStamina?.[inId] ?? inP.stamina;
  lm.events.push({ min, type: 'sub', text: `${min}' 🔄 换人调整：${inP.name}(体${inStam}) 替换疲惫的 ${outP.name}(体${outStam})！` });
  return { ok: true, outName: outP.name, inName: inP.name };
}

// 一键模拟至下一场「关键战」（德比/欧战/杯赛/世俱杯/下课危机/AI报价自动刹车！）
export function simFmToNextKeyMatch(fm, maxGames = 8) {
  let played = 0;
  let last = null;
  while (played < maxGames) {
    if (fm.status === 'fired' || fm.pendingEvent || (fm.incomingOffers || []).length > 0) break;
    const nxt = getNextFmFixture(fm);
    if (!nxt) break;
    if (nxt.isKey && played > 0) break;
    last = quickSimFmRound(fm);
    played += 1;
    if (nxt.isKey) break;
  }
  return { played, last, stoppedFor: fm.status === 'fired' ? '下课危机' : fm.pendingEvent ? '主帅事件' : (fm.incomingOffers || []).length ? '新报价函' : getNextFmFixture(fm)?.isKey ? `关键战·${getNextFmFixture(fm).compLabel}` : '阶段结束' };
}

// 新增中间心跳节点：45' 中场讲话 → 70' 决胜时刻（对手可能变阵反制！）
export function advanceFmMatchTo70(fm, order = 'balanced') {
  const lm = fm.liveMatch;
  if (!lm) return null;
  const fixture = fm.fixtures.find((f) => f.id === lm.fixtureId);
  if (!fixture) return null;

  const orderMap = {
    attack: { atk: 0.9, def: -0.35, label: '📣 全线压上！下半场前 25 分钟猛攻禁区！' },
    balanced: { atk: 0.25, def: 0.25, label: '🧠 冷静调整站位，耐心寻找破绽！' },
    defend: { atk: -0.35, def: 0.8, label: '🛡️ 收缩阵型打反击，稳稳守住优势！' },
    hairdryer: { atk: 0.8, def: 0.2, label: '💨 吹风机怒吼惊醒全队，跑动强度拉满！' },
    praise: { atk: 0.4, def: 0.4, label: '👏 鼓励全队自信踢球，继续保持！' },
  };
  const om = orderMap[order] || orderMap.balanced;
  lm.events.push({ min: 45, type: 'talk', text: om.label });

  // 对手主帅 38% 概率中场变阵反制你！
  if (Math.random() < 0.38) {
    const newOppTac = pick(FM_TACTICS.filter((t) => t.id !== lm.oppTacticId && t.id !== 'nomercy'));
    if (newOppTac) {
      lm.oppTacticId = newOppTac.id;
      const mu = evaluateTacticMatchup(lm.liveTacticId || fm.tacticId, newOppTac.id);
      lm.matchupLabel = mu.label;
      lm.matchupMod = mu.mod;
      lm.events.push({ min: 52, type: 'tactic', text: `⚠️ 对手主帅临场变阵为【${newOppTac.label}】！${mu.label}` });
    }
  }

  const matchup = evaluateTacticMatchup(lm.liveTacticId || fm.tacticId, lm.oppTacticId || 'counter');
  const tac = FM_TACTICS.find((t) => t.id === (lm.liveTacticId || fm.tacticId)) || FM_TACTICS[0];
  const mom = getFmMomentumInfo(fm);
  const myStr = calcFmTeamStrength(fm);
  const diff = (myStr + mom.mod + matchup.mod + (fixture.isHome ? 2.0 : -1.0) + tac.atk * 0.45 + om.atk * 3.5) - fixture.oppStrength;
  const segMy = Math.max(0, Math.round(Math.max(0, 0.48 + diff * 0.06) + (Math.random() - 0.44) * 1.15));
  const segOpp = Math.max(0, Math.round(Math.max(0, 0.42 - diff * 0.05 - om.def * 0.4) + (Math.random() - 0.46) * 1.05));
  const evs = generateHalfEvents(fm, fixture, 46, 70, segMy, segOpp);
  lm.events.push(...evs.events);
  lm.scorers = [...(lm.scorers || []), ...evs.scorers];
  lm.assisters = [...(lm.assisters || []), ...evs.assisters];
  lm.yellows = [...(lm.yellows || []), ...evs.events.filter((e) => e.type === 'yellow' && e.playerId).map((e) => e.playerId)];
  lm.myGoals += segMy;
  lm.oppGoals += segOpp;
  lm.myShots = (lm.myShots || 4) + segMy + randInt(1, 3);
  lm.oppShots = (lm.oppShots || 4) + segOpp + randInt(1, 3);
  // 实时体能再掉一波（到 70' 首发体能降到 42–65 区间，换人决策真有意义！）
  if (!lm.liveStamina) lm.liveStamina = {};
  const tacCost2 = Math.round((tac.stamCost || 6) * 1.45 + 7);
  fm.squad.forEach((p) => {
    if (p.starter) {
      const cur = lm.liveStamina[p.id] ?? p.stamina ?? 85;
      lm.liveStamina[p.id] = clamp(cur - randInt(tacCost2 - 2, tacCost2 + 4), 28, 92);
    }
  });
  // 70' 触发随机临场戏剧危机卡片（抽筋 / 争议红黄牌 / 对手体力崩溃！）
  const tiredStarter = fm.squad.filter((p) => p.starter).sort((a, b) => (lm.liveStamina[a.id] ?? 70) - (lm.liveStamina[b.id] ?? 70))[0];
  if (Math.random() < 0.72) {
    const crisisPool = [
      tiredStarter ? `🚨 队医紧急提醒：${tiredStarter.name} 体能仅剩 ${lm.liveStamina[tiredStarter.id]}%，小腿已有抽筋迹象，建议立刻换人！` : null,
      `⚡ 对手后卫刚才吃到黄牌动作变形！此时果断「孤注一掷抢攻」极易造点/绝杀！`,
      `🔥 现场 5 万球迷齐声高唱队歌！球员们肾上腺素飙升，最后 20 分钟冲刺！`,
      `😤 对手门将刚才拖延时间吃到警告，全场嘘声震天，火药味彻底点燃！`,
    ].filter(Boolean);
    lm.clutchNote = pick(crisisPool);
    lm.events.push({ min: 70, type: 'talk', text: lm.clutchNote });
  }
  lm.minute = 70;
  lm.phase = 'clutch70';
  lm.lastOrder = order;
  lm.summaryLine = `决胜 70'：${lm.myGoals} - ${lm.oppGoals} vs ${fixture.oppName}（最后 20 分钟！）`;
  return lm;
}

// 70' 拍板 → 踢完 90'+ 读秒绝杀 & 真实点球大战！
export function finishFmMatchFrom70(fm, finalOrder = 'push') {
  const lm = fm.liveMatch;
  if (!lm) return null;
  const fixture = fm.fixtures.find((f) => f.id === lm.fixtureId);
  if (!fixture) return null;

  const ord = {
    push: { atk: 1.1, def: -0.5, label: '🔥 70\' 孤注一掷！全员压过半场疯狂围攻！' },
    steady: { atk: 0.25, def: 0.35, label: '⚖️ 70\' 稳扎稳打，保持阵型找机会致命一击！' },
    park: { atk: -0.5, def: 1.0, label: '🚌 70\' 全员退守大巴！用肉身封堵每一脚射门！' },
  }[finalOrder] || { atk: 0.25, def: 0.35, label: '⚖️ 稳稳踢完最后 20 分钟！' };
  lm.events.push({ min: 70, type: 'talk', text: ord.label });

  const matchup = evaluateTacticMatchup(lm.liveTacticId || fm.tacticId, lm.oppTacticId || 'counter');
  const myStr = calcFmTeamStrength(fm);
  const subBoost = (lm.subsUsed || 0) * 0.28;
  const diff = (myStr + getFmMomentumInfo(fm).mod + matchup.mod + (fixture.isHome ? 2.0 : -1.0) + subBoost + ord.atk * 3.8) - fixture.oppStrength;
  let segMy = Math.max(0, Math.round(Math.max(0, 0.38 + diff * 0.055) + (Math.random() - 0.45) * 1.0));
  let segOpp = Math.max(0, Math.round(Math.max(0, 0.32 - diff * 0.05 - ord.def * 0.48) + (Math.random() - 0.48) * 0.95));

  const evs = generateHalfEvents(fm, fixture, 71, 89, segMy, segOpp);
  lm.events.push(...evs.events);
  lm.scorers = [...(lm.scorers || []), ...evs.scorers];
  lm.assisters = [...(lm.assisters || []), ...evs.assisters];
  lm.yellows = [...(lm.yellows || []), ...evs.events.filter((e) => e.type === 'yellow' && e.playerId).map((e) => e.playerId)];
  let finalMy = lm.myGoals + segMy;
  let finalOpp = lm.oppGoals + segOpp;

  // 读秒绝杀戏剧时刻！落后 1 球或平局抢攻，有真实概率触发 90+3' 惊天破门！
  if ((finalMy === finalOpp || finalOpp - finalMy === 1) && finalOrder === 'push' && Math.random() < 0.30) {
    finalMy += 1;
    const hero = pick(fm.squad.filter((p) => p.starter && p.pos !== 'GK'));
    if (hero) lm.scorers.push(hero.id);
    lm.events.push({ min: 93, type: 'goal', side: 'my', text: `90+3' 🚨 读秒绝命破门！！${hero?.name || '奇兵'}禁区混战倒地捅射入网，整座球场彻底疯狂！！` });
  } else if (finalMy - finalOpp === 1 && finalOrder === 'push' && Math.random() < 0.16) {
    finalOpp += 1;
    lm.events.push({ min: 92, type: 'opp_goal', side: 'opp', text: `90+2' 💔 乐极生悲！大举压上被对手反击读秒绝平！` });
  }

  // 欧冠/欧联两回合主客场淘汰赛：首回合无点球，次回合按总比分判定（打平直接点球）
  const isLeg1Euro = fixture.comp === 'cont_ko' && fixture.leg === 1;
  const isLeg2Euro = fixture.comp === 'cont_ko' && fixture.leg === 2;
  const isKo = !isLeg1Euro && (fixture.comp === 'supercup' || fixture.comp === 'cup' || fixture.comp === 'cont_ko' || fixture.comp === 'cwc_ko');
  const aggMySo = isLeg2Euro ? (Number(fixture.firstLegMy || 0) + finalMy) : finalMy;
  const aggOppSo = isLeg2Euro ? (Number(fixture.firstLegOpp || 0) + finalOpp) : finalOpp;
  let shootout = null;
  if (isKo && aggMySo === aggOppSo) {
    shootout = simulatePenaltyShootout(myStr, fixture.oppStrength);
    lm.shootout = shootout;
    lm.events.push({ min: 120, type: shootout.won ? 'goal' : 'opp_goal', text: `🎯 ${isLeg2Euro ? `总比分 ${aggMySo}-${aggOppSo} 平！` : ''}点球大战结束：我方 ${shootout.myScore} - ${shootout.oppScore} ${fixture.oppName}（${shootout.won ? '疯狂晋级！！' : '遗憾饮恨出局…'}）` });
  }

  const extraReport = recordFmMatchOutcome(fm, fixture, finalMy, finalOpp, lm, shootout);
  revealFmFogProspects(fm);
  lm.myGoals = finalMy;
  lm.oppGoals = finalOpp;
  lm.myShots = (lm.myShots || 6) + segMy + randInt(1, 3);
  lm.oppShots = (lm.oppShots || 6) + segOpp + randInt(1, 3);
  lm.minute = 90;
  lm.phase = 'fulltime';
  lm.summaryLine = `终场 90'：${finalMy} - ${finalOpp} vs ${fixture.oppName}${extraReport.penNote ? `（${extraReport.penNote}）` : ''}`;
  lm.playerRatings = extraReport.playerRatings;
  lm.motm = extraReport.motm;
  lm.fanBuzz = buildFmPostMatchBuzz(fm, lm);

  // 赛后发布会金句选择（真正制造情绪、恩怨与下一场加成！）
  const wonNow = finalMy > finalOpp || Boolean(shootout?.won);
  lm.presser = {
    question: wonNow
      ? `记者追问：“这场面对 ${fixture.oppName} 踢得荡气回肠，你给全队打几分？”`
      : `记者把话筒怼到脸上：“这场没拿下来，外界质疑你的战术太冒险，你怎么回应？”`,
    choices: wonNow
      ? [
        { id: 'hype', label: '🔥 “这只是开始！谁挡路我们就碾过去！”', sub: '士气 +8 · 声望 +3', eff: { morale: 8, rep: 3, trust: 2 }, msg: '更衣室沸腾，媒体狂刷你霸气金句！' },
        { id: 'humble', label: '👏 “功劳属于每一名拼命奔跑的球员。”', sub: '体能 +6 · 信任 +4', eff: { stam: 6, trust: 4, morale: 4 }, msg: '低调务实赢得更衣室一致拥戴！' },
      ]
      : [
        { id: 'shield', label: '🛡️ “全部责任我来扛，别怪球员！”', sub: '士气 +9 · 信任 +2', eff: { morale: 9, trust: 2 }, msg: '全队被你的担当深深打动，誓言下场拼命报答！' },
        { id: 'blast', label: '⚡ “今天太散漫了，明天加练到吐！”', sub: '熟练度 +6 · 士气 -3 · 信任 +4', eff: { fam: 6, morale: -3, trust: 4 }, msg: '狠话砸下，第二天训练场人人拼得像决赛！' },
      ],
  };
  return lm;
}

export function resolveFmPresser(fm, choiceId) {
  const lm = fm.liveMatch;
  if (!lm?.presser) return null;
  const ch = lm.presser.choices.find((c) => c.id === choiceId);
  if (!ch) return null;
  const eff = ch.eff || {};
  if (eff.morale) fm.squad.forEach((p) => { p.morale = clamp((p.morale || 72) + eff.morale, 25, 100); });
  if (eff.stam) fm.squad.forEach((p) => { p.stamina = clamp((p.stamina || 90) + eff.stam, 35, 100); });
  if (eff.trust) fm.boardTrust = clamp((fm.boardTrust || 70) + eff.trust, 0, 100);
  if (eff.rep) fm.rep = clamp((fm.rep || 15) + eff.rep, 0, 100);
  if (eff.fam) fm.familiarity = clamp((fm.familiarity || 60) + eff.fam, 30, 100);
  lm.presser = null;
  addFmLog(fm, `🎙️ 赛后发布会：${ch.msg}`);
  return ch.msg;
}

// 兼容原直接踢完全场接口
export function finishFmMatchWithOrder(fm, order = 'balanced') {
  advanceFmMatchTo70(fm, order);
  return finishFmMatchFrom70(fm, order === 'attack' ? 'push' : order === 'defend' ? 'park' : 'steady');
}

export function quickSimFmRound(fm) {
  if (fm.status === 'fired') return null;
  const fixture = getNextFmFixture(fm);
  if (!fixture) return null;
  const tac = FM_TACTICS.find((t) => t.id === fm.tacticId) || FM_TACTICS[0];
  const mm = FM_MAN_MARK_OPTIONS.find((x) => x.id === (fm.manMarkMode || 'none')) || FM_MAN_MARK_OPTIONS[0];
  const myStr = calcFmTeamStrength(fm);
  const diff = (myStr + (fixture.isHome ? 2.5 : -1.5) + tac.atk * 0.4 + mm.oppAtkMod * 0.35) - fixture.oppStrength;
  let myGoals = Math.max(0, Math.round(Math.max(0, 1.35 + diff * 0.14) + (Math.random() - 0.38) * 2.0));
  let oppGoals = Math.max(0, Math.round(Math.max(0, 1.2 - diff * 0.12 - tac.def * 0.08) + (Math.random() - 0.38) * 1.9));
  if (fm.tacticId === 'nomercy' && myGoals - oppGoals >= 3 && Math.random() < 0.5) myGoals += 1;
  const out = recordFmMatchOutcome(fm, fixture, myGoals, oppGoals, null);
  revealFmFogProspects(fm);
  return out;
}

function pushFmEuroTwoLegTie(fm, { y, stage, stageLabel, cLabel, round, sortKey1, sortKey2, oppObj, leg1Home }) {
  const tieId = `fm_cont_${y}_${stage}`;
  fm.fixtures.push({
    id: `fm_cont_${y}_${stage}_l1`, comp: 'cont_ko', compLabel: `${cLabel}${stageLabel}首回合`, round,
    sortKey: sortKey1, dateLabel: `${cLabel} ${stageLabel}首回合`, oppName: oppObj.name, oppStrength: oppObj.str,
    isHome: Boolean(leg1Home), isKey: true, stage, cupLabel: cLabel, tieId, leg: 1, leg2Id: `fm_cont_${y}_${stage}_l2`, played: false, result: null,
  });
  fm.fixtures.push({
    id: `fm_cont_${y}_${stage}_l2`, comp: 'cont_ko', compLabel: `${cLabel}${stageLabel}次回合`, round: round + 0.5,
    sortKey: sortKey2, dateLabel: `${cLabel} ${stageLabel}次回合`, oppName: oppObj.name, oppStrength: oppObj.str,
    isHome: !leg1Home, isKey: true, stage, cupLabel: cLabel, tieId, leg: 2, firstLegMy: 0, firstLegOpp: 0, played: false, result: null,
  });
}

function advanceFmExtraCompetition(fm, fixture, myGoals, oppGoals, wonTie) {
  const y = fm.seasonYear;
  if (fixture.comp === 'supercup') {
    if (wonTie) {
      const title = fixture.trophyName || '🏅 超级杯冠军';
      fm.trophies.push({ year: y, club: fm.clubName, title });
      fm.budget += 3500000;
      addFmLedger(fm, `${title}奖金`, 3500000);
      addFmLog(fm, `🏆 夺得【${title}】！奖金 +350万！`);
    }
    return;
  }

  const totalLgR = Math.max(22, (fm.standings?.length || 20) > 22 ? fm.standings.length - 1 : ((fm.standings?.length || 20) - 1) * 2);
  if (fixture.comp === 'cont_group' && fm.euroCampaign) {
    const c = fm.euroCampaign;
    c.played += 1; c.gf += myGoals; c.ga += oppGoals; c.gd = c.gf - c.ga;
    if (myGoals > oppGoals) { c.won += 1; c.pts += 3; c.beatenOpps.push(fixture.oppName); }
    else if (myGoals === oppGoals) { c.draw += 1; c.pts += 1; }
    else c.loss += 1;
    c.estRank = clamp(Math.round(36 - (c.pts / Math.max(1, c.played)) * 8 * 1.48 - c.gd * 0.25), 1, 36);
    if (c.played >= (c.totalGroup || 8) && c.phase === 'group') {
      const needPts = (c.totalGroup || 8) >= 8 ? 10 : 7;
      if (c.pts >= needPts) {
        c.phase = 'ko';
        const pool = getContPoolByRegion(fm.region, fm.clubName);
        const oppObj = pickProgressiveContOpp(pool, 'r16', c.beatenOpps);
        pushFmEuroTwoLegTie(fm, { y, stage: 'r16', stageLabel: '16强', cLabel: c.cupLabel, round: 1, sortKey1: Math.round(totalLgR * 0.68) * 10 + 4, sortKey2: Math.round(totalLgR * 0.72) * 10 + 4, oppObj, leg1Home: false });
        addFmLog(fm, `🎉 【${c.cupLabel}】小组/瑞士轮积 ${c.pts} 分出线！16 强两回合（先客后主）抽签对手：【${oppObj.name}】${oppObj.isDarkHorse ? '（黑马球队！）' : ''}（实力 ${oppObj.str}）！`);
      } else {
        c.phase = 'eliminated';
        addFmLog(fm, `💔 【${c.cupLabel}】仅积 ${c.pts} 分，遗憾止步联赛阶段！`);
      }
      fm.fixtures.sort((a, b) => (a.sortKey || 0) - (b.sortKey || 0));
    }
    return;
  }

  if (fixture.comp === 'cont_ko' && fm.euroCampaign) {
    if (fixture.leg === 1) {
      const leg2 = fm.fixtures.find((f) => f.id === fixture.leg2Id || (fixture.tieId && f.tieId === fixture.tieId && f.leg === 2));
      if (leg2) {
        leg2.firstLegMy = myGoals;
        leg2.firstLegOpp = oppGoals;
      }
      addFmLog(fm, `🔁 【${fixture.compLabel}】战罢 ${myGoals}-${oppGoals} vs ${fixture.oppName}，次回合将${leg2?.isHome ? '主场' : '客场'}决战！`);
      return;
    }
    const aggTxt = fixture.leg === 2 ? `（总比分 ${Number(fixture.firstLegMy || 0) + myGoals}-${Number(fixture.firstLegOpp || 0) + oppGoals}）` : '';
    if (!wonTie) {
      fm.euroCampaign.phase = 'eliminated';
      addFmLog(fm, `💔 【${fixture.compLabel}】${aggTxt}不敌 ${fixture.oppName}，遗憾出局！`);
      return;
    }
    if (!fm.euroCampaign.beatenOpps) fm.euroCampaign.beatenOpps = [];
    fm.euroCampaign.beatenOpps.push(fixture.oppName);
    const pool = getContPoolByRegion(fm.region, fm.clubName);
    const cLabel = fixture.cupLabel || fm.euroCampaign.cupLabel;
    if (fixture.stage === 'r16') {
      const oppObj = pickProgressiveContOpp(pool, 'qf', fm.euroCampaign.beatenOpps);
      pushFmEuroTwoLegTie(fm, { y, stage: 'qf', stageLabel: '8强', cLabel, round: 2, sortKey1: Math.round(totalLgR * 0.77) * 10 + 4, sortKey2: Math.round(totalLgR * 0.81) * 10 + 4, oppObj, leg1Home: Math.random() < 0.5 });
      addFmLog(fm, `🎉 晋级【${cLabel}8强】${aggTxt}！两回合对手：【${oppObj.name}】${oppObj.isDarkHorse ? '（黑马晋级！）' : ''}（实力 ${oppObj.str}）！`);
    } else if (fixture.stage === 'qf') {
      const oppObj = pickProgressiveContOpp(pool, 'semi', fm.euroCampaign.beatenOpps);
      pushFmEuroTwoLegTie(fm, { y, stage: 'semi', stageLabel: '半决赛', cLabel, round: 3, sortKey1: Math.round(totalLgR * 0.85) * 10 + 4, sortKey2: Math.round(totalLgR * 0.89) * 10 + 4, oppObj, leg1Home: Math.random() < 0.5 });
      addFmLog(fm, `🔥 杀入【${cLabel}半决赛】${aggTxt}！两回合对手：【${oppObj.name}】${oppObj.isDarkHorse ? '（黑马奇迹！）' : ''}（实力 ${oppObj.str}）！`);
    } else if (fixture.stage === 'semi') {
      const oppObj = pickProgressiveContOpp(pool, 'final', fm.euroCampaign.beatenOpps);
      fm.fixtures.push({ id: `fm_cont_${y}_final`, comp: 'cont_ko', compLabel: `${cLabel}决赛`, round: 4, sortKey: Math.round(totalLgR * 0.96) * 10 + 5, dateLabel: `${cLabel} 决赛`, oppName: oppObj.name, oppStrength: oppObj.str, isHome: false, isKey: true, stage: 'final', cupLabel: cLabel, trophyName: `🏆 ${cLabel}冠军`, played: false, result: null });
      addFmLog(fm, `👑 挺进【${cLabel}决赛】！决战对手：【${oppObj.name}】${oppObj.isDarkHorse ? '（大黑马决赛！）' : ''}（实力 ${oppObj.str}）！`);
    } else if (fixture.stage === 'final') {
      const title = fixture.trophyName || `🏆 ${cLabel}冠军`;
      fm.trophies.push({ year: y, club: fm.clubName, title });
      fm.euroCampaign.phase = 'champion';
      fm.budget += 28000000;
      fm.rep = clamp((fm.rep || 20) + 18, 0, 100);
      fm.boardTrust = clamp((fm.boardTrust || 70) + 20, 0, 100);
      addFmLedger(fm, `${title}巨额奖金`, 28000000);
      addFmLog(fm, `👑 奇迹诞生！率领【${fm.clubName}】夺得【${title}】！奖金 +2,800万！`);
    }
    fm.fixtures.sort((a, b) => (a.sortKey || 0) - (b.sortKey || 0));
    return;
  }

  if (fixture.comp === 'cup' && fm.cupCampaign) {
    if (!wonTie) {
      fm.cupCampaign.phase = 'eliminated';
      addFmLog(fm, `💔 【${fixture.compLabel}】止步于 ${fixture.oppName}。`);
      return;
    }
    const { clubs: fullDom } = getFullFmLeagueClubs(fm.league, fm.clubName);
    const opps = fullDom.filter((n) => n !== fm.clubName);
    const opp = pick(opps);
    const cLabel = fixture.cupLabel || fm.cupCampaign.cupLabel;
    if (fixture.stage === 'r16') {
      fm.fixtures.push({ id: `fm_cup_${y}_qf`, comp: 'cup', compLabel: `${cLabel}8强`, round: 2, sortKey: Math.round(totalLgR * 0.50) * 10 + 6, dateLabel: `${cLabel} 8强`, oppName: opp, oppStrength: getRealClubStrength(opp, 76), isHome: true, isKey: true, stage: 'qf', cupLabel: cLabel, played: false, result: null });
    } else if (fixture.stage === 'qf') {
      fm.fixtures.push({ id: `fm_cup_${y}_sf`, comp: 'cup', compLabel: `${cLabel}半决赛`, round: 3, sortKey: Math.round(totalLgR * 0.74) * 10 + 6, dateLabel: `${cLabel} 半决赛`, oppName: opp, oppStrength: getRealClubStrength(opp, 78), isHome: false, isKey: true, stage: 'semi', cupLabel: cLabel, played: false, result: null });
    } else if (fixture.stage === 'semi') {
      fm.fixtures.push({ id: `fm_cup_${y}_final`, comp: 'cup', compLabel: `${cLabel}决赛`, round: 4, sortKey: Math.round(totalLgR * 0.92) * 10 + 6, dateLabel: `${cLabel} 决赛`, oppName: opp, oppStrength: getRealClubStrength(opp, 80), isHome: false, isKey: true, stage: 'final', cupLabel: cLabel, trophyName: `🏆 ${cLabel}冠军`, played: false, result: null });
    } else if (fixture.stage === 'final') {
      const title = fixture.trophyName || `🏆 ${cLabel}冠军`;
      fm.trophies.push({ year: y, club: fm.clubName, title });
      fm.cupCampaign.phase = 'champion';
      fm.budget += 9000000;
      fm.rep = clamp((fm.rep || 20) + 8, 0, 100);
      addFmLedger(fm, `${title}奖金`, 9000000);
      addFmLog(fm, `🎉 恭喜夺得【${title}】！奖金 +900万！`);
    }
    fm.fixtures.sort((a, b) => (a.sortKey || 0) - (b.sortKey || 0));
    return;
  }

  if (fixture.comp === 'cwc_group' && fm.cwcCampaign) {
    const c = fm.cwcCampaign;
    c.played += 1; c.gf += myGoals; c.ga += oppGoals; c.gd = c.gf - c.ga;
    if (myGoals > oppGoals) { c.won += 1; c.pts += 3; c.beatenOpps.push(fixture.oppName); }
    else if (myGoals === oppGoals) { c.draw += 1; c.pts += 1; }
    else c.loss += 1;
    if (c.played >= 3 && c.phase === 'group') {
      if (c.pts >= 4 || (c.pts === 3 && c.gd >= 0)) {
        c.phase = 'ko';
        const opp = pickFmCwcOpp('r16', fm.clubName, c.beatenOpps);
        fm.fixtures.push({ id: `fm_cwc_${c.year}_r16`, comp: 'cwc_ko', compLabel: '世俱杯16强', round: 1, sortKey: (totalLgR + 5) * 10, dateLabel: '世俱杯 16强', oppName: opp, oppStrength: getRealClubStrength(opp, 80), isHome: true, isKey: true, stage: 'r16', played: false, result: null });
        addFmLog(fm, `🎉 超级大世俱杯 ${c.group} 小组出线！16 强对手：【${opp}】！`);
      } else {
        c.phase = 'eliminated';
        addFmLog(fm, `💔 超级大世俱杯 ${c.group} 遗憾小组出局！`);
      }
      fm.fixtures.sort((a, b) => (a.sortKey || 0) - (b.sortKey || 0));
    }
    return;
  }

  if (fixture.comp === 'cwc_ko' && fm.cwcCampaign) {
    if (!wonTie) {
      fm.cwcCampaign.phase = 'eliminated';
      addFmLog(fm, `💔 超级大世俱杯止步【${fixture.compLabel}】！`);
      return;
    }
    if (!fm.cwcCampaign.beatenOpps) fm.cwcCampaign.beatenOpps = [];
    fm.cwcCampaign.beatenOpps.push(fixture.oppName);
    const nextStage = fixture.stage === 'r16' ? 'qf' : fixture.stage === 'qf' ? 'semi' : 'final';
    const opp = pickFmCwcOpp(nextStage, fm.clubName, fm.cwcCampaign.beatenOpps);
    if (fixture.stage === 'r16') fm.fixtures.push({ id: `fm_cwc_${y}_qf`, comp: 'cwc_ko', compLabel: '世俱杯8强', round: 2, sortKey: (totalLgR + 6) * 10, dateLabel: '世俱杯 8强', oppName: opp, oppStrength: getRealClubStrength(opp, 82), isHome: true, isKey: true, stage: 'qf', played: false, result: null });
    else if (fixture.stage === 'qf') fm.fixtures.push({ id: `fm_cwc_${y}_sf`, comp: 'cwc_ko', compLabel: '世俱杯半决赛', round: 3, sortKey: (totalLgR + 7) * 10, dateLabel: '世俱杯 半决赛', oppName: opp, oppStrength: getRealClubStrength(opp, 83), isHome: true, isKey: true, stage: 'semi', played: false, result: null });
    else if (fixture.stage === 'semi') fm.fixtures.push({ id: `fm_cwc_${y}_final`, comp: 'cwc_ko', compLabel: '世俱杯决赛', round: 4, sortKey: (totalLgR + 8) * 10, dateLabel: '世俱杯 决赛', oppName: opp, oppStrength: getRealClubStrength(opp, 85), isHome: false, isKey: true, stage: 'final', trophyName: '👑 32队超级大世俱杯冠军', played: false, result: null });
    else if (fixture.stage === 'final') {
      fm.trophies.push({ year: y, club: fm.clubName, title: '👑 32队超级大世俱杯冠军' });
      fm.cwcCampaign.phase = 'champion';
      fm.budget += 45000000;
      fm.rep = clamp((fm.rep || 20) + 25, 0, 100);
      addFmLedger(fm, '超级大世俱杯冠军奖金', 45000000);
      addFmLog(fm, `👑 世界之巅！率领【${fm.clubName}】加冕 32 队超级大世俱杯冠军！奖金 +4,500万！`);
    }
    fm.fixtures.sort((a, b) => (a.sortKey || 0) - (b.sortKey || 0));
  }
}

function recordFmMatchOutcome(fm, fixture, myGoals, oppGoals, liveMeta, shootout = null) {
  fixture.played = true;
  fixture.result = { myGoals, oppGoals };
  const isLeg1Euro = fixture.comp === 'cont_ko' && fixture.leg === 1;
  const isLeg2Euro = fixture.comp === 'cont_ko' && fixture.leg === 2;
  const isKo = !isLeg1Euro && (fixture.comp === 'supercup' || fixture.comp === 'cup' || fixture.comp === 'cont_ko' || fixture.comp === 'cwc_ko');
  const aggMy = isLeg2Euro ? (Number(fixture.firstLegMy || 0) + myGoals) : myGoals;
  const aggOpp = isLeg2Euro ? (Number(fixture.firstLegOpp || 0) + oppGoals) : oppGoals;
  let penNote = '';
  let wonTie = aggMy > aggOpp;
  if (isKo && aggMy === aggOpp) {
    if (shootout) {
      wonTie = shootout.won;
      penNote = `点球 ${shootout.myScore}-${shootout.oppScore} ${wonTie ? '胜' : '负'}`;
    } else {
      wonTie = Math.random() < 0.54;
      penNote = wonTie ? '点球大战胜出' : '点球大战惜败';
    }
  }
  const isWon = isLeg1Euro ? myGoals > oppGoals : (aggMy > aggOpp || (isKo && wonTie));
  const isDraw = (!isKo && myGoals === oppGoals);
  // 连胜 / 连败势头更新（直接影响下一场士气、票房和下课危机！）
  if (isWon) {
    fm.winStreak = (fm.winStreak || 0) + 1;
    fm.lossStreak = 0;
  } else if (!isDraw) {
    fm.lossStreak = (fm.lossStreak || 0) + 1;
    fm.winStreak = 0;
  } else {
    fm.winStreak = 0;
    fm.lossStreak = 0;
  }

  fm.careerStats.matches = (fm.careerStats.matches || 0) + 1;
  fm.careerStats.goalsFor = (fm.careerStats.goalsFor || 0) + myGoals;
  fm.careerStats.goalsAgainst = (fm.careerStats.goalsAgainst || 0) + oppGoals;
  if (myGoals > oppGoals) fm.careerStats.wins = (fm.careerStats.wins || 0) + 1;
  else if (myGoals === oppGoals) fm.careerStats.draws = (fm.careerStats.draws || 0) + 1;
  else fm.careerStats.losses = (fm.careerStats.losses || 0) + 1;

  // 联赛积分榜更新
  if (fixture.comp === 'league') {
    const me = fm.standings.find((t) => t.name === fm.clubName);
    const opp = fm.standings.find((t) => t.name === fixture.oppName);
    if (me) {
      me.p += 1; me.gf += myGoals; me.ga += oppGoals;
      if (myGoals > oppGoals) { me.w += 1; me.pts += 3; }
      else if (myGoals === oppGoals) { me.d += 1; me.pts += 1; }
      else me.l += 1;
    }
    if (opp) {
      opp.p += 1; opp.gf += oppGoals; opp.ga += myGoals;
      if (oppGoals > myGoals) { opp.w += 1; opp.pts += 3; }
      else if (oppGoals === myGoals) { opp.d += 1; opp.pts += 1; }
      else opp.l += 1;
    }
    fm.standings.forEach((t) => {
      if (t.name === fm.clubName || t.name === fixture.oppName) return;
      const wP = clamp(0.32 + (t.str - 75) * 0.025, 0.14, 0.72);
      const r = Math.random();
      t.p += 1;
      if (r < wP) { t.w += 1; t.pts += 3; t.gf += randInt(1, 3); t.ga += randInt(0, 1); }
      else if (r < wP + 0.25) { t.d += 1; t.pts += 1; const g = randInt(0, 2); t.gf += g; t.ga += g; }
      else { t.l += 1; t.gf += randInt(0, 1); t.ga += randInt(1, 3); }
    });
    fm.standings.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
  } else {
    advanceFmExtraCompetition(fm, fixture, myGoals, oppGoals, wonTie);
  }

  // 主场门票收入（与球场等级挂钩！）
  if (fixture.isHome) {
    const stdLv = fm.facilities?.stadium || 2;
    const ticket = Math.round((450000 + stdLv * 380000) * (fixture.isKey ? 1.65 : 1.0));
    fm.budget += ticket;
    addFmLedger(fm, `主场门票(${fixture.compLabel})`, ticket);
  }

  // 球员统计、体能、评分、伤病、停赛
  const tac = FM_TACTICS.find((t) => t.id === fm.tacticId) || FM_TACTICS[0];
  const train = FM_TRAINING_FOCUSES.find((t) => t.id === fm.trainingFocus) || FM_TRAINING_FOCUSES[0];
  const fitDisc = 1 - ((fm.staff?.fitness || 1) - 1) * 0.09;
  const medDisc = 1 - ((fm.facilities?.medical || 2) - 1) * 0.12;
  const playedIds = new Set(fm.squad.filter((p) => p.starter).map((p) => p.id));
  if (liveMeta?.subsMade) liveMeta.subsMade.forEach((s) => { playedIds.add(s.outId); playedIds.add(s.inId); });
  const scorersSet = liveMeta?.scorers || [];
  const assistersSet = liveMeta?.assisters || [];
  const yellowsSet = liveMeta?.yellows || [];

  // 模拟快速模式下的随机进球助攻归属
  if (!liveMeta) {
    const pool = fm.squad.filter((p) => p.starter && p.pos !== 'GK');
    for (let i = 0; i < myGoals && pool.length; i++) {
      const sc = pick(pool.filter((p) => /ST|LW|RW|CAM/.test(p.pos)).length && Math.random() < 0.78 ? pool.filter((p) => /ST|LW|RW|CAM/.test(p.pos)) : pool);
      scorersSet.push(sc.id);
      if (Math.random() < 0.7 && pool.length > 1) assistersSet.push(pick(pool.filter((p) => p.id !== sc.id)).id);
    }
  }

  const ratings = [];
  fm.squad.forEach((p) => {
    if ((p.injuryDays || 0) > 0) p.injuryDays = Math.max(0, p.injuryDays - Math.round(5 + (fm.facilities?.medical || 2)));
    if ((p.suspGames || 0) > 0) p.suspGames -= 1;

    if (playedIds.has(p.id)) {
      p.apps = (p.apps || 0) + 1;
      const scCnt = scorersSet.filter((id) => id === p.id).length;
      const asCnt = assistersSet.filter((id) => id === p.id).length;
      const ylCnt = yellowsSet.filter((id) => id === p.id).length;
      p.goals = (p.goals || 0) + scCnt;
      p.assists = (p.assists || 0) + asCnt;
      p.yellow = (p.yellow || 0) + ylCnt;
      const isCleanSheet = oppGoals === 0;
      const gkCsBonus = isCleanSheet && p.pos === 'GK' ? 0.6 : (isCleanSheet && /CB|LB|RB/.test(p.pos) ? 0.3 : 0);
      if (isCleanSheet && p.pos === 'GK') p.cleanSheets = (p.cleanSheets || 0) + 1;
      const baseRating = isWon ? 7.1 : isDraw ? 6.6 : 6.2;
      const rating = clamp(Math.round((baseRating + scCnt * 0.9 + asCnt * 0.6 + gkCsBonus - ylCnt * 0.25 + (Math.random() - 0.45) * 1.1) * 10) / 10, 5.0, 9.8);
      p.ratingSum = (p.ratingSum || 0) + rating;
      ratings.push({ id: p.id, name: p.name, pos: p.pos, rating, goals: scCnt, assists: asCnt });

      const cost = Math.round(((tac.stamCost + getSliderMods(fm).stam) * fitDisc));
      p.stamina = clamp((p.stamina || 92) - cost + Math.round((train.stamDelta || 5) * 0.7), 35, 100);
      p.morale = clamp((p.morale || 72) + (isWon ? 4 : isDraw ? 0 : -4) + (train.moraleDelta || 0), 25, 100);

      // 低概率受伤（优先找同位置替补，绝不让门将受伤后拉前锋顶替首发门将！）
      if ((p.injuryDays || 0) <= 0 && Math.random() < (p.stamina < 60 ? 0.08 : 0.025) * medDisc) {
        p.injuryDays = randInt(7, 24);
        p.starter = false;
        const availSubs = fm.squad.filter((x) => !x.starter && x.id !== p.id && (x.injuryDays || 0) <= 0 && (x.suspGames || 0) <= 0);
        const samePos = availSubs.find((x) => x.pos === p.pos);
        const safeFallback = p.pos === 'GK'
          ? availSubs.find((x) => x.pos === 'GK')
          : availSubs.find((x) => x.pos !== 'GK');
        const replacement = samePos || safeFallback || null;
        if (replacement) replacement.starter = true;
        addFmLog(fm, `🏥 伤情播报：【${p.name}】在${p.pos === 'GK' ? '扑救落地时' : '拼抢中'}拉伤，预计缺阵 ${p.injuryDays} 天！`);
      }
      // 小将成长
      if (p.age <= 22 && p.ovr < p.pa) {
        const gChance = 0.08 * (train.growthBonus || 1) * (train.tag === 'youth' ? 2 : 1) * (1 + ((fm.facilities?.training || 2) - 1) * 0.14);
        if (Math.random() < gChance) {
          p.ovr += 1;
          p.value = estimatePlayerFee(p.ovr, p.age);
          addFmLog(fm, `📈 成长喜讯：【${p.name}】(CA → ${p.ovr}) 训练表现抢眼，能力值再涨 +1！`);
        }
      }
    } else {
      p.stamina = clamp((p.stamina || 92) + (train.stamDelta || 7) + 4, 40, 100);
      if (p.ovr >= 78 && Math.random() < 0.06 && !p.demand) {
        p.demand = '希望获得更多首发机会，否则考虑离队。';
      }
    }
  });

  // 外租球员同步成长
  (fm.loanedOut || []).forEach((lp) => {
    lp.loanGames = (lp.loanGames || 0) + 1;
    if (lp.ovr < lp.pa && Math.random() < 0.18) {
      lp.ovr += 1;
      lp.value = estimatePlayerFee(lp.ovr, lp.age);
    }
  });

  ratings.sort((a, b) => b.rating - a.rating);
  const motm = ratings[0] || null;
  fm.familiarity = clamp((fm.familiarity || 60) + Math.round((train.famDelta || 2) * 0.6 + ((fm.staff?.assistant || 1) - 1) * 0.4), 30, 100);

  // 董事会信任与下课判定
  fm.boardTrust = clamp((fm.boardTrust || 70) + (isWon ? (fixture.isKey ? 5 : 3) : isDraw ? 0 : (fixture.isKey ? -7 : -5)), 0, 100);
  fm.rep = clamp((fm.rep || 15) + (isWon ? (fixture.isKey ? 2 : 1) : 0), 0, 100);
  if (fm.boardTrust < 20) {
    fm.status = 'fired';
    fm.firedInfo = { reason: '战绩持续低迷，董事会信任度跌破 20% 底线，宣布即刻解除主帅职务！', club: fm.clubName, year: fm.seasonYear };
    fm.subTab = 'jobs';
    addFmLog(fm, `🚨 【官宣】由于战绩不佳，${fm.clubName} 董事会正式解雇了你！请前往「帅位」市场竞聘新东家。`);
  }

  fm.logs.unshift({
    round: currentFmRound(fm),
    compLabel: fixture.compLabel,
    oppName: fixture.oppName,
    score: `${myGoals}-${oppGoals}`,
    isWon, isDraw, penNote,
  });
  if (fm.logs.length > 20) fm.logs.length = 20;

  fm.lastMatchReport = { oppName: fixture.oppName, compLabel: fixture.compLabel, myGoals, oppGoals, penNote, motm, ratings: ratings.slice(0, 8) };

  // 概率触发：AI 求购你队内球员
  if (fm.status === 'active' && (fm.incomingOffers || []).length < 3 && Math.random() < 0.22 && fm.squad.length > 15) {
    const target = pick(fm.squad.filter((p) => !p.captain && p.ovr >= 74));
    if (target) {
      const buyer = pick(['曼联', '切尔西', '巴黎圣日耳曼', '利雅得新月', '拜仁慕尼黑', '尤文图斯', '托特纳姆热刺', 'AC米兰'].filter((c) => c !== fm.clubName));
      const offerFee = Math.round((estimatePlayerFee(target.ovr, target.age) * (0.95 + Math.random() * 0.25)) / 500000) * 500000;
      fm.incomingOffers.unshift({ id: `offer_${Date.now()}`, playerId: target.id, name: target.name, pos: target.pos, ovr: target.ovr, club: buyer, fee: offerFee });
      addFmLog(fm, `📩 报价函：【${buyer}】开出 ${formatMoney(offerFee)} 求购你阵中的【${target.name}】！`);
    }
  }

  // 概率触发世界转会播报
  if (Math.random() < 0.25) {
    const src = pick(Object.keys(FM_ALL_SQUADS).filter((c) => c !== fm.clubName));
    const dst = pick(FM_SELECTABLE_CLUBS.map((c) => c.name).filter((c) => c !== src && c !== fm.clubName));
    const pl = pick(FM_ALL_SQUADS[src] || []);
    if (pl && dst) {
      fm.worldTransfers.unshift({ text: `🌐 ${pl[0]} ${formatMoney(estimatePlayerFee(pl[3], pl[2]))} 转会（${src} → ${dst}）`, round: currentFmRound(fm) });
      if (fm.worldTransfers.length > 14) fm.worldTransfers.length = 14;
    }
  }

  // 概率触发主帅事件
  if (fm.status === 'active' && !fm.pendingEvent && !isKo && Math.random() < 0.34) {
    const ev = pick(FM_EVENTS);
    const p = pick(fm.squad);
    fm.pendingEvent = { id: ev.id, title: ev.title, desc: ev.desc(fm, p), targetName: p?.name || '', choices: ev.choices };
  }

  checkFmAchievements(fm);
  return { myGoals, oppGoals, oppName: fixture.oppName, compLabel: fixture.compLabel, isWon, isDraw, penNote, motm, playerRatings: ratings };
}

export function resolveFmEvent(fm, choiceIdx) {
  const ev = fm.pendingEvent;
  if (!ev) return null;
  const ch = ev.choices[choiceIdx];
  if (!ch) return null;
  const eff = ch.eff || {};
  if (eff.budget) { fm.budget = Math.max(0, fm.budget + eff.budget); addFmLedger(fm, ev.title.slice(0, 12), eff.budget); }
  if (eff.cash && fm.finances) fm.finances.balance = Math.max(0, (fm.finances.balance || 0) + eff.cash);
  if (eff.trust) fm.boardTrust = clamp((fm.boardTrust || 70) + eff.trust, 0, 100);
  if (eff.rep) fm.rep = clamp((fm.rep || 15) + eff.rep, 0, 100);
  if (eff.fam) fm.familiarity = clamp((fm.familiarity || 60) + eff.fam, 30, 100);
  if (eff.morale) fm.squad.forEach((p) => { p.morale = clamp((p.morale || 72) + eff.morale, 25, 100); });
  if (eff.stam) fm.squad.forEach((p) => { p.stamina = clamp((p.stamina || 90) + eff.stam, 35, 100); });
  if (eff.addYouth) {
    const yPrev = fm.youthPromotedThisSeason;
    fm.youthPromotedThisSeason = false;
    promoteFmYouthPlayer(fm);
    fm.youthPromotedThisSeason = yPrev;
  }
  if (eff.addSaYouth) {
    const saNames = ['费利佩·桑托斯', '蒂亚戈·阿尔维斯', '马修斯·利马', '卡洛斯·巴博萨'];
    const name = pick(saNames);
    const ovr = randInt(67, 72);
    const pa = randInt(86, 92);
    fm.squad.push({
      id: `fm_sa_${Date.now()}`, name, pos: pick(['LW', 'RW', 'ST', 'CAM']), age: randInt(17, 19), ovr, pa,
      nat: '巴西', originClub: '南美青训', starter: false, captain: false, morale: 85, stamina: 98,
      injuryDays: 0, suspGames: 0, wage: estimatePlayerWage(ovr, 18), contractYears: 5,
      value: estimatePlayerFee(ovr, 18), releaseClause: Math.round(estimatePlayerFee(pa, 18) * 2),
      goals: 0, assists: 0, apps: 0, ratingSum: 0, yellow: 0, red: 0, demand: null, real: false, isYouth: true,
    });
    addFmLog(fm, `🇧🇷 南美妖童【${name}】(CA ${ovr}/PA ${pa}) 正式报到！`);
  }
  fm.pendingEvent = null;
  checkFmAchievements(fm);
  return ch.msg;
}

export function checkFmAchievements(fm) {
  if (!fm.achievementsUnlocked) fm.achievementsUnlocked = [];
  const unlocked = new Set(fm.achievementsUnlocked);
  FM_ACHIEVEMENTS.forEach((a) => {
    if (!unlocked.has(a.id) && a.check(fm)) {
      fm.achievementsUnlocked.push(a.id);
      addFmLog(fm, `🏅 解锁主帅成就：【${a.title}】— ${a.desc}`);
    }
  });
}

// ==================== 赛季收官结算 ====================
export function finalizeFmSeason(fm) {
  const rank = fm.standings.findIndex((t) => t.name === fm.clubName) + 1;
  const me = fm.standings.find((t) => t.name === fm.clubName) || { w: 0, d: 0, l: 0, pts: 0, gf: 0, ga: 0 };
  const achieved = rank <= fm.targetRank;
  const wonLeague = rank === 1;
  const curLgMeta = getFmLeagueMeta(fm.league);
  const pyrMeta = LEAGUE_META_MAP[curLgMeta?.id];
  const tierRank = pyrMeta?.tierRank || 1;
  const prizeBase = tierRank >= 6 ? 600000
    : tierRank === 5 ? 1200000
      : tierRank === 4 ? (pyrMeta?.region === '亚洲' ? 800000 : 2200000)
        : tierRank === 3 ? (pyrMeta?.region === '亚洲' ? 2000000 : 4800000)
          : tierRank === 2 ? (pyrMeta?.region === '亚洲' ? 4000000 : 11000000)
            : (fm.league === '中超' ? 8000000 : 38000000);
  const prize = wonLeague ? prizeBase : rank <= 4 ? Math.round(prizeBase * 0.55) : Math.round(prizeBase * 0.25);
  fm.budget += prize;
  addFmLedger(fm, `${fm.seasonYear} 联赛第${rank}名奖金`, prize);

  if (wonLeague) {
    fm.trophies.push({ year: fm.seasonYear, club: fm.clubName, title: `🏆 ${fm.league}联赛冠军` });
    fm.rep = clamp((fm.rep || 15) + 14, 0, 100);
    fm.boardTrust = clamp((fm.boardTrust || 70) + 18, 0, 100);
  } else if (achieved) {
    fm.rep = clamp((fm.rep || 15) + 6, 0, 100);
    fm.boardTrust = clamp((fm.boardTrust || 70) + 8, 0, 100);
  } else {
    fm.boardTrust = clamp((fm.boardTrust || 70) - 18, 0, 100);
  }

  // 三冠王检测
  const seasonTrophies = (fm.trophies || []).filter((t) => t.year === fm.seasonYear && t.club === fm.clubName);
  const hasLg = seasonTrophies.some((t) => /联赛冠军/.test(t.title));
  const hasCup = seasonTrophies.some((t) => /(国王杯|足总杯|德国杯|意大利杯|法国杯|足协杯|葡萄牙杯|荷兰杯|沙王杯|天皇杯|巴西杯|阿根廷杯)/.test(t.title));
  const hasCont = seasonTrophies.some((t) => /(欧冠|亚冠|解放者杯)/.test(t.title));
  if (hasLg && hasCup && hasCont) {
    fm.careerStats.trebles = (fm.careerStats.trebles || 0) + 1;
    addFmLog(fm, `👑👑👑 史诗三冠王！你的名字永久铭刻于【${fm.clubName}】队史！`);
  }

  // 最佳射手 / 最佳助攻
  const topScorer = [...fm.squad].sort((a, b) => (b.goals || 0) - (a.goals || 0))[0];
  const topAssist = [...fm.squad].sort((a, b) => (b.assists || 0) - (a.assists || 0))[0];

  // 评选年度金球奖与金童奖 + 记录队史传奇纪录碑！
  const bd = runFmBallonDor(fm);
  if (!fm.clubRecords) fm.clubRecords = {};
  if ((fm.winStreak || 0) > (fm.clubRecords.maxWinStreak || 0)) fm.clubRecords.maxWinStreak = fm.winStreak;
  if (topScorer && (topScorer.goals || 0) > (fm.clubRecords.topSeasonGoals || 0)) {
    fm.clubRecords.topSeasonGoals = topScorer.goals;
    fm.clubRecords.topSeasonScorer = `${topScorer.name}(${fm.seasonYear})`;
  }
  const record = {
    year: fm.seasonYear,
    club: fm.clubName,
    league: fm.league,
    rank,
    pts: me.pts,
    wdl: `${me.w}胜 ${me.d}平 ${me.l}负`,
    achieved,
    prize,
    topScorer: topScorer ? `${topScorer.name}(${topScorer.goals}球)` : '—',
    topAssist: topAssist ? `${topAssist.name}(${topAssist.assists}助)` : '—',
    trophiesCount: seasonTrophies.length,
    ballonDorWinner: bd?.winner ? `${bd.winner.name}（${bd.winner.club}）` : '—',
    goldenBoy: bd?.goldenBoy ? `${bd.goldenBoy.name}（${bd.goldenBoy.club}）` : '—',
  };
  fm.history.unshift(record);
  fm.seasonSummary = record;

  // 外租球员回归并大幅成长！
  const returning = fm.loanedOut || [];
  returning.forEach((lp) => {
    const boost = Math.min(Math.max(0, lp.pa - lp.ovr), randInt(2, 5));
    lp.ovr += boost;
    lp.value = estimatePlayerFee(lp.ovr, lp.age);
    delete lp.loanClub;
    delete lp.loanGames;
    fm.squad.push(lp);
    addFmLog(fm, `📥 外租回归：【${lp.name}】练级归来，CA +${boost}（现 ${lp.ovr}）！`);
  });
  fm.loanedOut = [];

  // 开启新赛季 + 球员年龄演进
  fm.seasonYear += 1;
  fm.youthPromotedThisSeason = false;
  fm.squad.forEach((p) => {
    p.age += 1;
    p.contractYears = Math.max(1, (p.contractYears || 2) - 1);
    p.stamina = 98;
    p.injuryDays = 0;
    p.suspGames = 0;
    p.goals = 0;
    p.assists = 0;
    p.apps = 0;
    p.ratingSum = 0;
    p.yellow = 0;
    p.red = 0;
    p.demand = null;
    if (p.age <= 23 && p.ovr < p.pa) p.ovr = Math.min(p.pa, p.ovr + randInt(1, 3));
    else if (p.age >= 32) p.ovr = Math.max(60, p.ovr - randInt(1, 2));
    p.value = estimatePlayerFee(p.ovr, p.age);
  });

  // 真实 48 级多级联赛自动升降级（前 3 升级 / 末 3 降级！）
  let promoRelNote = '';
  const totalTeamsNow = fm.standings.length;
  if (pyrMeta && totalTeamsNow >= 8) {
    if (pyrMeta.up && rank <= 3) {
      const upMeta = LEAGUE_META_MAP[pyrMeta.up];
      fm.league = upMeta?.short || getFmShortLeagueName(upMeta?.name || pyrMeta.up);
      fm.targetRank = Math.max(8, Math.round((upMeta?.baseStr ? 14 : 12)));
      fm.rep = clamp((fm.rep || 15) + 12, 0, 100);
      fm.boardTrust = clamp((fm.boardTrust || 70) + 16, 0, 100);
      const promoBonus = Math.round(prizeBase * 0.8);
      fm.budget += promoBonus;
      addFmLedger(fm, `${fm.seasonYear} 升级冲顶奖金`, promoBonus);
      fm.trophies.push({ year: fm.seasonYear, club: fm.clubName, title: `🚀 ${pyrMeta.short}升级成功(→${fm.league})` });
      promoRelNote = ` 🚀 升级进入【${upMeta?.name || fm.league}】！`;
      addFmLog(fm, `🚀 史诗冲顶！带领【${fm.clubName}】以第 ${rank} 名从【${pyrMeta.short}】升入【${fm.league}】！（升级奖金 +${formatMoney(promoBonus)}）`);
    } else if (pyrMeta.down && rank >= totalTeamsNow - 2) {
      const downMeta = LEAGUE_META_MAP[pyrMeta.down];
      fm.league = downMeta?.short || getFmShortLeagueName(downMeta?.name || pyrMeta.down);
      fm.targetRank = 5;
      fm.boardTrust = clamp((fm.boardTrust || 70) - 22, 0, 100);
      promoRelNote = ` 📉 遗憾降级至【${downMeta?.name || fm.league}】`;
      addFmLog(fm, `💔 保级失败！【${fm.clubName}】排第 ${rank} 名跌入【${fm.league}】…`);
    }
  }
  record.promoRelNote = promoRelNote;

  const next = buildFmSeason(fm.clubName, fm.league, fm.region, fm.seasonYear);
  fm.standings = next.standings;
  fm.fixtures = next.fixtures;
  fm.euroCampaign = next.euroCampaign;
  fm.cupCampaign = next.cupCampaign;
  fm.cwcCampaign = next.cwcCampaign;
  fm.incomingOffers = [];
  refreshFmMarket(fm);
  checkFmAchievements(fm);
  revealFmFogProspects(fm);
  return record;
}
