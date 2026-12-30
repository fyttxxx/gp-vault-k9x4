// 足球经理（FM）深度主帅模式界面渲染（复古高质感漫画卡片风 + 宽屏沉浸式指挥舱）

import {
  FM_FORMATIONS, FM_TACTICS, FM_SLIDERS, FM_TRAINING_FOCUSES,
  FM_FACILITIES, FM_STAFF_ROLES, FM_ACHIEVEMENTS, FM_SELECTABLE_CLUBS,
  calcFmTeamStrength, calcWageBill, currentFmRound, getNextFmFixture,
  getFmWindowStatus, getOpponentScouting, searchFmScoutPool, getFmJobOffers,
  getFmMomentumInfo, FM_LICENSES, getFmLicenseMeta, getFmNatOffers,
  getFmChemistry, buildFmGoals, getFmLeagueTopScorers,
  FM_PREMATCH_FOCUS, getFmPlayerFormArrow, buildFmEuroSwissTable,
  FM_MAN_MARK_OPTIONS, getFmBlindboxCost, getFmOlympicCandidates,
} from './manager.js?b=93d997a463';
import { formatMoney } from './engine.js?b=93d997a463';
import { POSITIONS } from './config.js?b=93d997a463';
import { renderClubCrestSvg, renderFlagSvg, getClubStadiumInfo } from './realAssets.js?b=93d997a463';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 球场阵型可视化坐标（百分比 x,y）
const PITCH_LAYOUTS = {
  '4-3-3': [[50, 90], [16, 72], [38, 76], [62, 76], [84, 72], [50, 56], [28, 46], [72, 46], [18, 24], [50, 18], [82, 24]],
  '4-2-3-1': [[50, 90], [16, 72], [38, 76], [62, 76], [84, 72], [36, 58], [64, 58], [20, 38], [50, 36], [80, 38], [50, 16]],
  '4-4-2': [[50, 90], [16, 72], [38, 76], [62, 76], [84, 72], [16, 48], [38, 52], [62, 52], [84, 48], [36, 20], [64, 20]],
  '3-5-2': [[50, 90], [26, 76], [50, 78], [74, 76], [12, 48], [32, 54], [50, 44], [68, 54], [88, 48], [36, 20], [64, 20]],
  '5-3-2': [[50, 90], [12, 68], [31, 76], [50, 78], [69, 76], [88, 68], [26, 48], [50, 52], [74, 48], [36, 22], [64, 22]],
  '4-1-4-1': [[50, 90], [16, 72], [38, 76], [62, 76], [84, 72], [50, 60], [16, 40], [38, 44], [62, 44], [84, 40], [50, 18]],
};

function shortClubName(name = '') {
  const s = String(name || '');
  const map = { 巴塞罗那: '巴萨', 皇家马德里: '皇马', 马德里竞技: '马竞', 曼彻斯特城: '曼城', 拜仁慕尼黑: '拜仁', 勒沃库森: '药厂', 多特蒙德: '多特', 国际米兰: '国米', 巴黎圣日耳曼: '巴黎', 利雅得新月: '新月', 利雅得胜利: '胜利' };
  return map[s] || (s.length > 4 ? s.slice(0, 4) : s);
}

function shortPlayerName(name = '') {
  const s = String(name || '');
  const map = { 莱万多夫斯基: '莱万', 德布劳内: '德布劳内', 特尔施特根: '特狮', 多纳鲁马: '钱多多', 伊尼戈·马丁内斯: '伊尼戈', 费兰·托雷斯: '费兰', 丹尼·奥尔莫: '奥尔莫', 马克·卡萨多: '卡萨多', 克里斯滕森: '藤森', 贝林厄姆: '贝林', 维尼修斯: '熊皇' };
  if (map[s]) return map[s];
  if (s.includes('·')) return s.split('·')[s.split('·').length - 1].slice(0, 4);
  return s.length > 4 ? s.slice(0, 4) : s;
}

function renderFmPitch(fm) {
  const starters = (fm.squad || []).filter((p) => p.starter);
  const coords = PITCH_LAYOUTS[fm.formationId] || PITCH_LAYOUTS['4-3-3'];
  // 严格按门将 → 中卫 → 后腰 → 中场 → 边锋/前腰 → 中锋 排序，并把纯 ST 放最顶！
  const orderVal = (pos) => {
    if (pos === 'GK') return 0;
    if (/CB|LB|RB/.test(pos)) return 1;
    if (/CDM/.test(pos)) return 2;
    if (/CM/.test(pos)) return 3;
    if (pos === 'LW') return 4.0;
    if (pos === 'CAM') return 4.2;
    if (pos === 'RW') return 4.4;
    if (pos === 'ST') return 5;
    return 4.3;
  };
  const sorted = [...starters].sort((a, b) => orderVal(a.pos) - orderVal(b.pos));
  return `
    <div class="fm-pitch">
      <div class="fm-pitch-line"></div>
      <div class="fm-pitch-circle"></div>
      <div class="fm-pitch-box top"></div>
      <div class="fm-pitch-box bot"></div>
      ${sorted.slice(0, 11).map((p, idx) => {
        const [x, y] = coords[idx] || [50, 50];
        const stamCls = p.stamina < 60 ? 'low' : p.stamina < 78 ? 'mid' : 'hi';
        return `<div class="fm-dot ${p.captain ? 'cap' : ''}" style="left:${x}%;top:${y}%;" title="${esc(p.name)} (${p.pos} · CA ${p.ovr} · 体能 ${p.stamina})">
          <div class="fm-dot-ovr">${p.ovr}</div>
          <div class="fm-dot-name">${p.captain ? '©' : ''}${esc(shortPlayerName(p.name))}</div>
          <div class="fm-dot-stam ${stamCls}"></div>
        </div>`;
      }).join('')}
      <span class="fm-pitch-tag">${esc(fm.formationId)} · 熟练度 ${fm.familiarity || 60}%</span>
    </div>
  `;
}

