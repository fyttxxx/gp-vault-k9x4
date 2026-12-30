// 实时互动比赛引擎：文字直播、攻势槽、突发事件、主动比赛技能触发、高光记录

import { MATCH_SKILLS, POSITIONS, BOOTS_SHOP } from './config.js?b=93d997a463';
import { clamp, pick, randInt, calcOvr, canFormRivalry, getNationalTeamSquad } from './engine.js?b=93d997a463';

export const TACTICS = [
  { id: 'attack', name: '全力抢攻', desc: '更多进攻突发事件，射门加成 +8%，但防守压力稍增', atkBonus: 8, defBonus: -5 },
  { id: 'control', name: '稳健控场', desc: '传球与决断加成 +6%，失球风险降低', atkBonus: 2, defBonus: 5 },
  { id: 'counter', name: '防反偷袭', desc: '单刀/反击事件频率提高，体能消耗降低', atkBonus: 5, defBonus: 4 },
  { id: 'protect', name: '留力保护', desc: '受伤风险大幅降低，但进攻存在感稍弱', atkBonus: -4, defBonus: 2 },
];

// 门将计分属性实战联动映射（按门线型 / 出球型 / 清道夫门卫三种风格动态切换主副联动！）
const GK_SYNERGY_BY_STYLE = {
  shot_stopper: {
    gkDiving: ['jumping', 'agility'],
    gkReflexes: ['agility', 'anticipation'],
    gkHandling: ['jumping', 'strength'],
    gkPositioning: ['anticipation', 'decisions'],
    gkKicking: ['longPass', 'shortPass'],
    longPass: ['gkKicking', 'ballControl'],
    composure: ['decisions', 'bigGames'],
  },
  ball_playing: {
    gkDiving: ['jumping', 'agility'],
    gkReflexes: ['agility', 'anticipation'],
    gkHandling: ['jumping', 'strength'],
    gkPositioning: ['decisions', 'composure'],
    gkKicking: ['longPass', 'vision'],
    longPass: ['vision', 'shortPass'],
    shortPass: ['ballControl', 'vision'],
    vision: ['longPass', 'shortPass'],
    composure: ['shortPass', 'decisions'],
  },
  sweeper: {
    gkDiving: ['agility', 'jumping'],
    gkReflexes: ['agility', 'anticipation'],
    gkHandling: ['jumping', 'strength'],
    gkPositioning: ['decisions', 'acceleration'],
    gkKicking: ['acceleration', 'decisions'],
    ballControl: ['composure', 'shortPass'],
    longPass: ['gkKicking', 'shortPass'],
    composure: ['decisions', 'bigGames'],
  },
};

function getMatchPos(state, session) {
  return session?.playingPos || session?.fixture?.assignedPos || state?.club?.assignedPos || state?.player?.position || 'ST';
}

// 赛场评分边际递减曲线（常规对标 WhoScored/Sofascore：普通 6.8~7.5、梅西级爆发偶尔拿 10.0；炸鱼模式更容易打出 10.0！）
function applyRatingDelta(session, delta) {
  const cur = Number(session.rating ?? 6.2);
  let next = cur;
  if (delta > 0) {
    const scale = cur >= 9.6 ? 0.14
      : cur >= 9.3 ? 0.22
      : cur >= 8.8 ? 0.32
      : cur >= 8.3 ? 0.42
      : cur >= 7.8 ? 0.52
      : cur >= 7.2 ? 0.64
      : 0.78;
    const godBoost = session.isGodMode ? 1.15 : 1.0;
    next = cur + delta * scale * godBoost;
  } else {
    const scale = cur >= 8.2 ? 1.12 : 1.0;
    next = cur + delta * scale;
  }
  session.rating = clamp(next, 4.2, 10.0);
  return session.rating;
}

// ==================== 临场战术变阵规则（严格按比分局势驱动，门将↔外场极罕见） ====================
const TACTICAL_SHIFT_RULES = {
  trailing: {
    ST: [
      { to: 'LW', label: '拉边客串左边锋', reason: '对手收缩铁桶，拉到左路单挑边卫撕开防线' },
      { to: 'RW', label: '拉边客串右边锋', reason: '斜插右路打对方体能下降的左后卫身后' },
      { to: 'CAM', label: '回撤前腰接应组织', reason: '中锋被双中卫锁死，回撤拿球串联直塞破局' },
    ],
    LW: [
      { to: 'ST', label: '内收顶上中锋强攻', reason: '落后压上抢点，直接冲击禁区正中完成终结' },
      { to: 'RW', label: '左右换边爆破对手', reason: '边路被看死，与右边锋互换制造内切惊喜' },
      { to: 'CAM', label: '内收前腰中路穿插', reason: '加强弧顶直塞与二点远射火力' },
    ],
    RW: [
      { to: 'ST', label: '内收顶上中锋强攻', reason: '落后压上抢点，直插禁区寻找致命一击' },
      { to: 'LW', label: '左右换边爆破对手', reason: '左右边锋互换位置，打懵对方防守重心' },
      { to: 'CAM', label: '内收前腰中路穿插', reason: '收进中路用远射和直塞撕裂密集防线' },
    ],
    CAM: [
      { to: 'ST', label: '顶上影锋/中锋抢点', reason: '阵型压成双前锋，直接前插禁区强吃对手中卫' },
      { to: 'LW', label: '拉到左边锋送传中', reason: '扯开横向宽度，左路传中冲击高点' },
      { to: 'RW', label: '拉到右边锋打突破', reason: '扯开右路空档，制造边中结合杀机' },
    ],
    CM: [
      { to: 'CAM', label: '前提至前腰全力猛攻', reason: '解放进攻天性，直插对手肋部与弧顶区域' },
      { to: 'ST', label: '前提客串中锋砸头球', reason: '落后绝境压上增加禁区高点与二点冲击', minMinute: 68 },
      { to: 'LW', label: '拉到左边路提速冲击', reason: '用体能与冲击力拉爆对方右路' },
      { to: 'RW', label: '拉到右边路提速冲击', reason: '右路套上撕开传中通道' },
    ],
    CDM: [
      { to: 'CM', label: '前提中前卫推进反扑', reason: '撤下双后腰限制，向前推进加快传球节奏' },
      { to: 'CAM', label: '冒险前压客串前腰', reason: '全线压上搏命一击，后插上远射与喂饼' },
    ],
    LB: [
      { to: 'LW', label: '大幅压上客串左边锋', reason: '改打三后卫强攻！左后卫直接推上边锋爆破' },
      { to: 'CM', label: '内收中场增加控球', reason: '踢成边后腰协助中路推进撕开缺口' },
      { to: 'RB', label: '换边补位右后卫', reason: '打乱对手右路防守针对性部署' },
    ],
    RB: [
      { to: 'RW', label: '大幅压上客串右边锋', reason: '改打三后卫强攻！右后卫直接推上边锋传中' },
      { to: 'CM', label: '内收中场增加控球', reason: '内收形成局部人数优势推动进攻' },
      { to: 'LB', label: '换边补位左后卫', reason: '错位冲击对方左路防区' },
    ],
    CB: [
      { to: 'CDM', label: '前提到后腰抢断推进', reason: '前提一线就地反抢，直接把球送到前场' },
      { to: 'CM', label: '前压中场争顶二点', reason: '压过中圈控制落点，发动波次强攻' },
      { to: 'ST', label: '绝境客串中锋砸高空', reason: '经典中卫顶锋战术！直接冲进禁区争顶扳平', minMinute: 68 },
    ],
  },
  leading: {
    ST: [
      { to: 'CAM', label: '回撤前腰协防串联', reason: '领先收缩阵型，回撤拦截出球并策动反击' },
      { to: 'CM', label: '回撤中场扫荡耗时间', reason: '加强中场跑动覆盖，把胜果稳稳守住' },
      { to: 'LW', label: '拉边回防兼顾反击', reason: '锁住对方右后卫插上，随时打身后反击' },
      { to: 'RW', label: '拉右路回防打反击', reason: '回防封堵左路通道，趁对手压上偷袭' },
    ],
    LW: [
      { to: 'LB', label: '回收边后卫协防', reason: '变阵五后卫稳守！回撤保护左路防线' },
      { to: 'CM', label: '内收中场加强硬度', reason: '增加中路人数，拦截对手中路渗入' },
      { to: 'RW', label: '左右换边牵制对手', reason: '用体能更充沛一侧牵制对方核心边卫' },
    ],
    RW: [
      { to: 'RB', label: '回收边后卫协防', reason: '变阵五后卫稳守！回撤死守右路通道' },
      { to: 'CM', label: '内收中场加强硬度', reason: '收紧中路空间消耗对手耐心' },
      { to: 'LW', label: '左右换边牵制对手', reason: '换边协防压制对手主力进攻走廊' },
    ],
    CAM: [
      { to: 'CM', label: '回撤中前卫控节奏', reason: '降低冒险直塞，稳稳倒脚把比赛控死' },
      { to: 'CDM', label: '回收后腰加固屏障', reason: '退回禁区前沿锁死对手远射和直塞' },
      { to: 'LW', label: '拉边协防边路通道', reason: '保护边路防区不给传中空间' },
    ],
    CM: [
      { to: 'CDM', label: '回撤后腰死锁中路', reason: '全队站位收紧，化身禁区前铁闸' },
      { to: 'CB', label: '回撤客串中卫踢三中卫', reason: '经典守成变阵！落位后防稳接高空传中', minMinute: 65 },
      { to: 'RB', label: '拉边协防补位边卫', reason: '限制对方边锋起速传中' },
    ],
    CDM: [
      { to: 'CB', label: '回撤客串中卫死守', reason: '直接嵌入中卫线变阵五后卫，死保胜局' },
      { to: 'CM', label: '略微移动梳理控球', reason: '用安全传递消耗对方最后体能' },
    ],
    LB: [
      { to: 'CB', label: '内收客串左中卫', reason: '变阵三中卫保护禁区腹地，严防高空球' },
      { to: 'LW', label: '提前协防打反击', reason: '高位限制对方出球边卫插上' },
    ],
    RB: [
      { to: 'CB', label: '内收客串右中卫', reason: '变阵三中卫守住禁区，锁死后点包抄' },
      { to: 'RW', label: '提前协防打反击', reason: '压迫对手边路减少我方半场压力' },
    ],
    CB: [
      { to: 'CDM', label: '小幅前提扫荡弧顶', reason: '盯死对手中路远射与二点抢射点' },
    ],
  },
  tied: {
    ST: [
      { to: 'LW', label: '拉边客串左边锋', reason: '换位扯开中卫盯防，寻找单挑边卫机会' },
      { to: 'RW', label: '拉边客串右边锋', reason: '换到右路内切制造错位射门空间' },
      { to: 'CAM', label: '回撤伪九号串联', reason: '把中卫带出来，给插上队友让出空档' },
    ],
    LW: [
      { to: 'RW', label: '左右边锋互换位置', reason: '僵持不下，左右换位打乱对手防守习惯' },
      { to: 'ST', label: '内收客串中锋', reason: '改打抢点中锋直接威胁门前' },
      { to: 'CAM', label: '内收前腰中路调度', reason: '到中路寻求配合撕开防线' },
    ],
    RW: [
      { to: 'LW', label: '左右边锋互换位置', reason: '僵持不下，左右换位寻找新突破口' },
      { to: 'ST', label: '内收客串中锋', reason: '前插禁区争抢关键破门机会' },
      { to: 'CAM', label: '内收前腰中路调度', reason: '回收到中路用传球撬开防线' },
    ],
    CAM: [
      { to: 'LW', label: '拉边客串左边锋', reason: '增加边路一对一爆破点' },
      { to: 'RW', label: '拉边客串右边锋', reason: '换到右路切入制造冷箭' },
      { to: 'CM', label: '回撤中前卫梳理进攻', reason: '增强中场掌控权再图后发' },
      { to: 'ST', label: '顶上伪九号破僵', reason: '前插冲击防线寻找制胜一球' },
    ],
    CM: [
      { to: 'CAM', label: '前提到前腰破僵局', reason: '压上制造直塞与弧顶远射威胁' },
      { to: 'CDM', label: '退回后腰掌控发牌', reason: '先稳住攻守转换避免丢致命反击' },
      { to: 'LW', label: '拉边错位打宽度', reason: '增加边路传中变化打破僵局' },
    ],
    CDM: [
      { to: 'CM', label: '前提中前卫推进节奏', reason: '向前一步提速中场传递撕开防线' },
      { to: 'CB', label: '内收稳固三中卫', reason: '保证后场出球安全并严防反击' },
    ],
    LB: [
      { to: 'LW', label: '前提边锋加强突破', reason: '激活左路通道打破平衡' },
      { to: 'RB', label: '左右边卫换边', reason: '改变攻防对位寻找突破口' },
      { to: 'CB', label: '内收踢左中卫', reason: '稳住防线减少失误' },
    ],
    RB: [
      { to: 'RW', label: '前提边锋加强突破', reason: '激活右路走廊制造传中威胁' },
      { to: 'LB', label: '左右边卫换边', reason: '错位盯防对手核心攻击手' },
      { to: 'CB', label: '内收踢右中卫', reason: '扎紧防线稳住局面' },
    ],
    CB: [
      { to: 'CDM', label: '前压腰位出球组织', reason: '利用长传与推进打破中场僵局' },
    ],
  },
};

export function getTacticalShiftContext(session) {
  const diff = (session?.myGoals || 0) - (session?.oppGoals || 0);
  if (diff < 0) return { key: 'trailing', label: '落后强攻', diff };
  if (diff > 0) return { key: 'leading', label: '领先稳守', diff };
  return { key: 'tied', label: '僵持破局', diff };
}

// 获取当前比分与位置下所有合理的临场换位候选（严格遵守：门将↔外场微乎其微，除非已练副位置或终场绝境）
export function getTacticalShiftOptions(state, session, { forAuto = false, allowEmergencyGk = false } = {}) {
  const cur = getMatchPos(state, session);
  const ctx = getTacticalShiftContext(session);
  const minNow = Number(session?.minute || 0);
  const secList = Array.isArray(state?.player?.secondaryPositions) ? state.player.secondaryPositions : [];
  const famMap = state?.player?.posFamiliarity || {};
  const mainPos = state?.player?.position;
  const opts = [];

  if (cur === 'GK') {
    // 门将极少转外场：只有已注册外场副位置，或补时阶段落后时的极罕见「弃门冲锋」
    secList.forEach((to) => {
      if (to && to !== 'GK' && POSITIONS[to]) {
        opts.push({
          to,
          label: `破格切换至副位置【${POSITIONS[to].name}】`,
          reason: ctx.key === 'trailing'
            ? `你有【${POSITIONS[to].name}】副位置功底！主帅豪赌让你脱下手套顶上前场！`
            : `副位置特批轮换：客串【${POSITIONS[to].name}】登场考验`,
          isSecondary: true,
          emergency: false,
          chance: clamp(78 + Math.round((famMap[to] || 35) * 0.2), 62, 95),
        });
      }
    });
    if (minNow >= 85 && ctx.diff < 0 && !opts.some((o) => o.to === 'ST')) {
      opts.push({
        to: 'ST',
        label: '🧤→⚽ 弃门冲锋 · 客串中锋砸头球',
        reason: `比赛进入尾声仍落后 ${Math.abs(ctx.diff)} 球！极罕见孤注一掷，冲进对方禁区争顶最后角球！`,
        isSecondary: false,
        emergency: true,
        chance: 80,
      });
    }
    return opts;
  }

  // 外场球员：读取当前比分对应的真实相邻变阵表（绝不混入门将！）
  const rules = TACTICAL_SHIFT_RULES[ctx.key]?.[cur] || [];
  rules.forEach((r) => {
    if (!POSITIONS[r.to] || r.to === 'GK' || r.to === cur) return;
    if (forAuto && r.minMinute && minNow < r.minMinute) return;
    const fam = Number(famMap[r.to] ?? (r.to === mainPos ? 70 : secList.includes(r.to) ? 45 : 22));
    const isTrained = r.to === mainPos || secList.includes(r.to) || fam >= 40;
    const boss = Number(state?.relations?.boss || 58);
    const approveChance = state?.godMode
      ? 100
      : clamp(Math.round(58 + (isTrained ? 18 : 0) + (fam - 30) * 0.25 + (boss - 50) * 0.3), 48, 95);
    opts.push({ ...r, fam, isSecondary: secList.includes(r.to), isTrained, emergency: false, chance: approveChance });
  });

  // 如果球员的副位置/主位置不在该比分表中（非门将），也允许主动换回主位置或切副位置
  [mainPos, ...secList].forEach((to) => {
    if (!to || to === cur || to === 'GK' || !POSITIONS[to] || opts.some((o) => o.to === to)) return;
    const fam = Number(famMap[to] ?? 45);
    const boss = Number(state?.relations?.boss || 58);
    opts.push({
      to,
      label: to === mainPos ? `申请回到主打【${POSITIONS[to].name}】` : `切至副位置【${POSITIONS[to].name}】`,
      reason: to === mainPos ? '回到最熟悉的位置释放巅峰威力' : `启用已练成的副位置【${POSITIONS[to].name}】`,
      fam,
      isSecondary: secList.includes(to),
      isTrained: true,
      emergency: false,
      chance: state?.godMode ? 100 : clamp(Math.round(74 + (fam - 30) * 0.2 + (boss - 50) * 0.25), 58, 96),
    });
  });

  // 外场 → 门将：仅在极罕见应急（auto 0.8% 或已拥有 GK 副位置/熟练度 ≥35）下出现！
  const hasGkSkill = mainPos === 'GK' || secList.includes('GK') || Number(famMap.GK || 0) >= 35;
  if (allowEmergencyGk || (hasGkSkill && !forAuto)) {
    opts.push({
      to: 'GK',
      label: allowEmergencyGk ? '🚨 戴上手套紧急客串门将' : '切换副位置【门将】',
      reason: allowEmergencyGk
        ? '一门突发重伤且换人名额用尽！极罕见名场面，全队推举你站上门线死守！'
        : '启用你的门将功底镇守球门',
      fam: Number(famMap.GK || 20),
      isSecondary: secList.includes('GK'),
      isTrained: hasGkSkill,
      emergency: allowEmergencyGk,
      chance: allowEmergencyGk ? 92 : clamp(Math.round(68 + (Number(famMap.GK || 35) - 30) * 0.25), 55, 92),
    });
  }

  return opts;
}

// 生成「临场战术变阵」互动事件（主帅提出变阵 + 玩家可接受挑战 / 反提更合适位置 / 坚持原位）
function buildTacticalShiftEvent(state, session, minute, { emergencyGkFromOutfield = false } = {}) {
  const cur = getMatchPos(state, session);
  const ctx = getTacticalShiftContext(session);
  const rawOpts = getTacticalShiftOptions(state, session, { forAuto: true, allowEmergencyGk: emergencyGkFromOutfield });
  if (!rawOpts.length) return null;

  let chosen;
  if (emergencyGkFromOutfield) {
    chosen = rawOpts.find((o) => o.to === 'GK');
  } else if (cur === 'GK') {
    chosen = rawOpts.find((o) => o.emergency) || pick(rawOpts);
  } else {
    // 优先加权已训练过的相邻/副位置，提升真实感
    const weighted = [];
    rawOpts.forEach((o) => {
      weighted.push(o);
      if (o.isTrained) weighted.push(o);
    });
    chosen = pick(weighted);
  }
  if (!chosen) return null;

  const alt = (!chosen.emergency && cur !== 'GK')
    ? rawOpts.find((o) => o.to !== chosen.to && o.to !== 'GK')
    : null;
  const curName = POSITIONS[cur]?.name || cur;
  const toName = POSITIONS[chosen.to]?.name || chosen.to;
  const famNow = Number(state?.player?.posFamiliarity?.[chosen.to] ?? (chosen.to === state?.player?.position ? 75 : 25));
  const adaptChance = state?.godMode ? 98 : clamp(Math.round(62 + (famNow - 25) * 0.42 + (chosen.isTrained ? 8 : 0)), 48, 94);

  const choices = [
    {
      id: 'shift_accept',
      label: chosen.emergency
        ? (cur === 'GK' ? `🧤→⚽ 豁出去了！弃门冲进禁区客串【${toName}】！` : `🚨 接过手套！临危客串【${toName}】守住最后时间！`)
        : `🔄 接受挑战！临场改踢【${toName}】！`,
      sub: chosen.emergency
        ? `极罕见名场面！本场剩余时间切换至${toName} · 成则载入队史头条`
        : `适应把握 ${adaptChance}% · 主帅信任 +2 · 赛后【${toName}】熟练度 +3（后续回合直接按新位置剧情！）`,
      stat: chosen.emergency ? 'bigGames' : 'decisions',
      chance: adaptChance,
      kind: 'tactical_shift',
      targetPos: chosen.to,
      shiftReason: chosen.reason,
      isEmergency: Boolean(chosen.emergency),
      highlightText: chosen.emergency
        ? `临危名场面：从【${curName}】应急切换客串【${toName}】！`
        : `接受主帅临场变阵（${ctx.label}），从【${curName}】改踢【${toName}】`,
    },
  ];

  if (alt) {
    const altName = POSITIONS[alt.to]?.name || alt.to;
    const altFam = Number(state?.player?.posFamiliarity?.[alt.to] ?? 25);
    const altChance = state?.godMode ? 96 : clamp(Math.round(58 + (altFam - 25) * 0.35 + ((state?.relations?.boss || 58) - 50) * 0.25), 44, 90);
    choices.push({
      id: 'shift_counter',
      label: `💡 主动建言：“不如我去踢【${altName}】更杀伤！”`,
      sub: `说服主帅改用你的方案（把握 ${altChance}% · 成则信任 +3 & 切至${altName}，败则按原位继续）`,
      stat: 'decisions',
      chance: altChance,
      kind: 'tactical_shift',
      targetPos: alt.to,
      isCounterProposal: true,
      shiftReason: `球员主动建言：${alt.reason}`,
      isEmergency: false,
      highlightText: `主动向主帅建言获采纳，从【${curName}】变阵至【${altName}】！`,
    });
  }

  choices.push({
    id: 'shift_keep',
    label: `✋ 婉拒换位，坚守【${curName}】本位！`,
    sub: chosen.emergency
      ? `稳守原位指挥队友，保留本场位置数据`
      : (session.pGoals > 0 ? `本场已有进球背书！留在【${curName}】继续开火（无负面惩罚）` : `坚持自己踢法，主帅信任可能微降 -1`),
    stat: 'composure',
    chance: 95,
    kind: 'tactical_keep',
    highlightText: `婉拒临场换位，坚守【${curName}】完成本场比赛`,
  });

  const isEmergency = Boolean(chosen.emergency);
  return {
    minute,
    tag: isEmergency
      ? (cur === 'GK' ? '🚨 极罕见 · 弃门冲锋' : '🚨 极罕见 · 客串守门')
      : `🔄 临场变阵 · ${ctx.label}`,
    title: isEmergency
      ? (cur === 'GK'
        ? `最后时刻仍落后 ${Math.abs(ctx.diff)} 球！主帅嘶吼：“冲进禁区砸头球！”`
        : '一门重伤且换人名额用光！全队望向你：“谁来戴这副手套？！”')
      : `比分 ${session.myGoals}-${session.oppGoals}！主帅挥手示意你从【${curName}】调去【${toName}】！`,
    desc: `${chosen.reason}。你现在怎么回应这次临场战术挑战？`,
    choices,
  };
}

// 玩家在比赛中主动点击「🔄 申请换位」时结算
export function requestMidMatchShift(state, session, toPos) {
  if (!session || session.finished || session.usedManualShift || session.red > 0) {
    return { ok: false, reason: '当前无法申请换位' };
  }
  const cur = getMatchPos(state, session);
  if (!POSITIONS[toPos] || toPos === cur) {
    return { ok: false, reason: '请选择不同的目标位置' };
  }
  const opts = getTacticalShiftOptions(state, session, { forAuto: false, allowEmergencyGk: false });
  const opt = opts.find((o) => o.to === toPos);
  if (!opt) {
    return { ok: false, reason: cur === 'GK' ? '门将原则上不可临场转外场（除非已练副位置或终场落后）' : '该换位违背当前战术逻辑' };
  }
  session.usedManualShift = true;
  session.showShiftPicker = false;
  const roll = randInt(1, 100);
  const approved = Boolean(state?.godMode) || roll <= opt.chance;
  const curName = POSITIONS[cur]?.name || cur;
  const toName = POSITIONS[toPos]?.name || toPos;
  const ctx = getTacticalShiftContext(session);
  if (approved) {
    session.playingPos = toPos;
    if (cur === 'GK' && opt.emergency) session.gkEmergencyRush = true;
    if (!Array.isArray(session.shiftHistory)) session.shiftHistory = [];
    session.shiftHistory.push({ minute: session.minute, from: cur, to: toPos, reason: opt.reason, emergency: Boolean(opt.emergency), source: 'manual' });
    if (state?.relations) state.relations.boss = clamp((state.relations.boss || 58) + 1, 0, 100);
    session.momentum = clamp(session.momentum + 8, 15, 85);
    session.log.unshift({
      min: session.minute,
      text: `🔄 【主动变阵获批】主帅点头同意你的请求！你从【${curName}】调至【${toName}】（${ctx.label}），后续回合将按新位置踢球！`,
      type: 'gold',
    });
    session.highlights.unshift(`${session.minute}' 主动申请从【${curName}】变阵至【${toName}】获批`);
    session.lastBanner = { kind: 'save', text: `🔄 变阵获批：${curName} → ${toName}！后续回合切换新位置剧情` };
    return { ok: true, approved: true, from: cur, to: toPos, banner: session.lastBanner };
  }
  if (state?.relations) state.relations.boss = clamp((state.relations.boss || 58) - 1, 0, 100);
  session.log.unshift({
    min: session.minute,
    text: `✋ 主帅摇头拒绝了你换到【${toName}】的申请：“稳住，现在球队更需要你踢【${curName}】！”`,
    type: 'info',
  });
  session.lastBanner = { kind: 'miss', text: `✋ 主帅婉拒换位，继续坚守【${curName}】` };
  return { ok: true, approved: false, from: cur, to: toPos, banner: session.lastBanner };
}

function getEffectiveMatchStat(player, statKey, playingPos = null) {
  const st = player?.stats || {};
  const pVal = st[statKey] ?? 50;
  const activePos = playingPos || player?.position || 'ST';
  const synMap = GK_SYNERGY_BY_STYLE[player?.gkStyle || 'shot_stopper'] || GK_SYNERGY_BY_STYLE.shot_stopper;
  if (activePos === 'GK' && synMap[statKey]) {
    const [sKey, tKey] = synMap[statKey];
    return Math.round(pVal * 0.72 + (st[sKey] ?? pVal) * 0.16 + (st[tKey] ?? pVal) * 0.12);
  }
  if (statKey === 'heading' && st.jumping !== undefined) {
    return Math.round(pVal * 0.80 + st.jumping * 0.20);
  }
  return pVal;
}

// 根据球员属性 + 技能 + 士气 + 体能 + 教练分析师计算行动成功率
function calcChance(state, session, statKey, bonus = 0) {
  const p = state.player;
  const statVal = getEffectiveMatchStat(p, statKey, getMatchPos(state, session));
  const moraleMod = (p.morale - 60) * 0.16;
  const staminaMod = session.stamina < 45 ? -10 : session.stamina < 65 ? -4 : 2;
  const analystBonus = (state.trainers.analyst || 0) * 3;
  const bigGameMod = session.fixture.isKey ? ((p.stats.bigGames - 50) * 0.25 + (state.personality.clutch - 50) * 0.15) : 0;
  const myTeamStr = session.fixture.isNationalMatch ? state.nat.strength : state.club.strength;
  const oppMod = (myTeamStr - session.fixture.oppStrength) * 0.65;
  const tactic = TACTICS.find((t) => t.id === session.tacticId) || TACTICS[1];
  const tacticMod = tactic.atkBonus * 0.55;
  const footMod = p.footChanceBonus || 0;
  const buffMod = (state.matchBuff || 0) > 0 ? 5 : 0;
  const bootsObj = BOOTS_SHOP.find((b) => b.id === state.equippedBoots);
  const bootsMod = bootsObj ? bootsObj.bonus : 0;
  const rel = state.relations || { boss: 58, teammates: 60, fans: 52, sponsors: 50 };
  const relMod = (rel.teammates >= 75 ? 3 : rel.teammates < 35 ? -3 : 0) + (session.fixture.isHome && rel.fans >= 75 ? 3 : 0);
  const streakMod = session.formState === 'godlike' ? 10 : session.formState === 'hot' ? 6 : session.formState === 'cold' ? -5 : 0;
  // 本场滚烫连击：进 1 球越踢越顺，梅开二度沸腾，戴帽封神！
  const inMatchHot = (session.pGoals || 0) >= 3 ? 12 : (session.pGoals || 0) >= 2 ? 9 : (session.pGoals || 0) >= 1 ? 5 : 0;
  const clutchBehindMod = (session.minute >= 65 && session.myGoals < session.oppGoals) ? -2 : 0;
  const godBonus = state.godMode ? 55 : 0;

  const raw = 44 + (statVal - 50) * 0.92 + moraleMod + staminaMod + analystBonus + bigGameMod + oppMod + tacticMod + footMod + buffMod + bootsMod + relMod + streakMod + inMatchHot + clutchBehindMod + bonus + godBonus;
  return state.godMode ? 100 : clamp(Math.round(raw), 18, 95);
}

// 为当前突发事件注入已解锁的匹配主动技能
function attachSkills(state, session, tags, choices) {
  const activePos = getMatchPos(state, session);
  const isGkPos = activePos === 'GK';
  const unlocked = MATCH_SKILLS
    .filter((s) => {
      if ((state.player.skills[s.id] || 0) <= 0) return false;
      const isGkOnlySkill = Array.isArray(s.positions) && s.positions.length === 1 && s.positions[0] === 'GK';
      if (isGkPos ? (!s.positions?.includes('GK')) : isGkOnlySkill) return false;
      return s.trigger.some((t) => tags.includes(t));
    })
    .sort((a, b) => {
      // 优先展示匹配主事件标签（如 penalty）且等级更高的主动技能，避免扑点神技被排在后面永远上不了场
      const aPri = a.trigger.includes(tags[0]) ? 1 : 0;
      const bPri = b.trigger.includes(tags[0]) ? 1 : 0;
      return bPri - aPri || (state.player.skills[b.id] || 0) - (state.player.skills[a.id] || 0);
    });
  unlocked.slice(0, 2).forEach((s) => {
    const lv = state.player.skills[s.id];
    const bonus = s.baseBonus + (lv - 1) * s.bonusPerLv;
    // 严格区分防守扑救 / 传球助攻 / 射门得分技能，并按本场实际出战位置 playingPos 分流！
    const isGkOnly = Array.isArray(s.positions) && s.positions.length === 1 && s.positions[0] === 'GK';
    const isPassSkill = s.id === 'scalpel_pass' || s.id === 'gk_long_throw' || s.id === 'cb_build_up' || s.id === 'fb_inverted' || s.id === 'fb_cutback_cross'
      || ((s.trigger.includes('playmake') || s.trigger.includes('longpass') || s.trigger.includes('pass')) && !s.trigger.includes('shot') && !s.trigger.includes('onevone') && !s.trigger.includes('longshot'));
    let kind;
    if (isGkPos) {
      // 门将视角：扑救/点球事件一律为 save；仅发球/长传反击事件允许为 assist（绝不误判为进球或扑点送助攻！）
      const isGkPassEvent = tags.includes('longpass') || tags.includes('pass') || (tags.includes('playmake') && !tags.includes('defense') && !tags.includes('penalty'));
      kind = (isPassSkill && isGkPassEvent) ? 'assist' : 'save';
    } else if (s.id === 'air_dominator') {
      // 泰山压顶：进攻角球头球为进球 goal，防守高空球为解围 save
      kind = tags.includes('header') && !tags.includes('defense') ? 'goal' : 'save';
    } else if (s.id === 'engine_lungs') {
      // 无尽铁肺：防守回合为 save，反击推进为 assist，补时抢点为 goal
      kind = tags.includes('defense') ? 'save' : tags.includes('counter') ? 'assist' : 'goal';
    } else if (s.id === 'iron_press' || s.id === 'intercept_radar' || s.id === 'dm_tactical_foul') {
      kind = tags.includes('defense') ? 'save' : 'assist';
    } else if (s.id === 'clutch_time') {
      kind = tags.includes('defense') ? 'save' : 'goal';
    } else if (s.trigger.includes('defense') || isGkOnly) {
      kind = 'save';
    } else if (isPassSkill) {
      kind = 'assist';
    } else {
      kind = 'goal';
    }
    const highlightText = kind === 'save'
      ? `施展【${s.name}】关键化解对手必进球！`
      : kind === 'assist'
        ? `施展【${s.name}】撕裂防线送上致命助攻！`
        : `用一记震撼全场的【${s.name}】点燃看台！`;
    choices.unshift({
      id: `skill_${s.id}`,
      label: `${s.icon} 施展【${s.name} Lv.${lv}】`,
      sub: `主动技能加成 +${bonus}% · 高光评分暴涨`,
      isSkill: true,
      stat: s.stat,
      chance: calcChance(state, session, s.stat, bonus),
      kind,
      skillName: s.name,
      fameMult: s.fameMult || 1.4,
      highlightText,
    });
  });
  // 死党 / 父子 / 国家队同袍连线专属合体技（严格隔离国家队与俱乐部，且排除门将杜绝门将跑去打撞墙二过一破门！）
  const isNatMatch = Boolean(session?.fixture?.isNationalMatch);
  const allClubMates = isNatMatch ? [] : [...(state.club?.squad || []), ...(state.club?.bench || [])].filter((m) => m && !m.isMe && !isGkMate(m));
  const sonMate = allClubMates.find((m) => m.isSon);
  const bestBuddy = sonMate || getBestBuddy(state, session);
  if (bestBuddy && getMatchPos(state, session) !== 'GK' && !tags.includes('defense') && (bestBuddy.isSon || bestBuddy.isNatMate || (bestBuddy.affinity || 0) >= 80) && Math.random() < (bestBuddy.isNatMate ? 0.35 : 0.45)) {
    const isParentSon = Boolean(bestBuddy.isSon);
    const isNat = Boolean(bestBuddy.isNatMate);
    choices.unshift({
      id: `combo_${isParentSon ? 'son' : isNat ? 'nat' : 'buddy'}`,
      label: isParentSon
        ? `👑 【父子连线·${bestBuddy.name}】世纪撞墙破门`
        : isNat
          ? `⚡ 【国家队连线·${bestBuddy.name}】默契二过一`
          : `⚡ 【死党合体·${bestBuddy.name}】不看人脚后跟二过一`,
      sub: isParentSon
        ? '血脉默契拉满 +18% · 双倍热搜名场面！'
        : isNat
          ? `同袍搭档加成 +10% · 国家队进攻配合！`
          : `友情 ${bestBuddy.affinity} 羁绊加成 +14% · 默契双涨！`,
      isSkill: true,
      isBuddyCombo: true,
      buddyName: bestBuddy.name,
      stat: 'shortPass',
      chance: calcChance(state, session, 'shortPass', isParentSon ? 18 : isNat ? 10 : 14),
      kind: 'goal',
      skillName: isParentSon ? '父子连线' : isNat ? '国家队连线' : '死党合体技',
      highlightText: isParentSon
        ? `与亲生儿子【${bestBuddy.name}】打出载入史册的父子连线破门！`
        : isNat
          ? `与国家队队友【${bestBuddy.name}】打出精妙二过一撞墙破门！`
          : `与死党【${bestBuddy.name}】打出天衣无缝的撞墙合体破门！`,
    });
  }
  return choices;
}

const NAT_ATTACK_BUDDIES = {
  中国: ['武磊', '张玉宁', '韦世豪', '谢文能', '拜合拉木'],
  中国青年: ['王钰栋', '蒯纪闻', '拜合拉木', '胡荷韬', '刘诚宇'],
  西班牙: ['佩德里', '亚马尔', '奥尔莫', '尼科·威廉姆斯', '罗德里'],
  法国: ['姆巴佩', '登贝莱', '奥利塞', '巴尔科拉', '楚阿梅尼'],
  英格兰: ['贝林厄姆', '萨卡', '凯恩', '福登', '帕尔默'],
  德国: ['穆西亚拉', '维尔茨', '哈弗茨', '萨内', '基米希'],
  巴西: ['维尼修斯', '罗德里戈', '拉菲尼亚', '吉马良斯', '恩德里克'],
  阿根廷: ['梅西', '劳塔罗', '阿尔瓦雷斯', '麦卡利斯特', '恩佐'],
  葡萄牙: ['B费', 'B席', '莱奥', '维蒂尼亚', 'C罗'],
  日本: ['久保建英', '三笘薰', '南野拓实', '堂安律', '伊东纯也'],
  韩国: ['孙兴慜', '李刚仁', '黄喜灿', '黄仁范'],
  意大利: ['巴雷拉', '基耶萨', '佩莱格里尼', '弗拉泰西'],
  荷兰: ['德容', '加克波', '哈维·西蒙斯', '赖因德斯'],
};

function isGkMate(m) {
  if (!m) return true;
  return m.role === 'GK' || m.pos === 'GK' || m.label === '门将' || m.label === 'GK';
}

// 查找阵中非门将搭档：国家队赛优先实时读取当前真实 23 人大名单（排除退役老将），俱乐部赛严格取本队非门将死党（≥72）！
function getBestBuddy(state, session = null) {
  if (session?.fixture?.isNationalMatch) {
    const natName = state?.nat?.name || '';
    const isYouth = Boolean(session.fixture.isYouthNatMatch);
    if (!isYouth) {
      const liveSq = getNationalTeamSquad(state);
      const livePool = (liveSq?.players || []).filter((pl) => pl && !pl.isMe && pl.line !== 'GK' && pl.pos !== 'GK');
      if (livePool.length) {
        const picked = livePool[Math.floor(Math.random() * Math.min(livePool.length, 10))];
        return { name: picked.name, affinity: picked.affinity || 75, isNatMate: true };
      }
    }
    const key = isYouth && natName === '中国' ? '中国青年' : natName;
    const pool = (NAT_ATTACK_BUDDIES[key] || NAT_ATTACK_BUDDIES[natName] || []).filter((n) => n !== state?.player?.name);
    if (!pool.length) return null;
    const mateName = pool[Math.floor(Math.random() * pool.length)];
    return { name: mateName, affinity: 75, isNatMate: true };
  }
  const mates = [...(state.club?.squad || []), ...(state.club?.bench || [])].filter((m) => m && !m.isMe && !isGkMate(m) && (m.affinity || 0) >= 72);
  if (!mates.length) return null;
  mates.sort((a, b) => (b.affinity || 0) - (a.affinity || 0));
  return mates[0];
}