// 1) 开局选择执教俱乐部弹窗（覆盖全球 12 大联赛 36 家俱乐部）
export function renderFmClubPicker(coachArchives = [], currentPlayer = null, ownedClub = null, filterState = { league: '全部', q: '' }) {
  const bestCoach = coachArchives[0] || null;
  const legacyOwned = bestCoach?.ownedClubSnapshot || ownedClub || null;
  const coachName = bestCoach?.name || (currentPlayer?.name ? `${currentPlayer.name}（主帅）` : '新星少帅');
  const license = bestCoach?.licenseName || '欧足联 A 级执照';
  const allLeagues = ['全部', ...Array.from(new Set(FM_SELECTABLE_CLUBS.map((c) => c.league)))];
  const curLg = filterState?.league || '全部';
  const q = String(filterState?.q || '').trim().toLowerCase();
  const shownClubs = FM_SELECTABLE_CLUBS.filter((c) => {
    if (curLg !== '全部' && c.league !== curLg) return false;
    if (q && !c.name.toLowerCase().includes(q) && !c.league.toLowerCase().includes(q) && !c.country.toLowerCase().includes(q)) return false;
    return true;
  });

  return `
    <div class="modal-card fm-modal-card">
      <div class="modal-header orange">
        <span>🧠 足球经理（FM）主帅模式 · 全球 ${allLeagues.length - 1} 大联赛 · ${FM_SELECTABLE_CLUBS.length} 队任选</span>
        <button class="btn-mini btn-ghost" data-action="fm-close" type="button">关闭</button>
      </div>
      <div class="modal-body">
        <div class="card mb-8">
          <div class="kv-row">
            <span class="kv-label">${bestCoach ? '🏆 已继承退役传奇教练档案' : '新帅执教档案'}</span>
            <span class="kv-val"><strong>${esc(coachName)}</strong> · ${esc(license)}${bestCoach ? ` · 声望 ${bestCoach.coachingRep || 50}` : ''}</span>
          </div>
          <p class="small muted mt-4 mb-0">已与球员模式彻底打通同一套 <strong>WORLD_LEAGUES 30 大真实联赛数据</strong>！西甲/英超/意甲/日职联/巴甲 <strong>真实 38 轮</strong>、德甲/法甲/葡超/荷甲/沙特联 <strong>34 轮</strong>、中超 <strong>30 轮</strong>、英冠 <strong>46 轮</strong>、欧冠两回合主客场与 <strong>32队超级大世俱杯</strong>！</p>
          ${legacyOwned ? `
            <button class="btn-orange btn-full mt-8" data-action="fm-start-owned" type="button">
              👑 执教球员时代亲手创立的【${esc(legacyOwned.name)}】（原班底 ${(legacyOwned.roster || []).length} 人 · 公账 ${formatMoney(legacyOwned.clubBudget || 40000000)}）
            </button>
          ` : ''}
        </div>
        <div style="display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap;align-items:center">
          <input id="fm-club-search" class="input-text" style="flex:1;min-width:140px;padding:5px 8px;font-size:12px" placeholder="搜索俱乐部 / 联赛 / 国家…" value="${esc(filterState?.q || '')}" />
          <span class="pill pill-soft tabular">匹配 ${shownClubs.length} 队</span>
        </div>
        <div class="fm-league-pills" style="display:flex;gap:4px;overflow-x:auto;padding-bottom:6px;margin-bottom:6px">
          ${allLeagues.map((lg) => `<button type="button" class="btn btn-sm ${curLg === lg ? 'btn-orange' : 'btn-ghost'}" style="white-space:nowrap;padding:3px 8px;font-size:11px" data-action="fm-pick-league" data-league="${esc(lg)}">${esc(lg)}</button>`).join('')}
        </div>
        <div class="fm-club-grid">
          ${shownClubs.map((c) => `
            <button class="fm-club-card" data-action="fm-start-club" data-club="${esc(c.name)}" type="button">
              <div class="fm-club-top">
                <span class="fm-club-brand">${renderClubCrestSvg(c.name, 28)}<strong>${esc(c.name)}</strong></span>
                <span class="pill pill-navy">${esc(c.league)}</span>
              </div>
              <div class="small muted mt-4">🏟️ ${esc(getClubStadiumInfo(c.name).name)} · ${c.teams || 20}队/${c.rounds || 38}轮 · 预算 <strong class="gold">${formatMoney(c.budget)}</strong></div>
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

// 2) FM 主界面弹窗
export function renderFmModal(fm) {
  const rank = fm.standings.findIndex((t) => t.name === fm.clubName) + 1;
  const myStr = calcFmTeamStrength(fm);
  const sub = fm.subTab || 'overview';
  const nextFix = getNextFmFixture(fm);
  const win = getFmWindowStatus(fm);
  const tabs = [
    { id: 'overview', label: '🏠 总览' },
    { id: 'squad', label: `👥 阵容(${fm.squad.length})` },
    { id: 'tactics', label: '📋 战术' },
    { id: 'market', label: `💰 转会${fm.incomingOffers?.length ? `(${fm.incomingOffers.length})` : ''}` },
    { id: 'fixtures', label: '📅 赛程' },
    { id: 'national', label: `🌍 国家队${fm.natJob ? '✓' : ''}` },
    { id: 'club', label: '🏗️ 俱乐部' },
    { id: 'jobs', label: `🌍 帅位${fm.status === 'fired' ? '!' : ''}` },
    { id: 'trophies', label: '🏆 荣誉' },
  ];

  // 子弹窗优先级：实时比赛 > 赛季结算 > 突发事件
  let overlay = '';
  if (fm.liveMatch) {
    const lm = fm.liveMatch;
    const isFt = lm.phase === 'fulltime';
    const is70 = lm.phase === 'clutch70';
    const subbedOut = new Set(lm.subbedOutIds || []);
    const startersAvail = fm.squad.filter((p) => p.starter);
    const benchAvail = fm.squad.filter((p) => !p.starter && !subbedOut.has(p.id) && (p.injuryDays || 0) <= 0 && (p.suspGames || 0) <= 0);
    const liveSt = (p) => lm.liveStamina?.[p.id] ?? p.stamina ?? 90;
    overlay = `
      <div class="card fm-match-box">
        <div class="card-head">
          <span class="badge-navy">${isFt ? '🏁 终场战报' : is70 ? '🚨 70\' 决胜时刻' : `⏱️ ${lm.minute}' 中场更衣室`} · ${esc(lm.compLabel || '联赛')}</span>
          <span class="pill ${lm.myGoals > lm.oppGoals ? 'pill-green' : lm.myGoals < lm.oppGoals ? 'pill-red' : 'pill-gold'} tabular">战力 ${myStr} vs ${lm.oppStrength}</span>
        </div>
        <div class="fm-scoreboard photo-scoreboard" style="background-image:linear-gradient(135deg, rgba(16,32,48,0.82), rgba(18,22,20,0.86)), url('assets/match-tunnel.jpg')">
          <div class="sb-side">${renderClubCrestSvg(fm.clubName, 40)}<div class="fm-sb-team">${lm.isHome ? '主 · ' : ''}${esc(fm.clubName)}</div></div>
          <div class="sb-mid-col">
            <div class="fm-sb-score tabular">${lm.myGoals} : ${lm.oppGoals}</div>
            <div class="small" style="color:rgba(255,255,255,0.8);font-size:10.5px">🏟️ ${esc(getClubStadiumInfo(lm.isHome ? fm.clubName : lm.oppName).name)}</div>
          </div>
          <div class="sb-side">${renderClubCrestSvg(lm.oppName, 40)}<div class="fm-sb-team">${!lm.isHome ? '主 · ' : ''}${esc(lm.oppName)}</div></div>
        </div>
        <div class="fm-radar mt-6">
          <span>${esc(shortClubName(fm.clubName))}</span>
          <div class="fm-radar-mid"></div>
          <div class="fm-radar-ball" style="left:${Math.max(12, Math.min(88, (lm.possession || 50) + (lm.myGoals - lm.oppGoals) * 7))}%"></div>
          <span>${esc(shortClubName(lm.oppName))}</span>
        </div>
        <div class="fm-match-stats mt-6">
          <span>控球 <strong>${lm.possession || 50}%</strong></span>
          <span>射门 <strong>${lm.myShots || 0} - ${lm.oppShots || 0}</strong></span>
          ${lm.myXg !== undefined ? `<span>xG <strong>${lm.myXg} - ${lm.oppXg}</strong></span>` : ''}
          ${(lm.myRed || 0) > 0 || (lm.oppRed || 0) > 0 ? `<span class="pill pill-red">🟥 ${lm.myRed || 0}-${lm.oppRed || 0}</span>` : ''}
          <span class="small">${esc(lm.matchupLabel || '')}</span>
        </div>
        ${is70 && lm.clutchNote ? `<div class="fm-crisis-box mt-6">${esc(lm.clutchNote)}</div>` : ''}
        ${lm.shootout ? `
          <div class="fm-shootout-box mt-6">
            <div><strong>🎯 真实点球大战：${lm.shootout.myScore} - ${lm.shootout.oppScore}</strong></div>
            <div class="small mt-2">我方：${lm.shootout.myKicks.map((h) => h ? '⚽' : '❌').join(' ')}</div>
            <div class="small">对手：${lm.shootout.oppKicks.map((h) => h ? '⚽' : '❌').join(' ')}</div>
          </div>
        ` : ''}
        ${isFt && lm.presser ? `
          <div class="fm-sub-panel mt-6">
            <div class="small mb-4"><strong>🎙️ 赛后发布会（先选金句，再开下一场！）</strong> · ${esc(lm.presser.question)}</div>
            <div class="fm-choice-col">
              ${lm.presser.choices.map((c) => `
                <button class="event-choice-btn" data-action="fm-presser" data-id="${esc(c.id)}" type="button">
                  <div><strong>${esc(c.label)}</strong></div>
                  <div class="small muted">${esc(c.sub)}</div>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}
        <div class="fm-event-feed mt-6">
          ${(lm.events || []).slice(-12).map((e) => `<div class="fm-ev-row ${esc(e.type || '')}">${esc(e.text)}</div>`).join('') || '<div class="small muted">双方中场激烈绞杀中...</div>'}
        </div>
        ${!isFt ? `
          <div class="fm-sub-panel mt-8">
            <div class="small mb-4"><strong>🔄 临场手动换人（已用 ${lm.subsUsed || 0}/5 · 已下场自动排除）</strong></div>
            <div class="fm-sub-row">
              <select id="fm-sub-out" class="fm-input">
                ${[...startersAvail].sort((a, b) => liveSt(a) - liveSt(b)).map((p) => { const st = liveSt(p); return `<option value="${esc(p.id)}">下：${esc(p.name)} (${p.pos}·${p.ovr}·体${st}${st < 65 ? ' ⚠累' : ''})</option>`; }).join('')}
              </select>
              <select id="fm-sub-in" class="fm-input">
                ${benchAvail.map((p) => `<option value="${esc(p.id)}">上：${esc(p.name)} (${p.pos}·${p.ovr}·体${liveSt(p)})</option>`).join('')}
              </select>
              <button class="btn-mini btn-orange" data-action="fm-make-sub" type="button" ${(lm.subsUsed || 0) >= 5 || !benchAvail.length ? 'disabled' : ''}>换人</button>
            </div>
            <div class="fm-tactic-chips mt-6">
              ${FM_TACTICS.map((t) => `<button class="btn-mini ${lm.liveTacticId === t.id ? 'btn-orange' : 'btn-ghost'}" data-action="fm-live-tactic" data-id="${esc(t.id)}" type="button">${esc(t.label)}</button>`).join('')}
            </div>
          </div>
          ${is70 ? `
            <div class="mt-8 small"><strong>📊 70' 实时 2D 攻防热区板（${esc(fm.formationId)}）</strong></div>
            <div class="fm-tactic-radar" role="img" aria-label="2D 实时攻防热区板">
              <div class="fm-heat-zone" style="left:${lm.myGoals >= lm.oppGoals ? '52%' : '68%'};top:18%;width:72px;height:72px;background:rgba(245,158,11,0.55)"></div>
              <div class="fm-heat-zone" style="left:${lm.myGoals >= lm.oppGoals ? '20%' : '35%'};top:30%;width:84px;height:56px;background:rgba(59,130,246,0.42)"></div>
              <div style="position:absolute;left:50%;top:0;bottom:0;width:1px;background:rgba(255,255,255,0.4)"></div>
              <div style="position:absolute;left:50%;top:50%;width:28px;height:28px;margin:-14px 0 0 -14px;border:1px solid rgba(255,255,255,0.45);border-radius:50%"></div>
              <span style="position:absolute;left:8px;bottom:6px;font-size:10px;color:#fff;font-weight:800">己方半场 · 高位线 ${fm.sliders?.defLine || 3}/5</span>
              <span style="position:absolute;right:8px;bottom:6px;font-size:10px;color:#fde68a;font-weight:800">进攻压迫 ${fm.sliders?.pressing || 3}/5 →</span>
            </div>
            <div class="mt-6 small"><strong>🚨 最后 20 分钟！你的决胜拍板：</strong></div>
            <div class="fm-order-grid mt-6">
              <button class="btn-orange" data-action="fm-70-order" data-order="push" type="button">🔥 孤注一掷抢攻（易触发读秒绝杀！）</button>
              <button class="btn-navy" data-action="fm-70-order" data-order="steady" type="button">⚖️ 稳扎稳打控节奏</button>
              <button class="btn-ghost" data-action="fm-70-order" data-order="park" type="button">🚌 全员摆大巴守胜果</button>
            </div>
          ` : `
            <div class="mt-8 small"><strong>🗣️ 中场 45' 战术讲话（先踢至 70' 决胜时刻）：</strong></div>
            <div class="fm-order-grid mt-6">
              <button class="btn-orange" data-action="fm-to-70" data-order="attack" type="button">🔥 全线压上猛攻</button>
              <button class="btn-navy" data-action="fm-to-70" data-order="balanced" type="button">🧠 冷静微调掌控</button>
              <button class="btn-ghost" data-action="fm-to-70" data-order="defend" type="button">🛡️ 收缩防反死守</button>
              <button class="btn-red" data-action="fm-to-70" data-order="hairdryer" type="button">💨 吹风机怒吼惊醒</button>
              <button class="btn-ghost" data-action="fm-to-70" data-order="praise" type="button">👏 鼓励继续传控</button>
            </div>
          `}
        ` : `
          ${lm.motm ? `<div class="fm-motm-bar mt-8">⭐ 本场最佳球员 (MVP)：<strong>${esc(lm.motm.name)}</strong> (${lm.motm.pos}) · 评分 <strong class="gold">${lm.motm.rating}</strong></div>` : ''}
          ${lm.playerRatings?.length ? `<div class="fm-rating-grid mt-6">${lm.playerRatings.slice(0, 8).map((r) => `<span class="pill ${r.rating >= 7.5 ? 'pill-green' : r.rating < 6.4 ? 'pill-red' : 'pill-navy'}">${esc(r.name)} ${r.rating}${r.goals ? ` ⚽${r.goals}` : ''}${r.assists ? ` 🅰️${r.assists}` : ''}</span>`).join('')}</div>` : ''}
          ${lm.fanBuzz?.length ? `
            <div class="fan-buzz-box mt-8">
              <div class="small"><strong>💬 懂球帝热评 & 媒体舆情</strong></div>
              ${lm.fanBuzz.map((b) => `<div class="fan-buzz-item"><strong>@${esc(b.user)}：</strong>${esc(b.text)}</div>`).join('')}
            </div>
          ` : ''}
          ${!lm.presser ? `
            <div class="fm-btn-grid mt-10">
              <button class="btn-orange" data-action="fm-play-next-now" type="button" ${fm.status === 'fired' ? 'disabled' : ''}>▶ 立即踢下一场！</button>
              <button class="btn-navy" data-action="fm-sim-next-close" type="button" ${fm.status === 'fired' ? 'disabled' : ''}>⏩ 模拟下一场</button>
              <button class="btn-ghost" data-action="fm-close-match" type="button">收起战报</button>
            </div>
          ` : ''}
        `}
      </div>
    `;
  } else if (fm.seasonSummary) {
    const s = fm.seasonSummary;
    overlay = `
      <div class="card fm-match-box">
        <div class="card-head"><span class="badge-orange">🏆 ${s.year} 赛季收官总结</span><span class="pill ${s.achieved ? 'pill-green' : 'pill-red'}">${s.achieved ? '达成目标' : '未达标'}</span></div>
        <div class="kv-row"><span class="kv-label">联赛最终排名</span><span class="kv-val">第 <strong>${s.rank}</strong> 名（${s.pts} 分 · ${esc(s.wdl)}）</span></div>
        <div class="kv-row"><span class="kv-label">队内金靴 / 助攻王</span><span class="kv-val">${esc(s.topScorer)} · ${esc(s.topAssist)}</span></div>
        <div class="kv-row"><span class="kv-label">本季奖杯 / 奖金</span><span class="kv-val gold">${s.trophiesCount} 座 · +${formatMoney(s.prize)}</span></div>
        ${s.ballonDorWinner ? `<div class="kv-row"><span class="kv-label">🌟 本年度金球奖得主</span><span class="kv-val gold"><strong>${esc(s.ballonDorWinner)}</strong></span></div>` : ''}
        ${s.goldenBoy ? `<div class="kv-row"><span class="kv-label">👶 金童奖得主</span><span class="kv-val">${esc(s.goldenBoy)}</span></div>` : ''}
        <p class="small muted mt-6 mb-0">所有外租练级球员已带着成长回归一线队！年轻球员已自动进化，新赛季已开启！</p>
        <button class="btn-orange btn-full mt-10" data-action="fm-dismiss-season" type="button">开启 ${fm.seasonYear} 新赛季</button>
      </div>
    `;
  } else if (fm.pendingEvent) {
    const ev = fm.pendingEvent;
    overlay = `
      <div class="card fm-match-box">
        <div class="card-head"><span class="badge-purple">⚡ 主帅突发事件</span></div>
        <div class="mb-4"><strong>${esc(ev.title)}</strong></div>
        <p class="small mt-0 mb-8">${esc(ev.desc)}</p>
        <div class="fm-choice-col">
          ${ev.choices.map((c, idx) => `
            <button class="event-choice-btn" data-action="fm-event-choice" data-idx="${idx}" type="button">
              <div><strong>${esc(c.label)}</strong></div>
              <div class="small muted">${esc(c.sub)}</div>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  let bodyHtml = '';
  if (sub === 'overview') {
    const scout = getOpponentScouting(fm, nextFix);
    const ec = fm.euroCampaign;
    const cc = fm.cwcCampaign;
    const cup = fm.cupCampaign;
    bodyHtml = `
      ${fm.status === 'fired' ? `<div class="card fm-alert-card"><div class="small"><strong>🚨 ${esc(fm.firedInfo?.reason || '你当前处于自由身待业状态')}</strong></div><button class="btn-orange btn-full mt-6" data-action="fm-subtab" data-sub="jobs" type="button">立即前往全球帅位市场竞聘新东家 →</button></div>` : ''}
      ${fm.incomingOffers?.length ? `<div class="card fm-alert-gold"><div class="small"><strong>📩 有 ${fm.incomingOffers.length} 份俱乐部报价函等你批复！</strong></div><button class="btn-mini btn-orange mt-6" data-action="fm-subtab" data-sub="market" type="button">前往转会市场处理 →</button></div>` : ''}
      <div class="fm-two-col">
        <div class="card">
          <div class="card-head">
            <span class="badge-navy">${nextFix ? `下一战 · ${esc(nextFix.compLabel)}` : '✅ 赛季已完赛'}</span>
            <span class="pill ${win.open ? 'pill-green' : 'pill-navy'}">${esc(win.badge)}</span>
          </div>
          ${nextFix ? `
            <div class="fm-next-match">
              <div class="fm-next-vs">
                ${renderClubCrestSvg(fm.clubName, 34)}
                <div class="fm-next-title">${nextFix.isHome ? '🏠 主' : '✈️ 客'} vs <strong>${esc(nextFix.oppName)}</strong></div>
                ${renderClubCrestSvg(nextFix.oppName, 34)}
              </div>
              <div class="small muted mt-4">🏟️ ${esc(getClubStadiumInfo(nextFix.isHome ? fm.clubName : nextFix.oppName).name)}（容 ${getClubStadiumInfo(nextFix.isHome ? fm.clubName : nextFix.oppName).cap}）· ${esc(nextFix.dateLabel)} · 对手 <strong>${nextFix.oppStrength}</strong> vs 我方 <strong class="gold">${myStr}</strong></div>
              ${scout ? `<div class="fm-scout-hint mt-6">🔍 ${esc(scout.matchup.label)} · 助教推荐 <strong>${esc(scout.recommendTactic)}</strong></div>` : ''}
            </div>
            <div class="fm-btn-grid-4 mt-8">
              <button class="btn-orange" data-action="fm-play-match" type="button" ${fm.status === 'fired' ? 'disabled' : ''}>▶ 实时指挥</button>
              <button class="btn-navy" data-action="fm-sim-round" type="button" ${fm.status === 'fired' ? 'disabled' : ''}>⏩ 模拟本场</button>
              <button class="btn-ghost" data-action="fm-sim-3" type="button" ${fm.status === 'fired' ? 'disabled' : ''}>⏭ 连模拟3场</button>
              <button class="btn-ghost" data-action="fm-sim-to-key" type="button" ${fm.status === 'fired' ? 'disabled' : ''}>🚀 跳至关键战</button>
            </div>
            <div class="fm-tactic-chips mt-6">
              ${FM_PREMATCH_FOCUS.map((pf) => `<button class="btn-mini ${(fm.preMatchFocus || 'balanced') === pf.id ? 'btn-orange' : 'btn-ghost'}" data-action="fm-pre-focus" data-id="${pf.id}" title="${esc(pf.desc)}" type="button">${esc(pf.label)}</button>`).join('')}
            </div>
            <div class="fm-tactic-chips mt-6">
              ${FM_MAN_MARK_OPTIONS.map((mm) => `<button class="btn-mini ${(fm.manMarkMode || 'none') === mm.id ? 'btn-navy' : 'btn-ghost'}" data-action="fm-man-mark" data-id="${mm.id}" title="${esc(mm.desc)}" type="button">${esc(mm.label)}</button>`).join('')}
            </div>
          ` : `
            <button class="btn-orange btn-full" data-action="fm-finalize-season" type="button">🏆 结算 ${fm.seasonYear} 赛季并开启新赛季</button>
          `}
          <div class="fm-talk-bar mt-8">
            <button class="btn-mini btn-ghost" data-action="fm-talk" data-kind="motivate" type="button">🔥 激情演讲</button>
            <button class="btn-mini btn-ghost" data-action="fm-talk" data-kind="hairdryer" type="button">💨 吹风机</button>
            <button class="btn-mini btn-ghost" data-action="fm-talk" data-kind="chill" type="button">☕ 喝茶减压</button>
            <button class="btn-mini btn-ghost" data-action="fm-talk" data-kind="humor" type="button">😂 幽默破冰</button>
          </div>
        </div>
        <div class="card">
          <div class="card-head"><span class="badge-navy">🎯 当前冲刺目标 & 化学反应</span></div>
          ${(() => {
            const goals = buildFmGoals(fm);
            const chem = getFmChemistry(fm);
            return `
              <div class="goals-strip mb-8">
                ${goals.map((g) => `
                  <div class="goal-chip">
                    <div class="goal-chip-top"><span>${esc(g.label)}</span><span class="tabular muted">${esc(g.text)}</span></div>
                    <div class="goal-chip-bar"><div class="goal-chip-fill" style="width:${g.pct}%"></div></div>
                  </div>
                `).join('')}
              </div>
              <div class="chem-badges mb-8">
                ${chem.badges.length ? chem.badges.map((b) => `<span class="pill pill-green">${esc(b.label)} +${b.bonus}</span>`).join('') : '<span class="small muted">调整首发组合可激活【黄金双枪 / 传帮带 / 本土帮】战力加成！</span>'}
              </div>
            `;
          })()}
          <div class="card-head mt-8"><span class="badge-navy">多线赛事进展</span></div>
          <div class="kv-row"><span class="kv-label">🏟️ ${esc(fm.league)}联赛</span><span class="kv-val">第 <strong>${rank}</strong> 名（目标前 ${fm.targetRank}）</span></div>
          ${ec ? `<div class="kv-row"><span class="kv-label">🌍 ${esc(ec.cupLabel)}</span><span class="kv-val">${ec.phase === 'group' ? `小组 ${ec.played}/${ec.totalGroup} · ${ec.pts}分` : ec.phase === 'ko' ? '淘汰赛激战中' : ec.phase === 'champion' ? '🏆 冠军！' : '已出局'}</span></div>` : ''}
          ${cup ? `<div class="kv-row"><span class="kv-label">🏆 ${esc(cup.cupLabel)}</span><span class="kv-val">${cup.phase === 'champion' ? '🏆 冠军！' : cup.phase === 'eliminated' ? '已出局' : `晋级 ${esc(cup.phase.toUpperCase())}`}</span></div>` : ''}
          ${cc ? `<div class="kv-row"><span class="kv-label">👑 ${cc.year} 超级大世俱杯</span><span class="kv-val">${cc.phase === 'group' ? `${esc(cc.group)} ${cc.played}/3 · ${cc.pts}分` : cc.phase === 'ko' ? '淘汰赛激战中' : cc.phase === 'champion' ? '👑 冠军！' : '已出局'}</span></div>` : ''}
          <div class="kv-row"><span class="kv-label">📋 阵型 / 熟练度</span><span class="kv-val">${esc(fm.formationId)} · ${fm.familiarity || 60}%</span></div>
          <div class="kv-row"><span class="kv-label">⚖️ 董事会信任 / 声望</span><span class="kv-val"><strong>${fm.boardTrust}%</strong> · 声望 ${fm.rep}</span></div>
        </div>
      </div>
      <div class="fm-two-col">
        <div class="card">
          <div class="card-head"><span class="badge-navy">近期战绩</span></div>
          ${(fm.logs || []).filter((l) => l && l.oppName).slice(0, 6).map((l) => `
            <div class="kv-row"><span class="kv-label">[${esc(l.compLabel || '联赛')}] vs ${esc(l.oppName)}</span><span class="kv-val ${l.isWon ? 'good' : l.isDraw ? '' : 'bad'} tabular">${esc(l.score)} ${l.penNote ? `(${esc(l.penNote)})` : ''}</span></div>
          `).join('') || '<div class="small muted">尚未进行正式比赛。</div>'}
        </div>
        <div class="card">
          <div class="card-head"><span class="badge-navy">俱乐部要闻</span></div>
          ${(fm.newsLog || []).slice(0, 6).map((n) => `<div class="fm-news-row">${esc(n.text)}</div>`).join('')}
        </div>
      </div>
    `;
  } else if (sub === 'squad') {
    const starters = fm.squad.filter((p) => p.starter);
    const sorted = [...fm.squad].sort((a, b) => Number(b.starter) - Number(a.starter) || b.ovr - a.ovr);
    bodyHtml = `
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">绿茵战术板（首发 ${starters.length}/11）</span>
          <div class="fm-head-btns">
            <button class="btn-mini btn-navy" data-action="fm-auto-xi" type="button">⚡ 一键最佳11人</button>
            <button class="btn-mini btn-ghost" data-action="fm-bulk-renew" type="button">✍️ 续约到期球员</button>
            <button class="btn-mini btn-orange" data-action="fm-promote-youth" type="button" ${fm.youthPromotedThisSeason ? 'disabled' : ''}>${fm.youthPromotedThisSeason ? '本季已提拔' : '🌱 提拔青训'}</button>
          </div>
        </div>
        ${renderFmPitch(fm)}
      </div>
      <div class="card">
        <div class="card-head"><span class="badge-navy">一线队全员名单（含续约 / 队长 / 外租 / 诉求）</span></div>
        <div class="fm-list-scroll">
          ${sorted.map((p) => {
            const avgR = p.apps ? (p.ratingSum / p.apps).toFixed(1) : '—';
            const arr = getFmPlayerFormArrow(p);
            const statusTag = p.injuryDays > 0 ? `<span class="pill pill-red">伤 ${p.injuryDays}天</span>` : p.suspGames > 0 ? `<span class="pill pill-red">停赛${p.suspGames}</span>` : '';
            return `
              <div class="fm-player-row ${p.starter ? 'is-starter' : ''}">
                <div class="fm-pl-main">
                  <div class="fm-pl-title">
                    <span class="pill ${p.starter ? 'pill-orange' : 'pill-navy'}">${p.starter ? '首发' : '替补'}</span>
                    ${p.captain ? '<span class="pill pill-gold">©队长</span>' : ''}
                    <strong>${esc(p.name)}</strong>
                    <span class="${arr.cls}" title="状态：${arr.label}"><strong>${arr.icon}</strong></span>
                    <span class="small muted">${esc(POSITIONS[p.pos]?.short || p.pos)} · ${p.age}岁 · ${esc(p.nat || '')}</span>
                    ${statusTag}
                  </div>
                  <div class="small muted mt-2">CA <strong>${p.ovr}</strong> / PA <strong>${p.isFogHidden ? `${esc(p.fogRange || '?')}(迷雾${p.apps || 0}/5场)` : p.pa}</strong>${p.sellOnPct ? ` · <span class="pill pill-gold" style="font-size:9px">${p.sellOnPct}%二转</span>` : ''} · 体能 ${p.stamina} · 士气 ${p.morale} · 周薪 ${formatMoney(p.wage)} · 剩${p.contractYears}年 · ${p.apps}场 ${p.goals}球${p.assists}助(${avgR}分)</div>
                  ${p.demand ? `<div class="fm-demand-row mt-4">⚠️ 诉求：${esc(p.demand)} <button class="btn-mini btn-navy" data-action="fm-demand-ok" data-id="${esc(p.id)}" type="button">承诺安抚</button> <button class="btn-mini btn-red" data-action="fm-sell-player" data-id="${esc(p.id)}" type="button">放走</button></div>` : ''}
                </div>
                <div class="fm-pl-acts">
                  <button class="btn-mini ${p.starter ? 'btn-ghost' : 'btn-navy'}" data-action="fm-toggle-starter" data-id="${esc(p.id)}" type="button">${p.starter ? '撤下' : '首发'}</button>
                  ${!p.captain ? `<button class="btn-mini btn-ghost" data-action="fm-set-captain" data-id="${esc(p.id)}" type="button">©</button>` : ''}
                  <button class="btn-mini btn-ghost" data-action="fm-renew-player" data-id="${esc(p.id)}" type="button">续约</button>
                  ${!p.starter && p.age <= 23 ? `<button class="btn-mini btn-ghost" data-action="fm-loan-out" data-id="${esc(p.id)}" type="button">外租</button>` : ''}
                  <button class="btn-mini btn-red" data-action="fm-sell-player" data-id="${esc(p.id)}" type="button">卖</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
      ${fm.loanedOut?.length ? `
        <div class="card">
          <div class="card-head"><span class="badge-navy">外租练级名单（${fm.loanedOut.length} 人）</span></div>
          ${fm.loanedOut.map((lp) => `
            <div class="kv-row">
              <span class="kv-label">${esc(lp.name)}（${esc(lp.pos)} · CA ${lp.ovr}/PA ${lp.pa} · 租借至 ${esc(lp.loanClub)} · 已踢 ${lp.loanGames || 0} 场）</span>
              <button class="btn-mini btn-ghost" data-action="fm-recall-loan" data-id="${esc(lp.id)}" type="button">召回</button>
            </div>
          `).join('')}
        </div>
      ` : ''}
    `;
  } else if (sub === 'tactics') {
    bodyHtml = `
      <div class="fm-two-col">
        <div class="card">
          <div class="card-head"><span class="badge-navy">阵型选择（熟练度 ${fm.familiarity || 60}%）</span></div>
          <div class="fm-choice-col">
            ${FM_FORMATIONS.map((f) => `
              <button class="fm-sel-btn ${fm.formationId === f.id ? 'active' : ''}" data-action="fm-formation" data-id="${esc(f.id)}" type="button">
                <strong>${esc(f.label)}</strong>
                <div class="small muted">${esc(f.desc)} · 攻${f.atk >= 0 ? `+${f.atk}` : f.atk} / 守${f.def >= 0 ? `+${f.def}` : f.def}</div>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><span class="badge-navy">战术理念</span></div>
          <div class="fm-choice-col">
            ${FM_TACTICS.map((t) => `
              <button class="fm-sel-btn ${fm.tacticId === t.id ? 'active' : ''}" data-action="fm-tactic" data-id="${esc(t.id)}" type="button">
                <strong>${esc(t.label)}</strong>
                <div class="small muted">${esc(t.desc)} · 体耗 ${t.stamCost}</div>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><span class="badge-navy">精细战术微调指令（1–5 档）</span></div>
        ${FM_SLIDERS.map((s) => {
          const val = fm.sliders?.[s.key] ?? 3;
          return `<div class="fm-slider-row">
            <span class="fm-sl-label"><strong>${esc(s.label)}</strong></span>
            <span class="small muted">${esc(s.low)}</span>
            <div class="fm-sl-btns">${[1, 2, 3, 4, 5].map((n) => `<button class="btn-mini ${val === n ? 'btn-orange' : 'btn-ghost'}" data-action="fm-slider" data-key="${esc(s.key)}" data-val="${n}" type="button">${n}</button>`).join('')}</div>
            <span class="small muted">${esc(s.high)}</span>
          </div>`;
        }).join('')}
      </div>
      <div class="card">
        <div class="card-head"><span class="badge-navy">每周训练重点</span></div>
        <div class="fm-train-grid">
          ${FM_TRAINING_FOCUSES.map((tr) => `
            <button class="fm-sel-btn ${fm.trainingFocus === tr.id ? 'active' : ''}" data-action="fm-training" data-id="${esc(tr.id)}" type="button">
              <strong>${esc(tr.label)}</strong>
              <div class="small muted">${esc(tr.desc)}</div>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  } else if (sub === 'market') {
    const f = fm.scoutFilters || { keyword: '', pos: 'ALL', minOvr: 68, maxAge: 35, maxFee: 150000000, wonderkidOnly: false, freeOnly: false };
    const results = searchFmScoutPool(fm, { ...f, limit: 24 });
    bodyHtml = `
      <div class="card">
        <div class="kv-row">
          <span class="kv-label">${esc(win.badge)} · ${esc(win.label)}</span>
          <span class="kv-val gold tabular">预算 ${formatMoney(fm.budget)}</span>
        </div>
      </div>
      ${fm.incomingOffers?.length ? `
        <div class="card fm-alert-gold">
          <div class="card-head"><span class="badge-orange">📩 其他俱乐部主动报价（待决策）</span></div>
          ${fm.incomingOffers.map((o) => `
            <div class="fm-player-row">
              <div><strong>${esc(o.club)}</strong> 报价 <strong class="gold">${formatMoney(o.fee)}</strong> 求购 <strong>${esc(o.name)}</strong> (${esc(o.pos)}·${o.ovr})</div>
              <div class="fm-pl-acts">
                <button class="btn-mini btn-orange" data-action="fm-offer-resp" data-id="${esc(o.id)}" data-decision="accept" type="button">接受</button>
                <button class="btn-mini btn-navy" data-action="fm-offer-resp" data-id="${esc(o.id)}" data-decision="counter" type="button">加价25%</button>
                <button class="btn-mini btn-ghost" data-action="fm-offer-resp" data-id="${esc(o.id)}" data-decision="reject" type="button">拒绝</button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}
      ${fm.pendingHijack ? `
        <div class="card fm-alert-card">
          <div class="small"><strong>🚨 转会截胡警报！</strong>【${esc(fm.pendingHijack.rival)}】半路报价抢购 <strong>${esc(fm.pendingHijack.name)}</strong>（原报价 ${formatMoney(fm.pendingHijack.origFee)}）！</div>
          <div class="fm-pl-acts mt-6">
            <button class="btn-mini btn-orange" data-action="fm-hijack-resp" data-accept="1" type="button">🔥 加价至 ${formatMoney(fm.pendingHijack.counterFee)} 反截胡</button>
            <button class="btn-mini btn-ghost" data-action="fm-hijack-resp" data-accept="0" type="button">放弃</button>
          </div>
        </div>
      ` : ''}
      <div class="card">
        <div class="card-head"><span class="badge-navy">🎁 球探盲盒抽卡（迷雾误差 PA 区间）</span><span class="pill pill-gold tabular">费用 ${formatMoney(getFmBlindboxCost(fm))}</span></div>
        <div class="small muted mb-6">派球探蹲点挖掘神秘妖人：签约前只显示预估潜力区间，踢满 5 场才揭晓真实天赋（可能刮出 SSR 超巨，也可能看走眼！）</div>
        <div class="btn-row" style="flex-wrap:wrap;gap:5px">
          ${['南美', '非洲', '东亚', '欧洲低级'].map((reg) => `
            <button class="btn-mini btn-navy" data-action="fm-blindbox-scout" data-region="${reg}" type="button" ${fm.budget < getFmBlindboxCost(fm) ? 'disabled' : ''}>🔍 考察${reg}</button>
          `).join('')}
        </div>
        ${(fm.blindboxProspects || []).length ? `
          <div class="mt-8">
            ${fm.blindboxProspects.map((pr) => `
              <div class="fm-player-row">
                <div><strong>${esc(pr.name)}</strong> <span class="small muted">${esc(pr.pos)} · ${pr.age}岁 · ${esc(pr.nat)}</span><div class="small muted">当前 CA <strong>${pr.ovr}</strong> · 迷雾预估 PA <strong class="gold">${pr.fogLo}~${pr.fogHi}?</strong></div></div>
                <button class="btn-mini btn-orange" data-action="fm-blindbox-sign" data-id="${esc(pr.id)}" type="button" ${fm.budget < pr.fee ? 'disabled' : ''}>🎲 ${formatMoney(pr.fee)}</button>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">🔭 全球 1,880+ 真实球员球探搜索</span>
          <button class="btn-mini btn-ghost" data-action="fm-refresh-market" type="button">🔄 刷新推荐/免签</button>
        </div>
        <div class="fm-filter-bar">
          <input id="fm-scout-kw" class="fm-input" placeholder="搜姓名 / 俱乐部 / 国籍" value="${esc(f.keyword)}" />
          <select id="fm-scout-pos" class="fm-input">
            ${['ALL', 'ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'CB', 'GK'].map((pos) => `<option value="${pos}" ${f.pos === pos ? 'selected' : ''}>${pos === 'ALL' ? '全部位置' : pos}</option>`).join('')}
          </select>
          <select id="fm-scout-age" class="fm-input">
            <option value="40" ${Number(f.maxAge) === 40 ? 'selected' : ''}>不限年龄</option>
            <option value="21" ${Number(f.maxAge) === 21 ? 'selected' : ''}>≤21岁</option>
            <option value="24" ${Number(f.maxAge) === 24 ? 'selected' : ''}>≤24岁</option>
            <option value="28" ${Number(f.maxAge) === 28 ? 'selected' : ''}>≤28岁</option>
          </select>
          <select id="fm-scout-ovr" class="fm-input">
            <option value="60" ${Number(f.minOvr) === 60 ? 'selected' : ''}>OVR≥60</option>
            <option value="72" ${Number(f.minOvr) === 72 ? 'selected' : ''}>OVR≥72</option>
            <option value="78" ${Number(f.minOvr) === 78 ? 'selected' : ''}>OVR≥78</option>
            <option value="83" ${Number(f.minOvr) === 83 ? 'selected' : ''}>OVR≥83</option>
          </select>
          <button class="btn-mini ${f.wonderkidOnly ? 'btn-orange' : 'btn-ghost'}" data-action="fm-toggle-filter" data-key="wonderkidOnly" type="button">🌟 仅妖人</button>
          <button class="btn-mini ${f.freeOnly ? 'btn-orange' : 'btn-ghost'}" data-action="fm-toggle-filter" data-key="freeOnly" type="button">🆓 仅免签</button>
          <button class="btn-mini btn-navy" data-action="fm-apply-scout" type="button">筛选</button>
        </div>
        <div class="fm-list-scroll mt-8">
          ${results.map((p) => `
            <div class="fm-player-row">
              <div>
                <strong>${esc(p.name)}</strong> <span class="small muted">${esc(p.pos)} · ${p.age}岁 · ${esc(p.nat)} · ${esc(p.club)}</span>
                <div class="small muted">CA <strong>${p.ovr}</strong> / PA <strong class="gold">${p.pa}</strong> · ${p.isFree ? '<strong class="good">免签 0 元</strong>' : `估价 ${formatMoney(p.fee)}`}</div>
              </div>
              <div class="fm-pl-acts">
                ${p.isFree ? `
                  <button class="btn-mini btn-orange" data-action="fm-buy-player" data-id="${esc(p.id)}" data-mult="1" type="button">免签</button>
                ` : `
                  <button class="btn-mini btn-ghost" data-action="fm-buy-player" data-id="${esc(p.id)}" data-mult="0.88" type="button" ${!win.open ? 'disabled' : ''}>压价88%</button>
                  <button class="btn-mini btn-navy" data-action="fm-buy-sellon" data-id="${esc(p.id)}" type="button" ${!win.open ? 'disabled' : ''} title="首付75%现金+20%未来二转分成">二转75%</button>
                  <button class="btn-mini btn-orange" data-action="fm-buy-player" data-id="${esc(p.id)}" data-mult="1" type="button" ${!win.open ? 'disabled' : ''}>${formatMoney(p.fee)}</button>
                `}
              </div>
            </div>
          `).join('') || '<div class="small muted">无匹配球员，请放宽筛选条件。</div>'}
        </div>
      </div>
      ${fm.worldTransfers?.length ? `
        <div class="card">
          <div class="card-head"><span class="badge-navy">🌐 足坛转会动态播报</span></div>
          ${fm.worldTransfers.slice(0, 6).map((w) => `<div class="fm-news-row">${esc(w.text)}</div>`).join('')}
        </div>
      ` : ''}
    `;
  } else if (sub === 'fixtures') {
    const scorers = [...fm.squad].filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals).slice(0, 6);
    const assists = [...fm.squad].filter((p) => p.assists > 0).sort((a, b) => b.assists - a.assists).slice(0, 6);
    bodyHtml = `
      <div class="fm-two-col">
        <div class="card">
          <div class="card-head"><span class="badge-navy">${esc(fm.league)}积分榜（前 ${fm.targetRank} 达标）</span></div>
          <div class="table-wrap">
            <table class="mini-table">
              <thead><tr><th>#</th><th>球队</th><th>赛</th><th>胜/平/负</th><th>净</th><th>分</th></tr></thead>
              <tbody>
                ${fm.standings.map((t, i) => `
                  <tr class="${t.name === fm.clubName ? 'me' : ''}">
                    <td>${i + 1}</td><td>${esc(t.name)}</td><td>${t.p}</td><td>${t.w}/${t.d}/${t.l}</td>
                    <td>${t.gf - t.ga > 0 ? `+${t.gf - t.ga}` : t.gf - t.ga}</td><td><strong>${t.pts}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <div class="card-head"><span class="badge-navy">多线待踢赛程（下 10 场）</span></div>
          ${(fm.fixtures || []).filter((f) => !f.played).slice(0, 10).map((f) => `
            <div class="kv-row">
              <span class="kv-label"><span class="pill ${f.isKey ? 'pill-gold' : 'pill-navy'}">${esc(f.compLabel)}</span> ${f.isHome ? '主' : '客'} vs <strong>${esc(f.oppName)}</strong></span>
              <span class="small muted">实 ${f.oppStrength}</span>
            </div>
          `).join('') || '<div class="small good">本季全部赛事已结束！请回总览结算。</div>'}
          <div class="card-head mt-10"><span class="badge-navy">👟 全联赛金靴实时竞逐榜</span></div>
          ${getFmLeagueTopScorers(fm).map((r, idx) => `
            <div class="kv-row">
              <span class="kv-label">${r.isMine ? '🔥 ' : ''}#${idx + 1} <strong>${esc(r.name)}</strong>（${esc(r.club)}）</span>
              <span class="kv-val ${r.isMine ? 'gold' : ''} tabular">${r.goals} 球</span>
            </div>
          `).join('')}
          ${(() => {
            const swiss = buildFmEuroSwissTable(fm);
            if (!swiss) return '';
            return `<div class="card-head mt-10"><span class="badge-navy">🌍 欧冠瑞士轮模拟排名（前4直通 / 5-10附加赛）</span></div>
              <div class="table-wrap"><table class="mini-table">
                <thead><tr><th>#</th><th>球队</th><th>赛</th><th>净</th><th>分</th></tr></thead>
                <tbody>${swiss.map((r, i) => `<tr class="${r.isMe ? 'me' : ''}"><td>${i + 1}</td><td>${esc(shortClubName(r.name))}</td><td>${r.p}</td><td>${r.gd >= 0 ? `+${r.gd}` : r.gd}</td><td><strong>${r.pts}</strong></td></tr>`).join('')}</tbody>
              </table></div>`;
          })()}
          <div class="card-head mt-10"><span class="badge-navy">队内射手榜 / 助攻榜</span></div>
          <div class="small">${scorers.map((p) => `⚽ ${esc(p.name)} <strong>${p.goals}</strong>`).join(' · ') || '暂无进球'}</div>
          <div class="small mt-4">${assists.map((p) => `🅰️ ${esc(p.name)} <strong>${p.assists}</strong>`).join(' · ') || '暂无助攻'}</div>
        </div>
      </div>
    `;
  } else if (sub === 'national') {
    const nj = fm.natJob;
    const natOffers = getFmNatOffers(fm);
    const camp = nj?.campaign;
    const nextNatFix = camp?.fixtures?.find((f) => !f.played);
    bodyHtml = nj ? `
      <div class="fm-two-col">
        <div class="card">
          <div class="card-head">
            <span class="badge-navy">${renderFlagSvg(nj.name, 20)} ${esc(nj.name)}国家队 · 双职位兼任中</span>
            <button class="btn-mini btn-red" data-action="fm-nat-resign" type="button">卸任</button>
          </div>
          <div class="kv-row"><span class="kv-label">FIFA 排名 / 所属大洲 / 实力</span><span class="kv-val"><strong>第 ${nj.fifaRank} 位</strong> · ${esc(nj.conf)} · 实力 ${nj.str}</span></div>
          <div class="kv-row"><span class="kv-label">执教战绩</span><span class="kv-val">${nj.caps} 场（${nj.wins}胜 ${nj.draws}平 ${nj.losses}负）</span></div>
          ${camp && camp.phase !== 'eliminated' && camp.phase !== 'champion' && nextNatFix ? `
            <div class="fm-scout-hint mt-8">🏆 <strong>${esc(nextNatFix.label)}</strong> vs <strong>${esc(nextNatFix.oppName)}</strong>（对手实力 ${nextNatFix.oppStr}）</div>
            <div class="fm-btn-grid mt-8">
              <button class="btn-orange" data-action="fm-nat-play" data-order="attack" type="button">🔥 强攻踢完</button>
              <button class="btn-navy" data-action="fm-nat-play" data-order="balanced" type="button">⚖️ 均衡踢完</button>
              <button class="btn-ghost" data-action="fm-nat-play" data-order="defend" type="button">🛡️ 防反稳守</button>
            </div>
          ` : `
            ${camp ? `<div class="small mt-6 ${camp.phase === 'champion' ? 'good' : 'muted'}"><strong>${camp.phase === 'champion' ? `👑 已夺得 ${esc(camp.label)} 冠军！` : `上届 ${esc(camp.label)} 止步淘汰/小组。`}</strong></div>` : ''}
            <div class="fm-btn-grid mt-8">
              <button class="btn-orange" data-action="fm-nat-tour" data-tour="cup" type="button">🏆 出征${esc(nj.cupName)}</button>
              <button class="btn-navy" data-action="fm-nat-tour" data-tour="wc" type="button">👑 出征世界杯</button>
              <button class="btn-orange" data-action="fm-nat-tour" data-tour="olympic" type="button">🏅 出征奥运男足(U23+3超龄)</button>
            </div>
            ${(() => {
              const oc = getFmOlympicCandidates(fm);
              if (!oc.overage.length) return '';
              return `<div class="mt-8" style="padding:7px 9px;border:1px dashed rgba(245,185,66,.7);border-radius:7px;background:rgba(245,185,66,.06)">
                <div class="small mb-4"><strong>🏅 国奥队 3 名超龄球员挑选（已选 ${oc.selected.length}/3）：</strong><span class="muted">不选则自动带前 3 位最高 OVR 老将</span></div>
                <div class="fm-tactic-chips">
                  ${oc.overage.slice(0, 8).map((p) => {
                    const picked = oc.selected.includes(p.name);
                    return `<button class="btn-mini ${picked ? 'btn-orange' : 'btn-ghost'}" data-action="fm-nat-overage" data-name="${esc(p.name)}" type="button">${picked ? '✓ ' : ''}${esc(p.name)}(${p.age}·${p.ovr})</button>`;
                  }).join('')}
                </div>
              </div>`;
            })()}
          `}
          <div class="mt-8">
            <div class="small mb-4"><strong>近期国际战报：</strong></div>
            ${(nj.logs || []).slice(0, 5).map((l) => `<div class="fm-news-row">${esc(l)}</div>`).join('') || '<div class="small muted">尚未进行国际赛事。</div>'}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><span class="badge-navy">📋 真实征召大名单（${nj.squad.length} 人）</span></div>
          <div class="fm-list-scroll">
            ${nj.squad.map((p) => `
              <div class="kv-row">
                <span class="kv-label">${p.starter ? '🟢 ' : '⚪ '}<strong>${esc(p.name)}</strong> (${esc(p.pos)} · ${p.age}岁 · ${esc(p.club)})</span>
                <span class="kv-val gold">CA ${p.ovr}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    ` : `
      <div class="card">
        <div class="card-head"><span class="badge-navy">🌍 兼任国家队主教练（与俱乐部双职位并行！）</span></div>
        <p class="small muted mt-0 mb-8">不影响你继续执教 <strong>${esc(fm.clubName)}</strong>！考取更高等级执教执照并提升声望，即可同时接手世界顶级国家队冲击<strong>欧洲杯 / 亚洲杯 / 美洲杯 / 世界杯</strong>！</p>
        <div class="fm-club-grid">
          ${natOffers.map((t) => `
            <div class="fm-club-card static ${t.eligible ? '' : 'locked'}">
              <div class="fm-club-top"><span class="fm-club-brand">${renderFlagSvg(t.name, 22)}<strong>${esc(t.name)}</strong></span><span class="pill pill-navy">${esc(t.conf)}</span></div>
              <div class="small muted mt-4">FIFA #${t.fifaRank} · 实力 ${t.str} · 需${esc(getFmLicenseMeta(t.minLic).short)} · 声望≥${t.minRep}</div>
              <button class="btn-mini ${t.eligible ? 'btn-orange' : 'btn-ghost'} mt-6 btn-full" data-action="fm-nat-take" data-nat="${esc(t.name)}" type="button" ${t.eligible ? '' : 'disabled'}>${t.eligible ? '🤝 兼任主帅' : esc(t.lockReason)}</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else if (sub === 'club') {
    const wageBill = calcWageBill(fm);
    const wageCap = fm.finances?.wageCap || 2000000;
    const wagePct = Math.min(100, Math.round((wageBill / Math.max(1, wageCap)) * 100));
    bodyHtml = `
      <div class="card">
        <div class="card-head"><span class="badge-navy">俱乐部财政大盘</span></div>
        <div class="fm-kpi-row">
          <div class="fm-kpi"><div class="small muted">转会预算</div><div class="gold"><strong>${formatMoney(fm.budget)}</strong></div></div>
          <div class="fm-kpi"><div class="small muted">俱乐部总现金</div><div><strong>${formatMoney(fm.finances?.balance || 0)}</strong></div></div>
          <div class="fm-kpi"><div class="small muted">周薪总额 / 上限</div><div><strong>${formatMoney(wageBill)}</strong> / ${formatMoney(wageCap)} (${wagePct}%)</div></div>
        </div>
      </div>
      <div class="fm-two-col">
        <div class="card">
          <div class="card-head"><span class="badge-navy">🏗️ 基地与设施扩建</span></div>
          ${FM_FACILITIES.map((def) => {
            const lv = fm.facilities?.[def.key] || 1;
            const cost = Math.round(def.baseCost * Math.pow(1.48, lv - 1));
            return `<div class="fm-player-row">
              <div><strong>${esc(def.label)}</strong> <span class="pill pill-gold">Lv.${lv}/${def.maxLv}</span><div class="small muted">${esc(def.desc)}</div></div>
              <button class="btn-mini btn-orange" data-action="fm-up-facility" data-key="${esc(def.key)}" type="button" ${lv >= def.maxLv ? 'disabled' : ''}>${lv >= def.maxLv ? '满级' : formatMoney(cost)}</button>
            </div>`;
          }).join('')}
        </div>
        <div class="card">
          <div class="card-head"><span class="badge-navy">👔 教练组招聘升级</span></div>
          ${FM_STAFF_ROLES.map((def) => {
            const lv = fm.staff?.[def.key] || 1;
            const cost = Math.round(def.baseCost * Math.pow(1.5, lv - 1));
            return `<div class="fm-player-row">
              <div><strong>${esc(def.label)}</strong> <span class="pill pill-navy">Lv.${lv}/${def.maxLv}</span><div class="small muted">${esc(def.desc)}</div></div>
              <button class="btn-mini btn-navy" data-action="fm-up-staff" data-key="${esc(def.key)}" type="button" ${lv >= def.maxLv ? 'disabled' : ''}>${lv >= def.maxLv ? '顶级' : formatMoney(cost)}</button>
            </div>`;
          }).join('')}
          ${(fm.formerBrothers || []).length ? `
            <div class="mt-8" style="border-top:1px dashed var(--line);padding-top:8px">
              <div class="small mb-6"><strong>🫂 聘请前作老队友进教练组（助理教练+1 / 全队士气+8）</strong></div>
              ${fm.formerBrothers.map((b) => {
                const hired = (fm.hiredBrothers || []).includes(b.name);
                return `<div class="fm-player-row">
                  <div><strong>${esc(b.name)}</strong> <span class="pill pill-soft">友情${b.affinity || 80}</span></div>
                  <button class="btn-mini btn-orange" data-action="fm-hire-brother" data-name="${esc(b.name)}" type="button" ${hired || fm.budget < 4000000 ? 'disabled' : ''}>${hired ? '已任职' : '400万聘请'}</button>
                </div>`;
              }).join('')}
            </div>
          ` : ''}
        </div>
      </div>
      <div class="card">
        <div class="card-head"><span class="badge-navy">📒 近期财政收支明细</span></div>
        ${(fm.finances?.ledger || []).slice(0, 10).map((l) => `
          <div class="kv-row"><span class="kv-label">[${l.year}·R${l.round}] ${esc(l.label)}</span><span class="kv-val ${l.amount >= 0 ? 'good' : 'bad'} tabular">${l.amount >= 0 ? '+' : ''}${formatMoney(l.amount)}</span></div>
        `).join('')}
      </div>
    `;
  } else if (sub === 'jobs') {
    const offers = getFmJobOffers(fm);
    const curLic = getFmLicenseMeta(fm.licenseLv || 1);
    const nextLic = curLic.lv < 5 ? getFmLicenseMeta(curLic.lv + 1) : null;
    const myWins = fm.careerStats?.wins || 0;
    const canStudy = nextLic && myWins >= nextLic.needWins && fm.budget >= nextLic.cost;
    bodyHtml = `
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">🎓 执教执照阶梯（当前：${esc(curLic.name)}）</span>
          <span class="pill pill-gold">战力 +${curLic.strBonus}</span>
        </div>
        <div class="small muted mb-6">${esc(curLic.desc)}</div>
        <div class="fm-tactic-chips mb-8">
          ${FM_LICENSES.map((l) => `<span class="pill ${l.lv <= curLic.lv ? 'pill-green' : 'pill-navy'}">${l.lv <= curLic.lv ? '✅' : '🔒'} Lv.${l.lv} ${esc(l.short)}</span>`).join('')}
        </div>
        ${nextLic ? `
          <div class="kv-row">
            <span class="kv-label">下一级：<strong>${esc(nextLic.name)}</strong>（胜场 ${myWins}/${nextLic.needWins} · 学费 ${formatMoney(nextLic.cost)}）</span>
            <button class="btn-mini ${canStudy ? 'btn-orange' : 'btn-ghost'}" data-action="fm-study-license" type="button" ${canStudy ? '' : 'disabled'}>${canStudy ? '🎓 报名考证升级' : '暂未达标'}</button>
          </div>
          <div class="small muted mt-2">升级效果：${esc(nextLic.desc)} · 声望 +${nextLic.repBonus}</div>
        ` : '<div class="small good"><strong>👑 已达最高等级【欧足联传奇大师级】执教执照！</strong></div>'}
      </div>
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">🌍 全球帅位竞聘市场（声望 ${fm.rep} + 奖杯加成）</span>
          ${fm.status === 'active' ? `<button class="btn-mini btn-red" data-action="fm-resign" type="button">主动辞职</button>` : ''}
        </div>
        <p class="small muted mt-0 mb-8">考取更高执教执照 + 赢得冠军提升声望，即可解锁皇马、曼城、拜仁、巴萨、利物浦等豪门帅位！</p>
        <div class="fm-club-grid">
          ${offers.map((c) => `
            <div class="fm-club-card static ${c.eligible ? '' : 'locked'}">
              <div class="fm-club-top"><span class="fm-club-brand">${renderClubCrestSvg(c.name, 26)}<strong>${esc(c.name)}</strong></span><span class="pill pill-navy">${esc(c.league)}</span></div>
              <div class="small muted mt-4">战力 ${c.strength} · 预算 ${formatMoney(c.budget)} · 声望≥${c.minRep} · 需${esc(c.needLicShort)}</div>
              <button class="btn-mini ${c.eligible ? 'btn-orange' : 'btn-ghost'} mt-6 btn-full" data-action="fm-apply-job" data-club="${esc(c.name)}" type="button" ${c.eligible ? '' : 'disabled'}>${c.eligible ? '立即履新执教' : esc(c.lockReason)}</button>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="card">
        <div class="card-head"><span class="badge-navy">📜 执教履历</span></div>
        ${(fm.jobHistory || []).map((h) => `<div class="kv-row"><span class="kv-label">${esc(h.club)}（${esc(h.league)}）</span><span class="kv-val">${h.fromYear}–${h.toYear || '至今'} · ${esc(h.reason)}</span></div>`).join('')}
      </div>
    `;
  } else {
    const cs = fm.careerStats || {};
    const winRate = cs.matches ? Math.round((cs.wins / cs.matches) * 100) : 0;
    const unlocked = new Set(fm.achievementsUnlocked || []);
    bodyHtml = `
      <div class="photo-banner mb-8" style="background-image:linear-gradient(90deg, rgba(16,22,20,0.72), rgba(16,22,20,0.35)), url('assets/trophy-night.jpg')">
        <div><strong>👑 冠军荣誉殿堂</strong><div class="small" style="color:rgba(255,255,255,0.88)">${esc(fm.coachName)} · 已斩获 ${fm.trophies?.length || 0} 座重磅奖杯</div></div>
      </div>
      <div class="card">
        <div class="card-head"><span class="badge-navy">📊 主帅生涯总览</span></div>
        <div class="fm-kpi-row">
          <div class="fm-kpi"><div class="small muted">执教场次</div><div><strong>${cs.matches || 0} 场</strong></div></div>
          <div class="fm-kpi"><div class="small muted">胜 / 平 / 负</div><div><strong>${cs.wins || 0} / ${cs.draws || 0} / ${cs.losses || 0}</strong></div></div>
          <div class="fm-kpi"><div class="small muted">胜率</div><div class="gold"><strong>${winRate}%</strong></div></div>
          <div class="fm-kpi"><div class="small muted">进 / 失球</div><div><strong>${cs.goalsFor || 0} / ${cs.goalsAgainst || 0}</strong></div></div>
          <div class="fm-kpi"><div class="small muted">三冠王</div><div class="gold"><strong>${cs.trebles || 0}</strong></div></div>
        </div>
      </div>
      <div class="fm-two-col">
        <div class="card">
          <div class="card-head"><span class="badge-navy">🏆 奖杯陈列室（${fm.trophies?.length || 0}）</span></div>
          ${(fm.trophies || []).map((t) => `<div class="kv-row"><span class="kv-label">${esc(t.title)}</span><span class="kv-val">${t.year} · ${esc(t.club)}</span></div>`).join('') || '<div class="small muted">暂未夺冠，加油带队冲击首冠！</div>'}
        </div>
        <div class="card">
          <div class="card-head"><span class="badge-navy">🏅 主帅成就（${unlocked.size}/${FM_ACHIEVEMENTS.length}）</span></div>
          ${FM_ACHIEVEMENTS.map((a) => `
            <div class="kv-row"><span class="kv-label">${unlocked.has(a.id) ? '✅' : '🔒'} <strong>${esc(a.title)}</strong></span><span class="small muted">${esc(a.desc)}</span></div>
          `).join('')}
        </div>
      </div>
      <div class="fm-two-col">
        <div class="card">
          <div class="card-head"><span class="badge-navy">🌟 历届金球奖 & 金童奖殿堂</span></div>
          ${(fm.ballonDorHistory || []).slice(0, 6).map((b) => `
            <div class="kv-row"><span class="kv-label"><strong>${b.year}</strong> · 🌟 ${esc(b.winner?.name || '—')}（${esc(b.winner?.club || '')}）</span><span class="small muted">金童：${esc(b.goldenBoy?.name || '—')}</span></div>
          `).join('') || '<div class="small muted">首个赛季结算后将举办年度金球奖颁奖典礼！</div>'}
        </div>
        <div class="card">
          <div class="card-head">
            <span class="badge-navy">📜 俱乐部队史纪录碑</span>
            <button class="btn-mini btn-ghost" data-action="fm-export-save" type="button">💾 导出备份</button>
          </div>
          <div class="kv-row"><span class="kv-label">最高连胜纪录</span><span class="kv-val gold">${fm.clubRecords?.maxWinStreak || fm.winStreak || 0} 连胜</span></div>
          <div class="kv-row"><span class="kv-label">单季队内进球纪录</span><span class="kv-val">${fm.clubRecords?.topSeasonGoals || 0} 球 ${esc(fm.clubRecords?.topSeasonScorer || '')}</span></div>
          <div class="kv-row"><span class="kv-label">历史最贵引援</span><span class="kv-val gold">${formatMoney(fm.careerStats?.biggestBuy || 0)}</span></div>
        </div>
      </div>
    `;
  }

  return `
    <div class="modal-card fm-modal-card">
      <div class="modal-header orange">
        <div class="fm-header-title">
          <span class="fm-hdr-brand">${renderClubCrestSvg(fm.clubName, 26)} ${esc(fm.clubName)} <small>· ${esc(fm.league)} · ${fm.seasonYear} · 第${rank}名 · 战力${myStr}</small></span>
        </div>
        <div class="fm-header-btns">
          <button class="btn-mini btn-ghost" data-action="fm-switch-club" type="button">换存档</button>
          <button class="btn-mini btn-ghost" data-action="fm-close" type="button">返回球员</button>
        </div>
      </div>
      <div class="modal-body">
        <div class="fm-top-strip">
          <span>执照 <strong>${esc(getFmLicenseMeta(fm.licenseLv || 1).short)}</strong></span>
          ${fm.natJob ? `<span>兼任 <strong>🌍${esc(fm.natJob.name)}</strong></span>` : ''}
          <span>预算 <strong class="gold">${formatMoney(fm.budget)}</strong></span>
          <span>信任 <strong>${fm.boardTrust}%</strong></span>
          <span>声望 <strong>${fm.rep}</strong></span>
          <span>熟练度 <strong>${fm.familiarity || 60}%</strong></span>
          <span>${esc(getFmMomentumInfo(fm).label)}</span>
        </div>
        <div class="subtabs fm-subtabs">
          ${tabs.map((t) => `<button class="subtab-btn ${sub === t.id ? 'active' : ''}" data-action="fm-subtab" data-sub="${t.id}" type="button">${t.label}</button>`).join('')}
        </div>
        ${overlay}
        ${!overlay ? bodyHtml : ''}
      </div>
    </div>
  `;
}