// 为行动注入直白的「风险感官标签」，减少玩家心算，强化赌注爽感
function tagRiskChoices(choices) {
  return choices.map((c) => {
    if (c.isSkill) return c;
    const ch = Number(c.chance || 50);
    const riskTag = ch >= 72 ? '🟢稳妥' : ch >= 52 ? '🟡博弈' : '🔴豪赌';
    return { ...c, sub: `${riskTag} · ${c.sub}` };
  });
}

// 生成一场比赛的突发事件剧本
function buildSuddenEvent(state, session, minute) {
  const pos = getMatchPos(state, session);
  const isClutch = minute >= 83;
  const isDefender = pos === 'CB' || pos === 'CDM';
  const isFullback = pos === 'LB' || pos === 'RB';
  const isGk = pos === 'GK';
  const opp = session.fixture.oppShort;
  const buddy = getBestBuddy(state, session);
  const isTrailingLate = minute >= 65 && session.myGoals < session.oppGoals;
  const heroPrefix = isTrailingLate ? '🔥 落后反扑 · ' : '';

  let pool = [];

  if (isGk) {
    const gkStyle = state.player.gkStyle || 'shot_stopper';
    if (gkStyle === 'ball_playing') {
      pool = isClutch
        ? ['gk_clutch_save', 'gk_press_buildup', 'gk_penalty']
        : ['gk_press_buildup', 'gk_press_buildup', 'gk_sweeper_pass', 'gk_sweeper_pass', 'gk_longshot', 'gk_corner_aerial', 'gk_penalty'];
    } else if (gkStyle === 'sweeper') {
      pool = isClutch
        ? ['gk_clutch_save', 'gk_sweeper_rush', 'gk_penalty']
        : ['gk_sweeper_rush', 'gk_sweeper_rush', 'gk_onevone', 'gk_sweeper_pass', 'gk_longshot', 'gk_corner_aerial', 'gk_penalty'];
    } else {
      pool = isClutch
        ? ['gk_clutch_save', 'gk_penalty', 'gk_corner_aerial']
        : ['gk_penalty', 'gk_onevone', 'gk_longshot', 'gk_corner_aerial', 'gk_sweeper_pass'];
    }
  } else if (isFullback) {
    // 边后卫专属事件池：套边传中、回追拦截、反击长传与角球，不再像中锋一样每场刷单刀抢点球！
    pool = isClutch
      ? ['def_slide', 'wing_dribble', 'clutch_winner']
      : ['def_slide', 'wing_dribble', 'counter_pass', 'corner_header', 'foul_provoke'];
  } else if (isDefender) {
    pool = isClutch
      ? ['def_slide', 'corner_header', 'clutch_winner']
      : ['def_slide', 'corner_header', 'counter_pass', 'foul_provoke'];
  } else if (isClutch) {
    pool = ['clutch_winner', 'freekick_danger', 'penalty_drama'];
  } else {
    pool = ['onevone_chance', 'freekick_danger', 'wing_dribble', 'counter_pass', 'corner_header', 'penalty_drama', 'foul_provoke'];
  }

  if (!session.usedEventTypes) session.usedEventTypes = [];
  const unused = pool.filter((t) => !session.usedEventTypes.includes(t));
  const pickType = pick(unused.length ? unused : pool);
  session.usedEventTypes.push(pickType);

  if (pickType === 'onevone_chance') {
    const passLabel = buddy ? `横传死党【${buddy.name}】推空门` : '横传空位队友推空门';
    const passBonus = buddy ? 16 : 10;
    const choices = tagRiskChoices(attachSkills(state, session, ['onevone', 'shot', 'dribble'], [
      { id: 'place_far', label: '推射远角死角', sub: '依赖射术与冷静', stat: 'finishing', chance: calcChance(state, session, 'finishing', 4), kind: 'goal', highlightText: '冷静推射远角得手' },
      { id: 'chip', label: '轻巧挑射越过门将', sub: '进则名声大振！入选十佳球', stat: 'composure', chance: calcChance(state, session, 'composure', -4), kind: 'goal', highlightText: '写意挑射戏耍门将破门', fameMult: 1.65 },
      { id: 'square_pass', label: passLabel, sub: buddy ? `死党默契加成！稳拿助攻` : '团队选择，稳定拿助攻', stat: 'vision', chance: calcChance(state, session, 'vision', passBonus), kind: 'assist', highlightText: buddy ? `与死党【${buddy.name}】心有灵犀撞墙喂饼破门` : '无私横传助攻队友推空门' },
    ]));
    return {
      minute,
      tag: `${heroPrefix}⚡ 绝佳单刀`,
      title: isTrailingLate ? '绝境单刀！一脚就能改写比分！' : '反越位成功！单刀直面门将！',
      desc: `${buddy ? `死党【${buddy.name}】心领神会送出过顶直塞，` : '队友送出过顶直塞，'}你甩开${opp}中卫形成单刀！门将正弃门出击……`,
      choices,
    };
  }

  if (pickType === 'freekick_danger') {
    const choices = tagRiskChoices(attachSkills(state, session, ['freekick', 'longshot'], [
      { id: 'curl_wall', label: '绕过人墙兜近角', sub: '进则直接引爆热搜！', stat: 'freeKick', chance: calcChance(state, session, 'freeKick', -2), kind: 'goal', highlightText: '直接任意球绕过人墙直挂死角', fameMult: 1.7 },
      { id: 'power_shot', label: '大力爆射球门上角', sub: '重炮世界波高风险高回报', stat: 'shotPower', chance: calcChance(state, session, 'shotPower', -6), kind: 'goal', highlightText: '重炮世界波轰穿球网', fameMult: 1.6 },
      { id: 'short_fk', label: buddy ? `快发配合找【${buddy.name}】` : '战术低平球分边渗透', sub: '稳妥创造助攻机会', stat: 'shortPass', chance: calcChance(state, session, 'shortPass', buddy ? 14 : 10), kind: 'assist', highlightText: '聪明战术任意球策划破门' },
    ]));
    return {
      minute,
      tag: `${heroPrefix}🎯 弧顶定位球`,
      title: '禁区外 22 米绝佳任意球！',
      desc: `${opp}后卫战术犯规放倒突破球员，裁判指向禁区弧顶——队友把球递到了你的手里。`,
      choices,
    };
  }

  if (pickType === 'wing_dribble') {
    const choices = tagRiskChoices(attachSkills(state, session, ['dribble', 'shot'], [
      { id: 'cut_in', label: '强势内切起脚轰门', sub: '依赖盘带与远射', stat: 'longShot', chance: calcChance(state, session, 'longShot', -4), kind: 'goal', highlightText: '内切晃开角度爆射破网' },
      { id: 'cross', label: buddy ? `下底传中精准找【${buddy.name}】` : '高速下底精准传中', sub: buddy ? '死党跑位抢点默契加成！' : '寻找中路高点抢点', stat: 'crossing', chance: calcChance(state, session, 'crossing', buddy ? 12 : 6), kind: 'assist', highlightText: '边路生吃后卫送出保姆级传中' },
      { id: 'one_two', label: '撞墙二过一打穿肋部', sub: '稳涨评分与团队配合', stat: 'shortPass', chance: calcChance(state, session, 'shortPass', 11), kind: 'assist', highlightText: '精妙二过一撕裂防线' },
    ]));
    return {
      minute,
      tag: `${heroPrefix}🔥 边路 1v1`,
      title: '边路孤立防守，过掉他就是海阔天空！',
      desc: `看台沸腾起来！你面对${opp}边后卫的单防，${buddy ? `死党【${buddy.name}】正狂奔插上要球！` : '身后队友正在高速插上接应。'}`,
      choices,
    };
  }

  if (pickType === 'counter_pass') {
    const choices = tagRiskChoices(attachSkills(state, session, ['playmake', 'counter'], [
      { id: 'through_ball', label: buddy ? `上帝视角直塞死党【${buddy.name}】` : '大胆送出穿透直塞', sub: buddy ? '默契加成！撕裂整条防线' : '依赖视野，高回报助攻', stat: 'vision', chance: calcChance(state, session, 'vision', buddy ? 10 : 3), kind: 'assist', highlightText: '上帝视角直塞打穿整条防线' },
      { id: 'carry', label: '自己带球长驱直入', sub: '进则入选赛季最佳进球！', stat: 'topSpeed', chance: calcChance(state, session, 'topSpeed', 0), kind: 'goal', highlightText: '奔袭半场完成一条龙破门', fameMult: 1.75 },
      { id: 'switch', label: '大范围转移稳住节奏', sub: '安全保球权，微涨评分', stat: 'longPass', chance: calcChance(state, session, 'longPass', 14), kind: 'safe', highlightText: '沉稳调度掌控中场节奏' },
    ]));
    return {
      minute,
      tag: `${heroPrefix}⚡ 极速反击`,
      title: '三打二！黄金反击窗口开启！',
      desc: `我方刚在中场完成抢断，${opp}防线还没落位，全队抬头看着你持球推进！`,
      choices,
    };
  }

  if (pickType === 'corner_header') {
    const choices = tagRiskChoices(attachSkills(state, session, ['header', 'shot'], [
      { id: 'near_post', label: '前点冲顶狮子甩头', sub: '依赖头球+弹跳与跑位', stat: 'heading', chance: calcChance(state, session, 'heading', 0), kind: 'goal', highlightText: '力压两名后卫泰山压顶头球破门' },
      { id: 'back_flick', label: '后蹭摆渡给后点队友', sub: '聪明的团队做球', stat: 'anticipation', chance: calcChance(state, session, 'anticipation', 8), kind: 'assist', highlightText: '机敏前点头球后蹭助攻破门' },
    ]));
    return {
      minute,
      tag: `${heroPrefix}📐 角球乱战`,
      title: '高弧度角球飞向禁区腹地！',
      desc: `双方球员挤作一团，你敏锐嗅到了皮球的第一落点，准备强行起跳！`,
      choices,
    };
  }

  if (pickType === 'penalty_drama') {
    const choices = tagRiskChoices(attachSkills(state, session, ['penalty', 'clutch'], [
      { id: 'pen_power', label: '抢过球自己主罚！爆射右上角', sub: '赢涨名气/野心，失点降士气', stat: 'composure', chance: calcChance(state, session, 'composure', 14), kind: 'goal', highlightText: '顶住嘘声爆射点球命中', fameMult: 1.35 },
      { id: 'pen_give', label: buddy ? `让给死党【${buddy.name}】主罚` : '让给队内老大哥主罚', sub: '团队默契飙升，稳定士气', stat: 'teamwork', chance: 86, kind: 'team', highlightText: '大度让点赢得全队死忠信任' },
    ]));
    return {
      minute,
      tag: `${heroPrefix}🚨 争议点球`,
      title: '裁判哨响！十二码点球！',
      desc: `客场嘘声震耳欲聋，队内老资格前锋也走向了点球点，所有人都在看你的决定。`,
      choices,
    };
  }

  if (pickType === 'clutch_winner') {
    const choices = attachSkills(state, session, ['clutch', 'shot', 'onevone'], [
      { id: 'clutch_shoot', label: '咬牙冲刺迎球怒射！', sub: '体能告急但一战封神！', stat: 'bigGames', chance: calcChance(state, session, 'bigGames', -2), kind: 'goal', highlightText: '补时阶段绝杀点燃整座球场！', fameMult: 2.0 },
      { id: 'clutch_pass', label: '冷静回做给弧顶插上队友', sub: '依赖冷静与视野', stat: 'composure', chance: calcChance(state, session, 'composure', 6), kind: 'assist', highlightText: '读秒阶段送出绝命助攻' },
    ]);
    return {
      minute,
      tag: '🔴 补时绝杀时刻',
      title: '全场的呼吸停住了——最后一次进攻！',
      desc: `第四官员刚刚举起补时牌，双方体能濒临极限。皮球弹到你脚前，这是决定命运的一秒！`,
      choices,
    };
  }

  if (isGk && (pickType === 'gk_press_buildup' || pickType === 'gk_sweeper_rush' || pickType === 'gk_longshot' || pickType === 'gk_corner_aerial' || pickType === 'gk_sweeper_pass' || pickType === 'gk_clutch_save')) {
    if (pickType === 'gk_press_buildup') {
      const choices = attachSkills(state, session, ['longpass', 'pass', 'playmake'], [
        { id: 'gk_bp_through', label: buddy ? `手术刀直塞穿过三人包夹找【${buddy.name}】！` : '埃德森式手术刀直塞撕碎高压！', sub: '出球型专属 · 依赖视野+长短传，直接策动杀机刷助攻！', stat: 'vision', chance: calcChance(state, session, 'vision', buddy ? 10 : 4), kind: 'assist', highlightText: buddy ? `后场冷静一脚穿透三人包夹连线【${buddy.name}】单刀破门！` : '埃德森式后场穿透直塞直接撕碎对手高位逼抢！' },
        { id: 'gk_bp_loft', label: '脚背外脚背挑传越过中场线', sub: '依赖长传+视野+短传 · 远距离制导反击', stat: 'longPass', chance: calcChance(state, session, 'longPass', 7), kind: 'assist', highlightText: '阿利松式精准长传瞬间完成攻守转换！' },
        { id: 'gk_bp_turn', label: '脚下踩球扣过前锋冷静分边', sub: '依赖短传+控球+视野 · 稳稳掌控后场节奏', stat: 'shortPass', chance: calcChance(state, session, 'shortPass', 12), kind: 'safe', highlightText: '门前如后腰般从容摆脱逼抢短传分边' },
      ]);
      return {
        minute,
        tag: `${heroPrefix}🎯 出球型门将 · 破高压逼抢`,
        title: `${opp}三名前锋疯狂扑抢禁区，你脚下拿球！`,
        desc: `换作普通门将早已盲目开大脚解围——但你是出球大师，一眼看见对面中场身后巨大的空当！`,
        choices,
      };
    }
    if (pickType === 'gk_sweeper_rush') {
      const choices = attachSkills(state, session, ['defense', 'counter'], [
        { id: 'gk_sw_tackle', label: '诺伊尔式狂飙 30 米冲出禁区解围！', sub: '门卫型专属 · 依赖出击+加速+决断，化解单刀燃爆全场！', stat: 'gkKicking', chance: calcChance(state, session, 'gkKicking', 5), kind: 'save', highlightText: '诺伊尔式冲出禁区 30 米飞身化解绝杀单刀！' },
        { id: 'gk_sw_control', label: '特尔施特根式胸停卸球长传反击', sub: '依赖控球+冷静+短传 · 解围同时发动反击', stat: 'ballControl', chance: calcChance(state, session, 'ballControl', 6), kind: 'assist', highlightText: '门卫禁区外冷静卸球发动闪电反击！' },
        { id: 'gk_sw_hold', label: '冷静回退半步指挥中卫回追补位', sub: '依赖站位+决断+加速 · 稳守不冒吃牌风险', stat: 'gkPositioning', chance: calcChance(state, session, 'gkPositioning', 10), kind: 'safe', highlightText: '精准控制出击距离逼迫单刀偏离线路' },
      ]);
      return {
        minute,
        tag: `${heroPrefix}🏃 门卫出击 · 禁区外危机`,
        title: `${opp}直塞打穿高位防线，单刀直扑 30 米大空当！`,
        desc: `己方中卫已经被彻底甩在身后，整座球场瞬间沸腾——冲出禁区当第 11 名后卫，还是退守门线？`,
        choices,
      };
    }
    if (pickType === 'gk_longshot') {
      const choices = attachSkills(state, session, ['defense'], [
        { id: 'gk_tip_over', label: '飞身单掌将球托出横梁！', sub: '依赖扑救+弹跳+敏捷 · 神扑上十佳球', stat: 'gkDiving', chance: calcChance(state, session, 'gkDiving', 3), kind: 'save', highlightText: '飞身单掌将世界波远射托出横梁！' },
        { id: 'gk_parry_wide', label: '横移侧扑稳稳抱住/拨出底线', sub: '依赖手型+弹跳+强壮 · 稳健零脱手', stat: 'gkHandling', chance: calcChance(state, session, 'gkHandling', 6), kind: 'save', highlightText: '稳健侧扑没收对手禁区外重炮' },
        { id: 'gk_wall_cmd', label: '高声指挥后卫封堵射门角度', sub: '依赖站位+预判+决断 · 稳压丢球概率', stat: 'gkPositioning', chance: calcChance(state, session, 'gkPositioning', 9), kind: 'safe', highlightText: '精准指挥防线逼偏对手远射' },
      ]);
      return {
        minute,
        tag: `${heroPrefix}🚀 死角远射考验`,
        title: `${opp}前锋禁区外兜出一记理论死角世界波！`,
        desc: `皮球绕过人墙直挂球门右上角，全场球迷惊呼出声——全看你的飞身极限扑救！`,
        choices,
      };
    }
    if (pickType === 'gk_corner_aerial') {
      const choices = attachSkills(state, session, ['defense'], [
        { id: 'gk_claim', label: '霸气高空跃起稳稳摘球！', sub: '依赖手型+弹跳+强壮 · 制空摘球不脱手', stat: 'gkHandling', chance: calcChance(state, session, 'gkHandling', 5), kind: 'save', highlightText: '力压群雄稳稳摘下致命角球！' },
        { id: 'gk_punch', label: '果断出击双拳击远解围！', sub: '依赖出击+长短传 · 保护小禁区统治力', stat: 'gkKicking', chance: calcChance(state, session, 'gkKicking', 7), kind: 'save', highlightText: '霸气双拳出击击飞禁区高空球' },
        { id: 'gk_org_box', label: '死守门线紧盯后点头球包抄', sub: '依赖反应+敏捷+预判 · 化解近距离抢点', stat: 'gkReflexes', chance: calcChance(state, session, 'gkReflexes', 4), kind: 'save', highlightText: '门线上反应神速封堵近距离头球！' },
      ]);
      return {
        minute,
        tag: `${heroPrefix}🧤 禁区高空混战`,
        title: `${opp}角球吊入小禁区，三名壮汉包夹门前！`,
        desc: `对手身高马大直奔球门而来，小禁区里人挤人——出击摘球还是守在门线极限反应？`,
        choices,
      };
    }
    if (pickType === 'gk_sweeper_pass') {
      const choices = attachSkills(state, session, ['longpass', 'pass', 'playmake'], [
        { id: 'gk_long_assist', label: buddy ? `大脚长传精准制导找【${buddy.name}】！` : '60 米手抛/大脚直塞打穿身后！', sub: buddy ? '死党反击默契加成！门将直接刷助攻！' : '诺伊尔式发动闪击，有机会刷助攻！', stat: 'gkKicking', chance: calcChance(state, session, 'gkKicking', buddy ? 10 : 4), kind: 'assist', highlightText: buddy ? `60米神级手抛/大脚精准连线【${buddy.name}】单刀破门！` : '门将精确长传直接助攻队友单刀破门！' },
        { id: 'gk_quick_roll', label: '快速手抛球发动边路快攻', sub: '依赖长传+出击+控球 · 稳健策动反击', stat: 'longPass', chance: calcChance(state, session, 'longPass', 9), kind: 'assist', highlightText: '快发手抛球撕开对手尚未落位的防线' },
        { id: 'gk_safe_build', label: '冷静短传中卫化解高位逼抢', sub: '依赖冷静+决断+大心脏 · 绝不后场玩火', stat: 'composure', chance: calcChance(state, session, 'composure', 14), kind: 'safe', highlightText: '门前冷静脚下摆脱化解逼抢' },
      ]);
      return {
        minute,
        tag: `${heroPrefix}⚡ 门将反击发起`,
        title: `稳稳抱住来球！${opp}阵型大幅压上空虚！`,
        desc: `你抬头看到前场队友正在疯狂举手反越位——一脚精准长传，就能制造绝杀单刀！`,
        choices,
      };
    }
    // gk_clutch_save
    const choices = attachSkills(state, session, ['defense'], [
      { id: 'gk_double_save', label: '极限二连扑封死近门柱！', sub: '依赖反应与扑救 · 扑出直接封神MVP！', stat: 'gkReflexes', chance: calcChance(state, session, 'gkReflexes', -2), kind: 'save', highlightText: '读秒神级二连扑力保球门不失，全场高呼MVP！' },
      { id: 'gk_full_stretch', label: '舍身鱼跃封堵必进推射！', sub: '依赖扑救 · 拯救全队最后一道防线', stat: 'gkDiving', chance: calcChance(state, session, 'gkDiving', 1), kind: 'save', highlightText: '补时鱼跃绝杀级神扑锁死胜局！' },
      { id: 'gk_rush_smother', label: '弃门狂奔倒地扑脚下球！', sub: '依赖出击与手型 · 抢在起脚前没收', stat: 'gkKicking', chance: calcChance(state, session, 'gkKicking', 4), kind: 'save', highlightText: '补时果断出击虎口夺食保住零封！' },
    ]);
    return {
      minute,
      tag: '🚨 补时绝境神扑',
      title: `读秒阶段！${opp}乱战捅射直奔空门！`,
      desc: `全场比赛最后一次攻势，后卫已经被晃倒！整个球场屏住呼吸，就看你能不能扑出这记必进球！`,
      choices,
    };
  }

  if (pickType === 'def_slide' || pickType === 'gk_onevone' || pickType === 'gk_penalty') {
    const isPen = pickType === 'gk_penalty';
    const choices = attachSkills(state, session, isPen ? ['penalty', 'defense'] : ['defense'], isGk
      ? (isPen
        ? [
          { id: 'def_tackle', label: '预判飞身扑向死角！', sub: '依赖反应与扑救 · 扑出评分飙升！', stat: 'gkReflexes', chance: calcChance(state, session, 'gkReflexes', -6), kind: 'save', highlightText: '神级飞身扑出对手关键点球！' },
          { id: 'def_dive', label: '舒展鱼跃封堵远角！', sub: '依赖扑救与手型 · 稳稳化解不脱手', stat: 'gkDiving', chance: calcChance(state, session, 'gkDiving', -4), kind: 'save', highlightText: '舒展鱼跃将点球单掌托出！' },
          { id: 'def_tactical', label: '紧盯射手脚型稳健选位', sub: '依赖站位与冷静 · 降低丢球概率', stat: 'gkPositioning', chance: calcChance(state, session, 'gkPositioning', 8), kind: 'safe', highlightText: '冷静读懂罚球眼神化解危机' },
        ]
        : [
          { id: 'def_tackle', label: '果断出击缩小射门角度！', sub: '依赖出击与反应 · 封死单刀线路', stat: 'gkKicking', chance: calcChance(state, session, 'gkKicking', 4), kind: 'save', highlightText: '果断出击神勇化解单刀！' },
          { id: 'def_hold', label: '倒地侧扑稳稳抱住来球！', sub: '依赖手型与扑救 · 绝不给补射机会', stat: 'gkHandling', chance: calcChance(state, session, 'gkHandling', 6), kind: 'save', highlightText: '飞身侧扑稳稳抱住必进球！' },
          { id: 'def_tactical', label: '封堵近角指挥防线回追', sub: '依赖站位与决断 · 稳健压低失球率', stat: 'gkPositioning', chance: calcChance(state, session, 'gkPositioning', 9), kind: 'safe', highlightText: '教科书级站位逼偏对手射门' },
        ])
      : [
        { id: 'def_tackle', label: '倒地精准解围/拦阻', sub: '成功零失球+评分飙升', stat: 'tackling', chance: calcChance(state, session, 'tackling', 6), kind: 'save', highlightText: '关键救险化解对手必进球' },
        { id: 'def_tactical', label: '卡住身位延缓等队友回追', sub: '稳健降低丢球概率', stat: 'decisions', chance: calcChance(state, session, 'decisions', 8), kind: 'safe', highlightText: '老练选位逼出对手失误' },
      ]);
    return {
      minute,
      tag: isPen ? '🧤 门前点球生死局' : '🛡️ 门前拉响警报',
      title: isPen ? `${opp}获得点球，全场盯着你的手套！` : `${opp}反击打穿防线，直扑禁区！`,
      desc: isPen ? `对手头号射手助跑停顿了一下，你必须在一瞬间做出判断。` : `对手速度飞快正准备起脚，你是球队最后一道屏障！`,
      choices,
    };
  }

  // 对手凶狠飞铲/挑衅（炸鱼无敌模式下免疫红黄牌，并解锁爆笑无厘头选项！仇敌战可直接死干！）
  const foulChoices = [
    { id: 'dodge', label: '灵巧跳起躲避并护住球权', sub: '依赖敏捷，避免受伤', stat: 'agility', chance: calcChance(state, session, 'agility', 12), kind: 'safe', highlightText: '轻盈躲过恶性犯规赢得满堂喝彩' },
    { id: 'draw_foul', label: '顺势倒地造对手黄牌', sub: '聪明比赛阅读，为球队赢定位球', stat: 'balance', chance: calcChance(state, session, 'balance', 8), kind: 'team', highlightText: '造对手关键犯规' },
    { id: 'retaliate', label: state.godMode ? '🥋 无敌回旋踢把挑衅后卫塞进广告牌！' : session.allOutRival ? '🩸 死干！管他红黄牌直接撞飞报仇！' : '怒推回去硬刚到底！', sub: state.godMode ? '炸鱼特权免疫红黄牌 · VAR一致裁定对方碰瓷！' : session.allOutRival ? '仇敌模式不要想后果 · 赢则气势炸裂/输则吃牌干架！' : '高风险吃黄/红牌，但涨野心与话题度', stat: 'bigGames', chance: state.godMode ? 100 : session.allOutRival ? 56 : 38, kind: state.godMode ? 'god_brawl' : 'risk_card', highlightText: state.godMode ? '把挑衅后卫踹进广告牌引发全网爆笑热搜！' : '怒撞仇敌彻底震慑对手！' },
  ];
  if (state.godMode) {
    foulChoices.unshift({
      id: 'god_ref_kick',
      label: '🤜 炸鱼特权：顺手把裁判连哨子踹飞进看台！',
      sub: '绝对免疫红黄牌 · 喜剧效果拉满，评分 +0.6 & 狂涨粉！',
      isSkill: true,
      isCombo: true,
      stat: 'strength',
      chance: 100,
      kind: 'god_brawl',
      highlightText: '空中飞踢把裁判踹进看台，裁判鼓掌宣布不吹犯规！',
    });
  }
  return {
    minute,
    tag: state.godMode ? '🤣 炸鱼喜剧名场面' : '🟨 火药味爆发',
    title: `${opp}后卫凶狠飞铲后贴脸挑衅！`,
    desc: state.godMode ? '裁判也拿着哨子冲过来指指点点——你在炸鱼模式里，整个球场的物理规则都由你决定！' : `对手显然想用小动作激怒你，场边主帅急忙大喊：“冷静！别吃红牌！”`,
    choices: foulChoices,
  };
}

// 隐藏彩蛋判定：「德国式战车不松油门 / 不懂收手惨案基因」
export function isGermanNoMercyEligible(state) {
  const natCode = state.nat?.code || '';
  const secondNat = state.player?.secondNatCode || state.secondNatCode || '';
  const extraNats = Array.isArray(state.player?.extraNatCodes) ? state.player.extraNatCodes : [];
  const clubName = state.club?.name || '';
  const league = state.club?.league || '';
  const isGermanCtx = natCode === 'DE' || secondNat === 'DE' || extraNats.includes('DE') || /德甲|德乙/.test(league) || /拜仁|多特|勒沃库森|莱比锡|法兰克福|斯图加特|门兴|狼堡|沃尔夫斯堡|不来梅|弗赖堡|霍芬海姆/.test(clubName);
  return Boolean(isGermanCtx || state.noMercyUnlocked);
}

// 德比战 / 宿命对决专属：双方大规模冲突群殴事件！
function buildDerbyBrawlEvent(state, session, minute) {
  const opp = session.fixture.oppShort;
  const choices = [
    {
      id: 'brawl_protect_allout',
      label: state.godMode ? '🥋 无敌铁山靠！把对面全队连替补席撞成多米诺骨牌！' : '👊 死干！冲进人群顶牛护队友，干翻对面！',
      sub: state.godMode ? '炸鱼免疫红黄牌 · 全队士气爆棚 + 狂涨粉！' : '护队友拉满默契与仇恨（55%震慑逃红 / 45%吃牌甚至罚下）',
      stat: 'strength',
      chance: state.godMode ? 100 : clamp(calcChance(state, session, 'strength', 6), 45, 72),
      kind: state.godMode ? 'god_brawl' : 'derby_brawl_allout',
      highlightText: state.godMode ? '德比冲突一记铁山靠把对面替补席撞成多米诺骨牌！' : `德比大规模冲突挺身护队友，与${opp}球员正面顶牛！`,
    },
    {
      id: 'brawl_dark_arts',
      label: '😈 暗黑艺术：微笑耳语激怒对方核心先动手！',
      sub: '高情商拱火！成功则让对面红牌减员 & 攻势暴涨',
      stat: 'composure',
      chance: clamp(calcChance(state, session, 'composure', 10), 40, 88),
      kind: 'derby_brawl_sneaky',
      highlightText: `暗中拱火逼得${opp}核心失控先动手被主裁直接罚下！`,
    },
    {
      id: 'brawl_calm',
      label: '🧠 拉开暴怒队友，冷静示意裁判看 VAR',
      sub: '零吃牌稳局面，自律与主帅信任上涨',
      stat: 'decisions',
      chance: clamp(calcChance(state, session, 'decisions', 14), 60, 96),
      kind: 'safe',
      highlightText: '在德比大混战中保持冷静护住全队避免减员',
    },
  ];
  if (state.godMode) {
    choices.unshift({
      id: 'brawl_god_ref',
      label: '🤣 顺手把冲进来劝架的边裁和第四官员一起抬上担架！',
      sub: '无敌模式免疫一切罚单 · 喜剧名场面评分 +0.6 & 粉丝暴涨！',
      isSkill: true,
      isCombo: true,
      stat: 'strength',
      chance: 100,
      kind: 'god_brawl',
      highlightText: '德比群殴顺手把劝架边裁抬上担架，裁判当场拍手叫好！',
    });
  }
  return {
    minute,
    tag: session.isDerby ? '🥊 德比大规模冲突！' : '🔥 宿命冲突 · 全员冲进场',
    title: `${opp}恶性飞铲引爆群殴，双方 22 人围成一团！`,
    desc: `连替补席都冲进了场内！${opp}队长猛推了你队友一把，主裁判死死按住口袋里的红牌——此时你决定怎么上？`,
    choices,
  };
}

// 确定性赛前智能轮换评估（弱旅轮换 + 强强对话前轮休；避免重渲染跳变）
function hashStrDet(s) {
  let h = 2166136261;
  const str = String(s || '');
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function evaluatePreMatchRotation(state, fixture, playingPosOverride = null) {
  if (!state || !fixture || state.godMode) return null;
  if (fixture.isNationalMatch || fixture.isCallUp || fixture.isCupFinal || fixture.isOwnerDerby) return null;
  if ((state.player?.injuryDays || 0) > 0 || state.club?.roleStatus !== 'starter' || !fixture.date) return null;
  const fType = String(fixture.type || '');
  if (/德比|双红会|京鲁大战|京沪大战/.test(fType)) return null;
  if (state.rivals?.nemesis && state.rivals.nemesis.clubName === fixture.oppName) return null;

  const curPos = (playingPosOverride && POSITIONS[playingPosOverride])
    ? playingPosOverride
    : (fixture?.assignedPos && POSITIONS[fixture.assignedPos]
      ? fixture.assignedPos
      : (state.club?.assignedPos && POSITIONS[state.club.assignedPos] ? state.club.assignedPos : state.player.position));
  const isGk = curPos === 'GK';
  const h = hashStrDet(`${state.seasonYear}_${fixture.date}_${fixture.oppName}_${fType}`);
  const roll = h % 100;

  // 条件 A：1~5 天后即将迎来强强对话 / 决赛 / 德比 / 欧冠淘汰赛
  const curMs = Date.parse(`${fixture.date}T00:00:00Z`);
  if (!Number.isNaN(curMs)) {
    const upcomingBig = (state.fixtures || []).find((nf) => {
      if (!nf || nf.played || nf === fixture || !nf.date || nf.date <= fixture.date) return false;
      const nfMs = Date.parse(`${nf.date}T00:00:00Z`);
      if (Number.isNaN(nfMs)) return false;
      const diffDays = Math.round((nfMs - curMs) / 86400000);
      if (diffDays < 1 || diffDays > 5) return false;
      return Boolean(
        nf.isCupFinal
        || nf.isKey
        || nf.isOwnerDerby
        || (Number(nf.oppStrength) || 0) >= 82
        || /欧冠.*(16强|8强|半决赛|决赛)|德比|双红会/.test(String(nf.type || ''))
      );
    });
    if (upcomingBig) {
      const diffDays = Math.round((Date.parse(`${upcomingBig.date}T00:00:00Z`) - curMs) / 86400000);
      const odds = isGk ? (upcomingBig.isCupFinal ? 25 : 14) : 48;
      if (roll < odds) {
        const nextOpp = upcomingBig.oppShort || upcomingBig.oppName;
        return {
          reason: 'before_big_match',
          nextOpp,
          nextType: upcomingBig.type,
          daysUntil: diffDays,
          label: `🔄 强强对话前轮休（${diffDays}天后战${nextOpp}）`,
          detail: `为备战 ${diffDays} 天后的焦点硬仗【${upcomingBig.oppName}】，主帅决定本场让你先坐替补席轮休蓄力！`,
        };
      }
    }
  }

  // 条件 B：面对实力远弱于我方的弱旅进行阵容轮换
  const myStr = Number(fixture.tempClubStrength || state.club?.strength || 75);
  const oppStr = Number(fixture.oppStrength || 70);
  const gap = myStr - oppStr;
  if (gap >= (isGk ? 20 : 14)) {
    const odds = isGk ? 20 : (gap >= 22 ? 56 : 42);
    if (roll < odds) {
      return {
        reason: 'weak_opp',
        gap,
        label: `🔄 弱旅轮换轮休（实力领先 +${gap}）`,
        detail: `对手【${fixture.oppName}】实力明显偏弱，主帅安排大轮换锻炼年轻替补，本场让你先在替补席待命！`,
      };
    }
  }
  return null;
}

// 创建一个互动比赛会话
export function createMatchSession(state, fixture, tacticId = 'control', pressCtx = null, playingPosOverride = null) {
  const isStarter = state.club.roleStatus === 'starter' && state.player.injuryDays === 0;
  const isSub = state.club.roleStatus === 'sub' && state.player.injuryDays === 0;
  const playingPos = (playingPosOverride && POSITIONS[playingPosOverride])
    ? playingPosOverride
    : (fixture?.assignedPos && POSITIONS[fixture.assignedPos]
      ? fixture.assignedPos
      : (state.club?.assignedPos && POSITIONS[state.club.assignedPos] ? state.club.assignedPos : state.player.position));
  const allowRivalry = canFormRivalry(state, fixture);
  const rivalHeat = allowRivalry ? (state.rivals?.clubs?.[fixture.oppName]?.heat || 0) : 0;
  const nemesisHere = allowRivalry && Boolean(state.rivals?.nemesis && state.rivals.nemesis.clubName === fixture.oppName);
  const isEraRivalDerby = allowRivalry && Boolean(state.eraRival && fixture.oppName && state.eraRival.club && fixture.oppName.includes(state.eraRival.club));
  const isDerby = allowRivalry && Boolean(fixture.type.includes('德比') || fixture.type === '双红会' || fixture.type === '京鲁大战' || fixture.type === '京沪大战' || isEraRivalDerby);
  const isRivalMatch = allowRivalry && (rivalHeat >= 50 || Boolean(pressCtx?.trashTalked) || isDerby || nemesisHere);
  const allOutRival = allowRivalry && (Boolean(pressCtx?.allOutRival) || rivalHeat >= 65 || nemesisHere);
  const isCallUp = Boolean(fixture.isCallUp);
  const isStarterNow = (isCallUp ? (fixture.callUpRole === 'starter' || state.godMode) : isStarter) && state.player.injuryDays === 0;
  const isGkPos = playingPos === 'GK';
  const rotation = evaluatePreMatchRotation(state, fixture, playingPos);
  const startsOnBench = !state.godMode && (!isStarterNow || Boolean(rotation));
  // 门将极少常规换人：若开局坐替补席，按真实足坛设为「一门伤退 / 一门直红罚下」突发救急！
  const gkEmergencyReason = (isGkPos && startsOnBench) ? (Math.random() < 0.65 ? 'injury' : 'red_card') : null;
  // 德比战与宿命对决显著增加比赛事件密度（首发 7 次 / 替补 5 次 / 无敌模式德比 6 次）！
  const eventMinutes = state.godMode
    ? (isRivalMatch ? [10, 24, 39, 54, 70, 84] : [12, 28, 46, 65, 84])
    : isStarterNow
      ? (isRivalMatch
        ? [randInt(8, 13), randInt(19, 25), randInt(32, 39), randInt(46, 53), randInt(60, 67), randInt(74, 80), randInt(86, 91)]
        : [randInt(11, 22), randInt(31, 43), randInt(52, 65), randInt(72, 82), randInt(86, 91)])
      : (isSub || (isCallUp && startsOnBench))
        ? (isRivalMatch
          ? [randInt(54, 59), randInt(63, 68), randInt(72, 77), randInt(81, 85), randInt(88, 92)]
          : [randInt(58, 64), randInt(72, 80), randInt(85, 91)])
        : (isRivalMatch ? [randInt(64, 70), randInt(76, 82), randInt(86, 91)] : [randInt(66, 73), randInt(84, 91)]);
  const uniqMinutes = [...new Set(eventMinutes)].sort((a, b) => a - b);

    const myTeamName = fixture.isNationalMatch
      ? `${state.nat.name}${fixture.isAsianGames ? '亚运队' : fixture.isOlympic ? '国奥U23' : fixture.youthTier === 'u17' ? '国少U17' : fixture.youthTier === 'u20' ? '国青U20' : fixture.youthTier === 'u23' ? '国奥U23' : '国家队'}`
      : (fixture.tempClubName || state.club.name);
    const myTeamStr = fixture.isNationalMatch ? state.nat.strength : (fixture.tempClubStrength || state.club.strength);
    const last3 = (state.recentRatings || []).slice(-3);
    const avg3 = last3.length ? last3.reduce((a, b) => a + b, 0) / last3.length : 6.8;
    const hotStreak = state.hotStreak || 0;
    const formState = hotStreak >= 3 ? 'godlike' : (hotStreak >= 2 || avg3 >= 7.6) ? 'hot' : (last3.length >= 3 && avg3 < 6.4) ? 'cold' : 'normal';
    const formBanner = formState === 'godlike'
      ? '🌋 封神脚感！连场爆发，本场关键行动 +10%！'
      : formState === 'hot'
        ? '🔥 脚感发烫！状态火热，关键行动 +6%！'
        : formState === 'cold'
          ? '🧊 球荒高压！连续低迷（行动 -5%），快进一球破荒释放！'
          : '';
    return {
    fixture,
    playingPos,
    initialPlayingPos: playingPos,
    usedTacticalShift: false,
    usedManualShift: false,
    showShiftPicker: false,
    shiftHistory: [],
    gkEmergencyRush: false,
    tacticId,
    isDerby,
    isEraRivalDerby,
    isRivalMatch,
    allOutRival,
    formState,
    formBanner,
    noMercyMode: false,
    isGodMode: Boolean(state.godMode),
    usedNoMercyEvent: false,
    usedBrawlEvent: false,
    rivalHeat,
    trashTalked: Boolean(pressCtx?.trashTalked),
    comboPending: false,
    combosUsed: 0,
    startsOnBench,
    subbedOn: !startsOnBench,
    subbedOff: false,
    subbedOffReason: '',
    usedSubOffOffer: false,
    rotationReason: rotation?.reason || '',
    rotationDetail: rotation?.detail || '',
    gkEmergencyReason,
    minute: 0,
    myGoals: 0,
    oppGoals: 0,
    pGoals: 0,
    pAssists: 0,
    rating: 6.2,
    stamina: state.player.stamina,
    momentum: clamp(50 + (myTeamStr - fixture.oppStrength) * 1.6, 28, 72),
    yellow: 0,
    red: 0,
    injuryDays: 0,
    eventQueue: uniqMinutes,
    usedEventTypes: [],
    activeEvent: null,
    log: [
      ...(formBanner ? [{ min: 0, text: formBanner, type: formState === 'cold' ? 'bad' : 'gold' }] : []),
      {
        min: 0,
        text: isCallUp
          ? startsOnBench
            ? isGkPos
              ? `🌟 跨级临时抽调！门将不会常规轮换出场，本场你作为【${myTeamName}】替补二门待命，防范一门突发伤退/吃牌！`
              : `🌟 跨级临时抽调！你代表【${myTeamName}】先坐替补席，静待主帅召唤登场！`
            : `🌟 跨级临时抽调！【${myTeamName}】直接委以首发重任，证明自己的机会来了！`
          : startsOnBench
            ? rotation
              ? `${rotation.detail}`
              : isGkPos
                ? `开球！本场你担任二门在替补席待命——除非首发门将伤退或直红，否则门将极少常规替补登场。`
                : `开球！本场你先坐在替补席待命，紧盯场上局势随时准备替补登场！`
          : `主裁判吹响开场哨！${myTeamName} vs ${fixture.oppName}（${fixture.type}）正式打响！`,
        type: 'info',
      },
    ],
    highlights: [],
    lastBanner: null,
    finished: false,
    finalResult: null,
    finalSummary: null,
    isStarter,
    ovrAtMatch: calcOvr(state.player),
  };
}

// 推进比赛到下一个突发事件或终场哨
export function stepMatchToNextEvent(state, session) {
  if (session.finished || session.activeEvent || session.shootout) return session;
  session.lastBanner = null;

  const nextMin = session.eventQueue.shift();
  const targetMin = nextMin !== undefined ? nextMin : 93;

  // 在跳跃的分钟里模拟背景攻防与偶发进球
  const gap = targetMin - session.minute;
  const tactic = TACTICS.find((t) => t.id === session.tacticId) || TACTICS[1];
  const myTeamStr = session.fixture.isNationalMatch ? state.nat.strength : state.club.strength;
  const diff = (myTeamStr - session.fixture.oppStrength) + (tactic.atkBonus * 0.25);

  if (gap >= 10) {
    const oppChance = clamp(0.11 - diff * 0.005 - tactic.defBonus * 0.006, 0.04, 0.26);
    const allyChance = clamp(0.08 + diff * 0.006, 0.04, 0.2);

    if (Math.random() < oppChance) {
      session.oppGoals += 1;
      session.momentum = clamp(session.momentum - 10, 15, 85);
      applyRatingDelta(session, -0.1);
      session.log.unshift({
        min: session.minute + randInt(3, gap - 2),
        text: `⚽ 丢球！${session.fixture.oppShort}趁我方防线空虚推射破门（${session.myGoals}-${session.oppGoals}）。`,
        type: 'opp-goal',
      });
    } else if (Math.random() < allyChance && (!state.godMode || session.myGoals < (session.noMercyMode ? 14 : 9))) {
      session.myGoals += 1;
      session.momentum = clamp(session.momentum + 10, 15, 85);
      session.log.unshift({
        min: session.minute + randInt(3, gap - 2),
        text: `⚽ 队友破门！边中结合打穿防线，球队再下一城（${session.myGoals}-${session.oppGoals}）！`,
        type: 'goal',
      });
    } else {
      session.log.unshift({
        min: session.minute + Math.round(gap / 2),
        text: pick([
          '双方在中场展开激烈逼抢，攻防节奏飞快。',
          `我方控球压过半场，球迷助威声一浪高过一浪。`,
          `${session.fixture.oppShort}尝试远射偏出立柱，虚惊一场。`,
          '主帅站在场边不断挥手示意全队保持阵型。',
        ]),
        type: 'info',
      });
    }
  }

  session.minute = targetMin;
  session.stamina = clamp(session.stamina - Math.round(gap * 0.42), 20, 100);

  if (nextMin !== undefined && session.red === 0) {
    // 替补登场专属剧情！门将绝不走“常规58分钟替补奇兵换人”，而是真实的一门伤退/直红救急！
    if (session.startsOnBench && !session.subbedOn) {
      session.subbedOn = true;
      const isGkSub = getMatchPos(state, session) === 'GK';
      if (isGkSub) {
        const isRed = session.gkEmergencyReason === 'red_card';
        session.log.unshift({
          min: targetMin,
          text: isRed
            ? `🚨 场上突发大事！首发门将冲出禁区破坏单刀被直红罚下！主帅无奈牺牲一名外场球员，紧急派你戴手套顶上！`
            : `🚑 突发伤情！首发门将飞身扑救落地拉伤无法坚持，医疗组比出换人手势——你必须立刻临危受命！`,
          type: 'opp-goal',
        });
        session.activeEvent = {
          minute: targetMin,
          tag: isRed ? '🚨 一门直红 · 二门临危受命' : '🚑 一门伤退 · 紧急替补顶上',
          title: isRed
            ? '首发门将染红离场！主帅紧急牺牲前锋换上你！'
            : '主力门将扑救拉伤无法坚持，替补二门火线接管球门！',
          desc: isRed
            ? `常规赛门将几乎从不替补登场——但此刻一门吃到红牌少打一人，场上比分 ${session.myGoals}-${session.oppGoals}。主帅拍着你肩膀：“手套戴紧，上去守住球门！”`
            : `足球世界里门将极少常规换人——但一门痛苦倒地无法起身，场上比分 ${session.myGoals}-${session.oppGoals}。你抓起手套飞奔上场紧急救急！`,
          choices: [
            { id: 'sub_fire', label: '🧤 戴紧手套飞奔入场，大吼指挥防线稳军心！', sub: '临危受命气势拉满！评分起点 +0.25', stat: 'gkPositioning', chance: 96, kind: 'team', highlightText: '二门临危受命戴手套登场，一声怒吼稳住后防军心' },
            { id: 'sub_calm', label: '🧠 安抚受伤/沮丧的一门，冷静观察对手射手站位', sub: '稳健进入门线状态，决断加成', stat: 'decisions', chance: 96, kind: 'safe', highlightText: '临危不乱迅速进入守门比赛节奏' },
          ],
        };
      } else {
        session.activeEvent = {
          minute: targetMin,
          tag: '📣 替补登场 · 超级奇兵',
          title: `主帅回头大喊：“快脱外套，换你上去改变比赛！”`,
          desc: `你在替补席热身多时，场上比分 ${session.myGoals}-${session.oppGoals}。全场目光投向第四官员举起的换人牌——属于你的登场时刻来了！`,
          choices: [
            { id: 'sub_fire', label: '🔥 亢奋冲入球场，疯狂压迫抢节奏！', sub: '替补奇兵气势拉满！评分起点 +0.25', stat: 'acceleration', chance: 96, kind: 'team', highlightText: '替补登场瞬间点燃全队斗志' },
            { id: 'sub_calm', label: '🧠 冷静听完战术布置，寻找防线漏洞', sub: '稳健阅读比赛，决断加成', stat: 'decisions', chance: 96, kind: 'safe', highlightText: '牢记主帅布置冷静切入比赛' },
          ],
        };
      }
      return session;
    }
    // 🤫 隐藏彩蛋：大比分领先 ≥ 3 球时触发「战车不松油门」（门将不强行触发前锋射门彩蛋）
    const isGkSession = getMatchPos(state, session) === 'GK';
    if (!isGkSession && session.myGoals - session.oppGoals >= 3 && !session.usedNoMercyEvent && (isGermanNoMercyEligible(state) || session.allOutRival)) {
      session.usedNoMercyEvent = true;
      session.activeEvent = {
        minute: targetMin,
        tag: session.allOutRival && !isGermanNoMercyEligible(state) ? '🩸 仇敌惨案 · 绝不收手' : '🚜 隐藏彩蛋 · 战车不松油门',
        title: `主帅示意：“已经 ${session.myGoals}-${session.oppGoals} 了，控球给对面留点面子吧！”`,
        desc: isGermanNoMercyEligible(state)
          ? `你一脸认真地眨眨眼：“？合同写的是踢满 90 分钟啊，为什么要收手？7-1 / 8-2 才算真正尊重对手。”`
          : `对面是死敌，你满脑子只有“干碎他们”——给面子？根本不存在！`,
        choices: [
          {
            id: 'no_mercy_gas',
            label: isGermanNoMercyEligible(state) ? '🚜 严谨到底！不懂什么叫控分，踩死油门继续轰！' : '🩸 死干到底！把仇敌往惨案里按死！',
            sub: '解锁/激活【不松油门】：额外追加进攻回合 · 惨案封顶抬升至 8 球 · 制造血海深仇！',
            stat: 'finishing',
            chance: 100,
            kind: 'no_mercy',
            highlightText: isGermanNoMercyEligible(state)
              ? '一脸严肃表示“踢满90分钟是基本礼仪”，拒绝收手继续狂轰！'
              : '拒绝控球打卡，继续把死敌按在地上打惨案！',
          },
          {
            id: 'no_mercy_stop',
            label: '🤝 算了，听主帅的倒脚打卡下班',
            sub: '保住体能与人情世故，稳收 3 分',
            stat: 'composure',
            chance: 98,
            kind: 'safe',
            highlightText: '主动放慢节奏控球收官',
          },
        ],
      };
      return session;
    }

    // 🥊 德比战 / 宿命对决专属：30'~82' 之间触发一场大规模冲突群殴事件！
    if (session.isRivalMatch && !session.usedBrawlEvent && targetMin >= 30 && targetMin <= 82 && (targetMin >= 55 || Math.random() < 0.72)) {
      session.usedBrawlEvent = true;
      session.activeEvent = buildDerbyBrawlEvent(state, session, targetMin);
      return session;
    }

    // 🔄 临场战术变阵：按比分局势触发位置调整挑战（门将↔外场极罕见！）
    if (!session.usedTacticalShift && !session.inExtraTime && session.eventQueue.length >= 1) {
      const scoreDiffNow = session.myGoals - session.oppGoals;
      const hasOutfieldSec = Array.isArray(state.player.secondaryPositions) && state.player.secondaryPositions.some((c) => c && c !== 'GK');
      let shiftEv = null;
      if (isGkSession) {
        if (hasOutfieldSec && targetMin >= 68 && (scoreDiffNow <= -1 || scoreDiffNow >= 3) && Math.random() < 0.12) {
          shiftEv = buildTacticalShiftEvent(state, session, targetMin);
        } else if (targetMin >= 85 && scoreDiffNow === -1 && Math.random() < 0.015) {
          shiftEv = buildTacticalShiftEvent(state, session, targetMin);
        }
      } else if (targetMin >= 78 && scoreDiffNow >= 0 && Math.random() < 0.008) {
        shiftEv = buildTacticalShiftEvent(state, session, targetMin, { emergencyGkFromOutfield: true });
      } else if (targetMin >= 42 && targetMin <= 84 && Math.random() < 0.36) {
        shiftEv = buildTacticalShiftEvent(state, session, targetMin);
      }
      if (shiftEv) {
        session.usedTacticalShift = true;
        session.activeEvent = shiftEv;
        return session;
      }
    }

    // 🔄 比赛中被换下（大比分领先打卡轮休 / 体能透支 / 脚感冰凉状态不佳；门将与无敌模式不触发）
    if (!state.godMode && !isGkSession && !session.usedSubOffOffer && !session.subbedOff && !session.inExtraTime && targetMin >= 62 && targetMin <= 84 && session.eventQueue.length >= 1 && (!session.startsOnBench || targetMin >= 78)) {
      const leadNow = session.myGoals - session.oppGoals;
      const isBigLead = leadNow >= 3;
      const isLowStam = session.stamina <= 42;
      const isPoorForm = session.rating <= 6.1 && targetMin >= 65;
      const subChance = isBigLead ? 0.55 : isLowStam ? 0.5 : isPoorForm ? 0.38 : 0;
      if (subChance > 0 && Math.random() < subChance) {
        session.usedSubOffOffer = true;
        const subReason = isBigLead ? 'big_lead' : isLowStam ? 'fatigue' : 'poor_form';
        session.activeEvent = {
          minute: targetMin,
          tag: subReason === 'big_lead' ? '🔄 提前打卡 · 享受掌声' : subReason === 'fatigue' ? '🔄 体能警报 · 准备换人' : '🔄 战术换人 · 状态调整',
          title: subReason === 'big_lead'
            ? `场边举起换人牌！领先 ${session.myGoals}-${session.oppGoals}，主帅准备让你提前下班！`
            : subReason === 'fatigue'
              ? `你双手叉腰体能仅剩 ${session.stamina}，主帅示意换人保护身体！`
              : `今天脚感冰凉（评分 ${session.rating.toFixed(1)}），主帅准备换人调整进攻节奏！`,
          desc: '你可以服从安排提前被换下场休息（保留当前数据与评分，体能恢复），也可以咬牙向教练示意继续拼杀！',
          choices: [
            {
              id: 'tactical_sub_off',
              label: subReason === 'big_lead' ? '👏 击掌绕场致谢球迷，提前下场休息！' : '🔄 服从教练安排下场休息，信任队友！',
              sub: '被换下场（保留本场数据/评分 · 体能 +10 · 避免受伤）',
              stat: 'composure',
              chance: 100,
              kind: 'team',
              highlightText: subReason === 'big_lead'
                ? '大比分领先提前被换下，赢得全场起立鼓掌！'
                : '服从战术安排被换下场休整',
            },
            {
              id: 'stay_on_pitch',
              label: '🙋 摆手示意：“教练，我还能踢！”',
              sub: subReason === 'poor_form'
                ? '尝试留在场上找回脚感（若教练坚持仍会被换下 · 体能 -6）'
                : '争取打满全场刷数据（体能 -6）',
              stat: 'stamina',
              chance: subReason === 'poor_form' ? 52 : 78,
              kind: 'team',
              highlightText: '咬牙请缨拒绝提前轮休，拼劲拉满！',
            },
          ],
        };
        return session;
      }
    }

    // 如果是死敌战且对手刚好有宿命仇敌，有机会直接触发「仇敌正面对决」特殊剧情！（门将切换为门前十指关对决）
    const nem = state.rivals?.nemesis;
    if (session.isRivalMatch && nem && nem.clubName === session.fixture.oppName && !session.usedNemesisEvent && Math.random() < (session.allOutRival ? 0.92 : 0.65)) {
      session.usedNemesisEvent = true;
      if (isGkSession) {
        session.activeEvent = {
          minute: targetMin,
          tag: `🧤 宿命扑救对决 · 死敌 ${nem.name}`,
          title: `${nem.name}杀进禁区狞笑：“今天我要轰穿你的十指关！”`,
          desc: `仇敌前锋带着全场喧嚣直接对你起脚暴射！守住这道门，就是最狠的打脸！`,
          choices: attachSkills(state, session, ['defense'], [
            { id: 'nem_gk_save', label: '极限飞身扑出他的贴地爆射打脸！', sub: '依赖反应与扑救 · 打脸仇敌士气拉满！', stat: 'gkReflexes', chance: calcChance(state, session, 'gkReflexes', 4), kind: 'save', highlightText: `当众神扑化解宿命仇敌【${nem.name}】必进球！`, fameMult: 2.0 },
            { id: 'nem_gk_counter', label: '稳稳抱住球大脚反击助队友破门！', sub: '依赖手型与出击 · 反戈一击刷助攻！', stat: 'gkHandling', chance: calcChance(state, session, 'gkHandling', 2), kind: 'assist', highlightText: `没收仇敌【${nem.name}】射门后60米手抛反击助攻！`, fameMult: 1.8 },
          ]),
        };
      } else {
        const nemChoices = [
          { id: 'nem_destroy', label: '用极致爆发晃倒他直接打门！', sub: '打脸仇敌！成功则评分/士气/名气暴涨', stat: 'dribbling', chance: calcChance(state, session, 'dribbling', 2), kind: 'goal', highlightText: `当众晃倒宿命仇敌【${nem.name}】爆射破门打脸！`, fameMult: 2.0 },
          { id: 'nem_pass', label: '冷静戏耍吸引包夹后送出致命直塞', sub: '团队大师风范，高成功率助攻', stat: 'vision', chance: calcChance(state, session, 'vision', 8), kind: 'assist', highlightText: `戏耍仇敌【${nem.name}】策划绝妙助攻！`, fameMult: 1.5 },
        ];
        if (session.allOutRival) {
          nemChoices.unshift({
            id: 'nem_all_out',
            label: '🩸 死干！别想战术了，红眼正面碾碎他！',
            sub: state.godMode ? '炸鱼+死干双特权：必进羞辱球且零吃牌！' : '不计后果硬刚：成则双倍打脸破门，败则怒吃黄牌引发冲突！',
            isSkill: true,
            skillName: '红眼死干',
            stat: 'strength',
            chance: state.godMode ? 100 : clamp(calcChance(state, session, 'strength', 14), 52, 92),
            kind: 'all_out',
            highlightText: `红眼死干正面碾翻宿命仇敌【${nem.name}】强行轰门得手！`,
            fameMult: 2.4,
          });
        }
        session.activeEvent = {
          minute: targetMin,
          tag: `${session.allOutRival ? '🩸 死干宿命对决' : '🔥 宿命对决'} · 死敌 ${nem.name}`,
          title: `${nem.name}贴身嘲讽：“刚放完狠话腿软了？”`,
          desc: session.allOutRival
            ? `脑子已清空，眼里只有仇敌！${nem.name}刚开口挑衅，全场数万观众屏息等待你们正面撞在一起！`
            : `你的赛前发言彻底点燃了对方！${nem.name}恶狠狠地卡住你身位，全场数万目光聚焦在你们两人身上！`,
          choices: attachSkills(state, session, ['dribble', 'onevone', 'shot', 'clutch'], nemChoices),
        };
      }
    } else {
      session.activeEvent = buildSuddenEvent(state, session, targetMin);
      if (!isGkSession && session.activeEvent && /(点球|任意球|单刀|绝佳射门|禁区)/.test(`${session.activeEvent.tag || ''}${session.activeEvent.title || ''}`)) {
        session.activeEvent.goalGrid = buildGoalGridOptions(state, session, session.activeEvent);
      }
    }
  } else {
    finishMatch(session, state);
  }
  return session;
}

// ==================== 九宫格射门选角小游戏（点球 / 任意球 / 单刀） ====================
const GOAL_GRID_ZONES = [
  { id: 'tl', label: '左上死角', icon: '↖', side: 'left', diff: 6, style: '死角搓射' },
  { id: 'tm', label: '勺子挑射', icon: '↑', side: 'mid', diff: 12, style: '勺子吊射' },
  { id: 'tr', label: '右上死角', icon: '↗', side: 'right', diff: 6, style: '死角爆杆' },
  { id: 'ml', label: '左路推射', icon: '←', side: 'left', diff: 0, style: '稳健推射' },
  { id: 'mm', label: '爆射中路', icon: '●', side: 'mid', diff: 4, style: '暴力重炮' },
  { id: 'mr', label: '右路推射', icon: '→', side: 'right', diff: 0, style: '稳健推射' },
  { id: 'bl', label: '左下贴地', icon: '↙', side: 'left', diff: -3, style: '贴地低射' },
  { id: 'bm', label: '穿裆巧射', icon: '↓', side: 'mid', diff: 10, style: '穿裆灵巧' },
  { id: 'br', label: '右下贴地', icon: '↘', side: 'right', diff: -3, style: '贴地斩' },
];

function buildGoalGridOptions(state, session, ev) {
  const s = state.player.stats || {};
  const isFk = String(ev.title || ev.tag || '').includes('任意球');
  const core = isFk
    ? ((s.freeKick || 60) * 0.55 + (s.shotPower || 60) * 0.25 + (s.composure || 60) * 0.2)
    : ((s.finishing || 60) * 0.45 + (s.composure || 60) * 0.35 + (s.shotPower || 60) * 0.2);
  const hotBonus = session.pGoals >= 2 ? 9 : session.pGoals === 1 ? 5 : 0;
  return GOAL_GRID_ZONES.map((z) => ({
    ...z,
    chance: state.godMode
      ? 96
      : clamp(Math.round(52 + (core - 58) * 0.72 - z.diff + hotBonus), 34, 93),
  }));
}

export function resolveGoalGridShot(state, session, zoneId) {
  const ev = session.activeEvent;
  if (!ev || !ev.goalGrid) return null;
  const zone = ev.goalGrid.find((z) => z.id === zoneId);
  if (!zone) return null;
  const keeperDive = pick(['left', 'mid', 'right']);
  const guessedRight = keeperDive === zone.side;
  const realChance = state.godMode ? 100 : clamp(zone.chance + (guessedRight ? -10 : 12), 24, 95);
  const goalCap = session.noMercyMode ? 15 : 10;
  const capped = state.godMode && session.myGoals >= goalCap;
  const scored = !capped && randInt(1, 100) <= realChance;
  const diveCn = { left: '左侧', mid: '中路', right: '右侧' }[keeperDive];
  let banner;
  if (scored) {
    session.myGoals += 1;
    session.pGoals += 1;
    const swagBonus = (zone.id === 'tm' || zone.id === 'bm') ? 0.35 : (zone.id === 'tl' || zone.id === 'tr') ? 0.2 : 0;
    applyRatingDelta(session, 0.85 + swagBonus);
    session.momentum = clamp(session.momentum + 16, 15, 85);
    session.log.unshift({
      min: ev.minute,
      text: `🎯 【九宫格破门！】你瞄准「${zone.label}」轰出${zone.style}！门将扑向${diveCn}，皮球应声入网（${session.myGoals}-${session.oppGoals}）！`,
      type: 'goal',
    });
    session.highlights.unshift(`${ev.minute}' 九宫格「${zone.label}」${zone.style}破门`);
    banner = { kind: 'goal', text: `🎯 命中${zone.label}！${zone.style}破门！` };
  } else if (capped) {
    applyRatingDelta(session, 0.15);
    session.log.unshift({ min: ev.minute, text: `💥 击中${zone.label}门框弹出！本场炸鱼已达封顶（${goalCap}球）。`, type: 'info' });
    banner = { kind: 'save', text: '💥 横梁震颤！给门将留点尊严' };
  } else {
    applyRatingDelta(session, -0.18);
    const missText = guessedRight ? `被门将提前预判扑向${diveCn}神勇化解！` : `用力过猛擦着${zone.label}横梁飞出！`;
    session.log.unshift({ min: ev.minute, text: `❌ 九宫格瞄准「${zone.label}」——${missText}`, type: 'info' });
    banner = { kind: 'miss', text: guessedRight ? '🧤 被门将猜中方向扑出！' : '差之毫厘擦框而出！' };
  }
  session.lastBanner = banner;
  session.activeEvent = null;
  if (session.eventQueue.length === 0) finishMatch(session, state);
  return { scored, keeperDive, zoneLabel: zone.label, banner };
}

export function resolveShootoutRound(state, session, zoneId) {
  const so = session.shootout;
  if (!so || so.finished) return null;
  const zone = GOAL_GRID_ZONES.find((z) => z.id === zoneId) || GOAL_GRID_ZONES[0];
  let myScored = false;
  let oppScored = false;
  let isGkSaved = false;

  if (so.isGkMode) {
    // 门将真实扑点模式：我方队友罚点按球队实力自动结算，玩家亲自预判飞身扑救对手每一脚！
    const st = state.player.stats || {};
    const myTeamStr = session.fixture.isNationalMatch ? state.nat.strength : state.club.strength;
    const myTeamPenChance = state.godMode ? 100 : clamp(Math.round(76 + (myTeamStr - session.fixture.oppStrength) * 0.45), 62, 88);
    myScored = randInt(1, 100) <= myTeamPenChance;
    so.myHistory.push(myScored);
    if (myScored) so.myScore += 1;

    const oppShotZone = pick(GOAL_GRID_ZONES);
    const sameSide = oppShotZone.side === zone.side;
    const exactZone = oppShotZone.id === zone.id;
    const gkCore = (st.gkReflexes || 60) * 0.4 + (st.gkDiving || 60) * 0.35 + (st.gkPositioning || 60) * 0.25;
    const saveChance = state.godMode
      ? 100
      : clamp(Math.round(14 + (gkCore - 60) * 0.48 + (exactZone ? 46 : sameSide ? 28 : -8)), 6, 86);
    isGkSaved = randInt(1, 100) <= saveChance;
    oppScored = !isGkSaved;
    so.oppHistory.push(oppScored);
    if (oppScored) so.oppScore += 1;
    if (isGkSaved) applyRatingDelta(session, 0.45);

    const sideCn = { left: '左侧', mid: '中路', right: '右侧' }[oppShotZone.side];
    session.log.unshift({
      min: 120,
      text: `🧤 第 ${so.round} 轮扑点：队友 ${myScored ? '✅罚进' : '❌射失'} ｜ 你扑向【${zone.label}】，对手踢向${sideCn}${isGkSaved ? '——🔥神级扑出！' : '——❌差之毫厘被罚进'}（点球 ${so.myScore}-${so.oppScore}）`,
      type: isGkSaved ? 'goal' : 'info',
    });
  } else {
    const comp = state.player.stats?.composure || 65;
    const fin = state.player.stats?.finishing || 65;
    const keeperDive = pick(['left', 'mid', 'right']);
    const guessed = keeperDive === zone.side;
    const myChance = state.godMode ? 100 : clamp(Math.round(74 + (fin * 0.4 + comp * 0.6 - 65) * 0.45 - zone.diff * 0.7 + (guessed ? -16 : 12)), 38, 96);
    myScored = randInt(1, 100) <= myChance;
    so.myHistory.push(myScored);
    if (myScored) so.myScore += 1;

    oppScored = state.godMode ? (Math.random() < 0.15) : (Math.random() < 0.72);
    so.oppHistory.push(oppScored);
    if (oppScored) so.oppScore += 1;

    session.log.unshift({
      min: 120,
      text: `🥅 第 ${so.round} 轮点球：你射向【${zone.label}】${myScored ? '✅罚进!' : '❌被扑!'} ｜ 对手 ${oppScored ? '✅罚进' : '🧤射失'}（点球 ${so.myScore}-${so.oppScore}）`,
      type: myScored ? 'goal' : 'info',
    });
  }

  const rem = Math.max(0, so.maxRounds - so.round);
  const clinched = so.round <= so.maxRounds
    ? (so.myScore - so.oppScore > rem || so.oppScore - so.myScore > rem)
    : (so.myScore !== so.oppScore);
  const done5Draw = so.round >= so.maxRounds && so.myScore !== so.oppScore;

  if (clinched || done5Draw) {
    so.finished = true;
    session.shootoutDone = true;
    const won = so.myScore > so.oppScore;
    session.soWon = won;
    if (won) session.myGoals += 1;
    else session.oppGoals += 1;
    applyRatingDelta(session, won ? 0.65 : -0.15);
    session.log.unshift({
      min: 120,
      text: won ? `🏆 点球大战 ${so.myScore}-${so.oppScore} 惊险绝杀晋级/夺冠！！` : `💔 点球大战 ${so.myScore}-${so.oppScore} 遗憾惜败…`,
      type: won ? 'goal' : 'opp-goal',
    });
    session.lastBanner = { kind: won ? 'goal' : 'miss', text: won ? `🏆 点球 ${so.myScore}-${so.oppScore} 封神胜利！` : `💔 点球 ${so.myScore}-${so.oppScore} 惜败` };
    session.shootout = null;
    finishMatch(session, state);
    return { finished: true, won, myScored, oppScored, isGkMode: Boolean(so.isGkMode), isGkSaved, soScore: `${so.myScore}-${so.oppScore}` };
  }
  so.round += 1;
  session.lastBanner = so.isGkMode
    ? { kind: isGkSaved ? 'goal' : 'miss', text: `${isGkSaved ? '🧤 神扑救主！' : '遗憾被罚进'} · 点球 ${so.myScore}-${so.oppScore} · 第 ${so.round} 轮` }
    : { kind: myScored ? 'goal' : 'miss', text: `点球 ${so.myScore}-${so.oppScore} · 第 ${so.round} 轮准备` };
  return { finished: false, myScored, oppScored, isGkMode: Boolean(so.isGkMode), isGkSaved, soScore: `${so.myScore}-${so.oppScore}` };
}

// ==================== 结算玩家在突发事件里的选择 ====================
export function resolveMatchChoice(state, session, choiceId) {
  const ev = session.activeEvent;
  if (!ev) return null;
  const choice = ev.choices.find((c) => c.id === choiceId);
  if (!choice) return null;

  const roll = randInt(1, 100);
  const success = roll <= choice.chance;
  let banner = null;

  if (choice.kind === 'goal') {
    const goalCap = session.noMercyMode ? 15 : 10;
    const capped = state.godMode && session.myGoals >= goalCap;
    if (success && !capped) {
      session.myGoals += 1;
      session.pGoals += 1;
      applyRatingDelta(session, choice.isSkill ? 1.0 : 0.8);
      session.momentum = clamp(session.momentum + 14, 15, 85);
      const streakTxt = session.pGoals >= 3 ? '👑 帽子戏法！！' : session.pGoals === 2 ? '🔥 梅开二度！' : '';
      session.log.unshift({ min: ev.minute, text: `⚽ ${streakTxt}进球啦！！${choice.highlightText}（${session.myGoals}-${session.oppGoals}）`, type: 'goal' });
      session.highlights.unshift(`${ev.minute}' ${choice.highlightText}`);
      banner = { kind: 'goal', text: session.pGoals >= 3 ? '👑 HAT-TRICK! 帽子戏法封神！' : session.pGoals === 2 ? '🔥 梅开二度！手感彻底烫手！' : choice.isSkill ? `⚽ ${choice.skillName}破门！` : '⚽ GOAL！球进了！' };
      // 关键进球 12% 概率触发 VAR 划线 3 秒悬念回放（非无敌模式）
      if (!state.godMode && !session.varChecked && Math.random() < 0.12) {
        session.varChecked = true;
        session.pendingVar = {
          minute: ev.minute,
          title: '📺 VAR 紧急介入！主裁手按耳麦暂停庆祝！',
          desc: '视频助理裁判正在用 3D 越位线反复核查刚才这粒进球（毫米级越位 / 犯规嫌疑）……全场鸦雀无声！',
          phase: 'review',
          valid: Math.random() < 0.62,
        };
        session.log.unshift({ min: ev.minute, text: '📺 VAR 介入核查这粒进球是否存在毫米级越位，等待主裁裁决……', type: 'info' });
        banner = { kind: 'save', text: '📺 VAR 划线回放中！屏住呼吸！' };
      } else if (!session.celebrationDone && (session.pGoals === 2 || session.pGoals === 3 || ev.minute >= 83)) {
        session.celebrationDone = true;
        session.pendingCelebration = {
          minute: ev.minute,
          title: session.pGoals >= 3 ? '👑 帽子戏法之夜！你怎么庆祝？' : ev.minute >= 83 ? '🚨 读秒狂飙破门！选一个封神庆祝！' : '🔥 梅开二度！全场镜头怼在你脸上！',
          choices: [
            { id: 'knee_slide', label: '🔥 角旗区长距离滑跪怒吼！', sub: '粉丝 +12,000 · 士气 +5' },
            { id: 'shush', label: '🤫 冲客队看台比“闭嘴”手势！', sub: '声望暴涨 · 粉丝 +18,000 · 拉满宿敌仇恨！' },
            { id: 'shirt_off', label: '💪 脱衣狂奔庆祝（吃黄牌但出圈！）', sub: '粉丝 +28,000 · 吃1黄牌（无敌模式免疫）' },
            { id: 'hug_buddy', label: '🤝 冲向死党/替补席撞胸狂欢！', sub: '全队关系 +5 · 士气 +7' },
          ],
        };
      }
    } else if (capped) {
      applyRatingDelta(session, 0.15);
      session.log.unshift({ min: ev.minute, text: `门柱惨叫一声！这球已达本场炸鱼封顶（${goalCap}球），给对面门将留点尊严哈哈！`, type: 'info' });
      banner = { kind: 'save', text: '💥 震碎横梁！给对面门将留点面子' };
    } else {
      applyRatingDelta(session, -0.1);
      session.log.unshift({ min: ev.minute, text: `可惜！${choice.label}被门将指尖扑出/擦柱偏出！`, type: 'info' });
      banner = { kind: 'miss', text: '差之毫厘！被门将化解' };
    }
  } else if (choice.kind === 'all_out') {
    const goalCap = session.noMercyMode ? 15 : 10;
    const capped = state.godMode && session.myGoals >= goalCap;
    if (success && !capped) {
      session.myGoals += 1;
      session.pGoals += 1;
      applyRatingDelta(session, 1.2);
      session.momentum = clamp(session.momentum + 18, 15, 85);
      state.player.fame += 8;
      state.player.followers += 15000;
      session.log.unshift({ min: ev.minute, text: `🩸 死干成功！！${choice.highlightText}（${session.myGoals}-${session.oppGoals}）全场沸腾！`, type: 'goal' });
      session.highlights.unshift(`${ev.minute}' 🩸 ${choice.highlightText}`);
      banner = { kind: 'goal', text: '🩸 死干碾压！正面干碎宿命仇敌！' };
    } else if (capped) {
      applyRatingDelta(session, 0.4);
      session.log.unshift({ min: ev.minute, text: `🩸 你一脚爆射震碎横梁，仇敌吓得当场蹲地抱头！（已达封顶 ${goalCap} 球）`, type: 'goal' });
      banner = { kind: 'goal', text: '🩸 仇敌吓傻！横梁哀鸣！' };
    } else {
      session.yellow += 1;
      if (session.yellow >= 2) session.red = 1;
      state.player.fame += 5;
      state.player.followers += 8000;
      applyRatingDelta(session, -0.35);
      session.log.unshift({ min: ev.minute, text: `🩸 死干太猛把仇敌连人带球铲翻！裁判出示${session.red ? '红牌罚下' : '黄牌警告'}，但主场球迷疯狂欢呼！`, type: 'opp-goal' });
      banner = { kind: 'miss', text: session.red ? '🟥 血战红牌！死干到底不后悔！' : '🟨 怒吃黄牌！但气势彻底压垮仇敌！' };
    }
  } else if (choice.kind === 'no_mercy') {
    session.noMercyMode = true;
    state.noMercyUnlocked = true;
    state.personality.discipline = clamp((state.personality.discipline || 50) + 2, 10, 100);
    state.player.fame += 10;
    state.player.followers += 12000;
    session.momentum = clamp(session.momentum + 20, 15, 85);
    applyRatingDelta(session, 0.5);
    // 无论当前处于第几分钟（包括 84' / 补时），点了「不收手」必定追加 2 波压哨猛攻回合！
    const extra1 = Math.min(93, Math.max(ev.minute + 2, 86));
    const extra2 = Math.min(95, extra1 + 2);
    if (!session.eventQueue.some((m) => m > ev.minute)) {
      session.eventQueue.push(extra1, extra2);
    } else if (session.eventQueue.length < 2) {
      session.eventQueue.push(Math.min(95, Math.max(...session.eventQueue) + 2));
    }
    session.eventQueue = [...new Set(session.eventQueue)].sort((a, b) => a - b);
    session.log.unshift({ min: ev.minute, text: `🚜 【战车不松油门】${choice.highlightText} 额外追加猛攻回合，继续往惨案里轰！`, type: 'goal' });
    session.highlights.unshift(`${ev.minute}' 🚜 ${choice.highlightText}`);
    banner = { kind: 'goal', text: '🚜 不松油门已激活！追加猛攻回合！' };
  } else if (choice.kind === 'derby_brawl_allout') {
    if (canFormRivalry(state, session.fixture)) {
      if (!state.rivals) state.rivals = { clubs: {}, nemesis: null };
      if (!state.rivals.clubs[session.fixture.oppName]) {
        state.rivals.clubs[session.fixture.oppName] = { heat: 50, wins: 0, draws: 0, losses: 0, trashCount: 0 };
      }
      state.rivals.clubs[session.fixture.oppName].heat = clamp(state.rivals.clubs[session.fixture.oppName].heat + 20, 0, 100);
    }
    state.player.fame += 10;
    state.player.followers += 16000;
    // 冲上去护队友 → 仅俱乐部赛提升本队队友全员好感度（国家队不误加俱乐部队友！）
    if (!session.fixture?.isNationalMatch) {
      (state.club?.squad || []).forEach((tm) => {
        if (!tm.isMe) tm.affinity = clamp((tm.affinity || 60) + 8, 0, 100);
      });
    }
    if (success) {
      session.yellow += 1;
      if (session.yellow >= 2) session.red = 1;
      session.momentum = clamp(session.momentum + 22, 15, 85);
      applyRatingDelta(session, 0.45);
      session.log.unshift({ min: ev.minute, text: `👊 德比全武行！你铁血护队友吓退${session.fixture.oppShort}众将，全队士气燃爆（吃到${session.red ? '第二黄被罚下' : '黄牌警告'}）！`, type: 'goal' });
      session.highlights.unshift(`${ev.minute}' 👊 德比大规模冲突挺身护队友，震慑对手全场！`);
      banner = { kind: 'goal', text: session.red ? '🟥 铁血护队友！虽被罚下但燃爆主场！' : '👊 气势碾压！全队默契拉满！' };
    } else {
      session.yellow += 1;
      session.red = 1;
      applyRatingDelta(session, -0.7);
      session.momentum = clamp(session.momentum - 6, 15, 85);
      session.log.unshift({ min: ev.minute, text: `🟥 德比打架失控！主裁连掏红牌把你和对方队长双双罚下！全场球迷起立高呼你的名字！`, type: 'opp-goal' });
      session.highlights.unshift(`${ev.minute}' 🟥 德比全武行与对方队长同吃红牌离场！`);
      banner = { kind: 'miss', text: '🟥 双双红牌罚下！赛后必上热搜头条！' };
    }
  } else if (choice.kind === 'derby_brawl_sneaky') {
    if (success) {
      session.momentum = clamp(session.momentum + 20, 15, 85);
      applyRatingDelta(session, 0.55);
      state.player.fame += 6;
      session.log.unshift({ min: ev.minute, text: `😈 暗黑艺术大成功！${session.fixture.oppShort}核心被你激怒挥拳，直接被主裁红牌罚下！我方多打一人！`, type: 'goal' });
      session.highlights.unshift(`${ev.minute}' 😈 拱火诱敌红牌！${session.fixture.oppShort}少打一人！`);
      banner = { kind: 'goal', text: '😈 暗黑艺术！对面核心红牌离场！' };
    } else {
      session.yellow += 1;
      if (session.yellow >= 2) session.red = 1;
      applyRatingDelta(session, -0.3);
      session.log.unshift({ min: ev.minute, text: `被边裁抓住小动作，裁判各打五十大板出示黄牌！`, type: 'opp-goal' });
      banner = { kind: 'miss', text: '🟨 暗算被看穿，各领一黄！' };
    }
  } else if (choice.kind === 'god_brawl') {
    applyRatingDelta(session, 0.6);
    session.momentum = clamp(session.momentum + 18, 15, 85);
    state.player.fame += 6;
    state.player.followers += 10000;
    const funnyLines = [
      `🤣 ${choice.highlightText} 裁判落地后居然比了个大拇指：“这动作太帅，不掏牌！”`,
      `🤣 VAR 看了 12 遍回放，最终宣布：“球星合法防卫，对方球员和裁判涉嫌演戏！”`,
    ];
    session.log.unshift({ min: ev.minute, text: pick(funnyLines), type: 'goal' });
    session.highlights.unshift(`${ev.minute}' 🤣 ${choice.highlightText}`);
    banner = { kind: 'goal', text: '🤣 无敌特权 · 全场笑疯零吃牌！' };
  } else if (choice.kind === 'assist') {
    const goalCap = session.noMercyMode ? 15 : 10;
    const capped = state.godMode && session.myGoals >= goalCap;
    if (success && !capped) {
      session.myGoals += 1;
      session.pAssists += 1;
      applyRatingDelta(session, choice.isSkill ? 0.9 : 0.7);
      session.momentum = clamp(session.momentum + 12, 15, 85);
      session.log.unshift({ min: ev.minute, text: `🎯 助攻破门！${choice.highlightText}（${session.myGoals}-${session.oppGoals}）`, type: 'goal' });
      session.highlights.unshift(`${ev.minute}' ${choice.highlightText}`);
      banner = { kind: 'goal', text: '🎯 致命助攻！队友推射破门！' };
    } else if (capped) {
      applyRatingDelta(session, 0.15);
      session.log.unshift({ min: ev.minute, text: `妙传撕开空门，队友却把球轻轻推给对面门将留点尊严！（已达封顶 ${goalCap} 球）`, type: 'info' });
      banner = { kind: 'save', text: '🤝 给对面留点面子！已达封顶' };
    } else {
      applyRatingDelta(session, -0.05);
      session.log.unshift({ min: ev.minute, text: `传球思路极佳，可惜被对手中卫伸脚勉强解围。`, type: 'info' });
      banner = { kind: 'miss', text: '传球被对手提前拦截' };
    }
  } else if (choice.kind === 'save') {
    if (success) {
      applyRatingDelta(session, choice.isSkill ? 0.95 : 0.65);
      session.momentum = clamp(session.momentum + 10, 15, 85);
      session.log.unshift({ min: ev.minute, text: `🧤 神级救险！${choice.highlightText}！`, type: 'info' });
      session.highlights.unshift(`${ev.minute}' ${choice.highlightText}`);
      banner = { kind: 'save', text: '🛡️ 绝境化解！力保球门不失！' };
    } else {
      session.oppGoals += 1;
      applyRatingDelta(session, -0.45);
      session.momentum = clamp(session.momentum - 12, 15, 85);
      session.log.unshift({ min: ev.minute, text: `⚽ 遗憾失球！没能拦住${session.fixture.oppShort}的致命一击（${session.myGoals}-${session.oppGoals}）。`, type: 'opp-goal' });
      banner = { kind: 'miss', text: '防线失守！被对手破门' };
    }
  } else if (choice.kind === 'risk_card') {
    if (success) {
      applyRatingDelta(session, 0.3);
      session.log.unshift({ min: ev.minute, text: `你气势上压倒了对手，裁判各打五十大板口头警告！`, type: 'info' });
      banner = { kind: 'save', text: '硬刚成功，气势拉满！' };
    } else {
      session.yellow += 1;
      if (session.yellow >= 2) session.red = 1;
      applyRatingDelta(session, -0.65);
      session.log.unshift({ min: ev.minute, text: `🟨 主裁亮出${session.red ? '红牌将你罚下！' : '黄牌警告！'}球迷一片嘘声。`, type: 'opp-goal' });
      banner = { kind: 'miss', text: session.red ? '🟥 红牌离场！' : '🟨 吃到黄牌！' };
    }
  } else if (choice.kind === 'tactical_shift') {
    const fromPos = getMatchPos(state, session);
    const toPos = choice.targetPos;
    const fromName = POSITIONS[fromPos]?.name || fromPos;
    const toName = POSITIONS[toPos]?.name || toPos;
    if (choice.isCounterProposal && !success) {
      if (state?.relations) state.relations.boss = clamp((state.relations.boss || 58) - 1, 0, 100);
      session.log.unshift({ min: ev.minute, text: `✋ 主帅没有采纳你改踢【${toName}】的建议：“先照既定战术留在【${fromName}】踢！”`, type: 'info' });
      banner = { kind: 'miss', text: `主帅驳回建言，继续留在【${fromName}】` };
    } else {
      session.playingPos = toPos;
      if (fromPos === 'GK' && choice.isEmergency) session.gkEmergencyRush = true;
      if (!Array.isArray(session.shiftHistory)) session.shiftHistory = [];
      session.shiftHistory.push({
        minute: ev.minute,
        from: fromPos,
        to: toPos,
        reason: choice.shiftReason || '',
        emergency: Boolean(choice.isEmergency),
        source: choice.isCounterProposal ? 'counter' : 'coach',
      });
      if (state?.relations) state.relations.boss = clamp((state.relations.boss || 58) + (choice.isCounterProposal ? 3 : 2), 0, 100);
      if (choice.isEmergency) {
        state.player.fame += 12;
        state.player.followers += 22000;
      }
      if (success) {
        applyRatingDelta(session, choice.isEmergency ? 0.55 : 0.35);
        session.momentum = clamp(session.momentum + 12, 15, 85);
        session.log.unshift({ min: ev.minute, text: `🔄 【变阵奇效！】${choice.highlightText}，你迅速进入角色带动全队攻防！`, type: 'gold' });
        session.highlights.unshift(`${ev.minute}' 🔄 ${choice.highlightText}`);
        banner = { kind: 'goal', text: `🔄 临场变阵成功：${fromName} → ${toName}！后续切换新位置剧情` };
      } else {
        applyRatingDelta(session, 0.05);
        session.momentum = clamp(session.momentum + 4, 15, 85);
        session.log.unshift({ min: ev.minute, text: `🔄 临场客串【${toName}】略显生疏，但你咬牙跑位完成战术任务（${fromName} → ${toName}）。`, type: 'info' });
        session.highlights.unshift(`${ev.minute}' 临场咬牙客串【${toName}】`);
        banner = { kind: 'save', text: `🔄 已改踢【${toName}】，慢慢寻找新位置节奏！` };
      }
      // 保证换位后至少还有 1 波回合体验新位置专属剧情！
      if (ev.minute <= 86 && !session.eventQueue.some((m) => m > ev.minute)) {
        session.eventQueue.push(Math.min(92, ev.minute + 5));
      }
    }
  } else if (choice.kind === 'tactical_keep') {
    const curName = POSITIONS[getMatchPos(state, session)]?.name || getMatchPos(state, session);
    if (session.pGoals > 0) {
      applyRatingDelta(session, 0.15);
      session.log.unshift({ min: ev.minute, text: `✋ 你用本场进球说话，主帅点头认可你坚守【${curName}】继续威胁对手！`, type: 'info' });
      banner = { kind: 'save', text: `坚守【${curName}】获主帅认可` };
    } else {
      if (state?.relations) state.relations.boss = clamp((state.relations.boss || 58) - 1, 0, 100);
      session.log.unshift({ min: ev.minute, text: `✋ ${choice.highlightText}，主帅皱眉望了一眼替补席。`, type: 'info' });
      banner = { kind: 'save', text: `坚持踢【${curName}】本位` };
    }
  } else {
    // team / safe（若玩家主动选择「收手倒脚打卡下班」或「被换下场」，清空后续突发事件直接收官！）
    if (choice.id === 'tactical_sub_off') {
      session.subbedOff = true;
      session.subbedOffReason = 'tactical';
      session.eventQueue = [];
      session.stamina = clamp(session.stamina + 10, 20, 100);
      session.log.unshift({ min: ev.minute, text: `🔄 ${ev.minute}' 第四官员举起换人牌，你与替补队友击掌离场休息（体能 +10）。`, type: 'info' });
      banner = { kind: 'save', text: `🔄 ${ev.minute}' 被换下场休息！队友替你收官` };
    } else if (choice.id === 'stay_on_pitch') {
      if (success) {
        session.stamina = clamp(session.stamina - 6, 20, 100);
        applyRatingDelta(session, 0.15);
        session.log.unshift({ min: ev.minute, text: `🙋 主帅见你眼神坚定便挥手放行：“好，继续留在场上！”（体能 -6）`, type: 'info' });
        banner = { kind: 'save', text: '🔥 请缨成功！继续留在场上拼杀' };
      } else {
        session.subbedOff = true;
        session.subbedOffReason = 'tactical';
        session.eventQueue = [];
        session.log.unshift({ min: ev.minute, text: `🔄 主帅摇摇头坚持换人！${ev.minute}' 你被换下场，只能在替补席目送队友踢完余下时间。`, type: 'info' });
        banner = { kind: 'save', text: `🔄 主帅坚持换人！${ev.minute}' 被换下场` };
      }
    } else if (choice.id === 'no_mercy_stop') {
      session.eventQueue = [];
      applyRatingDelta(session, 0.2);
      session.log.unshift({ min: ev.minute, text: `🤝 听从主帅指示控球倒脚稳稳消耗时间，比赛再无波澜打卡下班！`, type: 'info' });
      banner = { kind: 'save', text: '🤝 控球收官！稳收三分准备终场哨' };
    } else {
      applyRatingDelta(session, success ? 0.35 : 0.05);
      session.momentum = clamp(session.momentum + (success ? 5 : 0), 15, 85);
      session.log.unshift({ min: ev.minute, text: `✓ ${choice.highlightText || '稳健处理球权，保持场上节奏。'}`, type: 'info' });
      banner = { kind: 'save', text: '稳健处理！节奏掌握在手' };
    }
  }

  // 小概率在激烈对抗/扑救中出现伤情（炸鱼无敌模式全免疫！较重伤情直接触发担架伤退下场！）
  const injuryTraitMult = state.player.injuryMult || 1;
  if (!state.godMode && !session.subbedOff && choice.id !== 'tactical_sub_off' && Math.random() < (session.tacticId === 'protect' ? 0.008 : 0.025) * injuryTraitMult * (1 - (state.trainers.physio || 0) * 0.14)) {
    session.injuryDays = randInt(5, 16);
    const isGkInj = getMatchPos(state, session) === 'GK';
    if (session.injuryDays >= 7) {
      session.subbedOff = true;
      session.subbedOffReason = 'injury';
      session.eventQueue = [];
      session.log.unshift({
        min: ev.minute,
        text: isGkInj
          ? `🚑 扑救落地重重撞在门柱上无法坚持！替补二门紧急戴手套换下你伤退离场（预计休养 ${session.injuryDays} 天）。`
          : `🚑 对抗中倒地痛苦捂腿无法坚持！医疗组抬出担架护送你伤退下场（预计休养 ${session.injuryDays} 天）。`,
        type: 'opp-goal',
      });
      banner = { kind: 'miss', text: `🚑 伤退离场！预计休养 ${session.injuryDays} 天` };
    } else {
      const injText = isGkInj
        ? `🩹 扑救落地手指/肩膀轻微挫伤，咬牙坚持踢完，赛后需休养 ${session.injuryDays} 天。`
        : `🩹 对抗中脚踝轻微扭伤，缠上绷带坚持踢完，赛后需休养 ${session.injuryDays} 天。`;
      session.log.unshift({ min: ev.minute, text: injText, type: 'opp-goal' });
    }
  }

  // 炸鱼模式免疫一切红黄牌与伤病，并保留至少一次爆笑冲突事件
  if (state.godMode) {
    session.injuryDays = 0;
    session.yellow = 0;
    session.red = 0;
  }

  // ⚡ 技能连招窗口：按本场实际出战位置 playingPos 与触发技能类型严格分流
  const isGkPos = getMatchPos(state, session) === 'GK';
  const comboLimit = state.godMode ? 3 : 2;
  const comboChance = state.godMode ? 0.72 : session.isRivalMatch ? 0.55 : 0.45;
  const goalCapNow = session.noMercyMode ? 15 : 10;
  const canComboGoal = !state.godMode || session.myGoals < goalCapNow;
  const canTriggerCombo = choice.isSkill && success && !choice.isCombo && session.red === 0 && !session.subbedOff
    && (session.combosUsed || 0) < comboLimit && Math.random() < comboChance;

  if (canTriggerCombo && isGkPos && choice.kind === 'save') {
    session.combosUsed = (session.combosUsed || 0) + 1;
    const secondGkSkill = MATCH_SKILLS.find((s) => (state.player.skills[s.id] || 0) > 0 && s.positions?.includes('GK') && s.trigger.includes('defense') && s.name !== choice.skillName);
    const bonusChoices = [
      {
        id: 'combo_gk_save',
        label: secondGkSkill ? `🧤 衔接【${secondGkSkill.name}】极限二连封！` : '🧤 弹簧二连扑！死死摁住折射补射！',
        sub: '门神必杀！化解补射获双倍高光名气 + 评分暴涨',
        isSkill: true,
        isCombo: true,
        stat: secondGkSkill ? secondGkSkill.stat : 'gkReflexes',
        chance: state.godMode ? 90 : calcChance(state, session, secondGkSkill ? secondGkSkill.stat : 'gkReflexes', 12),
        kind: 'save',
        skillName: secondGkSkill ? `${choice.skillName} → ${secondGkSkill.name}` : `${choice.skillName} · 二连扑`,
        fameMult: 2.2,
        highlightText: `🧤 惊天二连救险！【${choice.skillName}】衔接${secondGkSkill ? `【${secondGkSkill.name}】` : '门线弹簧二连扑'}！`,
      },
      {
        id: 'combo_gk_throw',
        label: '🏹 趁对手压上！60 米手抛/大脚直塞反击！',
        sub: '由守转攻！成功直接刷出门将神级助攻',
        isSkill: true,
        isCombo: true,
        stat: 'gkKicking',
        chance: state.godMode ? 88 : calcChance(state, session, 'gkKicking', 10),
        kind: 'assist',
        skillName: `${choice.skillName} · 反击长传`,
        fameMult: 2.0,
        highlightText: `🏹 【${choice.skillName}】化解后直接 60 米手抛/大脚发动反击助攻破门！`,
      },
      {
        id: 'combo_safe',
        label: '稳稳抱住皮球压慢节奏，等防线落位',
        sub: '保住本回合精彩扑救评分不冒险',
        isCombo: true,
        stat: 'gkHandling',
        chance: 96,
        kind: 'safe',
        highlightText: '神扑后稳稳没收皮球，指挥防线重新落位',
      },
    ];
    session.activeEvent = {
      minute: ev.minute,
      tag: '🧤 门神二连击窗口！',
      title: '补射危机与反击良机——一念封神！',
      desc: `你的【${choice.skillName}】神勇化解首波攻势！皮球仍在禁区前沿弹动，趁势选择收尾动作：`,
      choices: bonusChoices,
    };
    session.lastBanner = { kind: 'save', text: `🧤 【${choice.skillName}】成功！触发门神二连击窗口！` };
    return { success, roll, chance: choice.chance, banner: session.lastBanner, triggeredCombo: true };
  }

  if (canTriggerCombo && !isGkPos && choice.kind === 'save') {
    session.combosUsed = (session.combosUsed || 0) + 1;
    const bonusChoices = [
      {
        id: 'combo_def_counter',
        label: '⚡ 断球后一脚长传/直塞发动致命反击！',
        sub: '由守转攻！成功直取助攻 + 评分暴涨',
        isSkill: true,
        isCombo: true,
        stat: 'longPass',
        chance: state.godMode ? 88 : calcChance(state, session, 'longPass', 12),
        kind: 'assist',
        skillName: `${choice.skillName} · 反击发牌`,
        fameMult: 1.9,
        highlightText: `⚡ 【${choice.skillName}】干净抢断后一脚致命长传策动反击破门！`,
      },
      {
        id: 'combo_safe',
        label: '稳稳护球回传门将/中卫，落袋为安',
        sub: '保住本回合精彩抢断评分不冒险',
        isCombo: true,
        stat: 'composure',
        chance: 95,
        kind: 'safe',
        highlightText: '关键解围后沉稳控制球权',
      },
    ];
    session.activeEvent = {
      minute: ev.minute,
      tag: '🛡️ 断球反击窗口触发！',
      title: '完美抢断——瞬间由守转攻！',
      desc: `你的【${choice.skillName}】干净瓦解对手攻势，对面防线还来不及回撤！是否直接发动反击？`,
      choices: bonusChoices,
    };
    session.lastBanner = { kind: 'save', text: `🛡️ 【${choice.skillName}】成功！触发断球反击窗口！` };
    return { success, roll, chance: choice.chance, banner: session.lastBanner, triggeredCombo: true };
  }

  if (canTriggerCombo && !isGkPos && choice.kind === 'goal' && canComboGoal) {
    session.combosUsed = (session.combosUsed || 0) + 1;
    const comboFinisher = MATCH_SKILLS.find((s) => (state.player.skills[s.id] || 0) > 0 && s.name !== choice.skillName && (s.trigger.includes('shot') || s.trigger.includes('onevone') || s.trigger.includes('longshot')));
    const bonusChoices = [
      {
        id: 'combo_finish',
        label: comboFinisher ? `⚡ 衔接【${comboFinisher.name}】完成二连斩！` : '⚡ 乘胜追击！顺势迎球爆射死角！',
        sub: '连招必杀！进则双倍高光名气 + 评分暴涨',
        isSkill: true,
        isCombo: true,
        stat: comboFinisher ? comboFinisher.stat : 'finishing',
        chance: state.godMode ? 88 : calcChance(state, session, comboFinisher ? comboFinisher.stat : 'finishing', 14),
        kind: 'goal',
        skillName: comboFinisher ? `${choice.skillName} → ${comboFinisher.name}` : `${choice.skillName} · 连招爆射`,
        fameMult: 2.2,
        highlightText: `⚡ 震撼连招破门！【${choice.skillName}】衔接${comboFinisher ? `【${comboFinisher.name}】` : '凌厉爆射'}！`,
      },
      {
        id: 'combo_safe',
        label: '稳稳护球回做，落袋为安',
        sub: '保住本回合精彩评分不冒险',
        isCombo: true,
        stat: 'composure',
        chance: 95,
        kind: 'safe',
        highlightText: '连招后沉稳掌控节奏',
      },
    ];
    session.activeEvent = {
      minute: ev.minute,
      tag: '⚡ 技能连招窗口触发！',
      title: `防守彻底瘫痪——乘胜二连击！`,
      desc: `你的【${choice.skillName}】晃懵了整条防线，瞬间撕开绝佳射门空间！是否趁热打出华丽连招？`,
      choices: bonusChoices,
    };
    session.lastBanner = { kind: 'goal', text: `⚡ 【${choice.skillName}】成功！触发连招窗口！` };
    return { success, roll, chance: choice.chance, banner: session.lastBanner, triggeredCombo: true };
  }

  session.activeEvent = null;
  session.lastBanner = banner;
  return { success, roll, chance: choice.chance, banner };
}

export function resolveVarReview(state, session) {
  const v = session.pendingVar;
  if (!v || v.phase !== 'review') return null;
  if (v.valid) {
    session.pendingVar = null;
    session.log.unshift({ min: v.minute, text: '✅ VAR 判定：不越位（毫厘之间体毛级有效）！进球有效，全场疯狂炸裂！！', type: 'goal' });
    session.lastBanner = { kind: 'goal', text: '✅ VAR 判有效！虚惊一场全场狂欢！' };
    return { valid: true, text: '✅ VAR 判定进球有效！！' };
  }
  session.myGoals = Math.max(0, session.myGoals - 1);
  session.pGoals = Math.max(0, session.pGoals - 1);
  applyRatingDelta(session, -0.55);
  v.phase = 'disallowed';
  v.title = '❌ VAR 吹掉了你的进球！（越位 2.3 厘米！）';
  v.desc = '主裁划出争议手势宣布进球无效！你怒火直冲天灵盖，镜头死死对着你的脸：';
  session.log.unshift({ min: v.minute, text: '❌ VAR 改判：体毛越位 2.3 厘米，进球被吹掉！看台嘘声震耳欲聋！', type: 'opp-goal' });
  session.lastBanner = { kind: 'miss', text: '❌ 进球被 VAR 吹掉！太离谱了！' };
  return { valid: false, text: '❌ VAR 吹掉了进球（越位 2.3cm）！' };
}

export function resolveVarReaction(state, session, kind) {
  const v = session.pendingVar;
  if (!v) return '';
  let text = '';
  if (kind === 'yell') {
    session.yellow += 1;
    if (session.yellow >= 2) session.red = 1;
    state.player.fame += 16;
    state.player.followers += 38000;
    state.scandalLevel = clamp((state.scandalLevel || 0) + 8, 0, 100);
    text = session.red ? '🤬 怒喷裁判连吃两黄染红！但全网球迷疯狂刷屏声援你！' : '🤬 怒吼裁判吃黄牌，全网热搜炸锅（粉丝 +3.8万）！';
  } else if (kind === 'clap') {
    state.player.fame += 12;
    state.player.followers += 26000;
    session.momentum = clamp(session.momentum + 14, 15, 85);
    text = '😏 笑着向主裁竖大拇指阴阳鼓掌！气势拉满、我方攻势 +14%！';
  } else {
    state.personality.discipline = clamp((state.personality.discipline || 50) + 4, 10, 100);
    applyRatingDelta(session, 0.25);
    session.momentum = clamp(session.momentum + 10, 15, 85);
    text = '🧊 深呼吸挥手示意队友继续踢，冷血气质赢得解说赞誉！';
  }
  session.log.unshift({ min: v.minute, text, type: 'info' });
  session.pendingVar = null;
  if (session.eventQueue.length === 0 && !session.finished) finishMatch(session, state);
  return text;
}

export function resolveCelebration(state, session, celId) {
  if (!session?.pendingCelebration) return null;
  const opp = session.fixture.oppName;
  let text = '';
  if (celId === 'knee_slide') {
    state.player.followers += 12000;
    state.player.morale = clamp((state.player.morale || 70) + 5, 0, 100);
    text = '🔥 三道白线滑跪瞬间封神！摄影师连拍 80 张，直接预定年度最佳海报！';
  } else if (celId === 'shush') {
    state.player.followers += 18000;
    state.player.fame += 6;
    if (state.rivals?.clubs && canFormRivalry(state, session.fixture)) {
      if (!state.rivals.clubs[opp]) state.rivals.clubs[opp] = { heat: 0, label: '对手' };
      state.rivals.clubs[opp].heat = clamp((state.rivals.clubs[opp].heat || 0) + 22, 0, 100);
    }
    text = `🤫 你对着${session.fixture.oppShort}看台食指竖唇！全场嘘声炸裂，你冷笑转身：“太吵了。”`;
  } else if (celId === 'shirt_off') {
    state.player.followers += 28000;
    state.player.fame += 10;
    if (!state.godMode) {
      session.yellow += 1;
      if (session.yellow >= 2) session.red = 1;
    }
    text = state.godMode
      ? '💪 脱衣狂奔八块腹肌刷爆全网！裁判看得入迷忘了掏牌！'
      : '💪 脱衣狂奔嗨翻全场！黄牌？值了，明天全世界报纸头版都是你！';
  } else {
    state.player.morale = clamp((state.player.morale || 70) + 7, 0, 100);
    state.relations.teammates = clamp((state.relations.teammates || 60) + 5, 0, 100);
    text = '🤝 冲向死党狠狠撞胸拥抱！更衣室凝聚力拉满，解说盛赞：“这是球队灵魂！”';
  }
  session.log.unshift({ min: session.pendingCelebration.minute || session.minute, text, type: 'goal' });
  session.pendingCelebration = null;
  return text;
}

export function buildFanComments(state, session) {
  const name = state.player.name;
  const opp = session.fixture.oppShort;
  const won = session.myGoals > session.oppGoals;
  const lost = session.myGoals < session.oppGoals;
  if (getMatchPos(state, session) === 'GK' && session.oppGoals === 0) {
    return [
      { user: '门前叹息之墙', text: `零封！！${name}今晚这双手跟涂了强力胶一样，${opp}射得再猛也别想进！` },
      { user: '熬夜看球老哥', text: `后防线今天全靠${name}一个人擦屁股，不给本场MVP真说不过去！` },
      { user: '金手套预言家', text: `按这零封效率踢下去，这赛季金手套可以直接刻${name}名字了！` },
    ];
  }
  if (session.pGoals >= 3) {
    return [
      { user: '熬夜看球老哥', text: `卧槽！！${name}今晚这帽子戏法直接把我从床上喊醒了，邻居差点报警！` },
      { user: '懂球小王', text: `哈兰德姆巴佩今晚估计都睡不着了，${name}这脚感简直开挂！` },
      { user: '死忠南看台', text: `把球衣脱下来挂球馆顶上吧！这赛季金球奖不给他我直播吃键盘！` },
    ];
  }
  if (session.pGoals >= 1 && won) {
    return [
      { user: '凌晨四点半', text: `值了值了！本来困得睁不开眼，${name}这脚破门直接给我干清醒了！` },
      { user: '战术显微镜', text: `${opp}后卫今晚做梦估计都是${name}的背影，这跑位太毒了！` },
      { user: '更衣室茶水工', text: `赛后主帅笑得嘴都合不拢，这周加薪续约是不是得安排上了？` },
    ];
  }
  if (lost) {
    return [
      { user: '理智老球迷', text: `输给${opp}是有点难受，但这赛季还长，别喷太狠，下场赢回来！` },
      { user: '嘴硬评论员', text: `说句公道话，后防线今天梦游，真不能全怪${name}，但下场必须破荒！` },
      { user: '夜宵摊主', text: `气得我多加了两串腰子，下轮要是还输我就真要改看羽毛球了！` },
    ];
  }
  return [
    { user: '云股东一号', text: `${name}这评分稳如老狗，只要不浪这赛季数据肯定炸裂！` },
    { user: '青训吹', text: `看得出他在场上的视野和气质越来越像顶级巨星了，期待爆发！` },
    { user: '体坛热搜君', text: `刚才那次处理球慢动作回放看了五遍，建议直接编进教材！` },
  ];
}

export function finishMatch(session, state = null) {
  const f = session.fixture;
  const isLeg1Tie = f?.leg === 1;
  const isLeg2Tie = f?.leg === 2;
  const isKoTie = !isLeg1Tie && Boolean(
    isLeg2Tie
    || f?.isCupFinal
    || (f?.cupGroup && ['euro', 'domestic', 'ic', 'mega_cwc', 'intl', 'intl_ko', 'youth_nat', 'youth_euro', 'youth_intl'].includes(f.cupGroup) && f.cupStage !== 'group' && f.cupStage !== 'league')
    || (f?.type && /决赛|淘汰赛|附加赛|铜牌战/.test(f.type) && !/首回合|小组|联赛阶段|第\d+轮/.test(f.type))
  );
  const aggMy = isLeg2Tie ? (Number(f.firstLegMy || 0) + session.myGoals) : session.myGoals;
  const aggOpp = isLeg2Tie ? (Number(f.firstLegOpp || 0) + session.oppGoals) : session.oppGoals;
  // 若加时赛 4 个高潮回合刚刚打完，标记加时结束；若已分出胜负则直接终场（AET），不再拖入点球！
  if (session.inExtraTime) {
    session.inExtraTime = false;
    session.extraTimeDone = true;
  }
  const offPitch = session.red > 0 || Boolean(session.subbedOff);
  // 阶段 1：常规 90 分钟淘汰赛 / 两回合次回合总比分战平 → 开启真正可踢的 30 分钟加时赛（91'–120'）！
  if (state && isKoTie && aggMy === aggOpp && !session.extraTimeDone && !session.shootoutDone && !offPitch) {
    session.minute = 90;
    session.inExtraTime = true;
    session.activeEvent = null;
    session.pendingCelebration = null;
    session.stamina = clamp(session.stamina + 8, 25, 100);
    session.eventQueue = [randInt(94, 98), randInt(103, 107), randInt(111, 115), randInt(117, 120)];
    session.lastBanner = {
      kind: 'gold',
      text: isLeg2Tie
        ? `⏱️ 90' 总比分 ${aggMy}-${aggOpp} 战平！进入 30 分钟加时赛！`
        : `⏱️ 90' ${session.myGoals}-${session.oppGoals} 战平！进入 30 分钟加时赛！`,
    };
    session.log.unshift({
      min: 90,
      text: isLeg2Tie
        ? `⏱️ 常规 90 分钟战罢，两回合总比分 ${aggMy}-${aggOpp}（取消客场进球）！比赛正式进入 30 分钟加时赛（91'–120'）！`
        : `⏱️ 常规 90 分钟战罢（${session.myGoals}-${session.oppGoals}）！比赛正式进入 30 分钟加时赛（91'–120'）！`,
      type: 'gold',
    });
    return session;
  }
  // 若球员已红牌罚下或已被换下/伤退且淘汰赛/决赛仍战平 → 由队友在场外完成加时+点球大战，绝不卡死或错判！
  if (state && offPitch && isKoTie && aggMy === aggOpp && !session.shootoutDone) {
    session.shootoutDone = true;
    const isRedOff = session.red > 0;
    const isInjOff = session.subbedOffReason === 'injury';
    const soWon = Math.random() < (isRedOff ? 0.42 : 0.52);
    session.soWon = soWon;
    if (soWon) session.myGoals += 1;
    else session.oppGoals += 1;
    const prefix = isRedOff ? '🟥 你已被红牌罚下离场！少打一人的队友' : isInjOff ? '🚑 你伤退离场后队友' : '🔄 你提前被换下场后队友';
    session.log.unshift({
      min: session.minute,
      text: `${prefix}苦战至点球大战，最终${soWon ? '顶住压力惊险胜出' : '遗憾惜败'}（终场记分 ${session.myGoals}-${session.oppGoals}）！`,
      type: soWon ? 'goal' : 'opp-goal',
    });
    session.lastBanner = {
      kind: soWon ? 'goal' : 'miss',
      text: `${isRedOff ? '🟥 染红离场' : isInjOff ? '🚑 伤退离场' : '🔄 被换下场'} · 队友点球${soWon ? '胜出！' : '惜败'}`,
    };
  }
  // 阶段 2：加时赛 120 分钟仍战平（仅在仍在场上时由玩家亲自踢点球！）→ 开启 5 轮「九宫格点球大战」！
  if (state && !offPitch && !session.shootoutDone && isKoTie && aggMy === aggOpp) {
    session.minute = 120;
    session.activeEvent = null;
    session.pendingCelebration = null;
    const isGkSo = getMatchPos(state, session) === 'GK';
    session.shootout = {
      isGkMode: isGkSo,
      round: 1,
      maxRounds: 5,
      myScore: 0,
      oppScore: 0,
      myHistory: [],
      oppHistory: [],
      zones: GOAL_GRID_ZONES,
      finished: false,
    };
    session.lastBanner = {
      kind: 'goal',
      text: isGkSo
        ? (isLeg2Tie ? `🧤 120' 总比分 ${aggMy}-${aggOpp} 战平！轮到你守门扑点大战！` : '🧤 120\' 战平！进入 5 轮门将扑点大战！')
        : (isLeg2Tie ? `🚨 120' 总比分 ${aggMy}-${aggOpp} 战平！进入 5 轮点球大战！` : '🚨 120\' 战平！进入 5 轮九宫格点球大战！'),
    };
    session.log.unshift({
      min: 120,
      text: isGkSo
        ? `🧤 加时战罢！比赛拖入生死点球大战——全场盯着你的手套，预判对手射门方向！`
        : (isLeg2Tie ? `🚨 次回合加时战罢，两回合总比分 ${aggMy}-${aggOpp}！比赛拖入生死点球大战！` : `🚨 加时赛战罢 ${session.myGoals}-${session.oppGoals}！比赛拖入生死点球大战，轮到你亲自主罚！`),
      type: 'info',
    });
    return session;
  }
  const aggMyEnd = isLeg2Tie ? (Number(f.firstLegMy || 0) + session.myGoals) : session.myGoals;
  const aggOppEnd = isLeg2Tie ? (Number(f.firstLegOpp || 0) + session.oppGoals) : session.oppGoals;
  session.minute = (session.extraTimeDone || session.inExtraTime || (session.shootoutDone && !offPitch)) ? 120 : (offPitch ? session.minute : 90);
  session.finished = true;
  session.activeEvent = null;
  session.pendingCelebration = null;
  // 对标 WhoScored 真实梅西尺度（梅西生涯约 13~14% 比赛拿 10.0：戴帽 / 2球1助 / 1球2助 / 4球 / 门将零封神扑夜！）
  const isGkEnd = getMatchPos(state, session) === 'GK';
  const messiNight = session.red === 0 && session.subbedOffReason !== 'injury' && session.myGoals >= session.oppGoals && (
    session.pGoals >= 3
    || (session.pGoals >= 2 && session.pAssists >= 1)
    || (session.pGoals >= 1 && session.pAssists >= 2)
    || (isGkEnd && session.oppGoals === 0 && (session.highlights || []).length >= 4)
  );
  const godPerfect = Boolean(state?.godMode || session.isGodMode) && session.red === 0 && (
    session.pGoals >= 3
    || (session.pGoals >= 2 && session.pAssists >= 1)
    || (isGkEnd && session.oppGoals === 0 && (session.highlights || []).length >= 3)
  );
  const isPerfectTen = messiNight || godPerfect;
  if (messiNight && session.rating >= 9.4) {
    session.rating = Math.min(10.0, session.rating + (session.pGoals >= 4 || (session.pGoals >= 3 && session.pAssists >= 1) ? 0.6 : 0.35));
  } else if (godPerfect && session.rating >= 9.25) {
    session.rating = Math.min(10.0, session.rating + 0.5);
  }
  session.rating = clamp(Number(session.rating.toFixed(1)), 4.2, isPerfectTen ? 10.0 : 9.7);
  const isMvp = (session.myGoals >= session.oppGoals && session.rating >= 7.6) || session.pGoals >= 2 || session.rating >= 8.5;
  const endLabel = session.shootoutDone ? '点球大战结束' : session.extraTimeDone ? '加时赛终场哨响' : '终场哨响';
  const scoreSummary = isLeg2Tie
    ? `次回合 ${session.myGoals}-${session.oppGoals}（总比分 ${aggMyEnd}-${aggOppEnd}）`
    : `最终比分 ${session.myGoals}-${session.oppGoals}`;
  session.log.unshift({ min: session.minute, text: `${endLabel}！${scoreSummary}，你的赛后评分 ${session.rating.toFixed(1)}！`, type: 'info' });
  if (state) session.fanComments = buildFanComments(state, session);
  session.finalResult = {
    myGoals: session.myGoals,
    oppGoals: session.oppGoals,
    pGoals: session.pGoals,
    pAssists: session.pAssists,
    rating: session.rating,
    isMvp,
    yellow: session.yellow,
    red: session.red,
    injuryDays: session.injuryDays,
    subbedOff: Boolean(session.subbedOff),
    subbedOffReason: session.subbedOffReason || '',
    highlights: session.highlights,
    allOutRival: Boolean(session.allOutRival),
    noMercyMode: Boolean(session.noMercyMode),
    playingPos: getMatchPos(state, session),
    initialPlayingPos: session.initialPlayingPos || getMatchPos(state, session),
    shiftHistory: Array.isArray(session.shiftHistory) ? session.shiftHistory : [],
    gkEmergencyRush: Boolean(session.gkEmergencyRush),
    wentExtraTime: Boolean(session.extraTimeDone),
    wentShootout: Boolean(session.shootoutDone),
    ...(typeof session.soWon === 'boolean' ? { soWon: session.soWon } : {}),
  };
}
