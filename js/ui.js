// UI 渲染层：严格保持复古网点漫画卡面风格，纯模板渲染 + data-* 事件委托

import {
  ACADEMIES, FAMILY_BACKGROUNDS, BODY_TYPES, PREFERRED_FEET, INJURY_TRAITS, NIGHTLIFE_ITEMS, BOOTS_SHOP,
  RARITY_META, NATIONALITIES, POSITIONS, GK_PLAYSTYLES, GK_PLAYSTYLE_ORDER, POSITION_ORDER,
  STAT_CATEGORIES, TRAIT_POOL, TIER_LABELS, MATCH_SKILLS, SKILL_TIER_BY_LV, TRAINERS,
  PERSONALITY_META, ENDORSEMENTS, COMMERCIAL_GIGS, ASSETS, INVESTMENTS, EMPIRE_UPGRADES, PRO_SERVICES, LICENSE_LEVELS,
  WEDDING_TIERS, AGENTS_POOL,
  PARTNER_CAREERS, FAMILY_PETS, FAMILY_EXPENSE_ITEMS, CHILD_FUND_ITEMS,
  APP_VERSION, CHANGELOG,
} from './config.js?b=93d997a463';
import {
  calcOvr, calcOvrAtPosition, calcGkOvrBreakdown, getGkStyleConfig, calcDailyTrainXp, calcMarketValue, calcRealisticReleaseClause, getStatUpgradeInfo,
  getFixtureSuspendBucket, getSuspendBucketLabel, getSuspendMatchesLeft, getTotalSuspensions,
  formatMoney, formatXp, formatDate, getNextFixture,
  buildPlayerGoals, getPlayerGoldenBootRace,
  isSkillAllowedForPos, getSkillUpgradeCost, clamp,
  ensureCallUpState, getHigherSquadTargets,
  ensureEmpireState, getEmpireUpgradeCost, getProServiceCost,
  getOwnedClubUpgradeCost, calcOwnedClubAnnualDividend, OWNED_CLUB_LEAGUES,
  MAX_OWNED_CLUBS, isPlayingForOwnedClub, calcCurrentClubAcquireInfo,
  COUNTRY_PYRAMIDS, LEAGUE_META_MAP, getCountryPyramid,
  getOwnedClubLeagueLabel, getOwnedClubContinentalName, isOwnedClubInContinental,
  getOwnedClubRoundsCount, listAcquirableClubs,
  calcCommercialGigPayout, calcWorldPlayerMarketPrice, calcOwnedClubTeamOvr,
  CO_INVESTOR_TIERS, getCommercialScheduleMeta, getGigScheduleStatus,
  getBrotherPartners, calcOwnedClubBuybackCost, getSuggestedWorldFriends,
  OWNED_CLUB_SPONSORS, buildOwnedClubLeagueTable, ensureClubLeadership,
  calcGoatLeaderboard, getRecordTrackers,
  ensureFamilyState, getSpouse, calcDivorceCost,
  ensureHomeLifeState, ensurePartnerCareer, getFamilyCashflowPreview, calcWifeFundRelief,
  getWagTargets, getActiveAgent, getHomeAcademyCost, ensureEraRival, getClubPyramidMeta,
  KINGS_LEAGUE_CARDS, KL_REGIONS, KL_MEDIA_DEALS, KL_EXTRA_RULES,
  getKingsLeagueMeta, calcKingsLeagueAnnualRevenue,
  ensureYouthNatState, getNatLadderInfo, pickOverageTeammates, getNationalTeamSquad, syncNationalTeamMetrics,
  getActiveNatTournamentLock, syncCampaignPhaseFromFixtures,
  getLiveWorldPlayer, syncOwnedHomeClubRoster, syncOwnedHomeClubRecords,
  syncOwnedClubProgressToDate, syncAllOwnedClubsProgress, clearNemesisIfFriendly,
  ensureChildTalentMeta,
  getPregnancyInfo, checkDuePregnancies,
  getInvestmentSnapshot,
  ensureEndorsementContracts,
  searchLiveMarketPlayers,
} from './engine.js?b=93d997a463';
import { TACTICS, getTacticalShiftOptions, getTacticalShiftContext, evaluatePreMatchRotation } from './match.js?b=93d997a463';
import { PRESS_QUOTES, isSeniorSquad, canFormRivalry, getRenewalStatus, calcOfferNegotiationChance, getNaturalizationOptions, getPlayerNationalities, getAcquirableNationalities, getTransferWindowStatus, canSignBosmanFree, getClubTransferStrategy, getLeagueScheduleMeta, getActiveSeasonContext, splitHonorsByCategory } from './engine.js?b=93d997a463';
import { searchWorldPlayers, getPlayerWorldRank } from './playerDb.js?b=93d997a463';
import { WORLD_LEAGUES } from './leagues.js?b=93d997a463';
import { renderClubCrestSvg, renderFlagSvg, getClubStadiumInfo } from './realAssets.js?b=93d997a463';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 纯 SVG 六维能力雷达图（零外部依赖、无 NaN 防御）
export function renderStatRadarSvg(state) {
  const st = state?.player?.stats || {};
  const avg = (keys) => {
    const vals = keys.map((k) => Number(st[k] ?? 60)).filter((v) => Number.isFinite(v));
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 60;
  };
  const isGk = state?.player?.position === 'GK';
  const axes = isGk
    ? [
      { label: '扑救', val: clamp(avg(['gkDiving']), 30, 99) },
      { label: '反应', val: clamp(avg(['gkReflexes']), 30, 99) },
      { label: '手型', val: clamp(avg(['gkHandling']), 30, 99) },
      { label: '站位', val: clamp(avg(['gkPositioning']), 30, 99) },
      { label: '出击', val: clamp(avg(['gkKicking']), 30, 99) },
      { label: '心态', val: clamp(avg(['composure', 'decisions', 'longPass']), 30, 99) },
    ]
    : [
      { label: '速度', val: clamp(avg(['acceleration', 'topSpeed', 'burst']), 30, 99) },
      { label: '射门', val: clamp(avg(['finishing', 'longShot', 'shotPower', 'positioning']), 30, 99) },
      { label: '传球', val: clamp(avg(['vision', 'shortPass', 'longPass', 'crossing']), 30, 99) },
      { label: '盘带', val: clamp(avg(['ballControl', 'dribbling', 'agility', 'balance']), 30, 99) },
      { label: '防守', val: clamp(avg(['tackling', 'interceptions', 'marking', 'heading']), 30, 99) },
      { label: '身体', val: clamp(avg(['stamina', 'strength', 'injuryRes']), 30, 99) },
    ];
  const cx = 135;
  const cy = 104;
  const maxR = 68;
  const pt = (i, ratio) => {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / 6;
    return [cx + Math.cos(ang) * maxR * ratio, cy + Math.sin(ang) * maxR * ratio];
  };
  const poly = (ratioFn) => axes.map((a, i) => pt(i, ratioFn(a)).map((n) => n.toFixed(1)).join(',')).join(' ');
  const gridRings = [0.4, 0.6, 0.8, 1.0].map((r) => `<polygon points="${poly(() => r)}" fill="${r === 1 ? 'rgba(24,52,82,0.06)' : 'none'}" stroke="rgba(24,52,82,0.18)" stroke-width="1"/>`).join('');
  const spokes = axes.map((_, i) => {
    const [x, y] = pt(i, 1);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(24,52,82,0.16)" stroke-width="1"/>`;
  }).join('');
  const valPoly = `<polygon points="${poly((a) => Math.max(0.2, a.val / 100))}" fill="rgba(255,107,44,0.28)" stroke="#ff6b2c" stroke-width="2.2"/>`;
  const dots = axes.map((a, i) => {
    const [x, y] = pt(i, Math.max(0.2, a.val / 100));
    const [lx, ly] = pt(i, 1.27);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#ff6b2c" stroke="#fff" stroke-width="1.2"/>
      <text x="${lx.toFixed(1)}" y="${(ly - 2).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="#183452">${a.label}</text>
      <text x="${lx.toFixed(1)}" y="${(ly + 11).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="900" fill="#ff6b2c">${a.val}</text>`;
  }).join('');
  return `<svg viewBox="0 0 270 208" class="stat-radar-svg" role="img" aria-label="六维能力雷达图">${gridRings}${spokes}${valPoly}${dots}</svg>`;
}

// 纯 SVG 历年赛季进球/助攻/均分走势图
export function renderSeasonTrendSvg(state) {
  const hist = (state?.seasonHistory || []).slice(-10);
  if (!hist.length) return '';
  const w = 320;
  const h = 132;
  const padL = 26;
  const padR = 14;
  const padT = 18;
  const padB = 26;
  const iw = w - padL - padR;
  const ih = h - padT - padB;
  const maxGA = Math.max(10, ...hist.map((x) => Math.max(Number(x.goals || 0), Number(x.assists || 0))));
  const xPos = (i) => (hist.length === 1 ? padL + iw / 2 : padL + (i / (hist.length - 1)) * iw);
  const yGA = (v) => padT + ih - (Math.max(0, Number(v || 0)) / maxGA) * ih;
  const goalsPts = hist.map((x, i) => `${xPos(i).toFixed(1)},${yGA(x.goals).toFixed(1)}`).join(' ');
  const astPts = hist.map((x, i) => `${xPos(i).toFixed(1)},${yGA(x.assists).toFixed(1)}`).join(' ');
  const grid = [0, 0.5, 1].map((r) => {
    const yy = padT + ih - r * ih;
    const lv = Math.round(r * maxGA);
    return `<line x1="${padL}" y1="${yy.toFixed(1)}" x2="${w - padR}" y2="${yy.toFixed(1)}" stroke="rgba(24,52,82,0.12)" stroke-dasharray="3,3"/>
      <text x="${padL - 4}" y="${(yy + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="#5b6d80">${lv}</text>`;
  }).join('');
  const nodes = hist.map((x, i) => {
    const cx = xPos(i);
    const yg = yGA(x.goals);
    const ya = yGA(x.assists);
    return `<circle cx="${cx.toFixed(1)}" cy="${yg.toFixed(1)}" r="3.2" fill="#ff6b2c"/>
      <text x="${cx.toFixed(1)}" y="${Math.max(10, yg - 6).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="800" fill="#d94d14">${Number(x.goals || 0)}</text>
      <circle cx="${cx.toFixed(1)}" cy="${ya.toFixed(1)}" r="2.7" fill="#16a34a"/>
      <text x="${cx.toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="9" fill="#46586b">${String(x.year || '').slice(2)}('${Number(x.avgRating ?? 6.5).toFixed(1)})</text>`;
  }).join('');
  return `<div class="season-trend-wrap">
    <div class="flex-between small mb-6">
      <strong>📈 近 ${hist.length} 季进攻曲线</strong>
      <span class="muted"><span style="color:#ff6b2c">● 进球</span> &nbsp;<span style="color:#16a34a">● 助攻</span> &nbsp;横轴：年份(均分)</span>
    </div>
    <svg viewBox="0 0 ${w} ${h}" class="season-trend-svg" role="img" aria-label="历年进球与助攻趋势">
      ${grid}
      ${hist.length > 1 ? `<polyline points="${goalsPts}" fill="none" stroke="#ff6b2c" stroke-width="2.2" stroke-linejoin="round"/>` : ''}
      ${hist.length > 1 ? `<polyline points="${astPts}" fill="none" stroke="#16a34a" stroke-width="1.9" stroke-linejoin="round"/>` : ''}
      ${nodes}
    </svg>
  </div>`;
}

// ==================== 0. 独立游戏封面首页 & 版本更新日志 ====================
export function renderCoverScreen(setup, slotsInfo = [], activeSlot = 1, cloudInfo = null) {
  const slots = Array.isArray(slotsInfo) ? slotsInfo : [];
  const usedCount = slots.filter((s) => !s.empty).length;
  const hasSaved = Boolean(setup?.hasSaved);
  const buildTag = (typeof window !== 'undefined' && window.__GP_BUILD__) ? ` · ${window.__GP_BUILD__}` : '';
  const ci = cloudInfo || null;
  const cloudBadge = ci?.session
    ? `已登录：${esc(ci.session.user?.email || '云端账号')}`
    : (ci?.cfg?.configured ? '登录即可跨设备读取' : '支持 Supabase 同步');
  return `
    <div class="card setup-hero photo-hero" style="min-height:calc(100vh - 56px);display:flex;flex-direction:column;justify-content:space-between;background-image:linear-gradient(180deg, rgba(10,20,16,0.48) 0%, rgba(10,20,16,0.82) 55%, rgba(8,14,12,0.95) 100%), url('assets/hero-stadium.jpg');padding:26px 18px 18px">
      <div class="flex-between" style="align-items:flex-start;gap:8px">
        <span class="pill pill-gold" style="font-size:10.5px;font-weight:900">⚽ 绿茵轨迹</span>
        <div style="display:flex;gap:4px;align-items:center">
          <button type="button" class="pill pill-soft" data-action="force-app-update" title="清除旧缓存并拉取最新版（不删存档）" style="font-size:10.5px;cursor:pointer;border:1px solid rgba(255,255,255,0.35);background:rgba(16,32,48,0.68);color:#fff">🔄</button>
          <button type="button" class="pill pill-soft" data-action="open-changelog" style="font-size:10.5px;cursor:pointer;border:1px solid rgba(255,255,255,0.35);background:rgba(16,32,48,0.68);color:#fff">
            📋 ${esc(APP_VERSION)}${esc(buildTag)} · 更新日志
          </button>
        </div>
      </div>

      <div style="text-align:center;margin:28px 0 22px">
        <div class="setup-logo" data-action="secret-tap" style="cursor:pointer;margin:0 auto 10px" title="绿茵轨迹">⚽</div>
        <h1 class="setup-title" style="color:#fff;font-size:28px;text-shadow:0 3px 12px rgba(0,0,0,0.65);margin-bottom:6px">绿茵轨迹</h1>
        <div style="color:#ffd166;font-weight:900;font-size:13px;letter-spacing:1.5px;margin-bottom:10px">足球球员生涯模拟</div>
        <p class="setup-sub" style="color:rgba(255,255,255,0.88);font-size:12.5px;line-height:1.6">
          从 15 岁青训少年到传奇名宿<br/>
          真实多级别金字塔 · 欧冠两回合加时点球 · 云端跨设备续踢
        </p>
      </div>

      <div style="display:flex;flex-direction:column;gap:9px">
        ${hasSaved ? `
          <button class="btn-orange btn-full" style="padding:13px 14px;font-size:15px" data-action="continue-saved" type="button">
            ▶ 继续游戏 · 槽位 ${activeSlot}（${esc(setup.savedHint)}）
          </button>
        ` : ''}
        <button class="${hasSaved ? 'btn' : 'btn-orange'} btn-full" style="padding:12px 14px;font-size:14.5px;${hasSaved ? 'background:#fff;color:var(--navy);border:2px solid var(--navy)' : ''}" data-action="cover-new-game" type="button">
          🎮 开始新游戏
        </button>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button class="btn" style="padding:11px 8px;background:rgba(255,255,255,0.92);color:var(--navy);border:1.5px solid rgba(255,255,255,0.4);flex-direction:column;gap:2px" data-action="cover-load-local" type="button">
            <span style="font-size:13px;font-weight:900">📂 读取存档</span>
            <span style="font-size:10px;opacity:.75">本地 ${usedCount}/3 · JSON导入</span>
          </button>
          <button class="btn" style="padding:11px 8px;background:rgba(37,99,235,0.92);color:#fff;border:1.5px solid rgba(147,197,253,0.6);flex-direction:column;gap:2px" data-action="cover-load-cloud" type="button">
            <span style="font-size:13px;font-weight:900">☁️ 云端读取</span>
            <span style="font-size:10px;opacity:.9">${cloudBadge}</span>
          </button>
        </div>
        <button class="btn btn-full" style="padding:10px 12px;background:rgba(16,32,48,0.72);color:#fff;border:1.5px solid rgba(255,255,255,0.28)" data-action="open-fm-mode" type="button">
          🎓 足球经理（FM 主帅）模式
        </button>
        <div class="small" style="text-align:center;color:rgba(255,255,255,0.7);margin-top:4px">
          新设备不用先建临时球员，直接点「☁️ 云端读取」登录即可拉取云端存档
        </div>
      </div>
    </div>
  `;
}

export function renderChangelogModal() {
  const buildTag = (typeof window !== 'undefined' && window.__GP_BUILD__) ? ` · ${window.__GP_BUILD__}` : '';
  return `
    <div class="modal-card" style="max-width:480px">
      <div class="modal-header dark">
        <span class="modal-title">📋 版本更新日志（${esc(APP_VERSION)}${esc(buildTag)}）</span>
        <button class="icon-btn" data-action="close-modal" type="button" aria-label="关闭">✕</button>
      </div>
      <div class="modal-body" style="max-height:72vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px">
        ${CHANGELOG.map((entry, idx) => `
          <div class="card compact" style="${idx === 0 ? 'border-color:var(--accent);background:#fff9f2' : ''}">
            <div class="flex-between mb-4">
              <strong style="font-size:13px;color:var(--navy)">${esc(entry.ver)} · ${esc(entry.title)}</strong>
              <span class="pill ${idx === 0 ? 'pill-gold' : 'pill-soft'}" style="font-size:9.5px">${esc(entry.tag)}</span>
            </div>
            <ul style="margin:4px 0 0 16px;padding:0;font-size:11.5px;line-height:1.55;color:#2c3e50">
              ${entry.items.map((it) => `<li style="margin-bottom:2px">${esc(it)}</li>`).join('')}
            </ul>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ==================== 1. 开局创建 & 青训学院概率抽取 ====================
export function renderSetupScreen(setup, slotsInfo = null, activeSlot = 1) {
  const academy = setup.academy;
  const rMeta = academy ? RARITY_META[academy.rarity] : null;
  const family = setup.family;
  const fMeta = family ? RARITY_META[family.rarity] : null;
  const hasSaved = setup.hasSaved;
  const slots = Array.isArray(slotsInfo) ? slotsInfo : [];
  const curSlotInfo = slots.find((s) => s.slot === activeSlot);
  const emptySlotExists = slots.some((s) => s.empty);

  return `
    <div class="card setup-hero photo-hero" style="background-image:linear-gradient(180deg, rgba(16,28,22,0.60) 0%, rgba(16,28,22,0.88) 100%), url('assets/hero-stadium.jpg')">
      <div class="flex-between mb-6">
        <button type="button" class="btn btn-sm" data-action="cover-back" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid rgba(255,255,255,0.35)">← 返回封面</button>
        <button type="button" class="btn btn-sm" data-action="cover-load-cloud" style="background:rgba(37,99,235,0.85);color:#fff;border:1px solid rgba(147,197,253,0.5)">☁️ 云端读取</button>
      </div>
      <div class="setup-logo" data-action="secret-tap" style="cursor:pointer" title="点击开始你的绿茵故事">⚽</div>
      <h1 class="setup-title" style="color:#fff;text-shadow:0 2px 6px rgba(0,0,0,0.6)">绿茵轨迹 · 球员生涯</h1>
      <p class="setup-sub" style="color:rgba(255,255,255,0.92)">
        概率抽取拉玛西亚、卡斯蒂利亚、恒大足校或草根街球起点，<br/>
        真实球场、高清俱乐部队徽与国旗加持，从 15 岁一路冲向金球与退役传奇！
      </p>
      ${hasSaved ? `
        <div class="mt-10">
          <button class="btn-orange btn-full" data-action="continue-saved" type="button">
            ▶ 继续当前槽位 ${activeSlot} 存档（${esc(setup.savedHint)}）
          </button>
        </div>
      ` : ''}
      ${slots.length ? `
        <div class="mt-10" style="background:rgba(12,22,18,0.58);border:1px solid rgba(255,255,255,0.22);border-radius:10px;padding:8px;text-align:left">
          <div class="small" style="color:#fff;font-weight:800;margin-bottom:6px">
            🗂️ 选择存档槽位（当前目标：槽位 ${activeSlot}${curSlotInfo && !curSlotInfo.empty ? (emptySlotExists ? ' · 开新档将自动存入空槽位保护老档！' : ' · 3 个槽位已满，开新档前会先弹窗确认') : ' · 空槽位，可安全开新档'}）
          </div>
          <div class="slot-grid">
            ${slots.map((s) => `
              <button type="button" class="slot-card ${s.slot === activeSlot ? 'active' : ''}" data-action="slot-switch" data-slot="${s.slot}">
                <div class="flex-between">
                  <strong>槽位 ${s.slot}</strong>
                  <span class="pill ${s.slot === activeSlot ? 'pill-gold' : 'pill-soft'}" style="font-size:10px">${s.slot === activeSlot ? '已选中' : s.empty ? '空' : '读取'}</span>
                </div>
                ${s.empty
                  ? `<div class="small muted mt-6">空槽位 · 可开新档</div>`
                  : `<div class="small mt-6"><strong>${esc(s.name)}</strong> · ${s.pos} · ${s.age}岁</div>
                     <div class="small muted tabular">${esc(s.club)} · ${s.goals}球</div>`}
              </button>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </div>

    <div class="card">
      <div class="card-head">
        <span class="badge-navy">第 1 步 · 球员档案</span>
        <button class="btn btn-sm" data-action="setup-random-name" type="button">🎲 随机名</button>
      </div>

      <div class="form-field">
        <label class="form-label" for="setup-name">球员姓名</label>
        <input id="setup-name" class="text-input" type="text" maxlength="14" placeholder="输入球员名字" value="${esc(setup.name)}" />
      </div>

      <div class="form-field">
        <label class="form-label" for="setup-nat">第一国籍 / 初始效力国家队（共 ${NATIONALITIES.length} 国）</label>
        <select id="setup-nat" class="select-input">
          ${['亚洲', '欧洲', '南美', '非洲', '北美'].map((region) => {
            const grp = NATIONALITIES.filter((n) => n.label === region);
            if (!grp.length) return '';
            return `<optgroup label="${region}（${grp.length}国）">${grp.map((n) => `
              <option value="${n.code}" ${setup.natCode === n.code ? 'selected' : ''}>
                ${n.name}（FIFA第${n.fifaRank}位 · 基准OVR ${n.baseOvr}）
              </option>
            `).join('')}</optgroup>`;
          }).join('')}
        </select>
      </div>

      <div class="form-field">
        <div class="form-label">
          <span>额外国籍（可选 · 多国籍护照，最多再选 12 个）</span>
          <span class="small muted">${(setup.extraNatCodes || []).length ? `已选 ${(setup.extraNatCodes || []).length + 1} 国籍` : '单一国籍 · 可下滑选择'}</span>
        </div>
        <div class="pos-pick-grid" style="grid-template-columns:repeat(auto-fill,minmax(74px,1fr));max-height:190px;overflow-y:auto;padding:2px">
          ${NATIONALITIES.filter((n) => n.code !== setup.natCode).map((n) => {
            const on = (setup.extraNatCodes || []).includes(n.code);
            return `
              <button type="button" class="pos-pick-btn ${on ? 'active' : ''}" style="${on ? 'background:var(--navy);border-color:var(--ink);color:#fff' : ''}" data-action="setup-extra-nat" data-code="${n.code}">
                <div style="display:flex;align-items:center;justify-content:center;gap:3px">${renderFlagSvg(n.name, 14)}<span>${n.name}</span></div>
                <div style="font-size:10px;opacity:.8">${on ? '✓已持' : `${n.label} #${n.fifaRank}`}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="form-field mb-0">
        <div class="form-label">
          <span>主打位置</span>
          <span class="small muted">核心属性升级半价 ★</span>
        </div>
        <div class="pos-pick-grid">
          ${POSITION_ORDER.map((code) => {
            const p = POSITIONS[code];
            return `
              <button type="button" class="pos-pick-btn ${setup.position === code ? 'active' : ''}" data-action="setup-pos" data-pos="${code}">
                <div>${code}</div>
                <div style="font-size:10px;opacity:.85">${p.short}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
      <div class="form-field mt-8">
        <div class="form-label">
          <span>副位置 1 / 2 / 3（可选，多面手更易抢首发！）</span>
          <span class="small muted">${(setup.secondaryPositions || []).length}/3</span>
        </div>
        <div class="pos-pick-grid">
          ${POSITION_ORDER.map((code) => {
            const p = POSITIONS[code];
            const isMain = setup.position === code;
            const secIdx = (setup.secondaryPositions || []).indexOf(code);
            return `
              <button type="button" class="pos-pick-btn ${secIdx >= 0 ? 'active' : ''}" style="${isMain ? 'opacity:.35;cursor:not-allowed' : secIdx >= 0 ? 'background:var(--navy);border-color:var(--ink);color:#fff' : ''}" data-action="setup-sec-pos" data-pos="${code}" ${isMain ? 'disabled' : ''}>
                <div>${code}${secIdx >= 0 ? ` <span style="font-size:9px">副${secIdx + 1}</span>` : ''}</div>
                <div style="font-size:10px;opacity:.85">${isMain ? '主位' : p.short}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
      <div class="form-field mt-8 mb-0">
        <div class="form-label">
          <span>身体天赋与体检档案</span>
          <button class="btn btn-sm" data-action="setup-roll-physical" type="button">🎲 重测体检</button>
        </div>
        ${setup.physical ? `
          <div class="card dashed compact" style="background:var(--bg-soft)">
            <div class="flex-between">
              <strong style="font-size:13px">${esc(setup.physical.bodyTypeName)} · <span class="tabular">${setup.physical.heightCm}cm / ${setup.physical.weightKg}kg</span></strong>
              <span class="pill ${RARITY_META[setup.physical.injuryTraitRarity]?.pillClass || 'pill-soft'}">${esc(setup.physical.injuryTraitName)}</span>
            </div>
            <div class="small muted mt-6">
              惯用脚：<strong>${esc(setup.physical.preferredFootName)}</strong>（${esc(setup.physical.footDesc)}）
            </div>
            <div class="small muted mt-6">
              ${esc(setup.physical.bodyDesc)} · 伤病率 ×${setup.physical.injuryMult}
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px">
              <select id="setup-pick-body" class="select-input" style="font-size:12px;padding:6px 8px">
                ${BODY_TYPES.map((b) => `<option value="${b.id}" ${setup.physical.bodyTypeId === b.id ? 'selected' : ''}>${b.name}</option>`).join('')}
              </select>
              <select id="setup-pick-foot" class="select-input" style="font-size:12px;padding:6px 8px">
                ${PREFERRED_FEET.map((f) => `<option value="${f.id}" ${setup.physical.preferredFootId === f.id ? 'selected' : ''}>${f.name}</option>`).join('')}
              </select>
            </div>
          </div>
        ` : ''}
      </div>
      <div class="form-field mt-8 mb-0">
        <div class="form-label">
          <span>开局 4 大位置技能抽取（随位置变化）</span>
          <button class="btn btn-sm" data-action="setup-roll-skills" type="button" ${setup.skillRerollsLeft <= 0 ? 'disabled' : ''}>
            🎲 重抽(${setup.skillRerollsLeft})
          </button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          ${(setup.startingSkills || []).map((sk) => `
            <div class="card dashed compact" style="background:var(--bg-card);padding:8px">
              <div class="flex-between" style="gap:4px">
                <strong style="font-size:12px">${esc(sk.icon)} ${esc(sk.name)}</strong>
                <span class="pill ${sk.tierCls}" style="font-size:9.5px;padding:1px 6px">${esc(sk.tierLabel)}</span>
              </div>
              <div class="small muted" style="font-size:10px;margin-top:4px;line-height:1.3">Lv.${sk.lv} · ${esc(sk.desc.slice(0, 18))}…</div>
            </div>
          `).join('')}
        </div>
        <div class="small muted mt-6">每过 1–2 个赛季还会触发<strong>技能突破 3 选 1</strong>，可领悟新技能或升阶（青铜 → 白银 → 黄金 → 钻石）！</div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <span class="badge-navy">第 2 步 · 家庭出身抽取</span>
        <span class="pill pill-gold">剩余重抽 ${setup.familyRerollsLeft} 次</span>
      </div>

      <div class="gacha-stage ${family ? `tier-${family.rarity}` : ''} ${setup.isFamilyRolling ? 'rolling' : ''}">
        ${family ? `
          <span class="pill ${fMeta.pillClass}">${esc(family.icon)} ${family.rarity === 'SSR' ? '天胡出身' : family.rarity === 'R' ? '稳健家庭' : '逆袭剧本'}</span>
          <div class="gacha-academy-name">${esc(family.name)}</div>
          <p class="gacha-desc">${esc(family.desc)}</p>
          <div class="gacha-bonus-list">
            ${family.bonusLabels.map((b) => `<span class="pill ${b.includes('紧') || b.includes('微薄') ? 'pill-red' : 'pill-green'}">${esc(b)}</span>`).join('')}
          </div>
        ` : `
          <div style="font-size:30px;margin-bottom:6px">🏠</div>
          <div style="font-weight:900;font-size:15px">抽取你的原生家庭与家境</div>
          <p class="gacha-desc mt-6">可能是豪门富二代、足球世家，也可能是买不起球鞋的寒门天才——不同家境有专属剧情与成长倍率！</p>
        `}
      </div>

      <div class="btn-row mt-10">
        <button class="btn-orange" data-action="setup-roll-family" type="button" ${setup.isFamilyRolling || (family && setup.familyRerollsLeft <= 0) ? 'disabled' : ''}>
          ${family ? (setup.familyRerollsLeft > 0 ? `🎲 重抽出身（余${setup.familyRerollsLeft}次）` : '已用完免费重抽') : '✨ 立即抽取家庭出身'}
        </button>
      </div>

      <details class="mt-10">
        <summary class="small muted" style="cursor:pointer;font-weight:800">想指定家境？点此展开自选</summary>
        <div class="mt-6">
          <select id="setup-pick-family" class="select-input">
            <option value="">-- 手动选择家庭出身 --</option>
            ${FAMILY_BACKGROUNDS.map((f) => `
              <option value="${f.id}" ${family && family.id === f.id ? 'selected' : ''}>
                ${f.icon} ${f.name}（${f.bonusLabels[0]} · ${f.bonusLabels[1]}）
              </option>
            `).join('')}
          </select>
        </div>
      </details>
    </div>

    <div class="card">
      <div class="card-head">
        <span class="badge-navy">第 3 步 · 青训学院抽取</span>
        <span class="pill pill-gold">剩余免费重抽 ${setup.rerollsLeft} 次</span>
      </div>

      <div class="academy-odds">
        <div class="odds-chip odds-ssr">SSR 8%</div>
        <div class="odds-chip odds-sr">SR 20%</div>
        <div class="odds-chip odds-r">R 36%</div>
        <div class="odds-chip odds-n">N 36%</div>
      </div>

      <div class="gacha-stage mt-10 ${academy ? `tier-${academy.rarity}` : ''} ${setup.isRolling ? 'rolling' : ''}">
        ${academy ? `
          <span class="pill ${rMeta.pillClass}">${rMeta.label}</span>
          <div class="gacha-academy-name">${esc(academy.name)}</div>
          <div class="small muted"><strong>${esc(academy.clubName)}</strong> · ${esc(academy.league)}</div>
          <p class="gacha-desc mt-6">${esc(academy.desc)}</p>
          <div class="gacha-bonus-list">
            ${academy.bonusLabels.map((b) => `<span class="pill pill-green">${esc(b)}</span>`).join('')}
          </div>
        ` : `
          <div style="font-size:32px;margin-bottom:6px">🎴</div>
          <div style="font-weight:900;font-size:15px">点击下方按钮抽取你的青训出身</div>
          <p class="gacha-desc mt-6">含拉玛西亚、卡斯蒂利亚、阿贾克斯、多特蒙德、恒大足校、鲁能泰山、街头野球场等 14 大青训！</p>
        `}
      </div>

      <div class="btn-row mt-10">
        <button class="btn-orange" data-action="setup-roll" type="button" ${setup.isRolling || (academy && setup.rerollsLeft <= 0) ? 'disabled' : ''}>
          ${academy ? (setup.rerollsLeft > 0 ? `🎲 重抽青训（余${setup.rerollsLeft}次）` : '已用完免费重抽') : '✨ 立即抽取青训学院'}
        </button>
      </div>

      <details class="mt-10">
        <summary class="small muted" style="cursor:pointer;font-weight:800">想指定体验某所青训？点此展开自选</summary>
        <div class="mt-6">
          <select id="setup-pick-academy" class="select-input">
            <option value="">-- 手动选择学院 --</option>
            ${ACADEMIES.map((a) => `
              <option value="${a.id}" ${academy && academy.id === a.id ? 'selected' : ''}>
                [${a.rarity}] ${a.name}（${a.clubName}）
              </option>
            `).join('')}
          </select>
        </div>
      </details>
    </div>

    <button class="btn-primary-bar" data-action="setup-start" type="button" ${!academy || !family || setup.isRolling || setup.isFamilyRolling ? 'disabled' : ''}>
      ${academy && family ? `${esc(family.icon)} ${esc(family.name)} · 签约 ${esc(academy.name)} ▶` : !family ? '请先抽取家庭出身' : '请先抽取青训学院'}
    </button>
  `;
}

// ==================== 2. 属性页（参考截图 #1 / #2 / #3） ====================
export function renderAttrTab(state) {
  const p = state.player;
  const ovr = calcOvr(p);
  const posMeta = POSITIONS[p.position] || POSITIONS.ST;
  const nat = state.nat;
  const sub = state.subTabs.attr;
  const xpPct = Math.min(100, Math.round((p.xpTotal / p.xpToNext) * 100));
  const dailyXp = calcDailyTrainXp(state);
  const poolPct = Math.min(100, Math.round(((p.xpPool % 10000) / 10000) * 100));

  const heroCard = `
    <div class="card">
      <div class="hero-row">
        <div class="pos-square">
          <span class="pos-square-code">${p.position}</span>
          <span class="pos-square-sub">${posMeta.short}</span>
        </div>
        <div class="hero-main">
          <div class="hero-ovr-line">
            <span class="hero-ovr tabular">${ovr}</span>
            <span class="badge-dark">${p.position}</span>
            ${(p.secondaryPositions || []).map((sc, i) => `<span class="pill pill-soft" style="font-size:10px" title="副位置 ${i + 1}">${sc}</span>`).join('')}
            <span class="pill pill-gold tabular">Lv.${p.level}</span>
            ${state.club.isCaptain ? `<span class="pill pill-diamond">队长 C</span>` : ''}
          </div>
          <div class="hero-name-line">
            <span class="hero-name">${esc(p.name)}</span>
            <span class="pill pill-gold tabular">${p.jersey} 号</span>
            ${p.injuryDays > 0 ? `<span class="pill pill-red">伤缺 ${p.injuryDays}天</span>` : ''}
            ${getTotalSuspensions(state) > 0 ? `<span class="pill pill-red">🟥 停赛 ${getTotalSuspensions(state)}场</span>` : ''}
          </div>
          <div class="hero-sub">${(() => {
            const held = getPlayerNationalities(state);
            if (held.length <= 1) return `${renderFlagSvg(nat.name, 20)} ${esc(nat.name)}`;
            const flags = held.slice(0, 4).map((x) => renderFlagSvg(x.name, 17)).join(' ');
            const label = held.length === 2 ? `${nat.name}/${held[1].name}双国籍` : `${held.length}国籍(${held.slice(0, 3).map((x) => x.name).join('/')}${held.length > 3 ? '…' : ''})`;
            return `${flags} ${esc(label)}`;
          })()} · ${p.age}岁 · ${renderClubCrestSvg(state.club.name, 18)} ${esc(state.club.name)}${p.familyName ? ` · ${esc(p.familyName)}` : ''}</div>
          ${p.heightCm ? `<div class="small muted tabular" style="margin-top:2px">${p.heightCm}cm · ${p.weightKg}kg · ${esc(p.bodyTypeName || '')} · ${esc(p.preferredFootName || '右脚')}</div>` : ''}
        </div>
      </div>

      <div class="hero-stats-strip tabular">
        <span>士气 <strong>${p.morale}</strong></span>
        <span>体能 <strong>${p.stamina}</strong></span>
        <span>存款 <strong>${formatMoney(p.cash)}</strong></span>
        <span>技能点 <strong style="color:var(--purple)">${p.skillPts}</strong></span>
      </div>

      <div class="hero-xp-block">
        <div class="hero-xp-top">
          <span>升级进度</span>
          <span class="tabular">还差 ${Math.max(0, p.xpToNext - p.xpTotal).toLocaleString('zh-CN')} 经验</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${xpPct}%"></div>
        </div>
        <div class="small muted mt-6">升级奖励：<strong>经验池 +5000</strong> · <strong>技能点 +1</strong></div>
      </div>
    </div>

    <div class="trait-row">
      ${Object.entries(p.skills || {}).slice(0, 4).map(([sid, lv]) => {
        const sk = MATCH_SKILLS.find((x) => x.id === sid);
        const tier = SKILL_TIER_BY_LV[lv] || SKILL_TIER_BY_LV[1];
        if (!sk) return '';
        return `<span class="pill ${tier.cls}" title="${esc(sk.desc)}">${esc(sk.icon)} ${esc(sk.name)} · ${tier.label}</span>`;
      }).join('')}
      <span class="pill ${RARITY_META[p.academyRarity]?.pillClass || 'pill-soft'}">${esc(p.academyName)}</span>
      ${p.familyName ? `<span class="pill ${RARITY_META[p.familyRarity]?.pillClass || 'pill-soft'}">${esc(p.familyIcon || '')} ${esc(p.familyName)}</span>` : ''}
      ${p.injuryTraitName ? `<span class="pill ${p.injuryTraitName === '玻璃人' ? 'pill-red' : RARITY_META[p.injuryTraitRarity]?.pillClass || 'pill-soft'}">${esc(p.injuryTraitName)}</span>` : ''}
    </div>

    ${(() => {
      const isGk = p.position === 'GK';
      const goals = buildPlayerGoals(state);
      const boot = getPlayerGoldenBootRace(state);
      const myRank = boot.findIndex((r) => r.isMe) + 1;
      const raceTitle = isGk ? '金手套榜' : '金靴榜';
      const raceIcon = isGk ? '🧤 金手套竞逐（零封）' : '👟 金靴竞逐';
      const raceUnit = isGk ? '零封' : '球';
      return `
        <div class="card">
          <div class="card-head">
            <span class="badge-navy">🎯 当前冲刺目标</span>
            <span class="pill pill-gold tabular">${raceTitle}第 ${myRank}</span>
          </div>
          <div class="goals-strip compact">
            ${goals.map((g) => `
              <div class="goal-chip">
                <div class="goal-chip-top"><span>${esc(g.label)}</span></div>
                <div class="goal-chip-bar"><div class="goal-chip-fill" style="width:${g.pct}%"></div></div>
                <div class="small muted tabular" style="font-size:10px;margin-top:2px">${esc(g.text)}</div>
              </div>
            `).join('')}
          </div>
          <div class="small muted mt-6">
            ${raceIcon}：${boot.slice(0, 4).map((r, i) => `${r.isMe ? `<strong style="color:var(--accent)">#${i + 1} ${esc(r.name)}(${r.goals}${raceUnit})</strong>` : `#${i + 1} ${esc(r.name)}(${r.goals})`}`).join(' · ')}
          </div>
        </div>
      `;
    })()}

    <div class="subtabs">
      ${[
        ['growth', '成长'],
        ['trainers', '训练师'],
        ['personality', '性格'],
        ['skills', `技能${p.skillPts > 0 ? `(${p.skillPts})` : ''}`],
        ['positions', '位置'],
        ['scout', '球探'],
      ].map(([id, label]) => `
        <button type="button" class="subtab ${sub === id ? 'active' : ''}" data-action="subtab" data-main="attr" data-sub="${id}">${label}</button>
      `).join('')}
    </div>
  `;

  if (sub === 'growth') {
    const orderedCats = p.position === 'GK'
      ? [STAT_CATEGORIES.find((c) => c.id === 'goalkeeping'), ...STAT_CATEGORIES.filter((c) => c.id !== 'goalkeeping')].filter(Boolean)
      : STAT_CATEGORIES;
    const activeCat = orderedCats.find((c) => c.id === state.selectedStatCat) || orderedCats[0];
    const corePosMeta = POSITIONS[p.position] || POSITIONS.ST;
    const gkStyleCfg = p.position === 'GK' ? getGkStyleConfig(p) : null;
    const coreKeysList = gkStyleCfg ? gkStyleCfg.core : corePosMeta.core;
    const coreLabels = coreKeysList.map((k) => {
      for (const cat of STAT_CATEGORIES) {
        const hit = cat.stats.find((s) => s.key === k);
        if (hit) return `★${hit.name}`;
      }
      return k;
    }).join(' · ');
    return `
      ${heroCard}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">日常训练</span>
          <button class="btn btn-sm btn-orange" data-action="drink-nrg" type="button" ${p.stamina >= 100 || p.cash < 3500 ? 'disabled' : ''}>🥤 NRG能量饮(3.5k)</button>
        </div>
        <p class="muted mb-6">
          非比赛日自动训练：每日 <strong>+${dailyXp} 经验</strong>入池，攒着不花不浪费——在下方属性列表手动加点。
        </p>
        <div class="flex-between mb-6">
          <span class="small" style="font-weight:800">经验池刻度</span>
          <span class="small tabular" style="font-weight:900">${formatXp(p.xpPool)}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill green" style="width:${p.xpPool >= 10000 ? 100 : poolPct}%"></div>
        </div>
        <div class="small muted mt-6">满 1 格 = 10000 经验；属性越高每点越贵（80+ ×2 / 90+ ×4 / 96+ ×8）。</div>
      </div>

      <div class="card compact">
        <div class="card-head">
          <span class="badge-navy">🕸️ 六维能力雷达图</span>
          <div style="display:flex;align-items:center;gap:6px">
            <span class="pill pill-gold tabular">OVR ${ovr}</span>
            <button class="btn btn-sm btn-orange" data-action="export-toty-card" type="button">📸 导出TOTY卡</button>
          </div>
        </div>
        ${p.generation > 1 ? `<div class="small mb-6" style="color:var(--purple);font-weight:800">👑 第 ${p.generation} 代星二代传承 · 父亲：${esc(state.legacyRecords?.parentName || '传奇球王')}</div>` : ''}
        ${renderStatRadarSvg(state)}
        ${p.position === 'GK' ? `<div class="small muted mt-4" style="text-align:center">注：第 6 轴「心态」仅作参考，门将总评仅计入上方 5 项扑救属性</div>` : ''}
      </div>

      <div class="card">
        <div class="card-head">
          <span class="badge-navy">⭐ 球场关系网 & 战靴（NSS经典）</span>
        </div>
        <div class="stat-list">
          ${[
            ['主帅信任', state.relations?.boss ?? 58],
            ['队友默契', state.relations?.teammates ?? 60],
            ['球迷口碑', state.relations?.fans ?? 52],
            ['赞助商', state.relations?.sponsors ?? 50],
          ].map(([label, v]) => `
            <div class="stat-top">
              <div class="stat-name" style="min-width:62px;font-size:12px">${label}</div>
              <div class="stat-bar-wrap"><div class="progress-track"><div class="progress-fill ${v >= 75 ? 'green' : 'blue'}" style="width:${v}%"></div></div></div>
              <div class="stat-val tabular" style="min-width:28px;font-size:12px">${v}</div>
            </div>
          `).join('')}
        </div>
        <div class="btn-row mt-8">
          <button class="btn btn-sm" data-action="nss-social" data-kind="team_dinner" type="button">🥩 请队聚餐(1.5万)</button>
          <button class="btn btn-sm" data-action="nss-social" data-kind="fan_sign" type="button">✍️ 球迷签名</button>
          <button class="btn btn-sm" data-action="nss-social" data-kind="boss_chat" type="button">📋 找主帅加练</button>
        </div>
        <div class="small" style="font-weight:800;margin:10px 0 6px">👟 定制战靴（永久加成比赛关键球）</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          ${BOOTS_SHOP.map((b) => {
            const owned = (state.ownedBoots || ['basic']).includes(b.id);
            const eq = (state.equippedBoots || 'basic') === b.id;
            return `
              <button type="button" class="btn btn-sm ${eq ? 'btn-orange' : ''}" data-action="buy-boots" data-id="${b.id}" style="flex-direction:column;gap:2px;padding:6px">
                <span style="font-size:11.5px">${eq ? '✓ ' : ''}${esc(b.name.slice(0, 6))}</span>
                <span style="font-size:10px;opacity:.85">+${b.bonus}% · ${owned ? (eq ? '穿戴中' : '换上') : formatMoney(b.cost)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="badge-navy">属性详情</span>
          <span class="pill pill-gold tabular">经验池 ${p.xpPool.toLocaleString('zh-CN')}</span>
        </div>

        <div class="small muted mb-6" style="padding:6px 8px;border-radius:7px;background:rgba(24,52,82,0.06);line-height:1.45">
          ${gkStyleCfg ? `${gkStyleCfg.icon} <strong>${esc(gkStyleCfg.name)}加点指南</strong>（标 ★ 核心 ×0.65，关联项 ×0.85）` : `🎯 <strong>${esc(corePosMeta.name)}核心加点指南</strong>（标 ★ 享半价）`}：<strong style="color:var(--orange)">${coreLabels}</strong>
          ${gkStyleCfg
            ? `<br/><span>${esc(gkStyleCfg.desc)} 参考球星：<strong>${esc(gkStyleCfg.refs)}</strong>；所有计分属性<strong>全部接入门将实战判定</strong>，且<strong>不受外场无关属性守恒锁死</strong>！</span>`
            : '<br/><span>门将属性位于末尾「🧤 门将」页签（外场总评不计入门将属性）。</span>'}
        </div>

        ${gkStyleCfg ? (() => {
          const bd = calcGkOvrBreakdown(p);
          const gkW = gkStyleCfg.weights;
          const styleCards = GK_PLAYSTYLE_ORDER.map((sid) => {
            const sc = GK_PLAYSTYLES[sid];
            const preOvr = calcGkOvrBreakdown(p, sid).ovr;
            const active = gkStyleCfg.id === sid;
            return `<button type="button" class="btn btn-sm ${active ? 'btn-orange' : ''}" data-action="set-gk-style" data-style="${sid}" style="flex-direction:column;gap:1px;padding:6px 4px;line-height:1.25">
              <span style="font-size:11.5px;font-weight:900">${sc.icon} ${sc.short} ${preOvr}</span>
              <span style="font-size:9.5px;opacity:.82">${esc(sc.refs.split(' / ')[0])}系</span>
            </button>`;
          }).join('');
          return `
            <div class="mb-8" style="padding:8px;border-radius:8px;border:1.5px solid var(--navy);background:#fff9f2">
              <div class="flex-between mb-6">
                <span class="small" style="font-weight:900;color:var(--navy)">📐 门将总评构成 · ${esc(gkStyleCfg.name)}</span>
                <span class="pill pill-gold tabular">OVR ${bd.ovr}</span>
              </div>
              <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin-bottom:6px">
                ${styleCards}
              </div>
              <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin-bottom:6px">
                ${(bd.groups || []).map((g) => `
                  <div style="padding:4px 6px;border-radius:6px;background:rgba(24,52,82,0.06);font-size:11px;display:flex;justify-content:space-between;gap:4px">
                    <span style="font-weight:800;color:var(--navy)">${esc(g.label)} ${g.weightPct}%</span>
                    <strong class="tabular">+${g.contrib.toFixed(1)}</strong>
                  </div>
                `).join('')}
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));gap:4px">
                ${bd.terms.map((t) => `
                  <div style="padding:3px 5px;border-radius:6px;background:#fff;border:1px solid rgba(24,52,82,0.16);font-size:10.5px">
                    <div style="font-weight:800;color:var(--navy)">${esc(t.name)} <span style="color:var(--orange)">${t.weightPct}%</span></div>
                    <div class="tabular muted">${t.val} → <strong>+${t.contrib.toFixed(1)}</strong></div>
                  </div>
                `).join('')}
              </div>
              <div class="small muted tabular mt-6">
                综合基础分 <strong>${bd.base.toFixed(1)}</strong> ${bd.famMod >= 0 ? `+ 门将熟练度(${bd.fam}) <strong>+${bd.famMod}</strong>` : `- 客串守门惩罚(熟练${bd.fam}) <strong>${Math.abs(bd.famMod)}</strong>`} = <strong>${(bd.base + bd.famMod).toFixed(1)}</strong>（取整 OVR ${bd.ovr}） · 扑救五维占 <strong>${Math.round(['gkReflexes','gkDiving','gkHandling','gkPositioning','gkKicking'].reduce((s,k)=>s+(gkW[k]||0),0)*100)}%</strong>
              </div>
            </div>
          `;
        })() : ''}

        <div class="subtabs">
          ${orderedCats.map((c) => {
            const isGkTab = c.id === 'goalkeeping';
            const gkPctSum = gkStyleCfg ? Math.round(['gkReflexes','gkDiving','gkHandling','gkPositioning','gkKicking'].reduce((s,k)=>s+(gkStyleCfg.weights[k]||0),0)*100) : 0;
            const tabLabel = isGkTab ? (gkStyleCfg ? `🧤 门将(${gkPctSum}%)` : '🧤 门将') : c.name;
            const hasGkWeight = Boolean(gkStyleCfg) && c.stats.some((s) => gkStyleCfg.weights[s.key]);
            const tabTitle = gkStyleCfg && !isGkTab
              ? (hasGkWeight ? `包含${gkStyleCfg.name}比例计分与实战联动属性（不受外场守恒锁死）` : '外场专属属性（不影响当前门将总评）')
              : '';
            return `<button type="button" class="subtab ${(activeCat.id === c.id) ? 'active' : ''}" data-action="stat-cat" data-cat="${c.id}" ${tabTitle ? `title="${tabTitle}"` : ''}>${tabLabel}</button>`;
          }).join('')}
        </div>

        ${gkStyleCfg && activeCat.id !== 'goalkeeping' ? (() => {
          const hitNames = activeCat.stats.filter((s) => gkStyleCfg.weights[s.key]).map((s) => `${s.name}(${Math.round(gkStyleCfg.weights[s.key] * 100)}%)`);
          return hitNames.length
            ? `<div class="small mt-6 mb-4" style="padding:5px 8px;border-radius:6px;background:#eefaf0;color:#1f6430;border:1px solid #9fd3ac">
                💡 本页含【${esc(gkStyleCfg.name)}】<strong>比例计分项</strong>：<strong>${hitNames.join('、')}</strong>（已接入门将实战判定，<strong>自由加点不被外场属性锁死</strong>）。
              </div>`
            : `<div class="small mt-6 mb-4" style="padding:5px 8px;border-radius:6px;background:rgba(24,52,82,0.06);color:var(--navy);border:1px solid rgba(24,52,82,0.18)">
                ℹ️ 本页为纯外场属性，<strong>不影响当前门将总评</strong>（可切换「出球型 / 门卫型」或按喜好自由选点）。
              </div>`;
        })() : ''}

        <div class="stat-list">
          ${activeCat.stats.map((s) => {
            const info = getStatUpgradeInfo(p, s.key);
            const pct = Math.min(100, Math.round((info.current / 99) * 100));
            const gkWeightPct = gkStyleCfg && gkStyleCfg.weights[s.key]
              ? Math.round(gkStyleCfg.weights[s.key] * 100)
              : 0;
            return `
              <div class="stat-row">
                <div class="stat-top">
                  <div class="stat-name">
                    ${info.isCore ? `<span class="stat-star" title="核心属性半价">★</span>` : ''}
                    <span>${s.name}</span>
                    ${gkWeightPct ? `<span class="pill pill-gold tabular" style="font-size:9.5px;padding:1px 4px;margin-left:3px">${gkWeightPct}%</span>` : ''}
                  </div>
                  <div class="stat-bar-wrap">
                    <div class="progress-track">
                      <div class="progress-fill blue" style="width:${pct}%"></div>
                    </div>
                  </div>
                  <div class="stat-val tabular">${info.current}/${info.cap}</div>
                  <button type="button" class="btn btn-sm ${info.canAfford ? 'btn-orange' : ''}" data-action="upgrade-stat" data-stat="${s.key}" ${info.canAfford ? '' : 'disabled'}>+1</button>
                </div>
                <div class="stat-desc">
                  ${esc(s.desc)}
                  ${info.atCap
                    ? `<span class="cap-hint">已达当前潜力上限</span>`
                    : info.blockedByBalance
                      ? `<span class="cap-hint">需先补强同组最低项（当前 ${info.catMin}，差值上限 15）</span>`
                      : `<span class="stat-cost">+1 需 ${formatXp(info.cost)} 经验</span> ${p.position === 'GK' ? (info.isCore ? '（★门将核心 ×0.65）' : info.isGkWeightedSub ? '（门将关联 ×0.85）' : '（外场项 ×1.6）') : (info.isCore ? '（★核心半价）' : '（非核心 ×1.6）')}`
                  }
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  if (sub === 'trainers') {
    return `
      ${heroCard}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">私人训练师团队</span>
          <span class="pill pill-gold tabular">存款 ${formatMoney(p.cash)}</span>
        </div>
        <div class="stat-list">
          ${TRAINERS.map((tr) => {
            const lv = state.trainers[tr.id] || 0;
            const cost = Math.round(tr.baseCost * Math.pow(1.75, lv));
            const maxed = lv >= tr.maxLv;
            return `
              <div class="skill-card ${lv > 0 ? 'unlocked' : ''}">
                <div class="skill-head">
                  <div class="skill-title"><span>${tr.icon}</span><span>${tr.name}</span></div>
                  <span class="pill ${lv > 0 ? 'pill-green' : 'pill-soft'} tabular">Lv.${lv}/${tr.maxLv}</span>
                </div>
                <div class="skill-desc">${esc(tr.effect)}</div>
                <div class="skill-foot">
                  <span class="small muted">${maxed ? '已达到顶级水准' : `升级费用：${formatMoney(cost)}`}</span>
                  <button type="button" class="btn btn-sm btn-orange" data-action="upgrade-trainer" data-id="${tr.id}" ${maxed || p.cash < cost ? 'disabled' : ''}>
                    ${maxed ? '满级' : lv === 0 ? '聘请' : '升级'}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  if (sub === 'personality') {
    return `
      ${heroCard}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">球员性格画像</span>
          <span class="small muted">由生涯事件塑造</span>
        </div>
        <div class="stat-list">
          ${PERSONALITY_META.map((pm) => {
            const v = state.personality[pm.key] || 50;
            return `
              <div class="stat-row">
                <div class="stat-top">
                  <div class="stat-name">${pm.name}</div>
                  <div class="stat-bar-wrap">
                    <div class="progress-track">
                      <div class="progress-fill ${v >= 70 ? 'green' : 'blue'}" style="width:${v}%"></div>
                    </div>
                  </div>
                  <div class="stat-val tabular">${v}</div>
                </div>
                <div class="stat-desc">${esc(pm.desc)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  if (sub === 'skills') {
    const allowedSkills = MATCH_SKILLS.filter((sk) => isSkillAllowedForPos(sk, p.position, p.secondaryPositions || []));
    const unlockedCount = allowedSkills.filter((sk) => (p.skills[sk.id] || 0) > 0).length;
    const sorted = [...allowedSkills].sort((a, b) => Number((p.skills[b.id] || 0) > 0) - Number((p.skills[a.id] || 0) > 0) || (p.skills[b.id] || 0) - (p.skills[a.id] || 0));
    return `
      ${heroCard}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">比赛主动技能（${p.position}${(p.secondaryPositions || []).length ? `/${p.secondaryPositions.join('/')}` : ''} 专属池 · ${unlockedCount}/${allowedSkills.length}）</span>
          <span class="pill pill-diamond tabular">可用技能点 ${p.skillPts}</span>
        </div>
        <p class="muted mb-6">已按你的主/副位置严格筛选（全库共 <strong>${MATCH_SKILLS.length} 个技能</strong>，门将专属绝技不会混入前锋池）。已采用均衡耗点：<strong>Lv.1–5 各 1 点，Lv.6 至尊 2 点</strong>，多余点数可随时兑换经验或执教声望！</p>
        ${p.skillPts > 0 ? `
          <div class="btn-row mb-8" style="flex-wrap:wrap;gap:6px;padding:6px 8px;background:rgba(120,85,204,0.08);border-radius:8px">
            <span class="small" style="font-weight:800;color:var(--purple)">♻️ 溢出技能点兑换：</span>
            <button type="button" class="btn btn-sm btn-ghost" data-action="exchange-skill-pt" data-kind="xp">1点 → +8万经验池</button>
            <button type="button" class="btn btn-sm btn-ghost" data-action="exchange-skill-pt" data-kind="rep">1点 → +5声望/+6名气</button>
          </div>
        ` : ''}
        <div class="stat-list">
          ${sorted.map((sk) => {
            const lv = p.skills[sk.id] || 0;
            const maxed = lv >= sk.maxLv;
            const need = getSkillUpgradeCost(sk, lv);
            const bonus = lv > 0 ? sk.baseBonus + (lv - 1) * sk.bonusPerLv : sk.baseBonus;
            return `
              <div class="skill-card ${lv > 0 ? 'unlocked' : ''}">
                <div class="skill-head">
                  <div class="skill-title"><span>${sk.icon}</span><span>${sk.name}</span> <span class="pill pill-soft" style="font-size:9.5px">${sk.positions.slice(0, 3).join('/')}</span></div>
                  <span class="pill ${lv > 0 ? (SKILL_TIER_BY_LV[lv]?.cls || 'pill-diamond') : 'pill-soft'} tabular">${lv > 0 ? `${SKILL_TIER_BY_LV[lv]?.label || ''} · Lv.${lv}/${sk.maxLv}` : '未解锁'}</span>
                </div>
                <div class="skill-desc">${esc(sk.desc)}</div>
                <div class="skill-foot">
                  <span class="small" style="font-weight:800;color:var(--purple)">${lv > 0 ? `当前成功率 +${bonus}%` : `解锁后 +${bonus}%`}</span>
                  <button type="button" class="btn btn-sm ${p.skillPts >= need && !maxed ? 'btn-orange' : ''}" data-action="upgrade-skill" data-id="${sk.id}" ${maxed || p.skillPts < need ? 'disabled' : ''}>
                    ${maxed ? '至尊满级' : lv === 0 ? `领悟(${need}点)` : `升Lv.${lv + 1}(${need}点)`}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  if (sub === 'positions') {
    const secs = Array.isArray(p.secondaryPositions) ? p.secondaryPositions : [];
    return `
      ${heroCard}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">多位置体系 · 主位 + 副1/2/3</span>
          <span class="pill pill-gold tabular">经验池 ${formatXp(p.xpPool)}</span>
        </div>
        <div class="card dashed compact mb-8" style="background:var(--bg-soft)">
          <div class="small" style="line-height:1.6">
            主位置：<span class="pill pill-gold">${p.position} · ${esc(POSITIONS[p.position]?.name || '')}（评 ${calcOvrAtPosition(p, p.position)}）</span>
            <br/>
            副位置：${[0, 1, 2].map((i) => secs[i]
              ? `<span class="pill pill-soft" style="margin-right:4px">副${i + 1} ${secs[i]}（评 ${calcOvrAtPosition(p, secs[i])}）</span>`
              : `<span class="muted" style="margin-right:6px">副${i + 1} 未选</span>`
            ).join('')}
            ${state.club.assignedPos && state.club.assignedPos !== p.position ? `<br/><span style="color:#1f6430;font-weight:800">💡 教练当前优先让你客串/首发于【${state.club.assignedPos}】位置（该位真实评分 ${calcOvrAtPosition(p, state.club.assignedPos)}）！</span>` : ''}
          </div>
        </div>
        <p class="muted mb-6">
          最多可选 <strong>3 个副位置</strong>，<strong>每个位置均按专属属性独立计算真实总评</strong>（门将副位踢前锋按射门/跑位/速度等外场属性计算，绝不沿用门将评分！）。投入 <strong>4k 经验</strong>提升熟练度 +10。
        </p>
        <div class="pos-grid">
          ${POSITION_ORDER.map((code) => {
            const pm = POSITIONS[code];
            const fam = p.posFamiliarity[code] || 0;
            const posOvr = calcOvrAtPosition(p, code);
            const isCur = p.position === code;
            const secIdx = secs.indexOf(code);
            return `
              <div class="pos-train-row">
                <div class="pos-train-label ${isCur ? 'current' : ''}">
                  <span>${pm.name}${isCur ? '（主）' : secIdx >= 0 ? `（副${secIdx + 1}）` : ''}</span>
                  <span class="tabular" style="color:var(--navy)">评 <strong>${posOvr}</strong> · 熟练 ${fam}</span>
                </div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">
                  ${!isCur ? `<button type="button" class="btn btn-sm ${secIdx >= 0 ? 'btn-orange' : ''}" data-action="toggle-sec-pos" data-pos="${code}">${secIdx >= 0 ? '移出副位' : '+副位'}</button>` : ''}
                  ${!isCur && (secIdx >= 0 || fam >= 35) ? `<button type="button" class="btn btn-sm btn-navy" data-action="switch-pos" data-pos="${code}">设为主</button>` : ''}
                  <button type="button" class="btn btn-sm" data-action="train-pos" data-pos="${code}" ${p.xpPool < 4000 || fam >= 100 ? 'disabled' : ''}>
                    +4k
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // scout
  const heat = p.scoutHeat;
  const evalText = heat >= 75 ? '多支顶级球会已派出球探常驻观战，随时可能递上天价报价！'
    : heat >= 45 ? '已有次级/顶级联赛球探注意到你，在德比与杯赛里多刷高光吧。'
      : '球探关注度尚低，继续在比赛里进球、拿高分就能迅速吸引目光。';
  return `
    ${heroCard}
    <div class="card">
      <div class="card-head">
        <span class="badge-navy">球探热度与评估</span>
        <span class="pill ${heat >= 60 ? 'pill-diamond' : 'pill-soft'} tabular">${heat} / 100</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill ${heat >= 60 ? '' : 'blue'}" style="width:${heat}%"></div>
      </div>
      <p class="muted mt-8">${evalText}</p>
      <div class="kv-row mt-8"><span class="kv-label">当前身价估值</span><span class="kv-val gold tabular">${formatMoney(calcMarketValue(state))}</span></div>
      <div class="kv-row"><span class="kv-label">当前青训/俱乐部</span><span class="kv-val">${esc(state.club.name)}（T${state.club.tier}）</span></div>
      <div class="kv-row"><span class="kv-label">队内竞争状态</span><span class="kv-val">${state.club.roleStatus === 'starter' ? '绝对主力首发' : state.club.roleStatus === 'sub' ? '重要轮换替补' : '梯队候补观察'}</span></div>
      ${(() => {
        const win = getTransferWindowStatus(state.date);
        const cls = win.isDeadlineDay ? 'pill-red' : win.isOpen ? 'pill-green' : 'pill-soft';
        const txt = win.isDeadlineDay ? `🔥 ${win.label}·压哨剩${win.daysLeft}天` : win.isOpen ? `🟢 ${win.label}·剩${win.daysLeft}天` : `🔒 闭窗期·距${win.nextWindowName}${win.daysToNext}天`;
        return `<div class="kv-row"><span class="kv-label">转会窗口状态</span><span class="pill ${cls}">${txt}</span></div>`;
      })()}
      <div class="mt-10">
        <button class="btn-orange btn-full" data-action="ask-agent-offers" type="button">🔍 联系经纪人打探转会报价</button>
      </div>
    </div>
  `;
}

// ==================== 3. 俱乐部页（参考截图 #5） ====================
export function renderClubTab(state) {
  const sub = state.subTabs.club;
  const myRank = state.standings.findIndex((r) => r.isMe) + 1;
  const club = state.club;

  const header = `
    <div class="subtabs">
      ${[
        ['squad', '阵容'],
        ['table', '积分榜'],
        ['contract', '合同'],
        ['transfer', `租借/转会${state.transferOffers.length ? `(${state.transferOffers.length})` : ''}`],
        ['teammates', '队友'],
        ['worlddb', '球员库(1万)'],
        ['leagues', '30大联赛'],
      ].map(([id, label]) => `
        <button type="button" class="subtab ${sub === id ? 'active' : ''}" data-action="subtab" data-main="club" data-sub="${id}">${label}</button>
      `).join('')}
    </div>

    <div class="card">
      <div class="hero-row">
        <div class="crest-frame">
          ${renderClubCrestSvg(club.name, 52)}
          <span class="pos-square-sub">T${club.tier}</span>
        </div>
        <div class="hero-main">
          <div class="hero-name" style="font-size:18px">${esc(club.name)}</div>
          <div class="hero-sub">
            ${esc(club.league)} · <span class="pill pill-soft" style="font-size:10px;padding:1px 6px">${esc(getLeagueScheduleMeta(club).shortLabel)}</span> · 联赛第 <strong style="color:var(--accent)">${myRank}</strong> 位 · 实力 <strong class="tabular">${club.strength}</strong>
          </div>
          <div class="small muted mt-2">🏟️ ${esc(getClubStadiumInfo(club.name).name)}（容 ${getClubStadiumInfo(club.name).cap} 人）</div>
          <div class="hero-sub mt-4">
            梯队：<span class="pill pill-gold">${esc(club.squadLevel || '一线队')}</span> ·
            你的地位：<span class="pill ${club.roleStatus === 'starter' ? 'pill-green' : 'pill-soft'}">
              ${club.roleStatus === 'starter' ? '首发主力' : club.roleStatus === 'sub' ? '主要替补' : '梯队候补'}
            </span>
          </div>
        </div>
      </div>
    </div>
  `;

  const cus = ensureCallUpState(state);
  const higherTargets = getHigherSquadTargets(state);
  const callUpBanner = state.pendingFirstTeamCall ? (() => {
    const call = state.pendingFirstTeamCall;
    const trustNow = cus.upperTrust[call.targetLevel] || 0;
    const isGkPos = state.player.position === 'GK';
    const roleLabel = call.roleType === 'starter'
      ? (isGkPos ? '临危首发（守门）' : '临危首发')
      : (isGkPos ? '替补二门（一门伤退/直红救急）' : '替补奇兵（约58\'登场）');
    const bonus = call.tempWageBonus || call.fixture?.tempBonus || 0;
    return `
      <div class="card" style="background:linear-gradient(135deg,#efeafd,#fdf2d4);border-color:#4c27a3">
        <div class="card-head">
          <span class="badge-orange" style="background:var(--purple)">🌟 ${call.tiersSkipped >= 2 ? `跨 ${call.tiersSkipped} 级破格抽调` : '上级临时抽调'}</span>
          <span class="pill pill-gold">${esc(call.targetLevel)} · ${(call.spellMatches || 1) > 1 ? `连续${call.spellMatches}场` : '1场救急'}</span>
        </div>
        <p class="small" style="margin:0 0 6px;color:var(--ink);line-height:1.45">
          <strong>${esc(call.clubName)}</strong> 发出临时抽调函：${esc(call.reason || '上级梯队临时救急')}。<br/>
          对手：<strong>vs ${esc(call.fixture.oppName)}</strong>（实力 ${call.fixture.oppStrength}）· 角色：<strong>${roleLabel}</strong>${bonus ? ` · 津贴 <strong>+${formatMoney(bonus)}</strong>` : ''}
        </p>
        <div class="flex-between small muted" style="margin-bottom:4px">
          <span>该队主帅信任</span>
          <span class="tabular"><strong>${trustNow}</strong>/55（达标且评分≥7.0 可转正）</span>
        </div>
        <div class="progress-track mb-6"><div class="progress-fill ${trustNow >= 40 ? 'green' : 'blue'}" style="width:${Math.min(100, Math.round((trustNow / 55) * 100))}%"></div></div>
        <div class="btn-row mt-6">
          <button class="btn-orange btn-sm" data-action="accept-callup-match" type="button" style="flex:1">✅ 接受抽调报到</button>
          <button class="btn-ghost btn-sm" data-action="decline-callup-match" type="button">婉拒留队</button>
        </div>
      </div>
    `;
  })() : (higherTargets.length ? (() => {
    const first = higherTargets[0];
    const reqCd = cus.requestCooldownUntil && state.date < cus.requestCooldownUntil && !state.godMode;
    const recentHist = (cus.history || []).slice(0, 3);
    return `
      <div class="card compact">
        <div class="card-head">
          <span class="badge-navy">🪜 上级抽调通道</span>
          <span class="pill pill-soft tabular">累计 ${cus.stats.apps}场 · ${cus.stats.goals}球${cus.stats.assists}助</span>
        </div>
        ${higherTargets.slice(0, 3).map((t) => {
          const tr = cus.upperTrust[t.id] || 0;
          return `
            <div style="margin-bottom:6px">
              <div class="flex-between small">
                <span><strong>${esc(t.label)}</strong>${t.tiersSkipped >= 2 ? ` <span class="muted">（跨${t.tiersSkipped}级）</span>` : ''}</span>
                <span class="muted tabular">信任 ${tr}/55 · 门槛 ${t.minOvr} OVR</span>
              </div>
              <div class="progress-track" style="margin-top:3px"><div class="progress-fill ${tr >= 40 ? 'green' : 'blue'}" style="width:${Math.min(100, Math.round((tr / 55) * 100))}%"></div></div>
            </div>
          `;
        }).join('')}
        ${recentHist.length ? `
          <div class="small muted mt-6" style="line-height:1.45">
            最近记录：${recentHist.map((h) => `${esc(h.targetLevel)} vs ${esc(h.oppName)}（${esc(h.score)}${h.promoted ? ' 🚀转正' : ''}）`).join(' · ')}
          </div>
        ` : `<div class="small muted mt-6">赛场表现爆炸、推进时上级伤病潮/杯赛轮换/国际周都可能触发临时抽调，也可主动自荐试训。</div>`}
        <div class="btn-row mt-8">
          <button class="btn-ghost btn-sm" data-action="request-temp-callup" data-target="${esc(first.id)}" type="button" ${reqCd ? 'disabled' : ''}>
            ${reqCd ? `自荐冷却至 ${cus.requestCooldownUntil}` : `🙋 自荐【${esc(first.label)}】试训`}
          </button>
          ${higherTargets.length > 1 ? `
            <button class="btn-ghost btn-sm" data-action="request-temp-callup" data-target="${esc(higherTargets[higherTargets.length - 1].id)}" type="button" ${reqCd ? 'disabled' : ''}>
              ⚡ 跨级自荐【${esc(higherTargets[higherTargets.length - 1].label)}】
            </button>
          ` : ''}
        </div>
      </div>
    `;
  })() : '');

  if (sub === 'teammates') {
    const soldNames = new Set(
      (state.clubTransfers || [])
        .filter((t) => t.dir === 'out' && !(state.clubTransfers || []).some((x) => x.dir === 'in' && x.name === t.name && x.date > t.date))
        .map((t) => t.name)
    );
    const seen = new Set();
    const mates = [...(club.squad || []), ...(club.bench || [])].filter((m) => {
      if (m.isMe) return false;
      if (soldNames.has(m.name) && !(club.squad || []).includes(m)) return false;
      if (seen.has(m.name)) return false;
      seen.add(m.name);
      return true;
    }).sort((a, b) => ((b.isNewSigning || b.isYouthPromo || b.isLoanReturn) ? 1 : 0) - ((a.isNewSigning || a.isYouthPromo || a.isLoanReturn) ? 1 : 0) || ((b.injuryDays || 0) > 0 ? 1 : 0) - ((a.injuryDays || 0) > 0 ? 1 : 0) || b.ovr - a.ovr);
    const best = mates.filter((m) => (m.affinity ?? 58) >= 75).length;
    const injuredList = mates.filter((m) => (m.injuryDays || 0) > 0);
    const newList = mates.filter((m) => m.isNewSigning);
    return `
      ${header}
      ${state.player.injuryDays > 0 || injuredList.length ? `
        <div class="card compact" style="background:#fff1ec;border-color:var(--red)">
          <div class="card-head">
            <span class="badge-orange" style="background:var(--red)">🏥 队内伤病名单</span>
            <span class="pill pill-red tabular">${injuredList.length + (state.player.injuryDays > 0 ? 1 : 0)} 人</span>
          </div>
          <div class="small" style="line-height:1.55">
            ${state.player.injuryDays > 0 ? `<div><strong>你（${esc(state.player.name)}）</strong>：伤缺 <strong class="tabular">${state.player.injuryDays}</strong> 天（推进「度假回血」加速恢复！）</div>` : ''}
            ${injuredList.map((m) => `<div><strong>${esc(m.name)}</strong>（${esc(m.label)} · ${m.ovr}）：预计伤缺 <strong class="tabular">${m.injuryDays}</strong> 天</div>`).join('')}
          </div>
        </div>
      ` : ''}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">🤝 更衣室队友（${mates.length} 人）</span>
          <div class="btn-row" style="gap:4px">
            ${newList.length ? `<span class="pill pill-diamond tabular">新援 ${newList.length}</span>` : ''}
            <span class="pill pill-green tabular">死党 ${best}</span>
          </div>
        </div>
        <p class="small muted mb-6">关系 ≥ 75 成为<strong>死党兄弟</strong>，比赛更爱给你传球！新加盟队友置顶显示，已转会离队球员自动移除。</p>
        <div class="stat-list">
          ${mates.map((m) => {
            const aff = m.affinity ?? 58;
            const relTag = aff >= 75 ? ['死党兄弟', 'pill-green'] : aff >= 55 ? ['默契搭档', 'pill-soft'] : aff >= 35 ? ['普通队友', 'pill-gold'] : ['有点不合', 'pill-red'];
            return `
              <div class="skill-card unlocked">
                <div class="skill-head">
                  <div class="skill-title">
                    ${m.isOldFriend ? '<span class="pill pill-green">🤝 老友</span>' : m.isLoanReturn ? '<span class="pill pill-gold">📥 归队</span>' : m.isYouthPromo ? '<span class="pill pill-gold">🌟 青训</span>' : m.isNewSigning ? '<span class="pill pill-diamond">🆕 新援</span>' : ''}
                    <span>${esc(m.name)}</span>
                    <span class="pill pill-soft">${esc(m.label)} · ${m.ovr}${m.pa && (m.isYouthPromo || m.isLoanReturn) ? `/潜${m.pa}` : ''}</span>
                    ${(m.injuryDays || 0) > 0 ? `<span class="pill pill-red tabular">🏥 ${m.injuryDays}天</span>` : ''}
                  </div>
                  <span class="pill ${relTag[1]} tabular">${relTag[0]} ${aff}</span>
                </div>
                <div class="progress-track"><div class="progress-fill ${aff >= 75 ? 'green' : aff < 35 ? 'red' : 'blue'}" style="width:${aff}%"></div></div>
                <div class="btn-row mt-6">
                  <button class="btn btn-sm" data-action="tm-interact" data-id="${m.id}" data-kind="coffee" type="button">☕ 喝咖啡(+12)</button>
                  <button class="btn btn-sm btn-orange" data-action="tm-interact" data-id="${m.id}" data-kind="gift" type="button">🎁 请客(8k·+20)</button>
                  <button class="btn btn-sm" data-action="tm-interact" data-id="${m.id}" data-kind="clash" type="button">🔥 叫板较劲</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
      ${(() => {
        const curNames = new Set(mates.map((m) => m.origName || m.name));
        const extFriends = getBrotherPartners(state).filter((b) => !curNames.has(b.name));
        const sugFriends = getSuggestedWorldFriends(state, 6);
        const mixerCd = state.friendMixerCd && state.date < state.friendMixerCd && !state.godMode;
        return `
          <div class="card">
            <div class="card-head">
              <span class="badge-navy">🌍 跨队好友与兄弟圈（${extFriends.length} 人）</span>
              <button class="btn btn-sm btn-orange" data-action="host-star-mixer" type="button" ${mixerCd ? 'disabled' : ''}>${mixerCd ? `饭局冷却至${state.friendMixerCd}` : '🥂 球星饭局(+3人)'}</button>
            </div>
            ${extFriends.length ? `
              <div class="stat-list mb-8">
                ${extFriends.map((f) => `
                  <div class="flex-between" style="padding:6px 8px;border:1.5px solid rgba(23,26,28,.12);border-radius:7px;background:var(--bg-soft);gap:6px">
                    <div style="font-size:12px;min-width:0">
                      <strong>${esc(f.name)}</strong>
                      <span class="pill ${f.isWorldFriend ? 'pill-diamond' : 'pill-soft'}" style="font-size:10px;margin-left:3px">${f.isWorldFriend ? '足坛好友' : '转会老友'}</span>
                      <span class="pill ${f.affinity >= 75 ? 'pill-green' : 'pill-gold'} tabular" style="font-size:10px;margin-left:3px">友情 ${f.affinity}</span>
                      <div class="small muted">${esc(f.currentClub)} · ${f.ovr} OVR${f.isCoOwner ? ` · <strong>联合老板 ${f.coOwnedPct}%</strong>` : ''}</div>
                    </div>
                    <div class="btn-row" style="gap:4px">
                      <button class="btn btn-sm" data-action="dyn-friend-interact" data-name="${esc(f.name)}" data-kind="coffee" type="button">☕+10</button>
                      <button class="btn btn-sm btn-orange" data-action="dyn-friend-interact" data-name="${esc(f.name)}" data-kind="gift" type="button" ${state.player.cash < 15000 ? 'disabled' : ''}>🎁1.5w</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : `<div class="small muted mb-6">暂未结识跨队好友。去下方结交同国籍国脚或海外巨星，日后可拉他们一起买俱乐部/做生意！</div>`}
            <div class="flex-between mb-6">
              <strong style="font-size:12px">🌐 动态结交新球星好友</strong>
              <button class="btn btn-sm btn-ghost" data-action="refresh-friend-pool" type="button">🔄 换一批</button>
            </div>
            <div class="stat-list">
              ${sugFriends.map((sf) => `
                <div class="flex-between" style="padding:5px 8px;border:1px dashed rgba(23,26,28,.2);border-radius:7px;gap:6px">
                  <div style="font-size:12px;min-width:0">
                    <strong>${esc(sf.name)}</strong> <span class="muted">(${esc(sf.pos)}·${sf.ovr} · ${esc(sf.relationHint)})</span>
                    <div class="small muted">${esc(sf.club)} · ${esc(sf.nat)}</div>
                  </div>
                  <button class="btn btn-sm btn-orange" data-action="meet-world-friend" data-name="${esc(sf.name)}" type="button" ${state.player.cash < sf.meetCost ? 'disabled' : ''}>结交(${formatMoney(sf.meetCost)})</button>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      })()}
    `;
  }

  if (sub === 'leagues') {
    const regions = ['欧洲', '亚洲', '南美', '北美', '非洲', '大洋洲/亚足联'];
    return `
      ${header}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">🌎 全球 ${WORLD_LEAGUES.length} 大真实联赛</span>
          <span class="pill pill-gold">含日职联/沙特/中超/五大联赛</span>
        </div>
        ${regions.map((rg) => {
          const items = WORLD_LEAGUES.filter((l) => l.region === rg);
          if (!items.length) return '';
          return `
            <div class="small" style="font-weight:900;color:var(--navy);margin:10px 0 5px">${rg}（${items.length} 个联赛）</div>
            <div class="stat-list">
              ${items.map((l) => `
                <div class="ticker-item">
                  <div class="flex-between">
                    <strong>${esc(l.name)}</strong>
                    <span class="pill pill-soft tabular">${l.teams}队 · ${l.rounds}轮</span>
                  </div>
                  <div class="small muted mt-6">${esc(l.sampleClubs.slice(0, 6).join(' · '))}${l.sampleClubs.length > 6 ? ' …' : ''}</div>
                </div>
              `).join('')}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  if (sub === 'worlddb') {
    const dbFilter = state.dbFilter || 'top';
    const dbQuery = state.dbQuery || '';
    const myOvr = calcOvr(state.player);
    const myRank = getPlayerWorldRank(myOvr);
    const list = searchLiveMarketPlayers(state, { query: dbQuery, filter: dbFilter }, dbQuery ? 45 : 65);
    // 把玩家本人也真正合并进「世界前45」榜单中并高亮！
    const mergedList = [...list];
    if (dbFilter === 'top' && !dbQuery && !mergedList.some((w) => w.name === state.player.name && w.isMe)) {
      if (myRank.rank <= 45) {
        mergedList.splice(Math.max(0, myRank.rank - 1), 0, {
          rank: myRank.rank, name: state.player.name, pos: state.player.position,
          club: state.club.name, age: state.player.age, ovr: myOvr, pa: 99, real: true, isMe: true,
        });
      }
    }
    return `
      ${header}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">🌍 世界球员库（共 ${myRank.total.toLocaleString('zh-CN')} 人）</span>
          <span class="pill pill-diamond tabular">你当前第 ${myRank.rank} 位</span>
        </div>
        <div class="form-field mb-6">
          <input id="world-db-search" class="text-input" style="font-size:12.5px;padding:7px 10px" type="text" placeholder="搜索球员名 / 俱乐部 / 国家（如：亚马尔、姆巴佩、武磊）" value="${esc(dbQuery)}" />
        </div>
        <div class="subtabs mb-6">
          <button type="button" class="subtab ${dbFilter === 'top' ? 'active' : ''}" data-action="db-filter" data-filter="top">世界前45</button>
          <button type="button" class="subtab ${dbFilter === 'real' ? 'active' : ''}" data-action="db-filter" data-filter="real">真实球星</button>
          <button type="button" class="subtab ${dbFilter === 'wonderkid' ? 'active' : ''}" data-action="db-filter" data-filter="wonderkid">U20妖人</button>
        </div>
        <table class="data-table tabular">
          <thead><tr><th>#</th><th class="left">球员</th><th>位置</th><th class="left">俱乐部</th><th>岁</th><th>CA/PA</th></tr></thead>
          <tbody>
            ${mergedList.slice(0, 46).map((wp, idx) => `
              <tr class="${wp.isMe ? 'me' : ''}" style="${wp.isMe ? 'background:#fff3d6;font-weight:800' : ''}">
                <td>${wp.isMe ? wp.rank : (dbFilter === 'top' && !dbQuery ? idx + 1 : wp.rank)}</td>
                <td class="left">${wp.isMe ? '👑 ' : wp.real ? '★' : ''}${esc(wp.name)}${wp.isMe ? ' (你)' : ''}</td>
                <td>${wp.pos}</td>
                <td class="left">${esc(wp.club.slice(0, 7))}</td>
                <td>${wp.age}</td>
                <td><strong>${wp.ovr}</strong><span style="color:var(--ink-subtle);font-size:10px">/${wp.pa || wp.ovr}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  if (sub === 'squad') {
    const isStarter = club.roleStatus === 'starter';
    return `
      ${header}
      ${callUpBanner}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">球队战术 · ${esc(club.formation)}</span>
        </div>
        <p class="muted mb-6">${esc(club.tacticNote)}</p>
        <div class="pitch" role="img" aria-label="${esc(club.formation)} 战术阵型图">
          <div class="pitch-line-mid"></div>
          <div class="pitch-circle"></div>
          <div class="pitch-box-top"></div>
          <div class="pitch-box-bottom"></div>
          ${club.squad.map((p) => `
            <div class="pitch-node ${p.isMe ? 'is-me' : ''}" style="left:${p.x}%;top:${p.y}%">
              <div class="pitch-dot tabular">${p.ovr}</div>
              <div class="pitch-pos">${esc(p.label)}</div>
              <div class="pitch-name">${p.isMe ? '★ ' : p.isOutOfPos ? '客串·' : ''}${esc(p.name)}</div>
            </div>
          `).join('')}
        </div>
        <p class="small muted mt-8">
          ${isStarter
            ? `✅ 你已抢下<strong>首发 11 人</strong>席位（橙色高亮），每场比赛拥有最高出场时间与 5 次突发事件！`
            : `首发 11 人暂无你的位置——现任者 OVR 更高。提升总评与位置熟练度，把你的位置从图上抢回来。`
          }
        </p>
      </div>

      ${(() => {
        ensureClubLeadership(state);
        const capRole = club.captainRole || 'none';
        const capLabel = capRole === 'captain' ? '©️ 第一队长' : capRole === 'vice' ? '©️ 副队长' : '普通队员';
        const shirt = club.shirtNum || 19;
        const bros = getBrotherPartners(state).filter((b) => b.isFormer).slice(0, 3);
        const recCd = club.recCd && state.date < club.recCd && !state.godMode;
        const talkCd = club.captainTalkCd && state.date < club.captainTalkCd;
        return `
          <div class="card compact">
            <div class="card-head">
              <span class="badge-navy">${capLabel} · ${shirt}号战袍</span>
              <span class="pill ${club.statueEarned ? 'pill-diamond' : 'pill-soft'} tabular">${club.statueEarned ? '🗿 球场雕像已立!' : `效力第 ${club.seasonsAtClub || 1} 季`}</span>
            </div>
            <div class="btn-row mb-6" style="flex-wrap:wrap">
              <button class="btn btn-sm ${capRole !== 'none' ? 'btn-orange' : 'btn-ghost'}" data-action="cap-talk" type="button" ${capRole === 'none' || talkCd ? 'disabled' : ''}>${talkCd ? `训话冷却至${club.captainTalkCd}` : '📣 队长赛前训话 (+Buff)'}</button>
              <button class="btn btn-sm ${club.isPenaltyTaker ? 'btn-green' : 'btn-ghost'}" data-action="duty-challenge" data-duty="penalty" data-style="form" type="button" ${club.isPenaltyTaker ? 'disabled' : ''}>${club.isPenaltyTaker ? '✓ 第一点球手' : '🎯 抢点球权'}</button>
              <button class="btn btn-sm ${club.isFreeKickTaker ? 'btn-green' : 'btn-ghost'}" data-action="duty-challenge" data-duty="freekick" data-style="lobby" type="button" ${club.isFreeKickTaker ? 'disabled' : ''}>${club.isFreeKickTaker ? '✓ 第一任意球手' : '⚡ 拉拢抢任意球'}</button>
              ${[7, 9, 10].map((num) => `
                <button class="btn btn-sm ${shirt === num ? 'btn-orange' : 'btn-ghost'}" data-action="shirt-challenge" data-num="${num}" type="button" ${shirt === num ? 'disabled' : ''}>${shirt === num ? `✓ ${num}号` : `抢${num}号`}</button>
              `).join('')}
            </div>
            ${capRole !== 'none' ? `
              <div class="small muted mt-6">
                <strong>🗣️ 队长特权：向高层举荐引援</strong>${recCd ? `（冷却至 ${club.recCd}）` : ''}
                <div class="btn-row mt-6" style="flex-wrap:wrap">
                  ${(bros.length ? bros : searchWorldPlayers({ filter: 'real' }, 10).slice(0, 3)).map((cand) => `
                    <button class="btn btn-sm btn-ghost" data-action="cap-recommend" data-name="${esc(cand.name)}" type="button" ${recCd ? 'disabled' : ''}>举荐 ${esc(cand.name)}</button>
                  `).join('')}
                </div>
              </div>
            ` : `<div class="small muted mt-6">效力满 2 季且口碑达标即可晋升副队长/第一队长，解锁赛前训话与高层举荐引援特权！效力 5 季封神还能立雕像、永久退役球衣！</div>`}
          </div>
        `;
      })()}

      <div class="card">
        <div class="card-head">
          <span class="badge-navy">🪑 替补席与轮换阵容（${(club.bench || []).length} 人）</span>
          <span class="pill pill-soft tabular">全队共 ${11 + (club.bench || []).length} 人</span>
        </div>
        ${(club.bench || []).length ? `
          <table class="data-table tabular">
            <thead><tr><th class="left">球员</th><th>位置</th><th>岁</th><th>CA/PA</th></tr></thead>
            <tbody>
              ${(club.bench || []).map((b) => `
                <tr>
                  <td class="left"><strong>${b.isLoanReturn ? '📥 ' : b.isYouthPromo ? '🌟 ' : b.isNewSigning ? '🆕 ' : b.isDisplacedStarter ? '🔄 ' : ''}${esc(b.name)}</strong>${b.isDisplacedStarter ? ` <span class="pill pill-gold" style="font-size:9px">竞争替补</span>` : ''}${(b.injuryDays || 0) > 0 ? ` <span class="pill pill-red tabular" style="font-size:9px">伤${b.injuryDays}天</span>` : ''}</td>
                  <td>${esc(b.label || b.role)}</td>
                  <td>${b.age || '--'}</td>
                  <td><strong>${b.ovr}</strong><span style="color:var(--ink-subtle);font-size:10px">/${b.pa || b.ovr}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        ` : `<p class="muted">暂无替补席数据，进入新赛季或转会后自动生成。</p>`}
      </div>
    `;
  }

  if (sub === 'table') {
    const pyrMeta = getClubPyramidMeta(club).pyramid;
    const totalTeams = state.standings.length;
    const canUp = Boolean(pyrMeta?.up);
    const canDown = Boolean(pyrMeta?.down);
    const badgeCls = canUp && canDown ? 'pill-gold' : canUp ? 'pill-green' : 'pill-red';
    const badgeTxt = canUp && canDown ? '前3升/末3降' : canUp ? '前3升级' : '末3降级';
    const contTip = pyrMeta?.region === '亚洲' ? '亚冠区' : pyrMeta?.region === '南美' ? '解放者杯区' : '欧战区';
    return `
      ${header}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">${esc(club.league)} 积分榜</span>
          ${pyrMeta ? `<span class="pill ${badgeCls}">${badgeTxt}</span>` : ''}
        </div>
        ${pyrMeta ? `<div class="small muted mb-6">${!canUp ? `🟢 前 4 ${contTip} · ` : `🟢 前 3 名升入【${esc(pyrMeta.upName)}】`}${canUp && canDown ? ' · ' : ''}${canDown ? `🔴 末 3 名降入【${esc(pyrMeta.downName)}】` : ''}</div>` : ''}
        <table class="data-table tabular">
          <thead>
            <tr>
              <th>#</th><th class="left">球队</th><th>赛</th><th>胜</th><th>平</th><th>负</th><th>净胜</th><th>分</th>
            </tr>
          </thead>
          <tbody>
            ${state.standings.map((r, idx) => {
              const rankNum = idx + 1;
              const isRelZone = canDown && rankNum >= totalTeams - 2;
              const isProZone = canUp && rankNum <= 3;
              const isEuroZone = !canUp && rankNum <= 4;
              const rowStyle = isRelZone ? 'background:rgba(220,38,38,0.10)' : isProZone ? 'background:rgba(22,163,74,0.12)' : isEuroZone ? 'box-shadow:inset 3px 0 0 #16a34a' : '';
              const zoneTag = isRelZone ? ' <span class="pill pill-red" style="font-size:9px;padding:0 4px">降</span>' : isProZone ? ' <span class="pill pill-green" style="font-size:9px;padding:0 4px">升</span>' : '';
              return `
              <tr class="${r.isMe ? 'is-me' : ''}" style="${rowStyle}">
                <td>${rankNum}</td>
                <td class="left">${esc(r.name)}${zoneTag}</td>
                <td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td>
                <td>${r.gf - r.ga > 0 ? `+${r.gf - r.ga}` : r.gf - r.ga}</td>
                <td><strong>${r.pts}</strong></td>
              </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      ${state.euroCampaign ? (() => {
        const ec = state.euroCampaign;
        syncCampaignPhaseFromFixtures(state, ec, ['euro'], ec.cupLabel);
        const zone = ec.estRank <= 8 ? '🟢 直通 16 强区' : ec.estRank <= 24 ? '🟡 淘汰赛附加赛区' : '🔴 淘汰区';
        const pLabel = ec.phase === 'league' ? `瑞士轮 (${ec.played}/8)` : ec.phase === 'playoff' ? '附加赛激战中' : ec.phase === 'ko' ? '淘汰赛激战中' : ec.phase === 'champion' ? '🏆 已夺冠！' : ec.phase === 'runner_up' ? '🥈 屈居亚军' : '止步本季';
        return `<div class="card">
          <div class="card-head">
            <span class="badge-navy">🏆 ${esc(ec.cupLabel)} · 新赛制联赛阶段（36队瑞士轮）</span>
            <span class="pill ${ec.phase === 'eliminated' ? 'pill-red' : ec.phase === 'champion' ? 'pill-gold' : ec.phase === 'runner_up' ? 'pill-soft' : ec.estRank <= 8 ? 'pill-green' : 'pill-gold'} tabular">${pLabel}</span>
          </div>
          <div class="kv-row"><span class="kv-label">预计排名 / 分区</span><span class="kv-val tabular">第 ${ec.estRank} 名 / 36 · ${zone}</span></div>
          <div class="kv-row"><span class="kv-label">战绩 / 积分 / 净胜球</span><span class="kv-val tabular">${ec.won}胜 ${ec.draw}平 ${ec.loss}负 · <strong>${ec.pts} 分</strong>（${ec.gd >= 0 ? '+' : ''}${ec.gd}）</span></div>
          <p class="small muted mt-6 mb-0">8 个不同对手（4 主 4 客）：前 8 名直通 16 强，9–24 名踢附加赛，25–36 名淘汰。</p>
        </div>`;
      })() : ''}
      ${state.cwcCampaign ? (() => {
        const cc = state.cwcCampaign;
        syncCampaignPhaseFromFixtures(state, cc, ['mega_cwc'], '超级大世俱杯');
        const pLabel = cc.phase === 'group' ? `小组赛 (${cc.played}/3)` : cc.phase === 'ko' ? '淘汰赛激战中' : cc.phase === 'champion' ? '🏆 已夺冠！' : cc.phase === 'runner_up' ? '🥈 屈居亚军' : '已止步';
        return `<div class="card">
          <div class="card-head">
            <span class="badge-navy">👑 ${cc.year} 超级大世俱杯（32队 · ${esc(cc.group)}）</span>
            <span class="pill ${cc.phase === 'eliminated' ? 'pill-red' : cc.phase === 'champion' ? 'pill-gold' : cc.phase === 'ko' ? 'pill-green' : 'pill-soft'} tabular">${pLabel}</span>
          </div>
          <div class="kv-row"><span class="kv-label">小组赛战绩</span><span class="kv-val tabular">${cc.won}胜 ${cc.draw}平 ${cc.loss}负 · <strong>${cc.pts} 分</strong>（净胜球 ${cc.gd >= 0 ? '+' : ''}${cc.gd}）</span></div>
          <p class="small muted mt-6 mb-0">完整赛制：3 场洲际小组赛 → 前 2 名晋级 16 强 → 8 强 → 半决赛 → 决赛！</p>
        </div>`;
      })() : ''}
    `;
  }

  if (sub === 'contract') {
    const ren = getRenewalStatus(state);
    const avgForm = state.recentRatings.length
      ? (state.recentRatings.reduce((a, b) => a + b, 0) / state.recentRatings.length).toFixed(1)
      : '6.5';
    return `
      ${header}
      <div class="card">
        <div class="card-head"><span class="badge-navy">当前合同条款</span></div>
        <div class="kv-row"><span class="kv-label">周薪</span><span class="kv-val gold tabular">${formatMoney(club.wage)}</span></div>
        <div class="kv-row"><span class="kv-label">剩余年限</span><span class="kv-val tabular">${club.contractYears} 年</span></div>
        <div class="kv-row"><span class="kv-label">队内身份</span><span class="kv-val">${club.isCaptain ? '队长 ©' : club.roleStatus === 'starter' ? '主力首发' : '年轻梯队'}</span></div>
        <div class="kv-row"><span class="kv-label">近期筹码（均分 / OVR门槛 / 热度）</span><span class="kv-val tabular">${avgForm} / ≥${Math.max(40, club.strength - 3)} / ${state.player.scoutHeat}</span></div>
        <div class="kv-row"><span class="kv-label">市场身价 <span class="small muted">(随合同年限波动)</span></span><span class="kv-val gold tabular">${formatMoney(calcMarketValue(state))}</span></div>
        <div class="kv-row"><span class="kv-label">违约金 / 买断费</span><span class="kv-val accent tabular">${club.isOwnedByMe ? '免违约金（自家俱乐部）' : formatMoney(club.releaseClause || calcRealisticReleaseClause(state))}</span></div>
        <div class="mt-10">
          <button class="btn-orange btn-full" data-action="renew-contract" type="button" ${ren.canNegotiate ? '' : 'disabled'}>
            ${ren.canNegotiate ? '✍️ 谈判续约并申请加薪' : `⏳ 谈判冷却中（还剩 ${ren.daysLeft} 天）`}
          </button>
        </div>
        <p class="small muted mt-6">每 180 天可发起 1 次谈薪；合同剩 2–3 年时只要表现好（均分 ≥7.1）或球探热度高（≥45，俱乐部怕你被挖走！），照样可以提前高薪续约！</p>
      </div>
    `;
  }

  // transfer
  const win = getTransferWindowStatus(state.date);
  const bosman = canSignBosmanFree(state);
  const pt = state.pendingTransfer;
  const ptDays = pt ? Math.max(0, Math.round((new Date(pt.effectiveDate) - new Date(state.date)) / 86400000)) : 0;
  const bannerCls = win.isDeadlineDay ? 'deadline' : win.type;
  const bannerTitle = win.isDeadlineDay
    ? `🔥 ${win.label} · 压哨关窗倒计时！`
    : win.type === 'summer'
      ? '🟢 夏季转会窗开启中（7月1日—8月31日）'
      : win.type === 'winter'
        ? '🔵 冬季转会窗开启中（1月1日—1月31日）'
        : '🔒 转会窗口已关闭';
  const bannerSub = win.isOpen
    ? `距关窗（${win.endDate}）还剩 <strong>${win.daysLeft}</strong> 天${win.isDeadlineDay ? ' · 违约金强挖与高额签字费概率飙升！' : ' · 此时签约立即完成注册加盟新东家。'}`
    : `距下次<strong>${win.nextWindowName}</strong>（${win.nextWindowDate}）还有 <strong>${win.daysToNext}</strong> 天 · 闭窗期签署的协议为预签合同，开窗日自动注册生效。`;

  return `
    ${header}
    <div class="win-banner ${bannerCls}">
      <div class="win-banner-title">${bannerTitle}</div>
      <div class="win-banner-sub">${bannerSub}</div>
      ${bosman ? `<div class="win-banner-extra">🆓 已触发<strong>博斯曼法则</strong>（合同剩 ≤1 年且处 1–6 月）：可提前免签夏窗预合同，签字费大幅提升！</div>` : ''}
      ${state.godMode && !win.isOpen ? `<div class="win-banner-extra">⚡ 无敌模式已开启：可无视闭窗期立即注册转会。</div>` : ''}
    </div>
    ${pt ? `
      <div class="card" style="border-color:var(--gold);background:#fff9e6">
        <div class="card-head">
          <span class="badge-orange">📝 已签待生效预合同</span>
          <span class="pill pill-gold tabular">还剩 ${ptDays} 天</span>
        </div>
        <div class="small" style="line-height:1.6">
          下站东家：<strong>${esc(pt.clubName)}</strong>（${esc(pt.league)} · T${pt.tier}）<br/>
          生效日期：<strong>${pt.effectiveDate}</strong>（${esc(pt.windowName || '开窗日')}自动完成注册）<br/>
          周薪 <strong class="tabular">${formatMoney(pt.wage)}</strong> · 签字费 <strong class="tabular">${formatMoney(pt.signingBonus)}</strong> · 合同 ${pt.years} 年
          ${pt.freeTransfer ? '<br/><span style="color:#1f6430;font-weight:800">🆓 博斯曼免签协议（转会费 0）</span>' : ''}
        </div>
        <div class="mt-8">
          <button class="btn btn-sm" data-action="cancel-pending-transfer" type="button">
            ${state.godMode ? '↩ 免费撤回预签' : `↩ 违约撤回预签（约 ${formatMoney(Math.max(50000, Math.round(pt.signingBonus * 0.25)))}）`}
          </button>
        </div>
      </div>
    ` : ''}
    <div class="card">
      <div class="card-head">
        <span class="badge-navy">🐍 经纪人团队 & 逼宫转会</span>
        <span class="pill pill-soft">${esc(getActiveAgent(state).icon)} ${esc(getActiveAgent(state).name.split(' · ')[0])}</span>
      </div>
      <div class="stat-list mb-6">
        ${AGENTS_POOL.map((ag) => {
          const isCur = getActiveAgent(state).id === ag.id;
          return `<div class="flex-between small" style="padding:5px 8px;background:${isCur ? 'rgba(245,185,66,0.16)' : 'rgba(0,0,0,0.035)'};border-radius:6px;gap:8px">
            <div><strong>${ag.icon} ${esc(ag.name)}</strong><div class="small muted">${esc(ag.desc)}（佣金${Math.round(ag.feePct * 100)}%）</div></div>
            <button class="btn btn-sm ${isCur ? 'btn-ghost' : 'btn-orange'}" data-action="switch-agent" data-id="${ag.id}" type="button" ${isCur || (state.player?.cash || 0) < 150000 ? 'disabled' : ''}>${isCur ? '当前合作' : '换签约(15万)'}</button>
          </div>`;
        }).join('')}
      </div>
      <div class="flex-between small" style="border-top:1px dashed var(--line);padding-top:8px;gap:8px">
        <span>想走俱乐部卡人不放？<strong>删关注+拒训</strong>强行把违约金降 30%！</span>
        <button class="btn btn-sm btn-danger" data-action="force-strike" type="button" ${state.struckSeason === state.seasonYear || pt ? 'disabled' : ''}>${state.struckSeason === state.seasonYear ? '本季已罢训' : '⚡ 罢训逼转会'}</button>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <span class="badge-navy">${win.isOpen ? '租借 / 转会报价' : '预签意向报价（闭窗期）'}</span>
        <button class="btn btn-sm" data-action="ask-agent-offers" type="button" ${pt ? 'disabled' : ''}>🔍 刷新</button>
      </div>
      ${state.transferOffers.length ? `
        <div class="stat-list">
          ${state.transferOffers.map((o) => {
            const isDeferred = o.freeTransfer || (!win.isOpen && !state.godMode);
            const offerSched = getLeagueScheduleMeta({ name: o.clubName, league: o.league });
            const offerCtx = getActiveSeasonContext(state.date, offerSched.isCalendarYear);
            const showHalfWay = !isDeferred && offerCtx.inSeason && offerCtx.progress >= 0.08;
            const timingPill = o.freeTransfer
              ? `<span class="pill pill-green">🆓 免签 · ${o.effectiveDate}</span>`
              : o.deadlineDay && win.isOpen
                ? `<span class="pill pill-red">🔥 压哨即刻注册</span>`
                : isDeferred
                  ? `<span class="pill pill-soft">📝 预签 · ${o.effectiveDate || win.nextWindowDate}</span>`
                  : showHalfWay
                    ? `<span class="pill pill-gold">⏳ 半途加盟(约已踢${Math.round(offerCtx.progress * 100)}%)</span>`
                    : `<span class="pill pill-green">🟢 即刻注册</span>`;
            return `
            <div class="skill-card unlocked">
              <div class="skill-head">
                <div class="skill-title">
                  <span>${o.isLoan ? '📤' : o.isNostalgia ? '❤️' : o.freeTransfer ? '🆓' : '🤝'}</span>
                  <span>${esc(o.clubName)}</span>
                </div>
                <span class="pill ${o.tier >= 4 ? 'pill-diamond' : o.tier === 3 ? 'pill-tier-gold' : 'pill-soft'}">T${o.tier} · 实力${o.strength}</span>
              </div>
              <div class="skill-desc">
                ${esc(o.league)} · <span class="pill pill-soft" style="font-size:10px;padding:0 5px">${esc(offerSched.shortLabel)}</span> · ${o.isLoan ? '租借历练' : o.isNostalgia ? `<strong style="color:#c62828">❤️ 情怀降薪回归（${esc(o.nostalgiaReason || '母队')}）</strong>` : o.freeTransfer ? '<strong style="color:#1f6430">博斯曼免签预合同</strong>' : o.triggeredClause ? '<strong style="color:var(--red)">⚡ 激活违约金强挖</strong>' : '正式转会'} · 合同 ${o.years} 年<br/>
                周薪 <strong class="tabular">${formatMoney(o.wage)}</strong>${o.wage > club.wage ? ` <span style="color:#1f6430;font-weight:800">(+${Math.round((o.wage / Math.max(1, club.wage) - 1) * 100)}%)</span>` : o.wage < club.wage && o.isNostalgia ? ` <span style="color:#c62828;font-weight:800">(情怀降薪)</span>` : ''} · 签字费 <strong class="tabular">${formatMoney(o.signingBonus)}</strong><br/>
                转会费 <strong class="tabular">${o.freeTransfer ? '免签(0)' : formatMoney(o.transferFee || 0)}</strong> · 新买断费 <strong class="tabular">${formatMoney(o.newReleaseClause || 0)}</strong>
              </div>
              <div class="skill-foot">
                ${timingPill}
                <button class="btn btn-sm btn-orange" data-action="open-offer-nego" data-id="${o.id}" type="button">${isDeferred ? '✍️ 谈预签协议' : '✍️ 谈薪签约'}</button>
              </div>
            </div>
            `;
          }).join('')}
        </div>
      ` : `
        <p class="muted">${pt ? '你已签下待生效的预签合同，耐心踢完本阶段比赛等待开窗报到！' : win.isOpen ? '目前暂无正式报价。提升总评或在焦点战中多拿高分，点击右上角「刷新」让经纪人为你牵线！' : '闭窗期报价较少。点击右上角「刷新」可打探下个转会窗的预签意向，或快进日历等待开窗。'}</p>
      `}
    </div>
    <div class="card">
      <div class="card-head">
        <span class="badge-navy">🔄 本队转会动态 · ${esc(getClubTransferStrategy(club).label)}</span>
        <span class="pill pill-soft tabular">${(state.clubTransfers || []).length} 条</span>
      </div>
      ${(state.clubTransfers || []).length ? `
        <div class="stat-list">
          ${(state.clubTransfers || []).slice(0, 8).map((t) => `
            <div class="flex-between" style="padding:6px 8px;border:1.5px solid rgba(23,26,28,.12);border-radius:7px;background:var(--bg-soft)">
              <div style="font-size:12px">
                <span class="pill ${t.tag === '青训提拔' || t.tag === '租借归队' ? 'pill-gold' : t.dir === 'in' ? 'pill-green' : /租借/.test(t.tag || '') ? 'pill-soft' : 'pill-red'}" style="margin-right:4px">${esc(t.tag || (t.dir === 'in' ? '加盟' : '离队'))}</span>
                <strong>${esc(t.name)}</strong> <span class="muted">(${esc(t.pos)} · ${t.ovr}${t.pa ? `/潜${t.pa}` : ''})</span>
                <div class="small muted">${t.tag === '青训提拔' ? `自 ${esc(t.otherClub)} 提拔` : t.tag === '租借归队' ? `结束在 ${esc(t.otherClub)} 的租借归队` : t.dir === 'in' ? `自 ${esc(t.otherClub)} ${/免签/.test(t.tag || '') ? '免签' : /租借/.test(t.tag || '') ? '租借' : '加盟'}` : /租借/.test(t.tag || '') ? `外租至 ${esc(t.otherClub)}` : `转会至 ${esc(t.otherClub)}`} · ${t.date}</div>
              </div>
              <span class="small tabular" style="font-weight:900">${t.fee ? formatMoney(t.fee) : '0/租'}</span>
            </div>
          `).join('')}
        </div>
      ` : `<p class="small muted mb-0">本季暂未发生人员变动。豪门买强补短板+外租高潜新星；黑店买小妖卖大牌；弱队精打细算免签老将或租借豪门新星！</p>`}
    </div>
    ${(club.loanedOut || []).length ? `
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">📤 外租练级名单（归队自动涨分）</span>
          <span class="pill pill-soft tabular">${club.loanedOut.length} 人</span>
        </div>
        <div class="stat-list">
          ${club.loanedOut.map((lp) => `
            <div class="flex-between" style="padding:6px 8px;border:1.5px solid rgba(23,26,28,.12);border-radius:7px;background:var(--bg-soft)">
              <div style="font-size:12px">
                <strong>${esc(lp.name)}</strong> <span class="muted">(${esc(lp.label || lp.role)} · ${lp.age || 20}岁 · ${lp.ovr}${lp.pa ? `/潜${lp.pa}` : ''})</span>
                <div class="small muted">外租至 ${esc(lp.loanClub || '外租球队')} 练级</div>
              </div>
              <span class="pill pill-gold tabular">预计 ${lp.returnSeason || (state.seasonYear + 1)} 夏窗归队</span>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}
  `;
}

// ==================== 4. 日历页（参考截图 #6） ====================
export function renderCalendarTab(state) {
  const sub = state.subTabs.calendar;
  const calMeta = getLeagueScheduleMeta(state.club);
  const monthOrder = calMeta.isCalendarYear
    ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    : [8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7];
  const [, curM, curD] = state.date.split('-').map(Number);
  const viewM = state.selectedMonth || curM;
  const viewY = calMeta.isCalendarYear ? state.seasonYear : (viewM >= 8 ? state.seasonYear : state.seasonYear + 1);

  // 统计每个月赛程数量
  const monthCounts = {};
  state.fixtures.forEach((f) => {
    const m = Number(f.date.split('-')[1]);
    if (!monthCounts[m]) monthCounts[m] = { count: 0, hasKey: false };
    monthCounts[m].count += 1;
    if (f.isKey && !f.played) monthCounts[m].hasKey = true;
  });

  const controls = `
    <div class="subtabs">
      <button type="button" class="subtab ${sub === 'month' ? 'active' : ''}" data-action="subtab" data-main="calendar" data-sub="month">月历</button>
      <button type="button" class="subtab ${sub === 'schedule' ? 'active' : ''}" data-action="subtab" data-main="calendar" data-sub="schedule">全季赛程</button>
    </div>
    <div class="btn-row">
      <button type="button" class="btn btn-sm" data-action="advance-7">▶ 快进 7 天</button>
      <button type="button" class="btn btn-sm" data-action="skip-nonkey">✓ 跳过非焦点</button>
      <button type="button" class="btn-orange btn-sm" data-action="go-next-match">▶ 下一场比赛</button>
    </div>
    <div class="card compact dashed" style="padding:8px 10px">
      <div class="small" style="font-weight:800;margin-bottom:5px">🏖️ 推进时间时的生活安排：</div>
      <div class="subtabs">
        ${[
          ['train', '正常训练'],
          ['hard', '疯狂加练(XP+55%)'],
          ['rest', '度假回血'],
          ['social', '社交涨粉'],
          ['study', '战术复盘'],
        ].map(([id, label]) => `
          <button type="button" class="subtab ${(state.lifeMode || 'train') === id ? 'active' : ''}" style="font-size:11px;padding:4px 8px" data-action="set-life-mode" data-mode="${id}">${label}</button>
        `).join('')}
      </div>
    </div>
  `;

  if (sub === 'schedule') {
    const klDone = state.kingsLeagueYear === state.seasonYear;
    const lastKl = state.lastKingsLeague;
    return `
      ${controls}
      <div class="card compact" style="border-color:rgba(245,185,66,.55);background:linear-gradient(135deg,rgba(245,185,66,.09),rgba(255,255,255,.94))">
        <div class="card-head">
          <span class="badge-navy">👑 7v7 国王联赛 · 街球邀请赛</span>
          <span class="pill ${klDone ? 'pill-green' : 'pill-gold'}">${klDone ? '本季已参赛' : '每季 1 次'}</span>
        </div>
        <div class="small muted mb-6">携死党兄弟跨界出战网红 7v7 狂欢赛，选一张秘密规则卡横扫街头豪门，赢取巨额奖金与粉丝暴涨！</div>
        <div class="btn-row" style="flex-wrap:wrap;gap:6px">
          ${KINGS_LEAGUE_CARDS.map((c) => `
            <button type="button" class="btn btn-sm ${klDone ? 'btn-ghost' : 'btn-orange'}" data-action="play-kings-league" data-card="${c.id}" title="${esc(c.desc)}" ${klDone ? 'disabled' : ''}>${c.icon} ${esc(c.name)}</button>
          `).join('')}
        </div>
        ${lastKl ? `
          <div class="small mt-6" style="padding:6px 8px;border-radius:6px;background:rgba(16,32,48,.05)">
            <strong>上届战果（${esc(lastKl.card?.name || '')}）：</strong>${esc(lastKl.trio)} · ${lastKl.wonAll ? '👑 夺得总冠军！' : `止步${lastKl.roundsWon === 2 ? '决赛' : lastKl.roundsWon === 1 ? '半决赛' : '8强'}`} · 奖金 +${formatMoney(lastKl.cashGain)} · 粉丝 +${formatMoney(lastKl.folGain)}
          </div>
        ` : ''}
        <div class="small muted mt-6">💡 想和皮克一样<strong>自己创办并经营整个国王联赛</strong>？前往底部 <strong>「私队 → 👑 国王联赛」</strong> 招主播/好友当主席、签全球转播权、开海外分赛区！</div>
      </div>
      <div class="card">
        <div class="card-head"><span class="badge-navy">${calMeta.isCalendarYear ? `${state.seasonYear} 全季赛程（自然年制）` : `${state.seasonYear}/${state.seasonYear + 1} 全季赛程（跨年制）`}</span></div>
        <div class="stat-list">
          ${state.fixtures.map((f) => `
            <div class="flex-between" style="padding:7px 8px;border:1.5px solid rgba(23,26,28,.16);border-radius:7px;background:${f.played ? 'var(--bg-soft)' : 'var(--bg-card)'}">
              <div style="min-width:0">
                <div style="font-size:12.5px;font-weight:900">
                  ${f.isKey ? '★ ' : ''}${f.isHome ? '主' : '客'} vs ${esc(f.oppName)}
                  <span class="pill ${/欧冠|世俱杯|世界杯/.test(f.type) ? 'pill-diamond' : f.isKey ? 'pill-gold' : 'pill-soft'}" style="margin-left:4px">${esc(f.type)}</span>
                </div>
                <div class="small muted tabular">${f.date} · 对手实力 ${f.oppStrength}</div>
              </div>
              <div>
                ${f.played
                  ? f.absentForNat
                    ? `<span class="pill pill-diamond tabular" title="为国征战【${esc(f.absentLabel || '国家队')}】缺阵">✈️ 缺阵 ${f.result.myGoals}-${f.result.oppGoals}</span>`
                    : `<span class="pill ${f.result.isWon ? 'pill-green' : f.result.isDraw ? 'pill-soft' : 'pill-red'} tabular">${f.result.myGoals}-${f.result.oppGoals}</span>`
                  : `<button type="button" class="btn btn-sm ${f.skipped ? '' : 'btn-outline'}" data-action="toggle-skip" data-id="${f.id}">${f.skipped ? '已跳过' : '跳过'}</button>`
                }
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // 月历网格
  const firstDay = new Date(Date.UTC(viewY, viewM - 1, 1)).getUTCDay(); // 0=日..6=六
  const offset = (firstDay + 6) % 7; // 周一=0
  const daysInMonth = new Date(Date.UTC(viewY, viewM, 0)).getUTCDate();
  const monthFixMap = {};
  state.fixtures.forEach((f) => {
    const [fy, fm, fd] = f.date.split('-').map(Number);
    if (fy === viewY && fm === viewM) monthFixMap[fd] = f;
  });

  let cells = '';
  for (let i = 0; i < offset; i++) cells += `<div class="cal-cell empty"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const f = monthFixMap[d];
    const isToday = viewM === curM && d === curD;
    let tagHtml = '';
    if (f) {
      let cls = 'cal-match-tag';
      let txt = `${f.isHome ? '主' : '客'}${f.oppShort}`;
      if (f.played) {
        cls += f.result.isWon ? ' done-win' : f.result.isDraw ? ' done-draw' : ' done-loss';
        txt = `${f.result.myGoals}-${f.result.oppGoals}`;
      } else if (f.skipped) {
        cls += ' skipped';
      } else if (f.isKey) {
        cls += ' key';
      }
      tagHtml = `<div class="${cls}" data-action="${f.played ? '' : 'toggle-skip'}" data-id="${f.id}" title="${esc(f.oppName)}（点击切换跳过）">${esc(txt)}</div>`;
    }
    cells += `
      <div class="cal-cell ${isToday ? 'today' : ''}">
        <div class="cal-day-num tabular"><span>${d}</span>${f && f.isKey && !f.played ? '<span style="color:var(--gold)">★</span>' : ''}</div>
        ${tagHtml}
      </div>
    `;
  }

  return `
    ${controls}
    <p class="small muted">「下一场比赛」会停在赛前卡等你选择战术；点日历上的未赛切片可切换跳过状态（带 ★ 的焦点战默认保留完整体验）。</p>
    <div class="card">
      <div class="card-head"><span class="badge-navy">赛季总览（点击月份跳转）</span></div>
      <div class="season-strip">
        ${monthOrder.map((m) => {
          const info = monthCounts[m] || { count: 0, hasKey: false };
          const winCls = (m === 7 || m === 8) ? 'win-summer' : m === 1 ? 'win-winter' : '';
          const winTxt = (m === 7 || m === 8) ? '夏窗' : m === 1 ? '冬窗' : '';
          return `
            <button type="button" class="month-chip ${winCls} ${viewM === m ? 'active' : ''}" data-action="select-month" data-month="${m}">
              <div class="month-chip-title">${m}月</div>
              <div class="month-chip-sub">${info.count ? `${info.count}场` : '无'}</div>
              ${winTxt ? `<div class="win-tag ${winCls}">${winTxt}</div>` : (info.hasKey ? `<div style="font-size:10px;color:var(--gold)">★</div>` : '')}
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <span class="badge-navy">${viewY} 年 ${viewM} 月</span>
        <button type="button" class="btn btn-sm" data-action="select-month" data-month="${curM}">回到本月</button>
      </div>
      <div class="cal-grid">
        ${['一', '二', '三', '四', '五', '六', '日'].map((w) => `<div class="cal-weekday">${w}</div>`).join('')}
        ${cells}
      </div>
    </div>
  `;
}

// ==================== 5. 国家队页（参考截图 #7） ====================
export function renderNationalTab(state) {
  const sqLive = syncNationalTeamMetrics(state) || getNationalTeamSquad(state);
  const sub = state.subTabs.national;
  const n = state.nat;
  const p = state.player;

  const tabs = `
    <div class="subtabs">
      ${[
        ['overview', '概况'],
        ['squad', '队友阵容'],
        ['dev', '国足发展'],
        ['youth', '青训投资'],
      ].map(([id, label]) => `
        <button type="button" class="subtab ${sub === id ? 'active' : ''}" data-action="subtab" data-main="national" data-sub="${id}">${label}</button>
      `).join('')}
    </div>
  `;

  if (sub === 'overview') {
    const natOpts = getNaturalizationOptions(state);
    const leagueMap = state.leagueSeasonsByCountry || {};
    return `
      ${tabs}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">${renderFlagSvg(n.name, 18)} 我的国脚生涯（${esc(n.name)}）</span>
          <span class="pill pill-gold">${esc(n.label)}</span>
        </div>
        <div class="kv-row">
          <span class="kv-label">出场 / 进球 / 助攻</span>
          <span class="kv-val tabular">${n.caps} 场 · ${n.goals} 球 · ${n.assists} 助</span>
        </div>
        <p class="muted mt-8">
          ${p.age < 16
            ? '未满 16 岁，暂不参加国字号正式考察——先在青年联赛练级，16 岁起踏上国少队（U17）与成年国家队阶梯。'
            : `已具备代表【${esc(n.name)}】出战 ${n.label === '亚洲' ? '亚洲杯' : n.label === '欧洲' ? '欧洲杯' : n.label === '非洲' ? '非洲杯' : n.label === '北美' ? '金杯赛' : '美洲杯'} / 世界杯资格！`
          }
        </p>
        ${(() => {
          const nextNatFix = state.fixtures.find((f) => f.isNationalMatch && !f.played);
          return nextNatFix
            ? `<div class="card dashed compact mt-8" style="background:var(--navy-soft)">
                <div class="small" style="font-weight:800">📅 下一个国家队比赛日</div>
                <div class="small mt-6">${nextNatFix.date} · <strong>${esc(nextNatFix.type)}</strong> vs ${renderFlagSvg(nextNatFix.oppName, 16)} <strong>${esc(nextNatFix.oppName)}</strong></div>
                <div class="small muted mt-6">按正常日历推进到该日期时，会自动弹出「接受 / 婉拒征召」选择！</div>
              </div>`
            : `<p class="small muted mt-8 mb-0">${p.age < 16 ? '满 16 岁后自动解锁 FIFA 国家队比赛日！' : '本赛季国家队比赛日已全部完成，下赛季继续征战。'}</p>`;
        })()}
        ${state.natCampaign ? (() => {
          const c = state.natCampaign;
          syncCampaignPhaseFromFixtures(state, c, ['intl_ko'], c.intlName);
          const phaseTxt = c.phase === 'qual' ? `预选赛 (${c.qualPlayed}/4)` : c.phase === 'group' ? `小组赛 (${c.groupPlayed}/3)` : c.phase === 'ko' ? '淘汰赛激战中' : c.phase === 'champion' ? '🏆 已夺冠！' : c.phase === 'runner_up' ? '🥈 屈居亚军' : '遗憾出局';
          return `<div class="card dashed compact mt-8" style="background:#fff9e6;border-color:var(--gold)">
            <div class="flex-between"><span class="small" style="font-weight:900">🏆 ${c.year} ${esc(c.intlName)} 征程</span><span class="pill ${c.phase === 'eliminated' ? 'pill-red' : c.phase === 'runner_up' ? 'pill-soft' : 'pill-gold'}">${phaseTxt}</span></div>
            <div class="small muted mt-6 tabular">预选赛：${c.qualWon}胜${c.qualDraw}平${c.qualLoss}负 · ${c.qualPts} 分${c.phase !== 'qual' ? ` ｜ 小组赛：${c.groupWon}胜${c.groupDraw}平${c.groupLoss}负 · ${c.groupPts} 分 (净胜${c.groupGd >= 0 ? '+' : ''}${c.groupGd})` : '（满 5 分出线踢小组赛）'}</div>
          </div>`;
        })() : ''}
        <div class="kv-row mt-8"><span class="kv-label">23人名单均评</span><span class="kv-val tabular">${sqLive.avgOvr.toFixed(1)}${sqLive.investBonus > 0 ? ` <span class="small muted">(青训+${sqLive.investBonus})</span>` : ''}</span></div>
        <div class="kv-row"><span class="kv-label">主力11人均评</span><span class="kv-val tabular">${sqLive.starterAvgOvr.toFixed(1)}</span></div>
        <div class="kv-row"><span class="kv-label">国家队综合强度</span><span class="kv-val tabular">${sqLive.derivedStrength} <span class="small muted">(主力65%+厚度35%)</span></span></div>
        <div class="kv-row"><span class="kv-label">个人累计投入</span><span class="kv-val gold tabular">${formatMoney(n.investmentTotal)}</span></div>
      </div>

      ${(() => {
        const ys = ensureYouthNatState(state);
        const lad = getNatLadderInfo(state);
        const natLock = getActiveNatTournamentLock(state);
        const olyCamp = state.olympicCampaign;
        const yCamp = state.youthNatCampaign;
        const activeNatNames = new Set((sqLive.players || []).map((pl) => pl.name));
        const hasStaleOverage = olyCamp?.overageSlots && (!olyCamp.overageSyncedV2 || olyCamp.overageSlots.some((o) => !o.isMe && !activeNatNames.has(o.name)));
        const overage = (!olyCamp || hasStaleOverage) ? pickOverageTeammates(state, lad.isOverageEligible) : olyCamp.overageSlots;
        if (olyCamp && hasStaleOverage) {
          olyCamp.overageSlots = overage;
          olyCamp.overageSyncedV2 = true;
        }
        const medalsTxt = (ys.medals || []).length ? ys.medals.map((m) => `<span class="pill ${m.medal === 'gold' ? 'pill-gold' : 'pill-soft'}">${esc(m.label)}</span>`).join(' ') : '<span class="small muted">暂无奖牌</span>';
        return `
          <div class="card">
            <div class="card-head">
              <span class="badge-navy">🏅 国字号阶梯 · 奥运会（含 3 名超龄球员）</span>
              <span class="pill ${lad.badge}">${esc(lad.tierLabel)}</span>
            </div>
            <div class="small muted mb-6">
              按 FIFA 规则：出战 <strong>U17国少 / U20国青 / U23国奥 / 奥运男足</strong> <strong>绝不会锁死成年国家队代表权</strong>！每届奥运（${lad.olympicYear} ${esc(lad.hostCity)}）限 <strong>U23 适龄 + 3 名超龄球员</strong>，半决赛失利仍可争<strong>铜牌战</strong>！
            </div>
            <div class="kv-row"><span class="kv-label">U17国少 / U20国青 / U23国奥</span><span class="kv-val tabular">${ys.u17Caps}场${ys.u17Goals}球 · ${ys.u20Caps}场${ys.u20Goals}球 · ${ys.u23Caps}场${ys.u23Goals}球</span></div>
            <div class="kv-row"><span class="kv-label">奥运会出场 / 进球</span><span class="kv-val gold tabular">${ys.olympicApps} 场 · ${ys.olympicGoals} 球</span></div>
            <div class="kv-row"><span class="kv-label">奥运奖牌陈列</span><span class="kv-val">${medalsTxt}</span></div>
            <div class="small mt-6" style="padding:6px 8px;border-radius:6px;background:rgba(16,32,48,.05)">
              <strong>本届 3 个超龄名额：</strong>${overage.map((o) => `${o.isMe ? '★ ' : ''}${esc(o.name)}（${o.age ? `${o.age}岁·` : ''}${esc(o.tag)}${o.ovr ? `·${o.ovr}` : ''}）`).join(' · ')}
            </div>
            ${state.activeNatCamp ? `<div class="small mt-6" style="padding:6px 8px;border-radius:6px;background:rgba(120,85,204,.12);border:1px solid rgba(120,85,204,.4)"><strong>✈️ 正在随队征战【${esc(state.activeNatCamp.label)}】</strong>（${state.activeNatCamp.startDate} ~ ${state.activeNatCamp.endDate}）· 期间撞期俱乐部比赛自动缺阵代踢！</div>` : ''}
            ${olyCamp ? (() => {
              syncCampaignPhaseFromFixtures(state, olyCamp, ['olympic'], olyCamp.intlName);
              return `<div class="small mt-6">🏅 <strong>${olyCamp.year} ${esc(olyCamp.intlName)}</strong>：${olyCamp.phase === 'group' ? `小组赛 (${olyCamp.groupPlayed}/3 · ${olyCamp.groupPts}分)` : olyCamp.phase === 'ko' ? '淘汰赛激战中' : olyCamp.phase === 'champion' ? '🥇 已夺金牌！' : olyCamp.phase === 'silver' ? '🥈 勇夺银牌！' : olyCamp.phase === 'bronze' ? '🥉 拼下铜牌！' : '已止步'}</div>`;
            })() : ''}
            ${yCamp ? (() => {
              syncCampaignPhaseFromFixtures(state, yCamp, ['youth_nat'], yCamp.intlName);
              return `<div class="small mt-6">🌍 <strong>${esc(yCamp.intlName)}</strong>：${yCamp.phase === 'group' ? `小组赛 (${yCamp.groupPlayed}/3 · ${yCamp.groupPts}分)` : yCamp.phase === 'ko' ? '淘汰赛激战中' : yCamp.phase === 'champion' ? '🏆 已夺冠！' : yCamp.phase === 'runner_up' ? '🥈 屈居亚军' : '已止步'}</div>`;
            })() : ''}
            ${natLock.blocked ? `<div class="small mt-6" style="padding:6px 8px;border-radius:6px;background:rgba(217,119,6,.12);border:1px solid rgba(217,119,6,.45);color:#92400e"><strong>⏳ 赛事互斥 / 休整冷却中：</strong>${esc(natLock.message)}</div>` : ''}
            <div class="btn-row mt-8" style="flex-wrap:wrap;gap:6px">
              <button class="btn btn-sm ${lad.canPlayU20 && !natLock.blocked ? 'btn-navy' : 'btn-ghost'}" data-action="start-youth-nat" data-tier="u20_wc" type="button" ${!lad.canPlayU20 || natLock.blocked || state.lastU20WcSeason === state.seasonYear ? 'disabled' : ''}>🌍 报名 U20 世青赛</button>
              <button class="btn btn-sm ${lad.canPlayU23 && !natLock.blocked ? 'btn-navy' : 'btn-ghost'}" data-action="start-youth-nat" data-tier="u23_cup" type="button" ${!lad.canPlayU23 || natLock.blocked || state.lastU23CupSeason === state.seasonYear ? 'disabled' : ''}>⚡ 报名 ${n.label === '亚洲' ? 'U23亚洲杯' : n.label === '南美' ? '南美奥预赛' : 'U21欧青赛'}</button>
              ${n.label === '亚洲' ? `<button class="btn btn-sm ${lad.canPlayAsianGames && !natLock.blocked ? 'btn-orange' : 'btn-ghost'}" data-action="start-youth-nat" data-tier="asian_games" type="button" ${!lad.canPlayAsianGames || natLock.blocked || state.lastAsianGamesSeason === lad.asianGamesYear ? 'disabled' : ''}>${!lad.isAsianGamesYear ? `🏮 下届${lad.asianGamesYear}${esc(lad.asianGamesHost)}亚运(9月)` : `🏮 出征${lad.asianGamesYear}${esc(lad.asianGamesHost)}亚运`}</button>` : ''}
              <button class="btn btn-sm ${lad.canPlayOlympic && !natLock.blocked ? 'btn-orange' : 'btn-ghost'}" data-action="start-youth-nat" data-tier="olympic" type="button" ${!lad.canPlayOlympic || natLock.blocked || state.lastOlympicJoinedYear === lad.olympicYear ? 'disabled' : ''}>${!lad.isOlympicYear ? `🏅 下届${lad.olympicYear}${esc(lad.hostCity)}奥运(7月)` : lad.olympicRole === 'overage' ? `🏅 超龄出征${lad.olympicYear}${esc(lad.hostCity)}奥运` : `🏅 出征${lad.olympicYear}${esc(lad.hostCity)}奥运`}</button>
            </div>
            ${lad.olympicRole === 'need_fame' ? `<div class="small muted mt-6">💡 你已年满 24 岁，需达到 <strong>OVR≥78</strong> 或 <strong>名气≥75</strong> 方可抢占国奥队仅有的 3 个超龄特邀名额！</div>` : ''}
          </div>
        `;
      })()}

      <div class="card">
        <div class="card-head">
          <span class="badge-navy">🛂 多国籍护照 / 归化国家队抉择</span>
          ${p.capTied ? `<span class="pill pill-red">🔒 已锁定唯一国家队</span>` : `<span class="pill pill-green">可切换代表队</span>`}
        </div>
        ${(() => {
          const heldNats = getPlayerNationalities(state);
          const acqNats = getAcquirableNationalities(state);
          return `
            <p class="small muted mb-6">
              已持 <strong>${heldNats.length} 本国籍护照</strong>：${heldNats.map((x) => `<strong>${esc(x.name)}${x.isActive ? '(当前)' : ''}</strong>`).join(' / ')}。
              ${p.capTied
                ? `你已代表【${esc(n.name)}】出战成年国家队正式比赛，按 FIFA 规则<strong>终身锁定代表【${esc(n.name)}】</strong>，但效力满 5 季仍可继续申领多国护照！`
                : `代表任一国家出战 <strong>成年国际比赛（≥18岁）前</strong>，可在已持多国籍或效力满 5 季的归化国家间任选其一，且切换时永久保留所有已持护照！`
              }<br/>
              联赛效力累计：${Object.entries(leagueMap).map(([k, v]) => `<strong>${esc(k)} ${v}季</strong>`).join(' · ') || '暂无记录'}
            </p>
            <div class="stat-list mb-6">
              ${heldNats.map((hn) => `
                <div class="flex-between" style="padding:6px 8px;border:1.5px solid ${hn.isActive ? 'var(--navy)' : 'rgba(23,26,28,.12)'};border-radius:8px;background:${hn.isActive ? '#fff8e1' : 'var(--bg-soft)'};gap:6px;flex-wrap:wrap">
                  <div class="small" style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                    ${renderFlagSvg(hn.name, 18)}
                    <strong>${esc(hn.name)}</strong>
                    <span class="pill ${hn.isActive ? 'pill-gold' : 'pill-soft'}" style="font-size:10px">${hn.isActive ? '当前效力' : '已持护照'}</span>
                    <span class="pill pill-diamond tabular" style="font-size:10px">FIFA#${hn.fifaRank}</span>
                  </div>
                  <div class="btn-row" style="gap:4px">
                    <button class="btn btn-sm" data-action="preview-nat-squad" data-code="${hn.code}" type="button">👀 看阵容</button>
                    ${!hn.isActive && !p.capTied ? `<button class="btn btn-sm btn-orange" data-action="switch-nat" data-code="${hn.code}" type="button">改代表</button>` : ''}
                  </div>
                </div>
              `).join('')}
            </div>
            ${acqNats.length ? `
              <div class="stat-list mb-6">
                ${acqNats.map((opt) => `
                  <div class="skill-card unlocked">
                    <div class="skill-head">
                      <div class="skill-title">🛂 入籍申领新护照 → ${renderFlagSvg(opt.name, 18)}【${esc(opt.name)}】</div>
                      <span class="pill pill-green">效力${opt.seasonsPlayed}季</span>
                    </div>
                    <div class="btn-row">
                      <button class="btn btn-sm" data-action="preview-nat-squad" data-code="${opt.code}" type="button">👀 看阵容</button>
                      <button class="btn btn-sm btn-orange" data-action="acquire-nat" data-code="${opt.code}" type="button">申领【${esc(opt.name)}】护照</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
            ${natOpts.filter((opt) => !opt.isDual).length ? `
              <div class="stat-list">
                ${natOpts.filter((opt) => !opt.isDual).map((opt) => `
                  <div class="skill-card unlocked">
                    <div class="skill-head">
                      <div class="skill-title">🌍 归化 → ${renderFlagSvg(opt.name, 18)}【${esc(opt.name)}】</div>
                      <span class="pill pill-diamond">FIFA第${opt.fifaRank} · 效力${opt.seasonsPlayed}季</span>
                    </div>
                    <div class="btn-row">
                      <button class="btn btn-sm" data-action="preview-nat-squad" data-code="${opt.code}" type="button">👀 看阵容</button>
                      <button class="btn btn-sm btn-orange" data-action="switch-nat" data-code="${opt.code}" type="button">改代表【${esc(opt.name)}】出战！</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : !p.capTied && heldNats.length <= 1 ? `<p class="small muted mb-0">暂无其他可选国家队。可在开局勾选多国籍，或在外国联赛踢满 5 季解锁归化与新护照！</p>` : ''}
          `;
        })()}
      </div>

      <div class="card">
        <div class="card-head"><span class="badge-navy">${esc(n.name)}足球 · 国家指标</span></div>
        <div class="flex-between mb-6">
          <span class="small" style="font-weight:800">国内足球兴趣度</span>
          <span class="small tabular" style="font-weight:900">${n.interest} / 100 · ${n.interest >= 75 ? '狂热' : n.interest >= 50 ? '升温' : '回温'}</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${n.interest}%"></div></div>
        <div class="kv-row mt-8"><span class="kv-label">注册球员规模</span><span class="kv-val tabular">${Number(n.regPlayers ?? 0).toFixed(1)} 万</span></div>
        <div class="kv-row"><span class="kv-label">世界排名（FIFA）</span><span class="kv-val gold tabular">第 ${n.fifaRank} 位</span></div>
        <div class="kv-row"><span class="kv-label">${esc(n.label)}排名</span><span class="kv-val tabular">第 ${Math.max(1, Math.min(n.confedRank, n.fifaRank))} 位</span></div>
      </div>
    `;
  }

  if (sub === 'squad') {
    const sq = sqLive;
    const lineMeta = [
      ['GK', '🧤 门将', 'GK'],
      ['DEF', '🛡️ 后卫', 'DEF'],
      ['MID', '⚙️ 中场', 'MID'],
      ['ATT', '⚔️ 前锋', 'ATT'],
    ];
    return `
      ${tabs}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">${renderFlagSvg(n.name, 18)} ${esc(n.name)} · 23人国家队大名单</span>
          <span class="pill pill-gold tabular">综合强度 ${sq.derivedStrength}</span>
        </div>
        ${sq.players.some((tm) => tm.name === '梅西' || tm.name === 'C罗') ? `<div class="goal-banner mb-6" style="background:linear-gradient(90deg,#92400e,#d97706);font-size:12px">👑 传奇偶像在阵！你正与【${sq.players.filter((tm) => tm.name === '梅西' || tm.name === 'C罗').map((tm) => tm.name === 'C罗' ? 'C罗（阿伟罗）' : tm.name).join('、')}】同披国家队战袍并肩作战，可直接结交互动刷满默契！</div>` : ''}
        <div class="small muted mb-6">实力与本名单实时同源（<strong>综合强度 = 主力11人×65% + 23人厚度×35%</strong>）${sq.investBonus > 0 ? ` · 青训/荣誉已为全队提升 <strong>+${sq.investBonus}</strong>` : ''}。可直接结交真实国脚为好友，或喝咖啡/送礼提升默契！</div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;text-align:center">
          <div style="padding:6px 4px;border-radius:7px;background:var(--bg-soft);border:1.5px solid rgba(23,26,28,.12)">
            <div class="tabular" style="font-weight:900;font-size:15px">${sq.avgOvr.toFixed(1)}</div>
            <div class="small muted">23人均评</div>
          </div>
          <div style="padding:6px 4px;border-radius:7px;background:var(--bg-soft);border:1.5px solid rgba(23,26,28,.12)">
            <div class="tabular" style="font-weight:900;font-size:15px">${sq.starterAvgOvr.toFixed(1)}</div>
            <div class="small muted">主力11人</div>
          </div>
          <div style="padding:6px 4px;border-radius:7px;background:var(--bg-soft);border:1.5px solid rgba(23,26,28,.12)">
            <div class="tabular" style="font-weight:900;font-size:15px">${sq.abroadCount}</div>
            <div class="small muted">留洋</div>
          </div>
          <div style="padding:6px 4px;border-radius:7px;background:var(--bg-soft);border:1.5px solid rgba(23,26,28,.12)">
            <div class="tabular" style="font-weight:900;font-size:15px">${sq.friendCount}/${sq.clubMateCount}</div>
            <div class="small muted">好友/同队</div>
          </div>
        </div>
      </div>
      ${lineMeta.map(([key, title]) => {
        const list = sq.groups[key] || [];
        return `
          <div class="card">
            <div class="card-head">
              <span class="badge-navy">${title}</span>
              <span class="pill pill-soft tabular">${list.length} 人</span>
            </div>
            <div class="stat-list">
              ${list.map((tm) => `
                <div class="flex-between" style="padding:7px 8px;border:1.5px solid ${tm.isMe ? 'var(--navy)' : 'rgba(23,26,28,.12)'};border-radius:8px;background:${tm.isMe ? '#fff8e1' : 'var(--bg-soft)'};gap:6px;flex-wrap:wrap">
                  <div style="font-size:12px;min-width:0;flex:1 1 160px">
                    <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">
                      <strong>${esc(tm.name)}${tm.name === 'C罗' ? '<span class="small muted">（阿伟罗）</span>' : ''}</strong>
                      <span class="pill ${tm.isMe ? 'pill-gold' : 'pill-soft'} tabular" style="font-size:10px">${esc(tm.pos)} · ${tm.ovr}${tm.boost > 0 ? `(+${tm.boost})` : ''}</span>
                      ${tm.name === '梅西' || tm.name === 'C罗' ? '<span class="pill pill-gold" style="font-size:10px">👑 传奇偶像</span>' : ''}
                      ${tm.isMe ? '<span class="pill pill-gold" style="font-size:10px">★ 我</span>' : ''}
                      ${tm.isClubMate ? '<span class="pill pill-diamond" style="font-size:10px">🔗 俱乐部队友</span>' : tm.isOwnedClubMate ? '<span class="pill pill-gold" style="font-size:10px">🏢 旗下球员</span>' : ''}
                      ${tm.isFriend ? `<span class="pill ${tm.affinity >= 75 ? 'pill-green' : 'pill-gold'} tabular" style="font-size:10px">🤝 ${tm.affinity}</span>` : ''}
                      ${tm.real ? '<span class="pill pill-soft" style="font-size:10px">真实</span>' : tm.isRegen ? '<span class="pill pill-green" style="font-size:10px">新生代</span>' : ''}
                      ${tm.nearRetire ? '<span class="pill pill-red" style="font-size:10px">将退役</span>' : ''}
                    </div>
                    <div class="small muted mt-2">${tm.age}岁 · ${esc(tm.club)}${tm.isAbroad ? ' · <strong>留洋</strong>' : ''}</div>
                  </div>
                  ${tm.isMe
                    ? `<span class="pill pill-gold" style="font-size:10px">核心国脚</span>`
                    : tm.isFriend
                      ? `<div class="btn-row" style="gap:4px">
                          <button class="btn btn-sm" data-action="dyn-friend-interact" data-name="${esc(tm.name)}" data-kind="coffee" type="button">☕+10</button>
                          <button class="btn btn-sm btn-orange" data-action="dyn-friend-interact" data-name="${esc(tm.name)}" data-kind="gift" type="button" ${p.cash < 15000 ? 'disabled' : ''}>🎁1.5w</button>
                        </div>`
                      : `<button class="btn btn-sm btn-orange" data-action="meet-world-friend" data-name="${esc(tm.name)}" type="button" ${p.cash < tm.meetCost ? 'disabled' : ''}>结交(${formatMoney(tm.meetCost)})</button>`
                  }
                </div>
              `).join('')}
            </div>
          </div>
        `;
      }).join('')}
    `;
  }

  if (sub === 'dev') {
    const natStrength = n.strength || 70;
    const rankGoal = n.fifaRank <= 10 ? 1 : n.fifaRank <= 30 ? 10 : n.fifaRank <= 60 ? 30 : 50;
    const rankPct = clamp(Math.round(((100 - n.fifaRank) / Math.max(1, 100 - rankGoal)) * 100), 10, 100);
    return `
      ${tabs}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">${esc(n.name)}足球 · 崛起战略路线图</span>
          <span class="pill pill-gold tabular">FIFA #${n.fifaRank}</span>
        </div>
        <div class="goal-chip mb-8">
          <div class="goal-chip-top"><span>冲击世界前 ${rankGoal} 位</span><span class="tabular muted">当前 #${n.fifaRank} · 实力 ${natStrength}</span></div>
          <div class="goal-chip-bar"><div class="goal-chip-fill" style="width:${rankPct}%"></div></div>
        </div>
        <div class="kv-row"><span class="kv-label">🏟️ 本土足球热潮</span><span class="kv-val">${n.interest || 50}/100</span></div>
        <div class="kv-row"><span class="kv-label">👥 注册球员总规模</span><span class="kv-val tabular">${(n.regPlayers || 0).toFixed(1)} 万人</span></div>
        <div class="kv-row"><span class="kv-label">🌟 国家队个人荣誉目标</span><span class="kv-val">${n.caps >= 50 ? '✅ 功勋元老 (50+场)' : `${n.caps || 0}/50 场`}</span></div>
        <p class="small muted mt-8 mb-0">💡 想要更快提高国家队排名和队友实力？赢下预选赛/大赛淘汰赛提升 FIFA 积分，或切换到隔壁 <strong>「青训投资」</strong> 用个人收入捐建球场与留洋基金！</p>
      </div>
      <div class="card">
        <div class="card-head"><span class="badge-navy">🔥 国家队头号传奇成就</span></div>
        <div class="kv-row"><span class="kv-label">出场 / 进球 / 助攻</span><span class="kv-val gold tabular">${n.caps || 0} 场 · ${n.goals || 0} 球 · ${n.assists || 0} 助</span></div>
        <div class="kv-row"><span class="kv-label">是否已锁定国籍</span><span class="kv-val">${p.capTied ? '🔒 已锁定唯一国家队' : '🟢 仍可按条件双国籍/归化'}</span></div>
      </div>
    `;
  }

  return `
    ${tabs}
    <div class="card">
      <div class="card-head">
        <span class="badge-navy">青训基础设施投资</span>
        <span class="pill pill-gold tabular">存款 ${formatMoney(p.cash)}</span>
      </div>
      <p class="muted mb-6">用你的个人收入反哺${esc(n.name)}足球，会立刻提升基准 OVR、注册球员数量与 FIFA 排名，并增加你的名气与未来执教声望！</p>
      <div class="stat-list">
        <div class="skill-card unlocked">
          <div class="skill-head"><div class="skill-title">🏟️ 捐建社区十一人制球场</div><span class="pill pill-gold tabular">12.0万</span></div>
          <div class="skill-desc">兴趣度 +3 · 注册球员 +0.4万 · 基准OVR +0.35 · 名气 +8</div>
          <button class="btn btn-sm btn-orange" data-action="nat-invest" data-type="pitch" ${p.cash < 120000 ? 'disabled' : ''}>立即出资捐建</button>
        </div>
        <div class="skill-card unlocked">
          <div class="skill-head"><div class="skill-title">🏆 赞助全国青少年草根联赛</div><span class="pill pill-gold tabular">30.0万</span></div>
          <div class="skill-desc">兴趣度 +6 · 注册球员 +1.1万 · 基准OVR +0.85 · 名气 +16</div>
          <button class="btn btn-sm btn-orange" data-action="nat-invest" data-type="league" ${p.cash < 300000 ? 'disabled' : ''}>立即出资赞助</button>
        </div>
        <div class="skill-card unlocked">
          <div class="skill-head"><div class="skill-title">🎓 设立海外留洋青训基金</div><span class="pill pill-diamond tabular">80.0万</span></div>
          <div class="skill-desc">兴趣度 +10 · 注册球员 +2.5万 · 基准OVR +1.8 · 名气 +30</div>
          <button class="btn btn-sm btn-orange" data-action="nat-invest" data-type="academy" ${p.cash < 800000 ? 'disabled' : ''}>立即设立基金</button>
        </div>
        <div class="skill-card unlocked">
          <div class="skill-head"><div class="skill-title">🏗️ 独资援建国家级训练基地</div><span class="pill pill-diamond tabular">1500.0万</span></div>
          <div class="skill-desc">兴趣度 +16 · 注册球员 +10万 · 基准OVR +3.6 · FIFA排名↑6 · 名气 +65</div>
          <button class="btn btn-sm btn-orange" data-action="nat-invest" data-type="base" ${p.cash < 15000000 ? 'disabled' : ''}>巨星出资援建</button>
        </div>
        <div class="skill-card unlocked">
          <div class="skill-head"><div class="skill-title">✈️ 百名留洋与归化精英计划</div><span class="pill pill-diamond tabular">6000.0万</span></div>
          <div class="skill-desc">兴趣度 +24 · 注册球员 +26万 · 基准OVR +6.2 · FIFA排名↑10 · 名气 +120</div>
          <button class="btn btn-sm btn-orange" data-action="nat-invest" data-type="elite_youth" ${p.cash < 60000000 ? 'disabled' : ''}>重金启动计划</button>
        </div>
        <div class="skill-card unlocked">
          <div class="skill-head"><div class="skill-title">🏆 世界杯级国家足球集群</div><span class="pill pill-diamond tabular">2.00亿</span></div>
          <div class="skill-desc">兴趣度 +35 · 注册球员 +55万 · 基准OVR +9.5 · FIFA排名↑16 · 名气 +220</div>
          <button class="btn btn-sm btn-orange" data-action="nat-invest" data-type="wc_complex" ${p.cash < 200000000 ? 'disabled' : ''}>豪掷打造王朝</button>
        </div>
        ${(() => {
          const emp = ensureEmpireState(state);
          const haLv = emp.homeAcademyLv || 0;
          const haCost = getHomeAcademyCost(haLv);
          return `
            <div class="skill-card unlocked" style="border-color:var(--accent)">
              <div class="skill-head"><div class="skill-title">🏫 个人冠名家乡青训足校</div><span class="pill pill-diamond tabular">Lv.${haLv}/10</span></div>
              <div class="skill-desc">每年毕业真实新星输送欧洲，实打实抬高【${esc(state.nat?.name || '祖国')}】注册球员、基准OVR与 FIFA 世界排名！${haLv >= 10 ? '（已达世界第一造星工厂！）' : `下次扩建：${formatMoney(haCost)}`}</div>
              <button class="btn btn-sm btn-orange" data-action="upgrade-home-academy" type="button" ${haLv >= 10 || p.cash < haCost ? 'disabled' : ''}>${haLv >= 10 ? '已满级' : haLv === 0 ? `动工建校(${formatMoney(haCost)})` : `扩建至Lv.${haLv + 1}(${formatMoney(haCost)})`}</button>
            </div>
          `;
        })()}
      </div>
    </div>
  `;
}

// ==================== 5.5 独立「我的私人足球俱乐部」专页 ====================
export function renderMyClubTab(state) {
  syncAllOwnedClubsProgress(state);
  const p = state.player;
  const emp = ensureEmpireState(state);
  const ownedClubs = emp.ownedClubs || [];
  const activeIdx = emp.activeOwnedClubIdx || 0;
  const oc = emp.showFoundNewClub ? null : emp.ownedClub;
  const homeAcq = calcCurrentClubAcquireInfo(state);
  const ocDiv = oc ? calcOwnedClubAnnualDividend(oc) : 0;
  const ocStadCost = oc ? getOwnedClubUpgradeCost(oc, 'stadium') : null;
  const ocAcadCost = oc ? getOwnedClubUpgradeCost(oc, 'academy') : null;
  const ocSquadCost = oc ? getOwnedClubUpgradeCost(oc, 'squad') : null;
  const sub = state.subTabs?.myclub || 'overview';
  const klMeta = getKingsLeagueMeta(state);
  const groupBar = ownedClubs.length ? `
    <div class="card compact" style="background:linear-gradient(135deg,#fff8e8,#eef4fb);border-color:var(--navy)">
      <div class="flex-between mb-6" style="gap:6px;flex-wrap:wrap">
        <span class="small" style="font-weight:900;color:var(--navy)">🏢 我的足球集团（${ownedClubs.length}/${MAX_OWNED_CLUBS} 家）</span>
        <div class="btn-row" style="gap:4px">
          ${ownedClubs.length >= 2 ? `<span class="pill pill-gold tabular" style="font-size:10px">预估总分红 ${formatMoney(ownedClubs.reduce((s, c) => s + Math.round(calcOwnedClubAnnualDividend(c) * ((c.myShare ?? 100) / 100)), 0))}</span>` : ''}
          ${emp.showFoundNewClub
            ? `<button type="button" class="btn btn-sm" data-action="oc-cancel-new">↩ 返回当前队</button>`
            : ownedClubs.length < MAX_OWNED_CLUBS
              ? `<button type="button" class="btn btn-sm btn-orange" data-action="oc-open-new">➕ 再买/建一家</button>`
              : `<span class="pill pill-soft" style="font-size:10px">已满5家</span>`
          }
        </div>
      </div>
      <div class="btn-row" style="flex-wrap:wrap;gap:5px">
        ${ownedClubs.map((c, idx) => {
          const isCur = !emp.showFoundNewClub && idx === activeIdx;
          const isHome = isPlayingForOwnedClub(state, c);
          return `<button type="button" class="btn btn-sm ${isCur ? 'btn-orange' : ''}" data-action="oc-switch" data-idx="${idx}">${isHome ? '👑 ' : ''}${esc(c.name)} <span style="opacity:.8;font-size:10px">${esc(LEAGUE_META_MAP[c.leaguePool]?.short || '')}</span></button>`;
        }).join('')}
      </div>
      ${homeAcq && !homeAcq.alreadyOwned && ownedClubs.length < MAX_OWNED_CLUBS ? `
        <div class="mt-6 flex-between" style="gap:6px;flex-wrap:wrap;padding-top:6px;border-top:1px dashed rgba(24,52,82,0.18)">
          <span class="small muted">💡 可收购当前效力母队 <strong>${esc(homeAcq.clubName)}</strong>（${esc(homeAcq.leagueLabel)} · 实力${homeAcq.strength}）</span>
          <button type="button" class="btn btn-sm btn-navy" data-action="oc-acquire-home" ${p.cash < homeAcq.price ? 'disabled' : ''}>👑 买下母队(${formatMoney(homeAcq.price)})</button>
        </div>
      ` : ''}
    </div>
  ` : (homeAcq && !homeAcq.alreadyOwned ? `
    <div class="card compact" style="background:linear-gradient(135deg,#fff8e8,#eef4fb);border-color:var(--navy)">
      <div class="flex-between" style="gap:6px;flex-wrap:wrap">
        <div class="small">
          <strong>👑 一键收购当前效力母队【${esc(homeAcq.clubName)}】</strong>
          <div class="muted">直接买下自己正在效力的球队当「球员兼大老板」，免除自身违约金，可同时再买最多 4 家卫星队！</div>
        </div>
        <button type="button" class="btn btn-sm btn-orange" data-action="oc-acquire-home" ${p.cash < homeAcq.price ? 'disabled' : ''}>买下母队(${formatMoney(homeAcq.price)})</button>
      </div>
    </div>
  ` : '');
  const tabs = oc ? `
    <div class="subtabs">
      ${[
        ['overview', '概览战绩'],
        ['market', `阵容市场(${(oc.roster || []).length})`],
        ['partners', '股东兄弟'],
        ['facility', '赞助设施'],
        ['kings', '👑 国王联赛'],
      ].map(([id, label]) => `
        <button type="button" class="subtab ${sub === id ? 'active' : ''}" data-action="subtab" data-main="myclub" data-sub="${id}">${label}</button>
      `).join('')}
    </div>
  ` : `
    <div class="subtabs">
      <button type="button" class="subtab ${sub !== 'kings' ? 'active' : ''}" data-action="subtab" data-main="myclub" data-sub="overview">🏟️ 11人制俱乐部</button>
      <button type="button" class="subtab ${sub === 'kings' ? 'active' : ''}" data-action="subtab" data-main="myclub" data-sub="kings">👑 自创国王联赛</button>
    </div>
  `;
  if (sub === 'kings') {
    if (!klMeta.founded) {
      return `
        ${tabs}
        <div class="card">
          <div class="card-head">
            <span class="badge-navy">👑 皮克模式 · 自创 7v7 国王联赛</span>
            <span class="pill pill-gold tabular">启动资金 ${formatMoney(klMeta.foundCost)}</span>
          </div>
          <p class="small muted" style="line-height:1.55">
            像杰拉德·皮克创办 <strong>Kings League</strong> 一样，建立属于你的 7v7 娱乐足球商业帝国！<br/>
            • 邀请<strong>好兄弟、足坛传奇与顶流网红</strong>当球队主席，收特许加盟费！<br/>
            • 启用<strong>主席亲自罚点 / 双倍进球 / 1v1 单挑</strong>等爆点秘密规则！<br/>
            • 签下全球转播版权、向<strong>拉美/亚洲/北美/巴西/意/法</strong>扩张分赛区，每年在诺坎普级巨型球场举办总决赛狂揽数千万！
          </p>
          <div class="btn-row mt-8" style="gap:6px;flex-wrap:wrap">
            <input id="kl-found-name" class="text-input" style="flex:1;min-width:140px;font-size:12px;padding:6px 8px" maxlength="18" value="${esc(`${p.name}国王联赛`)}" placeholder="联赛名称（2~18字）" />
            <select id="kl-found-region" class="input-select" style="width:auto;padding:5px 8px;font-size:12px">
              ${KL_REGIONS.slice(0, 4).map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}
            </select>
          </div>
          <button class="btn-orange btn-full mt-8" data-action="kl-found" type="button" ${p.cash < klMeta.foundCost ? 'disabled' : ''}>
            ${p.cash < klMeta.foundCost ? `现金不足（需 ${formatMoney(klMeta.foundCost)}）` : `👑 斥资 ${formatMoney(klMeta.foundCost)} 创办国王联赛！`}
          </button>
        </div>
      `;
    }
    const kl = klMeta.kl;
    const hosted = kl.seasonHosted === state.seasonYear;
    const mediaNow = KL_MEDIA_DEALS[kl.mediaDealLv || 0] || KL_MEDIA_DEALS[0];
    return `
      ${tabs}
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">👑 ${esc(kl.name)}</span>
          <span class="pill pill-diamond tabular">估值 ${formatMoney(klMeta.valuation)}</span>
        </div>
        <div class="kv-row"><span class="kv-label">联赛规模 / 热度</span><span class="kv-val tabular">${kl.teams} 队 · ${kl.presidents.length} 位主席 · 热度 <strong>${kl.hype}</strong>/100</span></div>
        <div class="kv-row"><span class="kv-label">峰值直播观众 / 分赛区</span><span class="kv-val gold tabular">${kl.viewersWan} 万 · ${(kl.expandedRegions || []).length}/${KL_REGIONS.length} 洲区</span></div>
        <div class="kv-row"><span class="kv-label">预计年化转播/赞助收益</span><span class="kv-val tabular"><strong>+${formatMoney(klMeta.annualRev)}</strong> / 年</span></div>
        <div class="kv-row"><span class="kv-label">累计总创收 / 已办届数</span><span class="kv-val tabular">${formatMoney(kl.totalProfit || 0)} · 第 ${kl.seasonsCount || 0} 届</span></div>
        <div class="btn-row mt-8" style="gap:6px">
          <input id="kl-rename-input" class="text-input" style="flex:1;font-size:12px;padding:5px 8px" maxlength="18" value="${esc(kl.name)}" placeholder="新联赛名" />
          <button class="btn btn-sm btn-navy" data-action="kl-rename" type="button">✏️ 更名</button>
        </div>
        <div class="mt-8">
          <button class="btn-orange btn-full" data-action="kl-host-finals" type="button" ${hosted ? 'disabled' : ''}>
            ${hosted ? `✅ ${state.seasonYear} 季总决赛之夜已圆满落幕` : '🏟️ 举办本季国王联赛总决赛之夜（门票+PPV狂揽）'}
          </button>
          ${kl.lastFinalSummary ? `
            <div class="small mt-6" style="padding:6px 8px;border-radius:6px;background:rgba(24,52,82,.06);line-height:1.5">
              <strong>上届总决赛（${kl.lastFinalSummary.year}）：</strong>${esc(kl.lastFinalSummary.venue)}（到场 ${kl.lastFinalSummary.attendance.toLocaleString('zh-CN')} 人 · 峰值 ${kl.lastFinalSummary.peakWan} 万）<br/>
              冠军：<strong>${esc(kl.lastFinalSummary.champClub)}</strong>（主席 ${esc(kl.lastFinalSummary.champPres)}）${esc(kl.lastFinalSummary.score)} · 进账 <strong class="gold">+${formatMoney(kl.lastFinalSummary.windfall)}</strong>
            </div>
          ` : ''}
        </div>
      </div>

      <div class="card compact">
        <div class="card-head">
          <span class="badge-navy">🃏 秘密规则卡（${(kl.activeRuleIds || []).length}/${KL_EXTRA_RULES.length}）</span>
          <span class="pill pill-soft">每张启用加成收益+8%</span>
        </div>
        <div class="btn-row" style="flex-wrap:wrap;gap:6px">
          ${KL_EXTRA_RULES.map((r) => {
            const on = (kl.activeRuleIds || []).includes(r.id);
            return `<button type="button" class="btn btn-sm ${on ? 'btn-orange' : 'btn-ghost'}" data-action="kl-toggle-rule" data-rule="${esc(r.id)}" title="${esc(r.desc)}">${on ? '✓ ' : ''}${r.icon} ${esc(r.name)}</button>`;
          }).join('')}
        </div>
      </div>

      <div class="card compact">
        <div class="card-head">
          <span class="badge-navy">📺 媒体转播权（${esc(mediaNow.name)} · ×${mediaNow.mult}）</span>
          ${klMeta.nextMedia ? `<button class="btn btn-sm btn-orange" data-action="kl-upgrade-media" type="button" ${p.cash < klMeta.nextMedia.cost ? 'disabled' : ''}>升级(${formatMoney(klMeta.nextMedia.cost)})</button>` : `<span class="pill pill-green">已达顶配</span>`}
        </div>
        ${klMeta.nextMedia ? `<div class="small muted">下一阶：<strong>${esc(klMeta.nextMedia.name)}</strong>（全联赛收益倍率 ×${klMeta.nextMedia.mult}，观众暴涨 45%）</div>` : `<div class="small muted">你的国王联赛已覆盖全球主流体育转播平台！</div>`}
      </div>

      <div class="card compact">
        <div class="card-head"><span class="badge-navy">🤝 邀请好友/传奇当球队主席（收特许费！）</span><span class="pill pill-soft tabular">共 ${kl.presidents.length} 位</span></div>
        <div class="small muted mb-6">现任主席：${kl.presidents.map((x) => `<strong>${esc(x.name)}</strong>(${esc(x.club)})`).join('、')}</div>
        ${klMeta.presidentCands.length ? `
          <div class="stat-list">
            ${klMeta.presidentCands.map((c) => `
              <div class="flex-between" style="padding:5px 8px;border:1px solid rgba(23,26,28,.12);border-radius:7px;background:var(--bg-soft);gap:6px">
                <div style="font-size:12px;min-width:0">
                  <strong>${esc(c.name)}</strong> <span class="pill ${c.kind === 'brother' ? 'pill-green' : 'pill-diamond'}" style="font-size:10px">${esc(c.tag)}</span>
                  <div class="small muted">拟建战队：${esc(c.club)} · 流量+${Math.round(c.bonus * 100)}%</div>
                </div>
                <button class="btn btn-sm btn-orange" data-action="kl-invite-pres" data-name="${esc(c.name)}" data-kind="${esc(c.kind)}" type="button">官宣入盟</button>
              </div>
            `).join('')}
          </div>
        ` : `<div class="small muted">已邀请全部现有候选人，去「股东兄弟」扩充更多好友吧！</div>`}
      </div>

      <div class="card compact">
        <div class="card-head"><span class="badge-navy">🌍 全球分赛区扩张</span><span class="pill pill-gold tabular">${(kl.expandedRegions || []).length}/${KL_REGIONS.length}</span></div>
        <div class="stat-list">
          ${KL_REGIONS.map((r) => {
            const opened = (kl.expandedRegions || []).includes(r.id);
            return `
              <div class="flex-between" style="padding:5px 8px;border:1px solid rgba(23,26,28,.12);border-radius:7px;gap:6px">
                <div style="font-size:12px;min-width:0">
                  ${renderFlagSvg(r.flag, 16)} <strong>${esc(r.name)}</strong>
                  <div class="small muted">${opened ? `✅ 已运营 · 年收 +${formatMoney(r.annualAdd)}` : `投入 ${formatMoney(r.cost)} · 立返特许费 ${formatMoney(r.franchiseBonus)} · 年收+${formatMoney(r.annualAdd)}`}</div>
                </div>
                ${opened ? `<span class="pill pill-green">已落地</span>` : `<button class="btn btn-sm btn-orange" data-action="kl-expand-region" data-region="${esc(r.id)}" type="button" ${p.cash < r.cost ? 'disabled' : ''}>开拓赛区</button>`}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }
  return `
    ${tabs}
    ${groupBar}
      <div class="card">
        <div class="card-head"><span class="badge-navy">${ownedClubs.length && emp.showFoundNewClub ? '➕ 拓展集团：再买/再建一家俱乐部' : '🏟️ 我的私人足球俱乐部'}</span><span class="pill pill-diamond tabular">${oc ? esc(getOwnedClubLeagueLabel(oc)) : '待创立/收购'}</span></div>
        ${oc ? (() => {
          const isHomeOwned = isPlayingForOwnedClub(state, oc);
          if (isHomeOwned) {
            syncOwnedHomeClubRoster(state, oc);
            syncOwnedHomeClubRecords(state, oc);
          }
          const teamOvr = calcOwnedClubTeamOvr(oc);
          const rosterNames = new Set((oc.roster || []).map((r) => r.name));
          const inUcl = isOwnedClubInContinental(oc);
          const ocContName = getOwnedClubContinentalName(oc);
          const ocLeagueName = getOwnedClubLeagueLabel(oc);
          const ocRounds = getOwnedClubRoundsCount(oc);
          const ocCp = getCountryPyramid(oc.country || '西班牙');
          const mktPlayers = searchLiveMarketPlayers(state, {
            query: oc.marketQuery || '',
            filter: oc.marketFilter || 'wonderkid',
            excludeNames: oc.marketQuery ? null : rosterNames,
          }, 14);
          const myShare = oc.myShare ?? 100;
          const myEstDiv = Math.round(ocDiv * (myShare / 100));
          const canBuyBack = myShare < 100 && (oc.partners || []).length > 0;
          const bbAllPct = 100 - myShare;
          const bbAllCost = calcOwnedClubBuybackCost(oc, bbAllPct);
          const rosterCap = isPlayingForOwnedClub(state, oc) ? Math.max(25, (oc.roster || []).length, 30) : 25;
          if (sub === 'market') {
            return `
              <div class="mt-4">
                <div class="flex-between mb-6">
                  <strong style="font-size:12.5px">📋 俱乐部阵容（${(oc.roster || []).length}/${rosterCap}）</strong>
                  <button class="btn btn-sm ${oc.autoTransfers !== false ? 'btn-orange' : 'btn-ghost'}" data-action="oc-toggle-auto" type="button">
                    ${oc.autoTransfers !== false ? '🤖 AI自主买卖：开' : '⏸️ AI自主买卖：关'}
                  </button>
                </div>
                <div class="small muted mb-6">创立自带本土随机青训班底；点「🔒」可锁死非卖品（AI 绝不出售），未锁球员你可手卖也可交由 AI 低买高卖！</div>
                ${(oc.roster || []).length ? `
                  <div class="stat-list">
                    ${oc.roster.slice().sort((a, b) => (b.ovr || 0) - (a.ovr || 0)).map((rp) => {
                      const curVal = calcWorldPlayerMarketPrice(rp);
                      const diff = curVal - (rp.buyPrice || 0);
                      const srcBadge = rp.isLocal ? '自家青训' : rp.isAiSigned ? 'AI自购' : '亲签球星';
                      return `
                        <div class="skill-card unlocked" style="padding:8px 10px">
                          <div class="flex-between" style="gap:6px">
                            <div style="min-width:0">
                              <strong style="font-size:12.5px">${esc(rp.name)}</strong>
                              <span class="pill ${rp.isLocal ? 'pill-soft' : rp.isAiSigned ? 'pill-gold' : 'pill-diamond'}" style="font-size:9.5px;padding:0 5px">${srcBadge}</span>
                              <span class="small muted"> · ${esc(rp.pos)} · ${rp.age}岁 · <strong>${rp.ovr}</strong>/${rp.pa || rp.ovr}</span>
                              <div class="small muted">${rp.buyPrice ? `买入 ${formatMoney(rp.buyPrice)} → ` : ''}现值 <strong>${formatMoney(curVal)}</strong>${rp.buyPrice ? ` (<span style="color:${diff >= 0 ? 'var(--green)' : 'var(--red)'}">${diff >= 0 ? `+${formatMoney(diff)}` : formatMoney(diff)}</span>)` : ''}</div>
                            </div>
                            <div class="btn-row" style="gap:4px">
                              <button class="btn btn-sm btn-ghost" data-action="oc-toggle-lock" data-name="${esc(rp.name)}" type="button">${rp.locked ? '🔒非卖' : '🏷️可卖'}</button>
                              <button class="btn btn-sm btn-ghost" data-action="oc-sell-player" data-name="${esc(rp.name)}" type="button" ${rp.locked ? 'disabled' : ''}>出售</button>
                            </div>
                          </div>
                          ${ownedClubs.length >= 2 && rp.name !== p.name ? `
                            <div class="btn-row mt-4" style="gap:4px;flex-wrap:wrap">
                              ${ownedClubs.map((dst, dIdx) => dIdx === activeIdx ? '' : `
                                <button type="button" class="btn btn-sm btn-ghost" style="font-size:10.5px;padding:2px 6px" data-action="oc-move-player" data-from="${activeIdx}" data-to="${dIdx}" data-name="${esc(rp.name)}">⇄ 调至${esc(dst.name.slice(0, 6))}</button>
                              `).join('')}
                            </div>
                          ` : ''}
                        </div>
                      `;
                    }).join('')}
                  </div>
                ` : `<p class="small muted mb-0">暂未买入球员，去下方真实球员市场开启「一边踢球一边当老板买人」！</p>`}
                ${(oc.transferLog || []).length ? `
                  <div class="small mt-8" style="background:rgba(0,0,0,0.035);padding:6px 8px;border-radius:8px;line-height:1.55">
                    <strong>📰 体育总监 AI 转会动态</strong>
                    ${oc.transferLog.slice(0, 6).map((t) => `<div><span class="pill ${t.dir === 'in' ? 'pill-green' : 'pill-soft'}" style="font-size:9.5px;padding:0 5px">${esc(t.tag)}</span> ${esc(t.name)}(${t.ovr}) ${t.dir === 'in' ? `自 ${esc(t.otherClub)} 加盟` : `→ ${esc(t.otherClub)}`} · ${formatMoney(t.fee)}</div>`).join('')}
                  </div>
                ` : ''}

                <div class="mt-10" style="border-top:1px dashed var(--line);padding-top:10px">
                  <div class="flex-between mb-6">
                    <strong style="font-size:12.5px">🌍 老板转会市场（1,871+ 真实球星）</strong>
                    <span class="pill pill-gold tabular">公账 ${formatMoney(oc.clubBudget || 0)} · 现金 ${formatMoney(p.cash)}</span>
                  </div>
                  <input id="oc-search-input" class="text-input mb-6" style="font-size:12.5px;padding:7px 10px" type="text" placeholder="搜真实球星 / 新生代随机人 / 俱乐部 / 国籍" value="${esc(oc.marketQuery || '')}" />
                  <div class="btn-row mb-6" style="flex-wrap:wrap">
                    ${[['wonderkid', '🌟 妖人U20'], ['regen', '🎲 新生代'], ['real', '✅ 真实球员'], ['top', '👑 顶流超巨']].map(([fid, label]) => `
                      <button class="btn btn-sm ${(oc.marketFilter || 'wonderkid') === fid ? 'btn-orange' : 'btn-ghost'}" data-action="oc-filter" data-filter="${fid}" type="button">${label}</button>
                    `).join('')}
                  </div>
                  <div class="stat-list">
                    ${mktPlayers.length ? mktPlayers.map((wp) => {
                      const price = calcWorldPlayerMarketPrice(wp);
                      const owned = rosterNames.has(wp.name);
                      return `
                        <div class="skill-card ${owned ? '' : 'unlocked'}" style="padding:8px 10px">
                          <div class="flex-between" style="gap:8px">
                            <div style="min-width:0">
                              <strong style="font-size:12.5px">${esc(wp.name)}</strong>${wp.isRegen ? ` <span class="pill pill-diamond" style="font-size:9.5px;padding:0 5px">🎲 新生代</span>` : ''}
                              <span class="small muted"> · ${esc(wp.pos)} · ${wp.age}岁 · <strong>${wp.ovr}</strong>/${wp.pa || wp.ovr}</span>
                              <div class="small muted">${esc(wp.club)} · ${esc(wp.nat)}${wp.isRegen && wp.spawnYear ? ` · ${wp.spawnYear}届新星` : ''}</div>
                            </div>
                            <button class="btn btn-sm btn-orange" data-action="oc-buy-player" data-name="${esc(wp.name)}" type="button" ${owned || ((oc.clubBudget || 0) + p.cash) < price || (oc.roster || []).length >= rosterCap ? 'disabled' : ''}>${owned ? '已在阵' : `买 ${formatMoney(price)}`}</button>
                          </div>
                        </div>
                      `;
                    }).join('') : `<p class="small muted mb-0">${(oc.marketFilter || 'wonderkid') === 'regen' && (state.seasonYear || 2026) <= 2026 ? '首赛季全球青训蓄势中，2027 赛季起每年都会涌现一批 16~19 岁新生代妖人！' : '暂未检索到匹配的球员，试试切换筛选或换个关键词。'}</p>`}
                  </div>
                </div>
              </div>
            `;
          }
          if (sub === 'partners') {
            return `
              <div class="mt-4">
                <div class="flex-between mb-6">
                  <strong style="font-size:12.5px">🤝 合伙人与资本融资（公账优先付款）</strong>
                  ${canBuyBack ? `<button class="btn btn-sm btn-ghost" data-action="oc-buyback-share" data-pct="all" type="button" ${p.cash < bbAllCost ? 'disabled' : ''}>全部回购 ${bbAllPct}% (${formatMoney(bbAllCost)})</button>` : `<span class="pill pill-green">100% 独资</span>`}
                </div>
                ${(oc.partners || []).length ? `
                  <div class="stat-list mb-6">
                    <div class="small muted">现任股东：本人 <strong>${myShare}%</strong>（可按各股东实际持股一键精确回购，不误动好兄弟股份）</div>
                    ${oc.partners.map((pt) => {
                      const ptCost = calcOwnedClubBuybackCost(oc, pt.share);
                      return `
                        <div class="flex-between small" style="padding:4px 8px;background:rgba(0,0,0,0.035);border-radius:6px;gap:8px">
                          <span>${pt.isBrother ? '🫂' : '🏦'} <strong>${esc(pt.name)}</strong> · 持股 <strong>${pt.share}%</strong></span>
                          <button class="btn btn-sm btn-ghost" data-action="oc-buyback-share" data-partner="${esc(pt.id)}" type="button" ${p.cash < ptCost ? 'disabled' : ''}>回购${pt.share}% (${formatMoney(ptCost)})</button>
                        </div>
                      `;
                    }).join('')}
                  </div>
                ` : ''}
                ${(() => {
                  const brothers = getBrotherPartners(state);
                  const sugFriends = getSuggestedWorldFriends(state, 4);
                  const mixerCd = state.friendMixerCd && state.date < state.friendMixerCd && !state.godMode;
                  const roleLabel = myShare >= 51 ? '👑 绝对控股' : myShare >= 30 ? '⚖️ 相对控股' : '🤝 联席共管';
                  return `
                    <div class="mb-8">
                      <div class="flex-between mb-6" style="flex-wrap:wrap;gap:4px">
                        <strong style="font-size:12px">🫂 好兄弟动态联合入股（可自定义 1%~40% & 多人组团！）</strong>
                        <span class="pill ${myShare >= 51 ? 'pill-green' : myShare >= 30 ? 'pill-gold' : 'pill-diamond'} tabular">${roleLabel} ${myShare}%</span>
                      </div>
                      ${brothers.length ? `
                        <div class="small muted mb-6">勾选多名好友并填各自比例（本人最低保留 10%），支持已入股兄弟继续增持！</div>
                        <div class="stat-list" style="max-height:360px;overflow-y:auto;padding-right:2px">
                          ${brothers.map((b) => {
                            const canCo = b.affinity >= 70;
                            const tagTxt = b.isWorldFriend ? '足坛好友' : b.isFormer ? '转会老友' : '现役队友';
                            return `
                              <div class="skill-card ${canCo ? 'unlocked' : ''}" style="padding:8px 10px">
                                <div class="flex-between" style="gap:6px;flex-wrap:wrap">
                                  <label style="display:flex;align-items:center;gap:5px;min-width:0;cursor:pointer">
                                    <input type="checkbox" class="bro-group-check" data-bro-name="${esc(b.name)}" ${!canCo || myShare <= 10 ? 'disabled' : ''} />
                                    <strong style="font-size:12px">${esc(b.name)}</strong>
                                    <span class="small muted">· ${tagTxt} · 友情${b.affinity}${b.isCoOwner ? ` · <strong>已持${b.coOwnedPct}%</strong>` : ''}</span>
                                  </label>
                                  <span class="small tabular muted">约 ${formatMoney(b.investPerPct)}/1%</span>
                                </div>
                                <div class="small muted mt-2">${esc(b.currentClub)} · ${b.ovr} OVR</div>
                                <div class="btn-row mt-6" style="gap:4px;flex-wrap:wrap;align-items:center">
                                  <span class="small">比例</span>
                                  <input type="number" class="input-text bro-pct-input" data-bro-pct-for="${esc(b.name)}" min="1" max="40" value="${b.sharePct}" style="width:52px;padding:3px 5px;font-size:12px" />
                                  <span class="small">%</span>
                                  ${[3, 5, 10, 15].map((qp) => `<button class="btn btn-sm btn-ghost" data-action="bro-set-pct" data-name="${esc(b.name)}" data-pct="${qp}" type="button" style="padding:2px 6px;font-size:10px">${qp}%</button>`).join('')}
                                  <button class="btn btn-sm btn-orange" data-action="oc-invite-brother" data-name="${esc(b.name)}" type="button" ${!canCo || myShare <= 10 ? 'disabled' : ''}>${b.isCoOwner ? '增持' : '入股'}</button>
                                  <button class="btn btn-sm btn-ghost" data-action="bro-start-biz" data-name="${esc(b.name)}" type="button" ${!canCo || b.hasBusiness || p.cash < b.bizCostEach ? 'disabled' : ''}>${b.hasBusiness ? '已合伙' : '做生意'}</button>
                                </div>
                              </div>
                            `;
                          }).join('')}
                        </div>
                        <div class="btn-row mt-6" style="gap:6px">
                          <button class="btn btn-sm btn-orange" style="flex:1" data-action="oc-invite-bro-group" type="button" ${myShare <= 10 ? 'disabled' : ''}>🤝 勾选好友一键组团联合入股</button>
                          <button class="btn btn-sm btn-ghost" data-action="bro-fill-uniform" data-pct="5" type="button">均填5%</button>
                        </div>
                      ` : `<div class="small muted mb-6">💡 和队友/足坛好友友情达到 <strong>70+</strong>，就能拉任意多名好兄弟按自定义比例一起当老板！</div>`}
                      <div class="mt-8" style="padding:7px 8px;border:1px dashed rgba(23,26,28,.2);border-radius:8px;background:rgba(24,52,82,.04)">
                        <div class="flex-between mb-6" style="flex-wrap:wrap;gap:4px">
                          <strong style="font-size:11.5px">🌐 动态扩充好友圈（随时拉新兄弟）</strong>
                          <div class="btn-row" style="gap:4px">
                            <button class="btn btn-sm btn-orange" data-action="host-star-mixer" type="button" ${mixerCd ? 'disabled' : ''}>${mixerCd ? '饭局冷却中' : '🥂 球星饭局(+3)'}</button>
                            <button class="btn btn-sm btn-ghost" data-action="refresh-friend-pool" type="button">🔄 换一批</button>
                          </div>
                        </div>
                        <div class="btn-row" style="flex-wrap:wrap;gap:4px">
                          ${sugFriends.map((sf) => `
                            <button class="btn btn-sm btn-ghost" data-action="meet-world-friend" data-name="${esc(sf.name)}" type="button" ${p.cash < sf.meetCost ? 'disabled' : ''}>+ ${esc(sf.name)}(${sf.ovr}·${formatMoney(sf.meetCost)})</button>
                          `).join('')}
                        </div>
                      </div>
                    </div>
                  `;
                })()}
                <div class="stat-list">
                  ${CO_INVESTOR_TIERS.map((ci) => {
                    const joined = (oc.partners || []).some((pt) => pt.id === ci.id);
                    const shareOk = myShare - ci.sharePct >= 35;
                    const condOk = (oc.leagueIdx || 0) >= ci.minLeague || p.fame >= ci.minFame;
                    return `
                      <div class="skill-card ${!joined && shareOk && condOk ? 'unlocked' : ''}" style="padding:8px 10px">
                        <div class="flex-between" style="gap:8px">
                          <div style="min-width:0">
                            <strong style="font-size:12px">${esc(ci.name)}</strong>
                            <span class="small muted"> · 出让 ${ci.sharePct}% → 公账 <strong>+${formatMoney(ci.inject)}</strong></span>
                            <div class="small muted">${esc(ci.desc)}</div>
                          </div>
                          <button class="btn btn-sm btn-orange" data-action="oc-recruit-partner" data-id="${ci.id}" type="button" ${joined || !shareOk || !condOk ? 'disabled' : ''}>${joined ? '已入股' : !condOk ? `需${OWNED_CLUB_LEAGUES[ci.minLeague]}/名气${ci.minFame}` : !shareOk ? '控股权下限' : '引入注资'}</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            `;
          }
          if (sub === 'facility') {
            return `
              <div class="mt-4">
                <div class="small mb-6"><strong>📺 胸前赞助商与球场冠名（年费直入俱乐部公账）</strong></div>
                <div class="stat-list">
                  ${OWNED_CLUB_SPONSORS.map((sp) => {
                    const signed = (oc.sponsors || []).some((x) => x.id === sp.id);
                    const okLv = (oc.leagueIdx || 0) >= sp.minLeague;
                    return `
                      <div class="flex-between small" style="padding:5px 8px;background:rgba(0,0,0,0.035);border-radius:6px;gap:8px">
                        <span><strong>${esc(sp.name)}</strong> · +${formatMoney(sp.annual)}/年</span>
                        <button class="btn btn-sm ${signed ? 'btn-ghost' : 'btn-orange'}" data-action="oc-sign-sponsor" data-id="${sp.id}" type="button" ${signed || !okLv ? 'disabled' : ''}>${signed ? '已签约' : okLv ? '签约领首款' : `需${OWNED_CLUB_LEAGUES[sp.minLeague]}`}</button>
                      </div>
                    `;
                  }).join('')}
                </div>
                <div class="stat-list mt-10">
                  <div class="skill-card unlocked">
                    <div class="skill-head"><div class="skill-title">🏟️ 主场扩容 Lv.${oc.stadiumLv}/10</div><span class="pill pill-gold tabular">${ocStadCost ? formatMoney(ocStadCost) : '满级'}</span></div>
                    <button class="btn btn-sm btn-orange" data-action="owned-club-act" data-kind="stadium" ${!ocStadCost || ((oc.clubBudget || 0) + p.cash) < ocStadCost ? 'disabled' : ''}>${ocStadCost ? `注资扩建 (${formatMoney(ocStadCost)})` : '已满级'}</button>
                  </div>
                  <div class="skill-card unlocked">
                    <div class="skill-head"><div class="skill-title">🎓 青训中心 Lv.${oc.academyLv}/10</div><span class="pill pill-gold tabular">${ocAcadCost ? formatMoney(ocAcadCost) : '满级'}</span></div>
                    <button class="btn btn-sm btn-orange" data-action="owned-club-act" data-kind="academy" ${!ocAcadCost || ((oc.clubBudget || 0) + p.cash) < ocAcadCost ? 'disabled' : ''}>${ocAcadCost ? `升级青训 (${formatMoney(ocAcadCost)})` : '已满级'}</button>
                  </div>
                  <div class="skill-card unlocked">
                    <div class="skill-head"><div class="skill-title">⚔️ 梯队底座 Lv.${oc.squadLv}/10</div><span class="pill pill-diamond tabular">${ocSquadCost ? formatMoney(ocSquadCost) : '满级'}</span></div>
                    <div class="small muted mb-6">提升梯队底座或补强阵容均分，即可在当前国家联赛金字塔中逐级升级（如英乙→英甲→英冠→英超 / 中乙→中甲→中超），最终冲顶洲际杯！</div>
                    <button class="btn btn-sm btn-orange" data-action="owned-club-act" data-kind="squad" ${!ocSquadCost || ((oc.clubBudget || 0) + p.cash) < ocSquadCost ? 'disabled' : ''}>${ocSquadCost ? `升级底座 (${formatMoney(ocSquadCost)})` : '已满级'}</button>
                  </div>
                </div>
              </div>
            `;
          }
          return `
            <div class="kv-row"><span class="kv-label" style="white-space:nowrap">俱乐部 / 国家</span><span class="kv-val" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end">${isPlayingForOwnedClub(state, oc) ? `<span class="pill pill-diamond" style="font-size:10px">👑 球员兼老板</span>` : `<span class="pill pill-soft" style="font-size:10px">🏢 仅控股（现效力：${esc(state.club.shortName || state.club.name)}）</span>`}${renderClubCrestSvg(oc.name, 26)} ${esc(oc.name)} ${oc.originClubName && oc.originClubName !== oc.name ? `<span class="small muted">(原${esc(oc.originClubName)})</span>` : ''} · ${renderFlagSvg(ocCp.flag, 18)} <strong class="gold">OVR ${teamOvr}</strong>（${(oc.roster || []).length}/${isPlayingForOwnedClub(state, oc) ? Math.max(25, (oc.roster || []).length, 30) : 25}人）</span></div>
            <details class="mt-6 mb-6">
              <summary class="small" style="cursor:pointer;font-weight:800;color:var(--navy)">🎨 自定义队徽颜色 / 纹样 / 更名</summary>
              <div class="crest-picker-grid mt-6">
                <div style="display:flex;align-items:center;gap:8px">
                  ${renderClubCrestSvg(oc.name, 42)}
                  <div class="small muted">保存后同步更新顶栏、联赛战报与洲际德比记分牌！</div>
                </div>
                <div class="btn-row" style="flex-wrap:wrap;gap:6px;margin-top:6px">
                  <label class="small">主色 <input type="color" id="oc-crest-c1" value="${esc(oc.crest?.c1 || '#4C1D95')}" /></label>
                  <label class="small">副色 <input type="color" id="oc-crest-c2" value="${esc(oc.crest?.c2 || '#F5B942')}" /></label>
                  <select id="oc-crest-pat" class="input-select" style="width:auto;padding:3px 6px;font-size:12px">
                    ${[['stripes', '竖条纹'], ['half', '双拼对半'], ['sash', '斜绶带'], ['check', '格纹'], ['solid', '纯色']].map(([v, lb]) => `<option value="${v}" ${(oc.crest?.pat || 'stripes') === v ? 'selected' : ''}>${lb}</option>`).join('')}
                  </select>
                  <input id="oc-crest-abbr" class="input-text" style="width:68px;padding:3px 6px;font-size:12px;text-transform:uppercase" maxlength="4" value="${esc(oc.crest?.abbr || oc.name.slice(0, 3).toUpperCase())}" placeholder="缩写" />
                  <button class="btn btn-sm btn-orange" data-action="oc-save-crest" type="button">保存队徽</button>
                </div>
                <div class="btn-row mt-6" style="gap:6px;align-items:center">
                  <input id="oc-rename-input" class="text-input" style="flex:1;font-size:12px;padding:5px 8px" maxlength="16" value="${esc(oc.name)}" placeholder="输入新俱乐部名称（2~16字）" />
                  <button class="btn btn-sm btn-navy" data-action="oc-rename" type="button">✏️ 确认更名</button>
                </div>
              </div>
            </details>
            <div class="kv-row"><span class="kv-label">本人持股 / 俱乐部公账</span><span class="kv-val gold tabular">${myShare}% · 公账 ${formatMoney(oc.clubBudget || 0)}</span></div>
            <div class="kv-row"><span class="kv-label">预计年分红（按持股）</span><span class="kv-val tabular">总 ${formatMoney(ocDiv)} → 你得 <strong>+${formatMoney(myEstDiv)}</strong></span></div>
            <div class="kv-row"><span class="kv-label">转会净盈亏 / 奖杯</span><span class="kv-val tabular">${(oc.transferProfit || 0) >= 0 ? `+${formatMoney(oc.transferProfit || 0)}` : formatMoney(oc.transferProfit || 0)} · 🏆 ${(oc.trophies || []).length} 座</span></div>
            <div class="card dashed compact mt-8" style="background:rgba(24,52,82,0.06)">
              <div class="flex-between mb-6" style="flex-wrap:wrap;gap:4px">
                <strong style="font-size:12px">📊 ${esc(ocLeagueName)} <span class="pill pill-soft" style="font-size:10px;padding:0 5px">${esc(getLeagueScheduleMeta(oc.country).shortLabel)}</span>${inUcl ? ` + 🌍 ${esc(ocContName)}!` : ''}</strong>
                <span class="pill ${inUcl ? 'pill-diamond' : 'pill-soft'} tabular">第 ${oc.estRank || 10} 名 · ${oc.played || 0}/${ocRounds}轮</span>
              </div>
              <div class="small muted mb-4">晋升路线：${ocCp.chain.map((pk) => {
                const m = LEAGUE_META_MAP[pk];
                const active = pk === oc.leaguePool;
                return active ? `<strong style="color:var(--orange)">[${esc(m?.short || pk)}]</strong>` : esc(m?.short || pk);
              }).join(' → ')} <span style="color:var(--purple)">（顶级达标可兼战 🌍${esc(ocContName)} · 并行杯赛，非升级；赛季末结算升降级）</span></div>
              <div class="small muted">本季战绩：<strong>${oc.wins || 0}胜 ${oc.draws || 0}平 ${oc.losses || 0}负 · ${oc.pts || 0}分</strong>${isHomeOwned ? ` · <span class="pill pill-green" style="font-size:10px;padding:0 5px">🔗 与当前效力战绩同步</span>` : ''}${inUcl ? ` · <strong style="color:var(--purple)">已获${esc(ocContName)}资格，与国内顶级联赛同步双线作战，同洲强强相遇可触发「老板德比」！</strong>` : isHomeOwned ? '' : `（赛季末排名前3升入上级联赛；达顶级联赛并提升阵容可同步兼战${esc(ocContName)}！）`}</div>
              ${(oc.recentMatches || []).length ? `
                <div class="small mt-6" style="line-height:1.55">
                  ${oc.recentMatches.slice(0, 5).map((m) => {
                    const isGkScorer = Boolean(m.scorer && (oc.roster || []).some((r) => r.name === m.scorer && String(r.pos || r.role || '').toUpperCase() === 'GK'));
                    const scName = isGkScorer ? '' : m.scorer;
                    return `<div><span class="pill ${m.tag === '胜' ? 'pill-green' : m.tag === '平' ? 'pill-soft' : 'pill-red'}" style="font-size:10px;padding:0 5px">${esc(m.comp)}·${m.tag}</span> ${esc(m.score)} vs ${esc(m.opp)}${scName ? ` <span class="muted">(${esc(scName)}破门)</span>` : ''}</div>`;
                  }).join('')}
                </div>
              ` : `<div class="small muted mt-6">推进日常赛程时，你的俱乐部每周会自动踢一轮联赛/欧冠并刷新战报。</div>`}
              ${oc.lastSummary ? `<div class="small muted mt-6">上季回顾：${esc(oc.lastSummary)}</div>` : ''}
              <details class="mt-6">
                <summary class="small" style="cursor:pointer;font-weight:800;color:var(--navy)">📊 展开查看完整 ${isHomeOwned && state.standings?.length ? state.standings.length : 20} 队积分榜</summary>
                <div class="table-wrap mt-6">
                  <table class="mini-table">
                    <thead><tr><th>#</th><th>球队</th><th>赛</th><th>胜/平/负</th><th>分</th></tr></thead>
                    <tbody>
                      ${buildOwnedClubLeagueTable(oc, state).map((t, idx) => `
                        <tr class="${t.isMe ? 'me' : ''}"><td>${idx + 1}</td><td>${esc(t.name)}</td><td>${t.played}</td><td>${t.w}/${t.d}/${t.l}</td><td><strong>${t.pts}</strong></td></tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
            ${(state.children || []).filter((c) => c.recognized).length ? `
              <div class="mt-8">
                <div class="small mb-6"><strong>👨‍👦 星二代青训接班（虎父也可能有犬子 · 潜力随管教动态波动！）</strong></div>
                ${(state.children || []).filter((c) => c.recognized).map((ch) => {
                  const cAge = ch.age ?? 0;
                  const meta = ensureChildTalentMeta(ch);
                  const diff = ch.talent - (ch.initialTalent ?? ch.talent);
                  const diffTxt = diff === 0 ? '' : diff > 0 ? ` (+${diff}↑)` : ` (${diff}↓)`;
                  const inClub = (oc.roster || []).some((r) => r.name === ch.name);
                  const cd = ch.lastTrainedSeason === state.seasonYear;
                  return `<div style="padding:6px 0;border-top:1px dashed rgba(23,26,28,.12)">
                    <div class="flex-between small" style="gap:6px;flex-wrap:wrap">
                      <span><span class="pill ${meta.pill}" style="font-size:10px;margin-right:4px">${esc(meta.label)}</span><strong>${esc(ch.name)}</strong>（${cAge}岁 · 潜<strong>${ch.talent}</strong>${diffTxt} · 自律${ch.discipline}）${ch.careerAlt ? `<span class="pill pill-red" style="font-size:10px;margin-left:4px">改当${esc(ch.careerAlt)}</span>` : ''}</span>
                      <button class="btn btn-sm ${inClub || cAge < 15 ? 'btn-ghost' : 'btn-orange'}" data-action="oc-sign-child" data-id="${esc(ch.id)}" type="button" ${inClub || cAge < 15 ? 'disabled' : ''}>${inClub ? '已在阵中' : cAge < 15 ? `差${15 - cAge}岁` : ch.talent <= 67 ? '关系户签入' : '签入青训'}</button>
                    </div>
                    ${cAge >= 6 && cAge <= 23 ? `<div class="btn-row mt-4" style="flex-wrap:wrap;gap:4px">
                      <button class="btn btn-sm btn-navy" data-action="child-nurture" data-id="${esc(ch.id)}" data-mode="academy" type="button" ${cd || p.cash < 800000 ? 'disabled' : ''}>🎓 名校严训(80万)</button>
                      <button class="btn btn-sm btn-ghost" data-action="child-nurture" data-id="${esc(ch.id)}" data-mode="strict" type="button" ${cd ? 'disabled' : ''}>📏 立家规</button>
                      <button class="btn btn-sm btn-ghost" data-action="child-nurture" data-id="${esc(ch.id)}" data-mode="spoil" type="button" ${cd || p.cash < 500000 ? 'disabled' : ''}>🏎️ 宠着(50万)</button>
                    </div>` : ''}
                    ${ch.talentHistory?.[0] ? `<div class="small muted mt-4">${esc(ch.talentHistory[0])}</div>` : ''}
                  </div>`;
                }).join('')}
              </div>
            ` : ''}
            ${state.club.name !== oc.name ? `
              <button class="btn btn-sm btn-ghost mt-8" data-action="oc-return-player" type="button" ${p.age < 32 ? 'disabled' : ''}>
                ${p.age >= 32 ? `👑 自由身回归【${esc(oc.name)}】踢生涯终章！` : `👑 满 32 岁可自由身回归【${esc(oc.name)}】挂靴（现${p.age}岁）`}
              </button>
            ` : ''}
          `;
        })() : (() => {
          const defCountry = COUNTRY_PYRAMIDS.some((c) => c.country === state.nat?.name) ? state.nat.name : '英格兰';
          const d = state.ocDraft || (state.ocDraft = { country: defCountry, mode: 'found', poolFilter: 'all', keepOriginalName: true, customName: '', selectedClub: '', selectedPool: '' });
          if (!COUNTRY_PYRAMIDS.some((c) => c.country === d.country)) d.country = defCountry;
          const cp = getCountryPyramid(d.country);
          const bottomMeta = LEAGUE_META_MAP[cp.chain[0]];
          const mode = d.mode === 'acquire' ? 'acquire' : 'found';
          const clubList = mode === 'acquire' ? listAcquirableClubs(cp.country, d.poolFilter || 'all') : [];
          const pickedClub = clubList.find((c) => c.name === d.selectedClub) || clubList[0] || null;
          if (pickedClub && d.selectedClub !== pickedClub.name) {
            d.selectedClub = pickedClub.name;
            d.selectedPool = pickedClub.poolKey;
          }
          const keepName = d.keepOriginalName !== false;
          return `
            <div class="small muted mb-6">① 选择所在国家 / 联赛金字塔（只与同国同级球队交手，绝不再混排跨国豪门！）：</div>
            <div class="btn-row mb-8" style="flex-wrap:wrap;gap:5px">
              ${COUNTRY_PYRAMIDS.map((c) => `
                <button type="button" class="btn btn-sm ${d.country === c.country ? 'btn-orange' : 'btn-ghost'}" data-action="oc-draft-country" data-country="${esc(c.country)}">${renderFlagSvg(c.flag, 15)} ${esc(c.country)}(${c.chain.length}级)</button>
              `).join('')}
            </div>
            <div class="card dashed compact mb-8" style="background:rgba(24,52,82,0.05);font-size:12px">
              <strong>🪜 ${esc(cp.country)}联赛路线：</strong>${cp.chain.map((pk) => esc(LEAGUE_META_MAP[pk]?.short || pk)).join(' → ')} → 🌍${esc(cp.continental)}
            </div>
            <div class="subtabs mb-8">
              <button type="button" class="subtab ${mode === 'found' ? 'active' : ''}" data-action="oc-draft-mode" data-mode="found">🆕 创立全新俱乐部</button>
              <button type="button" class="subtab ${mode === 'acquire' ? 'active' : ''}" data-action="oc-draft-mode" data-mode="acquire">🏢 收购现有俱乐部</button>
            </div>
            ${mode === 'found' ? `
              <p class="small muted mb-6">从<strong>${esc(bottomMeta?.name || '最低级联赛')}</strong>白手起家！启动资金仅需 <strong>${formatMoney(cp.foundCost)}</strong>，买妖人、扩主场、一步步升级冲顶${esc(cp.continental)}！</p>
              <input id="oc-draft-name" class="text-input mb-8" style="font-size:13px;padding:8px 10px" maxlength="16" placeholder="输入自定义队名（留空默认：${esc(p.name)}竞技FC）" value="${esc(d.customName || '')}" />
              <button class="btn btn-orange btn-full" data-action="owned-club-act" data-kind="found" ${p.cash < cp.foundCost ? 'disabled' : ''}>🆕 斥资 ${formatMoney(cp.foundCost)} 在【${esc(cp.country)}】创立俱乐部</button>
            ` : `
              <div class="small muted mb-6">② 筛选联赛级别并挑选收购目标（低级别仅数百万就能拿下，享受从小球会一路升顶的快感！）：</div>
              <div class="btn-row mb-6" style="flex-wrap:wrap;gap:5px">
                <button type="button" class="btn btn-sm ${(d.poolFilter || 'all') === 'all' ? 'btn-navy' : 'btn-ghost'}" data-action="oc-draft-pool" data-pool="all">全部级别</button>
                ${cp.chain.map((pk) => `
                  <button type="button" class="btn btn-sm ${d.poolFilter === pk ? 'btn-navy' : 'btn-ghost'}" data-action="oc-draft-pool" data-pool="${pk}">${esc(LEAGUE_META_MAP[pk]?.short || pk)}</button>
                `).join('')}
              </div>
              <div class="stat-list mb-8" style="max-height:240px;overflow-y:auto;padding-right:2px">
                ${clubList.map((cl) => {
                  const sel = pickedClub && cl.name === pickedClub.name;
                  return `
                    <button type="button" class="skill-card ${sel ? 'unlocked' : ''}" data-action="oc-draft-pick" data-name="${esc(cl.name)}" data-pool="${esc(cl.poolKey)}" style="text-align:left;width:100%;cursor:pointer;padding:7px 10px;border:${sel ? '2px solid var(--orange)' : '1px solid var(--line)'}">
                      <div class="flex-between" style="gap:6px">
                        <span><strong>${esc(cl.name)}</strong> <span class="pill pill-soft" style="font-size:10px;padding:0 5px">${esc(cl.leagueShort)}</span> <span class="small muted">实力 ${cl.strength}</span></span>
                        <span class="pill ${p.cash >= cl.price ? 'pill-gold' : 'pill-red'} tabular">${formatMoney(cl.price)}</span>
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>
              ${pickedClub ? `
                <div class="card dashed compact mb-8">
                  <div class="small mb-6">已选目标：<strong>${esc(pickedClub.name)}</strong>（${esc(pickedClub.leagueName)} · 估值 <strong>${formatMoney(pickedClub.price)}</strong> · 个人现金 ${formatMoney(p.cash)}）</div>
                  <div class="btn-row mb-6">
                    <button type="button" class="btn btn-sm ${keepName ? 'btn-orange' : 'btn-ghost'}" data-action="oc-draft-keepname" data-keep="1">✅ 保留原名</button>
                    <button type="button" class="btn btn-sm ${!keepName ? 'btn-orange' : 'btn-ghost'}" data-action="oc-draft-keepname" data-keep="0">✏️ 收购后更名</button>
                  </div>
                  ${!keepName ? `<input id="oc-draft-rename" class="text-input" style="font-size:13px;padding:7px 10px" maxlength="16" placeholder="输入收购后的新俱乐部名称" value="${esc(d.customName || '')}" />` : ''}
                </div>
                <button class="btn btn-orange btn-full" data-action="owned-club-act" data-kind="found" ${p.cash < pickedClub.price ? 'disabled' : ''}>🏢 斥资 ${formatMoney(pickedClub.price)} 收购【${esc(pickedClub.name)}】</button>
              ` : ''}
            `}
          `;
        })()}
      </div>
  `;
}


// ==================== 6. 简况页（参考截图 #8） ====================
export function renderProfileTab(state) {
  const sub = state.subTabs.profile;
  const p = state.player;
  const mv = calcMarketValue(state);
  const cs = state.careerStats;
  const lic = LICENSE_LEVELS[state.coachProfile.licenseLevel];

  const tabs = `
    <div class="subtabs">
      ${[
        ['overview', '概况'],
        ['home', '家庭'],
        ['seasons', '赛季'],
        ['highlights', '高光'],
        ['wealth', '财富'],
        ['endorse', '代言'],
        ['assets', '置业'],
        ['honors', '荣誉'],
        ['rivals', '恩怨'],
        ...(state.nightlifeUnlocked ? [['nightlife', '私生活']] : []),
      ].map(([id, label]) => `
        <button type="button" class="subtab ${sub === id ? 'active' : ''}" data-action="subtab" data-main="profile" data-sub="${id}">${label}</button>
      `).join('')}
    </div>
  `;

  if (sub === 'overview') {
    const goat = calcGoatLeaderboard(state);
    const recs = getRecordTrackers(state);
    const feed = state.socialFeed || [];
    const rv = ensureEraRival(state);
    const myBdor = (state.honors || []).filter((h) => /金球/.test(h.title || '')).length;
    const myUcl = (state.honors || []).filter((h) => /欧冠/.test(h.title || '')).length;
    const lr = state.legacyRecords;
    return `
      ${tabs}
      ${lr ? `
        <div class="card compact" style="background:linear-gradient(135deg,rgba(91,33,182,0.08),rgba(245,185,66,0.12));border-color:#7c3aed">
          <div class="card-head"><span class="badge-orange" style="background:#7c3aed">👑 第 ${p.generation || 2} 代星二代 · 追逐父亲纪录</span><span class="pill pill-gold">父：${esc(lr.parentName)}</span></div>
          <div class="kv-row small"><span class="kv-label">生涯进球追逐</span><span class="kv-val tabular">${cs.goals} / ${lr.goals} 球</span></div>
          <div class="kv-row small"><span class="kv-label">金球 / 欧冠对比</span><span class="kv-val tabular">金球 ${myBdor}/${lr.bdor} · 欧冠 ${myUcl}/${lr.ucl}</span></div>
        </div>
      ` : ''}
      ${rv ? `
        <div class="card compact">
          <div class="card-head"><span class="badge-navy">⚔️ 双骄时代 · 一生之敌时间轴</span><span class="pill pill-red">vs ${esc(rv.name)} (${rv.ovr})</span></div>
          <div class="small muted mb-6">${esc(rv.nat)} · ${esc(rv.club)} · 身价 ${formatMoney(rv.mv || 0)}（对阵他所属球队自动升级为「双骄德比」！）</div>
          <div class="table-wrap">
            <table class="mini-table">
              <thead><tr><th>对比项</th><th>${esc(p.name)}</th><th>${esc(rv.name)}</th></tr></thead>
              <tbody>
                <tr class="me"><td>总进球 / 助攻</td><td><strong>${cs.goals}球 / ${cs.assists}助</strong></td><td>${rv.goals}球 / ${rv.assists}助</td></tr>
                <tr><td>金球奖</td><td><strong>${myBdor}</strong></td><td>${rv.bdor}</td></tr>
                <tr><td>欧冠冠军</td><td><strong>${myUcl}</strong></td><td>${rv.ucl}</td></tr>
                <tr><td>当前总评</td><td><strong>${calcOvr(p)}</strong></td><td>${rv.ovr}</td></tr>
              </tbody>
            </table>
          </div>
          ${(rv.timeline || []).length ? `<div class="small muted mt-6">近季对飚：${rv.timeline.slice(0, 4).map((t) => `${String(t.year).slice(2)}季 ${t.myG} vs ${t.rvG}球`).join(' · ')}</div>` : ''}
        </div>
      ` : ''}
      ${p.age >= 32 && !state.retired ? `
        <div class="card compact" style="border-color:rgba(245,185,66,.55);background:linear-gradient(135deg,rgba(245,185,66,.12),rgba(255,255,255,.95))">
          <div class="card-head">
            <span class="badge-navy">🎬 《最后一舞》谢幕巡演</span>
            <span class="pill ${state.farewellTour?.announcedSeason ? 'pill-gold' : 'pill-soft'}">${state.farewellTour?.announcedSeason ? `已巡演 ${state.farewellTour.ovations || 0} 场` : '32岁+可开启'}</span>
          </div>
          ${state.farewellTour?.announcedSeason ? `
            <div class="small">本季已进入全球告别巡演！每次登场收获全场起立鼓掌，挂靴时解锁纪录片分成（500万~3000万）！</div>
            <div class="small muted mt-6">${esc(state.farewellTour.tributes?.[0] || '')}</div>
          ` : `
            <div class="small muted mb-6">宣布本季结束后挂靴，立刻获得名气 +30、粉丝 +18万、士气拉满，并在退役时结算《最后一舞》纪录片全球版权分成！</div>
            <button type="button" class="btn btn-sm btn-orange" data-action="announce-farewell">🎬 宣布开启《最后一舞》告别季</button>
          `}
        </div>
      ` : ''}
      <div class="card compact">
        <div class="card-head"><span class="badge-navy">👑 GOAT 历史名人堂天梯</span><span class="pill pill-diamond tabular">历史第 #${goat.myRank} · ${goat.myScore}分</span></div>
        <div class="small muted mb-6">${esc(goat.gapText)}</div>
        <div class="table-wrap">
          <table class="mini-table">
            <thead><tr><th>#</th><th>传奇</th><th>金球</th><th>欧冠</th><th>世界杯</th><th>球</th><th>分</th></tr></thead>
            <tbody>
              ${goat.rows.map((r, i) => `
                <tr class="${r.isMe ? 'me' : ''}">
                  <td>${i + 1}</td><td><strong>${esc(r.name)}</strong></td><td>${r.bdor}</td><td>${r.ucl}</td><td>${r.wc}</td><td>${r.goals}</td><td><strong>${r.score}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card compact">
        <div class="card-head"><span class="badge-navy">🔥 传奇破纪录追踪器</span></div>
        ${recs.map((rc) => `
          <div style="margin-bottom:6px">
            <div class="flex-between small"><span>${esc(rc.label)}</span><span class="tabular"><strong>${rc.cur}</strong>/${rc.target}</span></div>
            <div class="progress-track" style="margin-top:2px"><div class="progress-fill ${rc.pct >= 80 ? 'green' : 'blue'}" style="width:${rc.pct}%"></div></div>
          </div>
        `).join('')}
      </div>

      <div class="card compact">
        <div class="card-head">
          <span class="badge-navy">📱 社媒舆论与流言板（Here We Go!）</span>
          <button class="btn btn-sm btn-ghost" data-action="soc-refresh" type="button">刷热搜</button>
        </div>
        ${feed.length ? `
          <div class="stat-list">
            ${feed.slice(0, 4).map((post) => `
              <div class="social-feed-card">
                <div class="flex-between small"><strong>${esc(post.author)}</strong><span class="pill pill-soft" style="font-size:10px">${esc(post.badge)}</span></div>
                <div class="small mt-4" style="line-height:1.45">${esc(post.text)}</div>
                ${post.resolved
                  ? `<div class="small muted mt-4">✅ ${esc(post.replyNote)}</div>`
                  : `<div class="btn-row mt-6" style="gap:4px;flex-wrap:wrap">
                      <button class="btn btn-sm btn-orange" data-action="soc-reply" data-id="${post.id}" data-stance="clapback" type="button">🔥 硬刚回怼</button>
                      <button class="btn btn-sm btn-ghost" data-action="soc-reply" data-id="${post.id}" data-stance="humor" type="button">😄 幽默自黑</button>
                      <button class="btn btn-sm btn-ghost" data-action="soc-reply" data-id="${post.id}" data-stance="silent" type="button">🤫 沉默加练</button>
                    </div>`
                }
              </div>
            `).join('')}
          </div>
        ` : `<p class="small muted mb-0">暂无新舆论，点右上角「刷热搜」或推进赛程看看足坛怎么评价你！</p>`}
      </div>

      <div class="card">
        <div class="card-head"><span class="badge-navy">财务概览</span></div>
        <div class="kv-row"><span class="kv-label">存款</span><span class="kv-val tabular">${formatMoney(p.cash)}</span></div>
        <div class="kv-row"><span class="kv-label">周薪</span><span class="kv-val gold tabular">${formatMoney(state.club.wage)}</span></div>
        <div class="kv-row"><span class="kv-label">身价</span><span class="kv-val gold tabular">${formatMoney(mv)}</span></div>
        <p class="small muted mt-6">估值公式：总评 × 年龄系数 × 合同年限 × 近期状态（均分 ${state.recentRatings.length ? (state.recentRatings.reduce((a, b) => a + b, 0) / state.recentRatings.length).toFixed(1) : '6.5'}）。</p>
      </div>

      <div class="card">
        <div class="card-head"><span class="badge-navy">声望与生涯统计</span></div>
        <div class="kv-row"><span class="kv-label">名气 / 粉丝</span><span class="kv-val tabular">${p.fame} · ${p.followers.toLocaleString('zh-CN')}</span></div>
        <div class="kv-row"><span class="kv-label">总出场 / 进球 / 助攻</span><span class="kv-val tabular">${cs.apps} / ${cs.goals} / ${cs.assists}</span></div>
        <div class="kv-row"><span class="kv-label">MVP 次数 / 荣誉数</span><span class="kv-val tabular">${cs.mvps} 次 · ${state.honors.length} 项</span></div>
        ${(() => {
          const hb = splitHonorsByCategory(state.honors);
          return `<div class="kv-row"><span class="kv-label">荣誉明细</span><span class="kv-val small tabular">个人 ${hb.personal.length} · 俱乐部 ${hb.club.length} · 国家队 ${hb.national.length}</span></div>`;
        })()}
        <div class="kv-row"><span class="kv-label">执教执照（预留FM模式）</span><span class="kv-val accent">${esc(lic.name)}</span></div>
      </div>

      <div class="card">
        <div class="card-head"><span class="badge-navy">生涯去向</span></div>
        <p class="muted mb-6">
          你随时可以选择挂靴退役（建议 32–40 岁荣耀满身时退）。退役会结算【生涯评级与分享战报】，并永久保存<strong>教练模式资格档案</strong>！
        </p>
        <button class="btn-danger btn-full" data-action="prompt-retire" type="button">🥾 挂靴退役 · 结算生涯终章</button>
      </div>
    `;
  }

  if (sub === 'seasons') {
    return `
      ${tabs}
      <div class="card">
        <div class="card-head"><span class="badge-navy">历年赛季数据</span></div>
        ${state.seasonHistory.length ? `
          ${renderSeasonTrendSvg(state)}
          <table class="data-table tabular mt-8">
            <thead><tr><th>赛季</th><th>岁</th><th class="left">球队</th><th>场</th><th>球</th><th>助</th><th>均分</th></tr></thead>
            <tbody>
              ${state.seasonHistory.map((h) => `
                <tr>
                  <td>${String(h.year).slice(2)}</td>
                  <td>${h.age}</td>
                  <td class="left">${esc(h.club)}</td>
                  <td>${h.apps}</td><td>${h.goals}</td><td>${h.assists}</td><td>${Number(h.avgRating ?? 6.5).toFixed(1)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        ` : `<p class="muted">本赛季结束后将自动归档首份年度数据。</p>`}
      </div>
    `;
  }

  if (sub === 'highlights') {
    return `
      ${tabs}
      <div class="card">
        <div class="card-head"><span class="badge-navy">生涯高光时刻</span></div>
        <div class="stat-list">
          ${state.highlights.map((h) => `
            <div class="ticker-item">
              <span class="pill pill-gold" style="margin-right:4px">${esc(h.tag)}</span>
              <span class="ticker-date tabular">${h.date}</span>
              <div class="mt-6">${esc(h.text)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (sub === 'wealth') {
    const emp = ensureEmpireState(state);
    const totalInvested = Object.values(state.investments || {}).reduce((s, v) => s + (v || 0), 0);
    const clubVal = emp.ownedClub ? emp.ownedClub.totalInvested : 0;
    const assetsVal = (state.assets || []).reduce((s, aid) => {
      const a = ASSETS.find((x) => x.id === aid);
      return s + (a ? a.cost : 0);
    }, 0);
    const netWorth = p.cash + totalInvested + clubVal + assetsVal;
    return `
      ${tabs}
      <div class="card compact">
        <div class="card-head"><span class="badge-navy">总身家资产负债表</span><span class="pill pill-diamond tabular">${formatMoney(netWorth)}</span></div>
        <div class="kv-row"><span class="kv-label">💵 现金账户</span><span class="kv-val gold tabular">${formatMoney(p.cash)}</span></div>
        <div class="kv-row"><span class="kv-label">📈 理财持仓</span><span class="kv-val tabular">${formatMoney(totalInvested)}</span></div>
        <div class="kv-row"><span class="kv-label">🏰 藏品与地产</span><span class="kv-val tabular">${formatMoney(assetsVal)}</span></div>
        <div class="kv-row"><span class="kv-label">🏟️ 自营俱乐部投入</span><span class="kv-val tabular">${formatMoney(clubVal)}</span></div>
      </div>
      <div class="card">
        <div class="card-head"><span class="badge-navy">投资理财（8 大赛道）</span><span class="pill pill-gold tabular">现金 ${formatMoney(p.cash)}</span></div>
        ${(() => {
          const snaps = INVESTMENTS.map((inv) => ({ inv, sn: getInvestmentSnapshot(state, inv) }));
          const sumHeld = snaps.reduce((s, x) => s + x.sn.held, 0);
          const sumCost = snaps.reduce((s, x) => s + x.sn.cost, 0);
          const sumUnreal = sumHeld - sumCost;
          const sumRoi = sumCost > 0 ? ((sumUnreal / sumCost) * 100).toFixed(1) : '0.0';
          const sumRealized = snaps.reduce((s, x) => s + x.sn.realized, 0);
          const profitReadyCount = snaps.filter((x) => x.sn.held > 0 && x.sn.roiPct >= 20).length;
          return `
            <div style="padding:8px 10px;border-radius:8px;background:rgba(16,32,48,.05);margin-bottom:8px">
              <div class="kv-row"><span class="kv-label">📊 组合市值 / 投入本金</span><span class="kv-val tabular">${formatMoney(sumHeld)} / ${formatMoney(sumCost)}</span></div>
              <div class="kv-row"><span class="kv-label">💰 当前总浮盈亏</span><span class="kv-val tabular" style="color:${sumUnreal >= 0 ? '#15803d' : '#dc2626'}">${sumUnreal >= 0 ? '+' : '-'}${formatMoney(Math.abs(sumUnreal))}（${sumUnreal >= 0 ? '+' : ''}${sumRoi}%）</span></div>
              <div class="kv-row"><span class="kv-label">🏦 累计已落袋盈亏</span><span class="kv-val tabular" style="color:${sumRealized >= 0 ? '#15803d' : '#dc2626'}">${sumRealized >= 0 ? '+' : '-'}${formatMoney(Math.abs(sumRealized))}</span></div>
              ${profitReadyCount > 0 ? `<button class="btn btn-sm btn-orange mt-6 btn-full" data-action="invest-take-all-profit" type="button">🎯 一键止盈全部浮盈≥20%赛道（先卖50%锁利 · ${profitReadyCount} 项）</button>` : ''}
            </div>
            <p class="small muted mb-6">每年赛季结算时按风向与收益区间<strong>自动复利计入持仓</strong>。看准 <strong>🟢 建议止盈50%</strong> 落袋为安，<strong>💎 低谷可抄底</strong> 逢低布局！</p>
            <button class="btn btn-sm btn-ghost mb-8" data-action="goto-profile-sub" data-sub="endorse" type="button">💰 想快点赚大钱？去「代言 & 商机大厅」接单签约 ▶</button>
            <div class="stat-list">
              ${snaps.map(({ inv, sn }) => {
                const halfCash = Math.floor(p.cash / 2);
                const estHalfProfit = sn.held > 0 ? Math.round((sn.held * 0.5) - (sn.cost * 0.5)) : 0;
                const bars = sn.history.length ? sn.history.map((r) => {
                  const pct = Math.max(8, Math.min(100, Math.round(Math.abs(r) * 180)));
                  const col = r >= 0 ? '#16a34a' : '#dc2626';
                  return `<span title="${r >= 0 ? '+' : ''}${(r * 100).toFixed(1)}%" style="display:inline-block;width:12px;height:${Math.round(pct * 0.24) + 4}px;background:${col};border-radius:2px;margin-right:2px;vertical-align:bottom"></span>`;
                }).join('') : '<span class="small muted">暂无历史季线</span>';
                return `
                  <div class="skill-card unlocked">
                    <div class="skill-head" style="flex-wrap:wrap;gap:4px">
                      <div class="skill-title">📈 ${esc(inv.name)}</div>
                      <div style="display:flex;gap:4px;flex-wrap:wrap">
                        <span class="pill ${sn.outlookPill}" style="font-size:10px">${sn.outlookLabel}</span>
                        <span class="pill ${sn.signalPill}" style="font-size:10px">${sn.signal}</span>
                      </div>
                    </div>
                    <div class="small muted mt-4">${esc(inv.desc)}（${inv.risk} · 年化 ${Math.round(inv.returnRange[0] * 100)}% ~ +${Math.round(inv.returnRange[1] * 100)}%）</div>
                    <div class="kv-row mt-6"><span class="kv-label">市值 / 投入本金</span><span class="kv-val tabular"><strong>${formatMoney(sn.held)}</strong> / ${formatMoney(sn.cost)}${sn.legacyApprox ? '*' : ''}</span></div>
                    ${sn.held > 0 ? `
                      <div class="kv-row"><span class="kv-label">当前浮动盈亏</span><span class="kv-val tabular" style="color:${sn.unrealized >= 0 ? '#15803d' : '#dc2626'}">${sn.unrealized >= 0 ? '盈利 +' : '亏损 -'}${formatMoney(Math.abs(sn.unrealized))}（${sn.unrealized >= 0 ? '+' : ''}${sn.roiPct}%）</span></div>
                    ` : ''}
                    <div class="kv-row"><span class="kv-label">上季涨跌 / 累计落袋</span><span class="kv-val tabular">${sn.lastRate !== null ? `<span style="color:${sn.lastRate >= 0 ? '#15803d' : '#dc2626'}">${sn.lastRate >= 0 ? '+' : ''}${(sn.lastRate * 100).toFixed(1)}%</span>` : '首季待结'} · <span style="color:${sn.realized >= 0 ? '#15803d' : '#dc2626'}">${sn.realized >= 0 ? '+' : '-'}${formatMoney(Math.abs(sn.realized))}</span></span></div>
                    <div class="flex-between mt-4" style="align-items:flex-end">
                      <div class="small muted">近 6 季走势：${bars}</div>
                      <span class="small muted">${esc(sn.signalTip)}</span>
                    </div>
                    <div class="btn-row mt-6" style="flex-wrap:wrap">
                      <button class="btn btn-sm btn-orange" data-action="invest-money" data-id="${inv.id}" data-mult="1" ${p.cash < inv.minCash ? 'disabled' : ''}>+${formatMoney(inv.minCash)}</button>
                      <button class="btn btn-sm btn-orange" data-action="invest-money" data-id="${inv.id}" data-mult="10" ${p.cash < inv.minCash * 10 ? 'disabled' : ''}>×10 (${formatMoney(inv.minCash * 10)})</button>
                      <button class="btn btn-sm btn-ghost" data-action="invest-money" data-id="${inv.id}" data-mult="half" ${halfCash < inv.minCash ? 'disabled' : ''}>投半数现金</button>
                    </div>
                    ${sn.held > 0 ? `
                      <div class="btn-row mt-6" style="flex-wrap:wrap">
                        <button class="btn btn-sm ${sn.shouldTakeProfit ? 'btn-orange' : 'btn-ghost'}" data-action="redeem-money" data-id="${inv.id}" data-frac="0.5">卖50%（${estHalfProfit >= 0 ? '赚' : '亏'}${formatMoney(Math.abs(estHalfProfit))}）</button>
                        <button class="btn btn-sm btn-ghost" data-action="redeem-money" data-id="${inv.id}" data-frac="1">清仓（${sn.unrealized >= 0 ? '赚' : '亏'}${formatMoney(Math.abs(sn.unrealized))}）</button>
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
            ${snaps.some((x) => x.sn.legacyApprox) ? `<div class="small muted mt-6">* 旧存档历史投入本金未记录，暂以当前持仓作基准，自本季起精确追踪盈亏。</div>` : ''}
          `;
        })()}
      </div>
    `;
  }

  if (sub === 'endorse') {
    const emp = ensureEmpireState(state);
    const prLv = emp.levels.pr_empire || 0;
    const hasModel = (state.partners || []).some((pt) => pt.role.includes('超模'));
    const payMult = (1 + prLv * 0.12) * (hasModel ? 1.12 : 1);
    const annualTotal = state.endorsements.reduce((sum, eid) => {
      const e = ENDORSEMENTS.find((x) => x.id === eid);
      return sum + (e ? Math.round(e.annualPay * payMult) : 0);
    }, 0);
    const signedList = ENDORSEMENTS.filter((e) => state.endorsements.includes(e.id));
    const readyList = ENDORSEMENTS.filter((e) => !state.endorsements.includes(e.id) && p.fame >= e.minFame);
    const lockedList = ENDORSEMENTS.filter((e) => !state.endorsements.includes(e.id) && p.fame < e.minFame);
    const orderedEndorse = [...readyList, ...lockedList, ...signedList];
    const broList = getBrotherPartners(state);
    const broBiz = emp.brotherBusinesses || [];
    return `
      ${tabs}
      <div class="card compact">
        <div class="card-head"><span class="badge-navy">💼 商业帝国总览</span><span class="pill pill-gold tabular">已签 ${state.endorsements.length}/${ENDORSEMENTS.length}</span></div>
        <div class="kv-row"><span class="kv-label">当前名气 / 粉丝</span><span class="kv-val tabular">${p.fame} · ${p.followers.toLocaleString('zh-CN')}</span></div>
        <div class="kv-row"><span class="kv-label">预计年度代言总额</span><span class="kv-val gold tabular">+${formatMoney(annualTotal)} / 年</span></div>
        <div class="kv-row"><span class="kv-label">公关帝国/超模加成</span><span class="kv-val tabular">×${payMult.toFixed(2)}（可去「置业」升级公关帝国）</span></div>
      </div>

      ${(broBiz.length || broList.length) ? `
        <div class="card compact">
          <div class="card-head"><span class="badge-navy">🫂 好兄弟合伙生意</span><span class="pill pill-soft tabular">已合伙 ${broBiz.length} 项</span></div>
          ${broBiz.length ? `<div class="small mb-6" style="line-height:1.5">${broBiz.map((b) => `• 与 <strong>${esc(b.partnerName)}</strong> 联营【${esc(b.bizName)}】（年分红 <strong class="gold">+${formatMoney(b.annualIncome)}</strong>）`).join('<br/>')}</div>` : ''}
          ${broList.filter((b) => !b.hasBusiness).slice(0, 4).length ? `
            <div class="stat-list">
              ${broList.filter((b) => !b.hasBusiness).slice(0, 4).map((b) => `
                <div class="skill-card unlocked" style="padding:8px 10px">
                  <div class="flex-between" style="gap:8px">
                    <div style="min-width:0">
                      <strong style="font-size:12px">${esc(b.name)}</strong>
                      <span class="small muted"> · ${b.isFormer ? '转会老友' : '现役队友'} · 友情${b.affinity}</span>
                      <div class="small muted">当前效力：${esc(b.currentClub)} · 各出 ${formatMoney(b.bizCostEach)} 合伙创业</div>
                    </div>
                    <button class="btn btn-sm btn-orange" data-action="bro-start-biz" data-name="${esc(b.name)}" type="button" ${p.cash < b.bizCostEach ? 'disabled' : ''}>合伙创业</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      ` : ''}

      <div class="card">
        <div class="card-head"><span class="badge-navy">💰 巨星商机与赚钱大厅（可重复）</span><span class="pill pill-green tabular">现金 ${formatMoney(p.cash)}</span></div>
        ${(() => {
          const sched = getCommercialScheduleMeta(state);
          const gBusy = emp.globalBusyUntil && state.date < emp.globalBusyUntil;
          return `
            <div class="small mb-6" style="padding:6px 8px;border-radius:8px;background:${sched.isOffSeason ? 'rgba(19,115,51,0.1)' : 'rgba(196,85,20,0.09)'};color:var(--ink)">
              <strong>${sched.label}</strong>（当前冷却 ×${sched.cdMult} · 接单占用共享档期）${gBusy ? `<br/>📅 <strong>正在跑通告中</strong>，档期被占用至 <strong>${emp.globalBusyUntil}</strong>，期间暂无法接其他通告。` : ''}
            </div>
          `;
        })()}
        <p class="small muted mb-6">收益随名气、粉丝、奖杯与商业性格动态放大；休赛期/赛季末 CD 明显更短，赛季中通告占用更久。</p>
        <div class="stat-list">
          ${COMMERCIAL_GIGS.map((g) => {
            const payout = calcCommercialGigPayout(state, g.id);
            const st = getGigScheduleStatus(state, g);
            const locked = p.fame < g.minFame;
            const disabled = locked || st.blocked;
            const statusText = locked
              ? `需名气 ≥ ${g.minFame}`
              : st.globalBusy
                ? `跑通告中 · ${st.busyLeft}天后空档`
                : st.onGigCd
                  ? `冷却中 · ${st.cdLeft}天后可接（至 ${st.cdUntil}）`
                  : `${st.meta.isOffSeason ? '休赛期空档' : '赛季中可接'} · 占档${st.effectiveBusyDays}天`;
            const btnText = locked ? '名气未达' : st.globalBusy ? '档期占用中' : st.onGigCd ? `冷却 ${st.cdLeft}天` : `接单 +${formatMoney(payout)}`;
            return `
              <div class="skill-card ${!disabled ? 'unlocked' : ''}">
                <div class="skill-head">
                  <div class="skill-title">${g.icon} ${esc(g.name)}</div>
                  <span class="pill ${locked ? 'pill-soft' : 'pill-gold'} tabular">+${formatMoney(payout)}</span>
                </div>
                <div class="skill-desc">${esc(g.desc)}（${st.effectiveStamina ? `体能 -${st.effectiveStamina}` : '零体能'} · 当前冷却 ${st.effectiveCdDays} 天 · 占档 ${st.effectiveBusyDays} 天）</div>
                <div class="skill-foot">
                  <span class="small muted">${statusText}</span>
                  <button class="btn btn-sm btn-orange" data-action="do-gig" data-id="${g.id}" ${disabled ? 'disabled' : ''}>${btnText}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><span class="badge-navy">🌟 全球分级品牌代言（${ENDORSEMENTS.length} 项）</span><span class="pill pill-diamond tabular">${readyList.length} 项可签约</span></div>
        <div class="stat-list">
          ${(() => {
            const contracts = ensureEndorsementContracts(state);
            return orderedEndorse.map((e) => {
              const signed = state.endorsements.includes(e.id);
              const c = contracts[e.id];
              const isLife = Number(e.termYears || 0) === 0;
              const termText = isLife ? '终身约' : `${e.termYears}年约`;
              const isExpiring = signed && !isLife && c && c.yearsLeft <= 1;
              const isExpired = !signed && Boolean(c?.expired);
              const canSign = p.fame >= e.minFame && !signed;
              const boostedPay = Math.round(e.annualPay * payMult);
              const termRate = isLife ? 0.9 : e.termYears >= 4 ? 0.6 : e.termYears >= 2 ? 0.5 : 0.35;
              const estBonus = Math.round(boostedPay * termRate * (isExpired ? 1.1 : 1));
              const tierPill = e.tier === '传奇' ? 'pill-diamond' : e.tier === '巨星' ? 'pill-gold' : e.tier === '球星' ? 'pill-green' : 'pill-soft';
              const statusPill = signed
                ? (isLife ? 'pill-diamond' : isExpiring ? 'pill-red' : 'pill-green')
                : isExpired ? 'pill-gold' : 'pill-gold';
              const statusLabel = signed
                ? (isLife ? '♾️ 终身生效' : `剩 ${c?.yearsLeft ?? e.termYears} 年`)
                : isExpired ? '已到期可续' : `年费 ${formatMoney(boostedPay)}`;
              return `
                <div class="skill-card ${signed || canSign ? 'unlocked' : ''}">
                  <div class="skill-head">
                    <div class="skill-title">🌟 ${esc(e.name)} <span class="pill ${tierPill}" style="font-size:10px;padding:1px 6px">${esc(e.tier || '品牌')}</span> <span class="pill pill-soft" style="font-size:10px;padding:1px 6px">${esc(e.category || '商业')}</span> <span class="pill ${isLife ? 'pill-diamond' : 'pill-soft'}" style="font-size:10px;padding:1px 6px">${termText}</span></div>
                    <span class="pill ${statusPill} tabular">${statusLabel}</span>
                  </div>
                  <div class="skill-desc">${esc(e.desc)}（${signed ? `年费 ${formatMoney(boostedPay)}` : `${isExpired ? '续签' : '签约'}首款 +${formatMoney(estBonus)}`} · 名气 +${e.fameGain}）</div>
                  <div class="skill-foot">
                    <span class="small muted">门槛：名气 ≥ ${e.minFame}${isExpiring ? ' · 最后一年可续约享 +10%' : ''}</span>
                    ${isExpiring
                      ? `<button class="btn btn-sm btn-orange" data-action="renew-endorse" data-id="${e.id}">续约+${e.termYears}年</button>`
                      : isExpired
                        ? `<button class="btn btn-sm btn-orange" data-action="renew-endorse" data-id="${e.id}" ${p.fame >= e.minFame ? '' : 'disabled'}>续签(+10%)</button>`
                        : `<button class="btn btn-sm btn-orange" data-action="sign-endorse" data-id="${e.id}" ${canSign ? '' : 'disabled'}>${signed ? (isLife ? '终身生效' : '生效中') : '签约领首款'}</button>`
                    }
                  </div>
                </div>
              `;
            }).join('');
          })()}
        </div>
      </div>
    `;
  }

  if (sub === 'assets') {
    const emp = ensureEmpireState(state);
    const oc = emp.ownedClub;
    const ocDiv = oc ? calcOwnedClubAnnualDividend(oc) : 0;
    const ocStadCost = oc ? getOwnedClubUpgradeCost(oc, 'stadium') : null;
    const ocAcadCost = oc ? getOwnedClubUpgradeCost(oc, 'academy') : null;
    const ocSquadCost = oc ? getOwnedClubUpgradeCost(oc, 'squad') : null;
    return `
      ${tabs}
      <div class="card">
        <div class="card-head"><span class="badge-navy">⚡ 巨星烧钱中心（即时转化战力）</span><span class="pill pill-gold tabular">存款 ${formatMoney(p.cash)}</span></div>
        <div class="stat-list">
          ${PRO_SERVICES.map((s) => {
            const cost = getProServiceCost(state, s.id);
            const maxed = s.maxCount && (emp.tacticsBought || 0) >= s.maxCount;
            return `
              <div class="skill-card unlocked">
                <div class="skill-head">
                  <div class="skill-title">${s.icon} ${esc(s.name)}</div>
                  <span class="pill ${maxed ? 'pill-green' : 'pill-gold'} tabular">${maxed ? '已满次' : formatMoney(cost)}</span>
                </div>
                <div class="skill-desc">${esc(s.desc)}${s.maxCount ? `（已购 ${emp.tacticsBought || 0}/${s.maxCount}）` : ''}</div>
                <button class="btn btn-sm btn-orange" data-action="buy-pro-service" data-id="${s.id}" ${maxed || p.cash < cost ? 'disabled' : ''}>${maxed ? '已达上限' : `立即支付 ${formatMoney(cost)}`}</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card compact" style="background:linear-gradient(135deg,rgba(24,52,82,0.06),rgba(245,185,66,0.12))">
        <div class="card-head"><span class="badge-navy">🏟️ 我的私人足球俱乐部</span><span class="pill pill-diamond tabular">${oc ? esc(getOwnedClubLeagueLabel(oc)) : '待创立/收购'}</span></div>
        <div class="flex-between small" style="gap:8px">
          <span>${oc ? `已创立【<strong>${esc(oc.name)}</strong>】· OVR <strong>${calcOwnedClubTeamOvr(oc)}</strong> · 持股 ${oc.myShare ?? 100}%` : '独立专属页签已上线！收购球会、签球星、搞赞助、打欧冠老板德比！'}</span>
          <button class="btn btn-sm btn-orange" data-action="goto-tab" data-tab="myclub" type="button">前往私队专页 ▶</button>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><span class="badge-navy">👑 亿级私人团队与商业帝国</span><span class="pill pill-soft">Lv.0 → Lv.10</span></div>
        <div class="stat-list">
          ${EMPIRE_UPGRADES.map((u) => {
            const lv = emp.levels[u.id] || 0;
            const cost = getEmpireUpgradeCost(u.id, lv);
            return `
              <div class="skill-card unlocked">
                <div class="skill-head"><div class="skill-title">${u.icon} ${esc(u.name)} Lv.${lv}/${u.maxLv}</div><span class="pill ${cost ? 'pill-gold' : 'pill-green'} tabular">${cost ? formatMoney(cost) : '满级'}</span></div>
                <div class="skill-desc">${esc(u.desc)}</div>
                <div class="progress-track mt-6 mb-6"><div class="progress-fill ${lv >= 7 ? 'green' : 'blue'}" style="width:${Math.round((lv / u.maxLv) * 100)}%"></div></div>
                <button class="btn btn-sm btn-orange" data-action="upgrade-empire" data-id="${u.id}" ${!cost || p.cash < cost ? 'disabled' : ''}>${cost ? `升级至 Lv.${lv + 1} (${formatMoney(cost)})` : '已达巅峰'}</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><span class="badge-navy">置业与顶级藏品（18万 → 20亿）</span><span class="pill pill-gold tabular">已拥有 ${state.assets.length}/${ASSETS.length}</span></div>
        <div class="stat-list">
          ${ASSETS.map((a) => {
            const owned = state.assets.includes(a.id);
            const partyText = {
              apt: '公寓聚会(2.5万)',
              sport_car: '车队炸街(4万)',
              gym: '冰浴沙龙(1.8万)',
              villa: '泳池派对(12万)',
              supercar_fleet: '超跑之夜(15万)',
              yacht: '游艇狂欢(22万)',
              private_jet: '私人飞机趴(30万)',
              club_share: '股东晚宴(8万)',
              foundation: '慈善晚会(10万)',
              private_island: '海岛电音节(80万)',
              watch_art_museum: '名表品鉴晚宴(60万)',
              skyline_tower: '天际线派对(120万)',
              f1_team_stake: 'F1围场派对(200万)',
              media_group: '传媒峰会酒会(250万)',
              multi_club_group: '集团庆功宴(400万)',
              named_wc_stadium: '球场传奇盛典(800万)',
            }[a.id] || '举办派对';
            return `
              <div class="skill-card ${owned ? 'unlocked' : ''}">
                <div class="skill-head"><div class="skill-title">🏠 ${esc(a.name)}</div><span class="pill ${owned ? 'pill-green' : 'pill-gold'} tabular">${owned ? '已拥有' : formatMoney(a.cost)}</span></div>
                <div class="skill-desc">${esc(a.desc)}（士气+${a.moraleBonus}，名气+${a.fameBonus}${a.passiveYearly ? `，年收益+${formatMoney(a.passiveYearly)}` : ''}）</div>
                ${owned
                  ? `<button class="btn btn-sm btn-orange" data-action="property-party" data-id="${a.id}">🎉 ${partyText}</button>`
                  : `<button class="btn btn-sm btn-orange" data-action="buy-asset" data-id="${a.id}" ${p.cash < a.cost ? 'disabled' : ''}>购买</button>`
                }
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  if (sub === 'rivals') {
    clearNemesisIfFriendly(state, null, '冰释前嫌');
    const rivals = state.rivals || { clubs: {}, nemesis: null };
    const clubList = Object.entries(rivals.clubs || {}).sort((a, b) => b[1].heat - a[1].heat);
    const nem = rivals.nemesis;
    const senior = isSeniorSquad(state);
    return `
      ${tabs}
      ${!senior ? `
        <div class="card dashed">
          <div class="badge-navy mb-6">青年队阶段提示</div>
          <p class="muted" style="margin:0">你当前处于 <strong>${esc(state.club.squadLevel || '青年队')}</strong>，专注提升能力与争取晋升——升入 <strong>二队/B队 或 一线队</strong> 后才会正式开启赛前放狠话、死敌俱乐部与一生之敌恩怨系统！</p>
        </div>
      ` : ''}
      <div class="card">
        <div class="card-head">
          <span class="badge-orange">🔥 一生之敌 · 宿命对手</span>
          ${nem ? `<span class="pill pill-red tabular">仇恨 ${nem.grudge}/100</span>` : ''}
        </div>
        ${nem ? `
          <div class="skill-card unlocked" style="background:var(--red-soft);border-color:var(--red)">
            <div class="skill-head">
              <div class="skill-title">⚔️ ${esc(nem.name)}（${esc(nem.clubName)}）</div>
              <span class="pill pill-dark" style="background:var(--ink);color:#fff">OVR ${nem.ovr}</span>
            </div>
            <div class="skill-desc" style="color:var(--ink)">${esc(nem.quote)}</div>
            <div class="skill-foot">
              <span class="small" style="font-weight:800">交锋战绩：${nem.myWins} 胜 · ${nem.myLosses} 负</span>
              <span class="pill pill-red">🩸 遇之自动死干</span>
            </div>
          </div>
        ` : `
          <p class="muted">目前尚未树敌！在赛前发布会上选择 <strong>「🔥 狂放狠话」</strong> 或 <strong>「🩸 死干到底！」</strong> 挑衅对手，仇恨值达到 50 就会诞生你的死敌球队与一生之敌！</p>
        `}
        ${state.noMercyUnlocked ? `<div class="mt-8"><span class="pill pill-gold">🚜 隐藏彩蛋已解锁：战车不松油门（大比分领先不懂收手！）</span></div>` : ''}
      </div>

      <div class="card">
        <div class="card-head"><span class="badge-navy">死敌俱乐部名单（动态演进）</span></div>
        <div class="small muted mb-6">💡 仅与<strong>实力接近的劲敌</strong>或<strong>历史德比对手</strong>结仇；青年队与非德比弱旅不会记入恩怨。久未交锋或降级变弱的旧恩怨每季自动降温消散！</div>
        ${clubList.length ? `
          <div class="stat-list">
            ${clubList.map(([name, info]) => `
              <div class="stat-row">
                <div class="stat-top">
                  <div class="stat-name" style="min-width:105px">${info.heat >= 50 ? '🔥 ' : ''}${esc(name)}</div>
                  <div class="stat-bar-wrap">
                    <div class="progress-track">
                      <div class="progress-fill ${info.heat >= 50 ? 'red' : 'blue'}" style="width:${info.heat}%"></div>
                    </div>
                  </div>
                  <div class="stat-val tabular">${info.heat}</div>
                </div>
                <div class="stat-desc">
                  ${info.heat >= 50 ? '<strong style="color:var(--red)">宿命死敌</strong> · ' : ''}交锋 ${info.wins}胜 ${info.draws}平 ${info.losses}负 · 狠话 ${info.trashCount}次
                </div>
              </div>
            `).join('')}
          </div>
        ` : `<p class="muted">暂无恩怨记录，去赛前发布会上点燃第一场火药味吧！</p>`}
      </div>
    `;
  }

  if (sub === 'home') {
    ensureFamilyState(state);
    checkDuePregnancies(state);
    const hl = ensureHomeLifeState(state);
    const flow = getFamilyCashflowPreview(state);
    const hSub = state.subTabs?.home || 'home';
    const sp = getSpouse(state);
    const seriousGf = !sp ? (state.partners || []).find((pt) => pt.status === '正牌女友') : null;
    const focusPartner = sp || seriousGf || null;
    const kids = (state.children || []).filter((c) => c.recognized);
    const homeProps = ['apt', 'villa', 'private_island'].filter((id) => (state.assets || []).includes(id));
    const curHomeObj = hl.homeAssetId ? ASSETS.find((x) => x.id === hl.homeAssetId) : null;
    const hTabs = `
      <div class="subtabs" style="margin-top:-2px">
        ${[
          ['home', '🏡 我家'],
          ['fund', `💰 家庭基金(${formatMoney(hl.fund)})`],
          ['partner', `💍 对象与育儿${kids.length ? `(${kids.length})` : ''}`],
        ].map(([id, label]) => `
          <button type="button" class="subtab ${hSub === id ? 'active' : ''}" data-action="subtab" data-main="home" data-sub="${id}">${label}</button>
        `).join('')}
      </div>
    `;

    const homeOverviewHtml = `
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">🏡 幸福家庭主页</span>
          <span class="pill ${hl.happiness >= 75 ? 'pill-green' : hl.happiness >= 45 ? 'pill-gold' : 'pill-red'} tabular">幸福度 ${hl.happiness}/100</span>
        </div>
        <div class="progress-track mb-6"><div class="progress-fill ${hl.happiness >= 75 ? 'green' : 'blue'}" style="width:${hl.happiness}%"></div></div>
        <div class="kv-row small"><span class="kv-label">家庭大本营</span><span class="kv-val">${curHomeObj ? `🔑 ${esc(curHomeObj.name)}` : '老家温馨公寓'}</span></div>
        <div class="kv-row small"><span class="kv-label">家庭基金余额</span><span class="kv-val gold tabular">${formatMoney(hl.fund)}</span></div>
        <div class="btn-row mt-8" style="flex-wrap:wrap;gap:5px">
          <button class="btn btn-sm btn-orange" data-action="home-invite-match" type="button" ${hl.lastMatchInviteYear === state.seasonYear ? 'disabled' : ''}>🏟️ ${hl.lastMatchInviteYear === state.seasonYear ? '本季已请家人看球' : '请家人包厢助威(+状态)'}</button>
          <button class="btn btn-sm" data-action="subtab" data-main="home" data-sub="fund" type="button">💰 管家庭基金</button>
          <button class="btn btn-sm" data-action="subtab" data-main="home" data-sub="partner" type="button">💍 对象与育儿</button>
        </div>
        ${homeProps.length ? `
          <div class="small muted mt-8 mb-4">切换已购房产作为「家庭大本营」：</div>
          <div class="btn-row" style="flex-wrap:wrap;gap:4px">
            <button class="btn btn-sm ${!hl.homeAssetId ? 'btn-orange' : ''}" data-action="home-set-asset" data-id="default" type="button">老家公寓</button>
            ${homeProps.map((id) => {
              const a = ASSETS.find((x) => x.id === id);
              return `<button class="btn btn-sm ${hl.homeAssetId === id ? 'btn-orange' : ''}" data-action="home-set-asset" data-id="${id}" type="button">${esc(a?.name || id)}</button>`;
            }).join('')}
          </div>
        ` : `<div class="small muted mt-6">提示：前往「置业」购买公寓/别墅/海岛后，可在此设为全家大本营！</div>`}
      </div>

      <div class="card">
        <div class="card-head"><span class="badge-navy">👨‍👩‍👧 原生家人（${hl.members.length}）</span><span class="small muted">65岁前自动贴补家庭基金</span></div>
        <div class="stat-list">
          ${hl.members.map((m) => `
            <div class="ticker-item" style="display:flex;flex-direction:column;gap:4px">
              <div class="flex-between">
                <div><strong>${esc(m.roleLabel)} · ${esc(m.name)}</strong> <span class="pill pill-soft" style="font-size:10px">${m.age}岁 · ${esc(m.job)}</span></div>
                <span class="small tabular muted">${m.age < 65 && m.annualIncome > 0 ? `年供 +${formatMoney(m.annualIncome)}` : m.age >= 65 ? '已退休颐养' : '在读成长'}</span>
              </div>
              <div class="small muted tabular">亲情 <strong>${m.bond}</strong>/100 · 健康 <strong>${m.health}</strong>/100</div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="badge-navy">🐾 家庭萌宠（${(hl.pets || []).length}/6）</span>
          ${(hl.pets || []).length >= 2
            ? `<button class="btn btn-sm btn-orange" data-action="home-play-pet" type="button" ${hl.lastPetPlayDate === state.date ? 'disabled' : ''}>${hl.lastPetPlayDate === state.date ? '今天已陪玩' : '🎾 一起陪玩(+士气)'}</button>`
            : `<span class="small muted">${(hl.pets || []).length ? '可继续领养至 6 只' : '可从基金领养'}</span>`}
        </div>
        ${(hl.pets || []).length ? `
          <div class="stat-list mb-6">
            ${(hl.pets || []).map((pItem) => `
              <div class="ticker-item flex-between" style="flex-wrap:wrap;gap:6px">
                <div><strong style="font-size:13.5px">${pItem.icon} ${esc(pItem.name)}</strong><div class="small muted tabular">亲密度 ${pItem.bond}/100 · 年养护费 ${formatMoney(FAMILY_PETS.find((x) => x.id === pItem.id)?.yearlyCost || 8000)}</div></div>
                <button class="btn btn-sm btn-orange" data-action="home-play-pet" data-uid="${esc(pItem.uid)}" type="button" ${hl.lastPetPlayDate === state.date ? 'disabled' : ''}>${hl.lastPetPlayDate === state.date ? '已互动' : '🎾 陪玩'}</button>
              </div>
            `).join('')}
          </div>
        ` : ''}
        ${(hl.pets || []).length < 6 ? `
          ${(hl.pets || []).length ? `<div class="small muted mb-4">继续领养新毛孩子（支持同品种或混养，上限 6 只）：</div>` : ''}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
            ${FAMILY_PETS.map((pet) => `
              <button class="btn btn-sm" data-action="home-adopt-pet" data-id="${pet.id}" type="button" style="flex-direction:column;gap:2px;padding:6px">
                <span>${pet.icon} ${esc(pet.name)}</span>
                <span class="small muted tabular">${formatMoney(pet.adoptCost)} · 幸福+${pet.happinessBonus}</span>
              </button>
            `).join('')}
          </div>
        ` : `<div class="small muted">🎉 家里已经凑齐 6 只毛孩子，幸福感爆棚！</div>`}
      </div>

      <div class="card compact">
        <div class="card-head"><span class="badge-navy">📜 家庭大事记</span></div>
        ${(hl.familyLog || []).length ? `<div class="stat-list">${hl.familyLog.slice(0, 8).map((l) => `<div class="ticker-item small"><span class="muted tabular">${esc(l.date)}</span> ${esc(l.text)}</div>`).join('')}</div>` : `<div class="small muted">暂无记录</div>`}
      </div>
    `;

    const fundHtml = `
      <div class="card" style="background:linear-gradient(135deg,#fff9ed,#eef7f1);border-color:var(--navy)">
        <div class="card-head"><span class="badge-navy">💰 家庭共同基金</span><span class="pill pill-gold tabular">余额 ${formatMoney(hl.fund)}</span></div>
        <div class="kv-row small"><span class="kv-label">你的个人存款</span><span class="kv-val tabular">${formatMoney(p.cash)}</span></div>
        <div class="kv-row small"><span class="kv-label">预估年度净入账</span><span class="kv-val green tabular">+${formatMoney(Math.max(0, flow.netEst))} / 季</span></div>
        <div class="small muted tabular mt-6" style="line-height:1.55">
          来源构成：工资划转 ${formatMoney(flow.estPlayerWageYear)}（${Math.round(hl.fundAutoRate * 100)}%） + 家人供款 ${formatMoney(flow.membersIn)} + 妻子供款 ${formatMoney(flow.spouseIn)} + 女友资助 ${formatMoney(flow.gfIn + (flow.secretIn || 0))} + 理财收益 ${formatMoney(flow.interestEst)}（年化 ${Math.round(flow.yieldRate * 100)}%）${flow.petCost ? ` − 宠物养护 ${formatMoney(flow.petCost)}` : ''}
        </div>
        <div class="small mt-8" style="font-weight:800">每年自动划转工资比例：</div>
        <div class="btn-row mt-4" style="gap:5px;flex-wrap:wrap">
          ${[0, 0.1, 0.2, 0.3].map((r) => `<button class="btn btn-sm ${Math.abs((hl.fundAutoRate || 0) - r) < 0.01 ? 'btn-orange' : ''}" data-action="home-auto-rate" data-rate="${r}" type="button">${Math.round(r * 100)}%</button>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><span class="badge-navy">🔁 自由存取（我 ↔ 家庭基金）</span></div>
        <div class="small muted mb-6">可以随时存进去当共同储备，也可以随时拿回个人钱包（注意：大额掏空可能让伴侣小吐槽）。</div>
        <div style="display:flex;gap:6px;margin-bottom:6px">
          <input id="home-fund-amount" class="text-input tabular" type="number" min="1000" step="10000" placeholder="输入自定义金额（如 100000）" />
        </div>
        <div class="btn-row mb-6" style="gap:5px;flex-wrap:wrap">
          <button class="btn btn-sm btn-orange" data-action="home-fund-deposit" data-amt="custom" type="button">➕ 存入输入金额</button>
          <button class="btn btn-sm btn-navy" data-action="home-fund-withdraw" data-amt="custom" type="button">➖ 取回输入金额</button>
        </div>
        <div class="btn-row" style="gap:4px;flex-wrap:wrap">
          ${[10000, 50000, 200000, 1000000].map((a) => `<button class="btn btn-sm" data-action="home-fund-deposit" data-amt="${a}" type="button">存${formatMoney(a)}</button>`).join('')}
        </div>
        <div class="btn-row mt-4" style="gap:4px;flex-wrap:wrap">
          ${[10000, 50000, 200000, 1000000].map((a) => `<button class="btn btn-sm btn-ghost" data-action="home-fund-withdraw" data-amt="${a}" type="button">取${formatMoney(a)}</button>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><span class="badge-navy">🛋️ 家用支出（直接刷家庭基金）</span></div>
        <div class="stat-list">
          ${FAMILY_EXPENSE_ITEMS.map((item) => `
            <div class="ticker-item flex-between" style="gap:8px;flex-wrap:wrap">
              <div>
                <strong>${item.icon} ${esc(item.name)}</strong>
                <div class="small muted">${esc(item.desc)}</div>
              </div>
              <button class="btn btn-sm ${hl.fund >= item.cost ? 'btn-orange' : ''}" data-action="home-fund-expense" data-id="${item.id}" type="button" ${hl.fund < item.cost ? 'disabled' : ''}>基金付 ${formatMoney(item.cost)}</button>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card compact">
        <div class="card-head"><span class="badge-navy">📒 家庭基金账本（最近 ${hl.fundLedger.length} 笔）</span></div>
        ${hl.fundLedger.length ? `
          <div class="stat-list">
            ${hl.fundLedger.slice(0, 12).map((row) => `
              <div class="ticker-item small flex-between" style="gap:6px">
                <span><strong style="color:${row.dir === 'in' ? '#1f6430' : '#c62828'}">${row.dir === 'in' ? '＋' : '－'}${formatMoney(row.amount)}</strong> · ${esc(row.tag)} <span class="muted">${esc(row.note)}</span></span>
                <span class="muted tabular">${esc(row.date)}</span>
              </div>
            `).join('')}
          </div>
        ` : `<div class="small muted">暂无账目记录。</div>`}
      </div>
    `;

    const partnerCareerHtml = focusPartner ? (() => {
      const career = ensurePartnerCareer(focusPartner);
      const isSpouse = Boolean(sp && focusPartner.id === sp.id);
      const preg = getPregnancyInfo(state, focusPartner);
      const upCost = career && career.id !== 'homemaker' && (focusPartner.careerLv || 1) < (career.maxLv || 5)
        ? Math.round(career.upgradeBase * Math.pow(1.65, (focusPartner.careerLv || 1) - 1))
        : 0;
      return `
        <div class="card">
          <div class="card-head">
            <span class="badge-navy">${isSpouse ? '💍 我的妻子' : '🌸 我的恋人'} · ${esc(focusPartner.name)}</span>
            <span class="pill ${isSpouse ? 'pill-diamond' : 'pill-green'} tabular">${isSpouse ? `结婚${state.marriage.years || 0}年` : '认真交往'} · 好感${focusPartner.affinity}</span>
          </div>
          <div class="kv-row small"><span class="kv-label">当前职业</span><span class="kv-val">${career.icon} ${esc(career.name)} ${career.id !== 'homemaker' ? `Lv.${focusPartner.careerLv || 1}/${career.maxLv || 5}` : ''}</span></div>
          <div class="kv-row small"><span class="kv-label">性格脾气</span><span class="kv-val"><span class="pill pill-soft" style="font-size:10.5px">${esc(focusPartner.temperLabel || '温婉贤惠')}</span></span></div>
          <div class="kv-row small"><span class="kv-label">职业年薪 / 家庭贡献</span><span class="kv-val gold tabular">${focusPartner.annualIncome > 0 ? `${formatMoney(focusPartner.annualIncome)} / 季（自动供款 ${isSpouse ? '60%' : '20%'}）` : '全职顾家 · 幸福度大幅加成'}</span></div>
          <div class="small muted mb-6">${esc(career.desc)}${preg ? `<br/>🤰 孕期中：第 <strong>${preg.month}/10</strong> 月 · 预产期 <strong>${preg.dueDate}</strong>（剩 ${preg.daysLeft} 天）` : ''}</div>
          ${preg ? `<div class="progress-track mb-6"><div class="progress-fill green" style="width:${preg.pct}%"></div></div>` : ''}
          <div class="btn-row" style="flex-wrap:wrap;gap:5px">
            ${upCost > 0 ? `<button class="btn btn-sm btn-orange" data-action="home-career-up" data-id="${focusPartner.id}" data-source="fund" type="button" ${hl.fund < upCost ? 'disabled' : ''}>🏢 基金助事业(${formatMoney(upCost)})</button>` : ''}
            <button class="btn btn-sm" data-action="home-toggle-fulltime" data-id="${focusPartner.id}" type="button">${career.id === 'homemaker' ? '💼 商量复出职场' : '🏡 商量全职顾家'}</button>
            <button class="btn btn-sm" data-action="home-give-partner" data-id="${focusPartner.id}" data-amt="50000" data-source="fund" type="button" ${hl.fund < 50000 ? 'disabled' : ''}>💸 基金给她5万</button>
            <button class="btn btn-sm" data-action="home-give-partner" data-id="${focusPartner.id}" data-amt="200000" data-source="fund" type="button" ${hl.fund < 200000 ? 'disabled' : ''}>💎 基金给她20万</button>
            ${career.id !== 'homemaker' ? `<button class="btn btn-sm btn-navy" data-action="home-ask-partner" data-id="${focusPartner.id}" type="button" ${focusPartner.lastFundAskYear === state.seasonYear ? 'disabled' : ''}>🏦 ${focusPartner.lastFundAskYear === state.seasonYear ? '本季已注资' : '请她注资基金'}</button>` : ''}
            ${preg
              ? `<button class="btn btn-sm btn-orange" data-action="partner-prenatal" data-id="${focusPartner.id}" type="button" ${p.cash < 20000 ? 'disabled' : ''}>🩺 陪产检(2万)</button>`
              : isSpouse
                ? `<button class="btn btn-sm" data-action="marriage-action" data-kind="family_dinner" type="button" ${p.cash < 20000 ? 'disabled' : ''}>🍽️ 家庭晚餐(2万)</button>
                   <button class="btn btn-sm" data-action="marriage-action" data-kind="anniversary" type="button" ${p.cash < 100000 ? 'disabled' : ''}>🎁 纪念日(10万)</button>
                   <button class="btn btn-sm" data-action="marriage-action" data-kind="try_baby" type="button" ${p.cash < 50000 ? 'disabled' : ''}>👶 备孕(5万)</button>
                   <button class="btn btn-sm ${state.marriage?.noDivorce ? 'btn-orange' : 'btn-ghost'}" data-action="toggle-no-divorce" type="button">🔒 永不离婚：${state.marriage?.noDivorce ? '开' : '关'}</button>`
                : `<button class="btn btn-sm" data-action="partner-date" data-id="${focusPartner.id}" type="button" ${p.cash < 50000 ? 'disabled' : ''}>💕 约会(5万)</button>
                   <button class="btn btn-sm btn-orange" data-action="open-propose" data-id="${focusPartner.id}" type="button" ${focusPartner.affinity < 75 ? 'disabled' : ''}>${focusPartner.affinity >= 75 ? '💍 求婚' : `求婚需好感75`}</button>`
            }
          </div>
        </div>
      `;
    })() : `
      <div class="card">
        <div class="card-head"><span class="badge-navy">🌸 寻找人生伴侣</span></div>
        <p class="small muted mb-6">通过亲友介绍结识一位三观合拍、拥有独立职业与稳定收入的认真对象（后续可一起往家庭基金存钱、支持彼此事业、求婚育儿）。</p>
        <button class="btn-orange btn-full" data-action="home-meet-partner" type="button" ${p.cash < 10000 ? 'disabled' : ''}>🌸 经亲友介绍认识对象（1万）</button>
      </div>
    `;

    const homeKidsHtml = `
      <div class="card">
        <div class="card-head"><span class="badge-navy">👶 子女成长与基金培养（${kids.length}）</span><span class="pill pill-gold tabular">基金 ${formatMoney(hl.fund)}</span></div>
        ${kids.length ? `
          <div class="stat-list">
            ${kids.map((ch) => {
              const cAge = ch.age ?? 0;
              const meta = ensureChildTalentMeta(ch);
              return `
                <div class="ticker-item" style="display:flex;flex-direction:column;gap:6px">
                  <div class="flex-between" style="flex-wrap:wrap;gap:6px">
                    <div>
                      <span class="pill ${meta.pill}" style="font-size:10px;margin-right:4px">${esc(meta.label)}</span>
                      <strong>${esc(ch.name)}</strong> · ${cAge}岁（母：${esc(ch.motherName)}）
                      <div class="small muted tabular">当前潜力 <strong>${ch.talent}</strong> · 自律 <strong>${ch.discipline}</strong> · 年抚养费 ${formatMoney(ch.supportPerYear || 80000)}</div>
                    </div>
                    ${cAge >= 15 ? `<button class="btn btn-sm btn-navy" data-action="prompt-legacy-heir" data-id="${esc(ch.id)}" type="button">👑 二代继承</button>` : ''}
                  </div>
                  <div class="btn-row" style="flex-wrap:wrap;gap:4px">
                    ${CHILD_FUND_ITEMS.map((ci) => `
                      <button class="btn btn-sm" data-action="home-child-fund" data-child="${esc(ch.id)}" data-item="${ci.id}" type="button" ${hl.fund < ci.cost ? 'disabled' : ''}>
                        ${ci.icon} ${esc(ci.name)}(${formatMoney(ci.cost)})
                      </button>
                    `).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : `<div class="small muted">暂无孩子。结婚并进入十月怀胎平安降生后，可直接动用家庭基金给孩子报兴趣班、国际学校、青训私教和留学信托！</div>`}
      </div>
    `;

    return `
      ${tabs}
      ${hTabs}
      ${hSub === 'fund' ? fundHtml : hSub === 'partner' ? `${partnerCareerHtml}${homeKidsHtml}` : homeOverviewHtml}
    `;
  }

  if (sub === 'nightlife' && state.nightlifeUnlocked) {
    ensureFamilyState(state);
    checkDuePregnancies(state);
    const betHistory = state.betHistory || [];
    const partners = state.partners || [];
    const exPartners = state.exPartners || [];
    const children = state.children || [];
    const pendingDrama = state.pendingDrama;
    const spouse = getSpouse(state);
    const m = state.marriage;
    const nlSub = state.subTabs?.nightlife || 'marriage';
    const pFilter = state.nlPartnerFilter || 'all';
    const pExpanded = Boolean(state.nlPartnerExpanded);
    const pregnantList = [
      ...partners.filter((pt) => getPregnancyInfo(state, pt)).map((pt) => ({ pt, info: getPregnancyInfo(state, pt), isEx: false })),
      ...exPartners.filter((ex) => getPregnancyInfo(state, ex)).map((ex) => ({ pt: ex, info: getPregnancyInfo(state, ex), isEx: true })),
    ];
    const statusOrder = { '正室妻子': 0, '正牌女友': 1, '秘密情人': 2, '绯闻': 3 };
    // 孕期伴侣强制置顶，杜绝女友超过 12 人后被折叠隐藏！
    const sortedPartners = [...partners].sort((a, b) => (getPregnancyInfo(state, b) ? 1 : 0) - (getPregnancyInfo(state, a) ? 1 : 0) || (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9) || (b.affinity || 0) - (a.affinity || 0));
    const filteredPartners = sortedPartners.filter((pt) => {
      if (pFilter === 'official') return pt.status === '正牌女友' || pt.status === '正室妻子';
      if (pFilter === 'secret') return pt.status === '秘密情人';
      if (pFilter === 'casual') return pt.status === '绯闻';
      return true;
    });
    const shownPartners = pExpanded ? filteredPartners : filteredPartners.slice(0, 12);
    const gfCount = partners.filter((x) => x.status !== '正室妻子').length;
    const secretCount = partners.filter((x) => x.status === '秘密情人').length;
    const isModelHusband = Boolean(m && (state.scandalLevel || 0) < 35 && secretCount === 0);
    const susp = m ? (m.suspicion || 0) : 0;
    const nlTabs = `
      <div class="subtabs" style="margin-top:-2px">
        ${[
          ['marriage', '💍 婚姻'],
          ['partners', `👑 女友(${partners.length})`],
          ['wags', '🔥 太太团'],
          ['kids', `👶 子女(${children.length}${pregnantList.length ? `+${pregnantList.length}孕` : ''})`],
          ['social', '🍾 社交竞猜'],
        ].map(([id, label]) => `
          <button type="button" class="subtab ${nlSub === id ? 'active' : ''}" data-action="subtab" data-main="nightlife" data-sub="${id}">${label}</button>
        `).join('')}
      </div>
    `;
    const partnersCard = `
      <div class="card">
        <div class="card-head">
          <span class="badge-orange">👑 伴侣与女友关系网（共 ${partners.length} 人）</span>
          <span class="pill ${(state.scandalLevel || 0) >= 50 ? 'pill-red' : 'pill-gold'} tabular">花边 ${state.scandalLevel || 0}/100</span>
        </div>
        <div class="btn-row mb-6" style="flex-wrap:wrap;gap:6px">
          <button class="btn btn-sm btn-orange" data-action="harem-party" type="button" ${p.cash < 200000 ? 'disabled' : ''}>🎉 派对(20万·+1~2)</button>
          <button class="btn btn-sm" data-action="pr-cleanup" type="button" ${p.cash < 100000 || (state.scandalLevel || 0) <= 0 ? 'disabled' : ''}>🛡️ 压热搜(10万)</button>
        </div>
        <div class="btn-row mb-6" style="flex-wrap:wrap;gap:4px">
          ${[['all', `全部(${partners.length})`], ['official', '正牌/妻子'], ['secret', '地下情人'], ['casual', '绯闻']].map(([fid, lb]) => `
            <button type="button" class="btn btn-sm ${pFilter === fid ? 'btn-orange' : 'btn-ghost'}" data-action="nl-partner-filter" data-filter="${fid}">${lb}</button>
          `).join('')}
        </div>
        <div class="small muted mb-6">Buff：<strong>${(state.matchBuff || 0) > 0 ? `🔥 下 ${state.matchBuff} 场+5%` : '无'}</strong> · 正妻 <strong>${m ? 1 : 0}/1</strong> · 女友/情人 <strong>${gfCount}</strong> 人</div>
        ${shownPartners.length ? `
          <div class="stat-list">
            ${shownPartners.map((pt) => {
              const isSpouse = pt.status === '正室妻子';
              const isSecret = pt.status === '秘密情人';
              const isOfficial = pt.status === '正牌女友';
              const preg = getPregnancyInfo(state, pt);
              const statusCls = isSpouse ? 'pill-diamond' : isOfficial ? 'pill-green' : isSecret ? 'pill-red' : 'pill-gold';
              return `
              <div class="skill-card unlocked">
                <div class="skill-head">
                  <div class="skill-title">
                    <span>${preg ? '🤰' : isSpouse ? '💍' : isOfficial ? '👑' : isSecret ? '🕶️' : '💋'}</span>
                    <span>${esc(pt.name)}</span>
                    <span class="pill pill-soft">${esc(pt.role)}</span>
                    ${preg ? `<span class="pill pill-gold" style="font-size:10px">孕${preg.month}/10月·剩${preg.daysLeft}天</span>` : `<span class="pill pill-soft" style="font-size:10px">${esc(pt.temperLabel || '温婉贤惠')}</span>`}
                  </div>
                  <span class="pill ${statusCls} tabular">${esc(pt.status)} · 好感${pt.affinity}</span>
                </div>
                <div class="small muted mb-6">${(() => {
                  const career = ensurePartnerCareer(pt);
                  const upLine = career ? `${career.icon} ${esc(career.name)}${career.id !== 'homemaker' ? ` Lv.${pt.careerLv || 1}（年薪 ${formatMoney(pt.annualIncome)}）` : '（幸福度+）'}` : '';
                  const contribLine = (pt.totalFundContributed || 0) > 0 ? ` · <span style="color:#1f6430;font-weight:800">累计补贴家用 ${formatMoney(pt.totalFundContributed)}</span>` : '';
                  return `${upLine ? `职业：<strong>${upLine}</strong>${contribLine}<br/>` : ''}${preg ? `预产期 <strong>${preg.dueDate}</strong>（怀胎十月 · 孕期内禁止亲密与重复备孕）` : `加成：${esc(pt.perk)}${pt.exHubbyName ? ` · <strong style="color:#dc2626">原属【${esc(pt.exHubbyName)}】</strong>` : ''} · 约会 ${pt.dateCount || 0} 次 · 花费 ${formatMoney(pt.giftSpent || 0)}`}`;
                })()}</div>
                ${preg ? `<div class="progress-track mb-6"><div class="progress-fill green" style="width:${preg.pct}%"></div></div>` : ''}
                <div class="btn-row" style="flex-wrap:wrap;gap:5px">
                  <button class="btn btn-sm" data-action="home-give-partner" data-id="${pt.id}" data-amt="50000" data-source="fund" type="button" ${(state.homeLife?.fund || 0) < 50000 ? 'disabled' : ''}>💸 基金给5万</button>
                  <button class="btn btn-sm" data-action="home-ask-partner" data-id="${pt.id}" type="button" ${pt.careerId === 'homemaker' || pt.lastFundAskYear === state.seasonYear ? 'disabled' : ''}>🏦 请她注资</button>
                  <button class="btn btn-sm" data-action="home-career-up" data-id="${pt.id}" data-source="fund" type="button" ${pt.careerId === 'homemaker' ? 'disabled' : ''}>🏢 助她升职</button>
                  ${preg
                    ? `<button class="btn btn-sm btn-ghost" type="button" disabled>🚫 孕期禁亲密</button>
                       <button class="btn btn-sm btn-orange" data-action="partner-prenatal" data-id="${pt.id}" type="button" ${p.cash < 20000 ? 'disabled' : ''}>🩺 产检陪伴(2万)</button>`
                    : `<button class="btn btn-sm btn-orange" data-action="partner-date" data-id="${pt.id}" type="button" ${p.cash < 50000 ? 'disabled' : ''}>💕 约会(5万)</button>
                       <button class="btn btn-sm" data-action="partner-baby" data-id="${pt.id}" type="button" ${p.cash < (isSpouse ? 50000 : 80000) ? 'disabled' : ''}>👶 造人(${isSpouse ? '5万' : '8万'})</button>`
                  }
                  <button class="btn btn-sm" data-action="partner-gift" data-id="${pt.id}" type="button" ${p.cash < 50000 ? 'disabled' : ''}>🎁 送包(5万)</button>
                  ${!isSpouse ? `
                    ${!m ? `<button class="btn btn-sm btn-orange" data-action="open-propose" data-id="${pt.id}" type="button" ${pt.affinity < 75 ? 'disabled' : ''}>${pt.affinity >= 75 ? '💍 求婚' : '需好感75'}</button>` : ''}
                    ${!isOfficial ? `<button class="btn btn-sm" data-action="partner-promote" data-id="${pt.id}" type="button">👑 官宣</button>` : ''}
                    ${!isSecret ? `<button class="btn btn-sm" data-action="partner-secret" data-id="${pt.id}" type="button">🕶️ 地下</button>` : `<button class="btn btn-sm" data-action="partner-casual" data-id="${pt.id}" type="button">回绯闻</button>`}
                    <button class="btn btn-sm" data-action="partner-breakup" data-id="${pt.id}" type="button">分手</button>
                  ` : `<button class="btn btn-sm btn-danger" data-action="prompt-divorce" type="button">💔 离婚</button>`}
                </div>
              </div>
              `;
            }).join('')}
          </div>
          ${filteredPartners.length > 12 ? `
            <button class="btn btn-sm btn-full mt-8" data-action="nl-partner-expand" type="button">
              ${pExpanded ? '收起列表（仅看前 12 位）' : `展开全部 ${filteredPartners.length} 位佳人（余 ${filteredPartners.length - 12} 位）`}
            </button>
          ` : ''}
        ` : `<p class="muted">该筛选下暂无伴侣，去「社交竞猜」或点上方派对结识新佳人！</p>`}
      </div>
    `;
    const dramaCard = pendingDrama ? `
      <div class="card" style="background:var(--red-soft);border-color:var(--red)">
        <div class="card-head">
          <span class="badge-orange" style="background:var(--red)">${esc(pendingDrama.title)}</span>
        </div>
        <p class="small" style="margin:0 0 10px;line-height:1.5;color:var(--ink)">${esc(pendingDrama.desc)}</p>
        <div class="choice-list">
          ${pendingDrama.choices.map((c) => `
            <button type="button" class="choice-btn" data-action="drama-choice" data-id="${c.id}">
              <div class="choice-top"><span>${esc(c.label)}</span></div>
              <div class="choice-sub">${esc(c.sub)}</div>
            </button>
          `).join('')}
        </div>
      </div>
    ` : '';
    const marriageCard = `
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">💍 合法婚姻殿堂（限 1 位配偶）</span>
          <span class="pill ${m ? 'pill-diamond' : 'pill-soft'}">${m ? `已婚 · ${m.years || 0}周年` : '未婚单身'}</span>
        </div>
        ${m && spouse ? `
          <div class="kv-row"><span class="kv-label">合法妻子 / 性格</span><span class="kv-val"><strong>${esc(spouse.name)}</strong> · ${esc(spouse.role)} · <span class="pill pill-soft" style="font-size:10px">${esc(spouse.temperLabel || '温婉贤惠')}</span></span></div>
          <div class="kv-row"><span class="kv-label">婚礼规模 / 婚前协议</span><span class="kv-val">${esc(m.tierName || '婚礼')} · ${m.hasPrenup ? '<strong style="color:#1f6430">已签婚前协议</strong>' : '<strong style="color:#c62828">无协议（离婚最高42%）</strong>'}${m.noDivorce ? ' · <span class="pill pill-diamond" style="font-size:10px">🔒 永不离婚</span>' : ''}</span></div>
          <div class="kv-row"><span class="kv-label">婚姻感情 / 怀疑度</span><span class="kv-val tabular">好感 <strong>${spouse.affinity}</strong> · 怀疑 <strong style="color:${susp >= 70 ? '#dc2626' : susp >= 35 ? '#d97706' : '#16a34a'}">${susp}%</strong></span></div>
          <div class="progress-track mt-6 mb-6"><div class="progress-fill ${susp >= 70 ? 'red' : susp >= 35 ? '' : 'green'}" style="width:${susp}%"></div></div>
          <div class="small muted mb-6">
            ${(() => {
              const otherGfs = state.partners.filter((x) => x.status !== '正室妻子' && x.id !== spouse.id);
              const relief = calcWifeFundRelief(otherGfs);
              const reliefNote = relief.pctOff > 0
                ? `<br/><span style="color:#1f6430;font-weight:800">💰 补贴家用缓和生效：其他女友累计供款 ${formatMoney(relief.allTimeTotal)}（妻子怀疑度增幅 -${relief.pctOff}%！）</span>`
                : '';
              return (isModelHusband
                ? '🌟 <strong>模范好丈夫光环生效中</strong>（代言收益 +8%，绯闻年度自动 -10！）'
                : secretCount > 0 || gfCount > 0
                  ? `⚠️ 婚内仍有 ${gfCount} 位女友/情人${secretCount ? `（含 ${secretCount} 位地下情）` : ''}，约会或被查账可能引爆太阳报出轨大瓜！`
                  : '注意保持沟通与忠诚，怀疑度飙升至 70%+ 极易触发最后通牒！') + reliefNote;
            })()}
          </div>
          <div class="btn-row" style="flex-wrap:wrap;gap:6px">
            <button class="btn btn-sm btn-orange" data-action="marriage-action" data-kind="honeymoon" type="button" ${p.cash < 250000 ? 'disabled' : ''}>✈️ 蜜月(25万)</button>
            ${(() => {
              const spPreg = getPregnancyInfo(state, spouse);
              return spPreg
                ? `<button class="btn btn-sm btn-ghost" type="button" disabled>🤰 孕${spPreg.month}/10月(剩${spPreg.daysLeft}天)</button>
                   <button class="btn btn-sm btn-orange" data-action="partner-prenatal" data-id="${spouse.id}" type="button" ${p.cash < 20000 ? 'disabled' : ''}>🩺 陪产检(2万)</button>`
                : `<button class="btn btn-sm" data-action="marriage-action" data-kind="try_baby" type="button" ${p.cash < 50000 ? 'disabled' : ''}>👶 备孕(5万)</button>`;
            })()}
            <button class="btn btn-sm" data-action="marriage-action" data-kind="anniversary" type="button" ${p.cash < 100000 ? 'disabled' : ''}>💐 纪念日(10万)</button>
            <button class="btn btn-sm" data-action="marriage-action" data-kind="buy_bag" type="button" ${p.cash < 180000 ? 'disabled' : ''}>👜 买包(18万)</button>
            <button class="btn btn-sm" data-action="marriage-action" data-kind="family_dinner" type="button" ${p.cash < 20000 ? 'disabled' : ''}>🍽️ 晚餐(2万)</button>
            <button class="btn btn-sm ${m.noDivorce ? 'btn-orange' : ''}" data-action="toggle-no-divorce" type="button">🔒 永不离婚：${m.noDivorce ? '开' : '关'}</button>
            <button class="btn btn-sm btn-danger" data-action="prompt-divorce" type="button" ${m.noDivorce ? 'disabled title="已开启永不离婚保护"' : ''}>${m.noDivorce ? '🔒 已保护不离婚' : `💔 协议离婚(${formatMoney(calcDivorceCost(state, false))})`}</button>
          </div>
        ` : `
          <p class="small muted mb-0">你可以同时交往<strong>无限多位女友</strong>，但法律上<strong>只能娶 1 位妻子</strong>（离婚后可再娶）。切到「👑 女友」标签页，把任意女友好感升至 <strong>≥75</strong> 点击「💍 求婚」即可办婚礼！</p>
        `}
      </div>
    `;
    const wagCard = `
      <div class="card">
        <div class="card-head">
          <span class="badge-orange" style="background:var(--red)">🔥 足坛太太团 / 撬墙角修罗场</span>
          <span class="pill pill-red">高危玩梗</span>
        </div>
        <p class="small muted mb-6">纯娱乐足球梗演绎（阿伟罗/友妻门等名场面致敬）！撬走对方眷侣会直接把原配球星变为一生死敌（同队队友更衣室当场决裂！），成功后她会进入「女友」列表，支持约会、生子甚至求婚结婚！</p>
        <div class="stat-list">
          ${getWagTargets(state).map((w) => {
            const st = state.wagStatus?.[w.id] || { progress: 0, status: 'stranger' };
            const prog = st.progress || 0;
            const stLabel = st.status === 'poached' ? '已撬走' : st.status === 'busted' ? '曾爆雷' : st.status === 'affair' ? '地下秘情' : st.status === 'flirting' ? '暧昧升温' : '未接触';
            const stCls = st.status === 'poached' ? 'pill-diamond' : st.status === 'busted' ? 'pill-red' : st.status === 'affair' ? 'pill-gold' : 'pill-soft';
            return `
              <div class="skill-card ${st.status === 'poached' ? 'unlocked' : ''}">
                <div class="skill-head">
                  <div class="skill-title">
                    <span>${w.isTeammateWag ? '💣' : '🔥'}</span>
                    <span>${esc(w.name)}</span>
                    <span class="pill pill-soft" style="font-size:10px">原伴侣：${esc(w.hubbyName)}</span>
                  </div>
                  <span class="pill ${stCls} tabular">${stLabel} · ${prog}%</span>
                </div>
                <div class="small muted mb-6">${esc(w.desc)}（所属：${esc(w.hubbyClub)} · 风险 ${Math.round(w.riskBase * 100)}%）</div>
                <div class="progress-track mb-6"><div class="progress-fill ${prog >= 65 ? 'red' : ''}" style="width:${prog}%"></div></div>
                ${st.status === 'poached'
                  ? `<div class="small" style="color:#16a34a;font-weight:800">✅ 已成功挖入你的关系网！前往「女友」标签页可约会、造人或求婚。</div>`
                  : `<div class="btn-row" style="flex-wrap:wrap;gap:5px">
                      <button class="btn btn-sm" data-action="wag-act" data-id="${esc(w.id)}" data-kind="dm" type="button" ${p.cash < 20000 ? 'disabled' : ''}>💬 私信(2万)</button>
                      <button class="btn btn-sm btn-orange" data-action="wag-act" data-id="${esc(w.id)}" data-kind="dinner" type="button" ${p.cash < 120000 ? 'disabled' : ''}>🍷 晚宴(12万)</button>
                      <button class="btn btn-sm btn-danger" data-action="wag-act" data-id="${esc(w.id)}" data-kind="poach" type="button" ${prog < 65 || p.cash < 500000 ? 'disabled' : ''}>${prog >= 65 ? '💥 挖墙角(50万)' : '需进展≥65%'}</button>
                    </div>`}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
    const pregnantSummaryCard = pregnantList.length ? `
      <div class="card compact" style="background:#fff9e6;border-color:var(--gold)">
        <div class="card-head">
          <span class="badge-orange">🤰 待产孕期提醒（${pregnantList.length} 位）</span>
        </div>
        <div class="stat-list">
          ${pregnantList.map(({ pt, info, isEx }) => `
            <div class="small" style="padding:4px 0">
              <div class="flex-between">
                <strong>${esc(pt.name)}${isEx ? '（已断联·待产）' : `（${esc(pt.status || '女友')}）`}</strong>
                <span class="pill pill-gold tabular">孕${info.month}/10月 · 剩${info.daysLeft}天</span>
              </div>
              <div class="small muted">预产期 ${esc(info.dueDate)} · 到期自动平安分娩进入子女档案！</div>
              <div class="progress-track mt-4"><div class="progress-fill green" style="width:${info.pct}%"></div></div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';
    const kidsCard = `${pregnantSummaryCard}${children.length ? `
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">👶 子女 / 球星二代档案（${children.length}）</span>
        </div>
        <div class="stat-list">
          ${children.map((ch) => {
            const cAge = ch.age ?? 0;
            const oc = state.empire?.ownedClub;
            const meta = ensureChildTalentMeta(ch);
            const diff = ch.talent - (ch.initialTalent ?? ch.talent);
            const diffTxt = diff === 0 ? '' : diff > 0 ? ` (+${diff}↑)` : ` (${diff}↓)`;
            const cd = ch.lastTrainedSeason === state.seasonYear;
            const inClub = Boolean(oc && (oc.roster || []).some((r) => r.name === ch.name));
            return `
            <div class="ticker-item" style="display:flex;flex-direction:column;gap:6px">
              <div class="flex-between" style="gap:8px;flex-wrap:wrap">
                <div>
                  <span class="pill ${ch.isMarital ? 'pill-diamond' : 'pill-soft'}" style="margin-right:4px;font-size:10px">${ch.isMarital ? '婚生嫡子' : '认领私生子'}</span>
                  <span class="pill ${meta.pill}" style="margin-right:4px;font-size:10px">${esc(meta.label)}</span>
                  <strong>${esc(ch.name)}</strong> · ${cAge}岁（母亲：${esc(ch.motherName)}）${ch.careerAlt ? `<span class="pill pill-red" style="font-size:10px;margin-left:4px">转行${esc(ch.careerAlt)}</span>` : ''}
                  <div class="small muted">年抚养费 ${formatMoney(ch.supportPerYear)} · 当前潜力 <strong style="color:var(--accent)">${ch.talent}</strong>${diffTxt} · 自律 <strong>${ch.discipline}</strong></div>
                </div>
                <div style="display:flex;gap:5px;flex-wrap:wrap">
                  ${oc && ch.recognized
                    ? `<button class="btn btn-sm ${inClub || cAge < 15 ? 'btn-ghost' : 'btn-orange'}" data-action="oc-sign-child" data-id="${esc(ch.id)}" type="button" ${inClub || cAge < 15 ? 'disabled' : ''}>${inClub ? '已入青训' : cAge < 15 ? `差${15 - cAge}岁` : ch.talent <= 67 ? '关系户签入' : '签入青训'}</button>`
                    : `<span class="pill pill-soft">${cAge >= 15 ? '适龄可接班' : `差${15 - cAge}岁`}</span>`
                  }
                  ${ch.recognized && cAge >= 15 ? `<button class="btn btn-sm btn-navy" data-action="prompt-legacy-heir" data-id="${esc(ch.id)}" type="button">${ch.talent <= 68 ? '🐶 犬子逆袭档' : '👑 二代继承'}</button>` : ''}
                </div>
              </div>
              ${ch.recognized && cAge >= 6 && cAge <= 23 ? `<div class="btn-row" style="flex-wrap:wrap;gap:4px">
                <button class="btn btn-sm btn-navy" data-action="child-nurture" data-id="${esc(ch.id)}" data-mode="academy" type="button" ${cd || state.player.cash < 800000 ? 'disabled' : ''}>🎓 名校严训(80万)</button>
                <button class="btn btn-sm btn-ghost" data-action="child-nurture" data-id="${esc(ch.id)}" data-mode="strict" type="button" ${cd ? 'disabled' : ''}>📏 铁血家规</button>
                <button class="btn btn-sm btn-ghost" data-action="child-nurture" data-id="${esc(ch.id)}" data-mode="spoil" type="button" ${cd || state.player.cash < 500000 ? 'disabled' : ''}>🏎️ 宠着躺平(50万)</button>
              </div>` : ''}
              ${ch.talentHistory?.length ? `<div class="small muted">动态：${esc(ch.talentHistory.slice(0, 2).join(' ｜ '))}</div>` : ''}
            </div>
          `;
          }).join('')}
        </div>
      </div>
    ` : '<div class="card"><p class="muted mb-0">暂无子女，在「婚姻」备孕或与女友互动即可喜提星二代！</p></div>'}`;
    const exCard = exPartners.length ? `
      <details class="card compact">
        <summary class="small" style="cursor:pointer;font-weight:900;color:var(--navy)">📜 前妻与前女友档案（${exPartners.length} 段往事 · 有概率深夜求复合）</summary>
        <div class="stat-list mt-6">
          ${exPartners.map((ex) => `
            <div class="ticker-item small flex-between">
              <span>${ex.isExSpouse ? '💔 前妻' : '🍂 前任'} <strong>${esc(ex.name)}</strong>（${esc(ex.role || '')} · ${esc(ex.reason || '')}）</span>
              <span class="tabular muted">${ex.splitCost ? `支付 ${formatMoney(ex.splitCost)}` : '零分割'} · ${ex.date || ''}</span>
            </div>
          `).join('')}
        </div>
      </details>
    ` : '';
    const socialCard = `
      <div class="card">
        <div class="card-head">
          <span class="badge-orange">🍾 场外社交与奢华消费</span>
          <span class="pill pill-gold tabular">存款 ${formatMoney(p.cash)}</span>
        </div>
        <div class="stat-list">
          ${NIGHTLIFE_ITEMS.map((item) => `
            <div class="skill-card unlocked">
              <div class="skill-head">
                <div class="skill-title"><span>${item.icon}</span><span>${esc(item.name)}</span></div>
                <span class="pill pill-gold tabular">${formatMoney(item.cost)}</span>
              </div>
              <div class="skill-desc">${esc(item.desc)}</div>
              <div class="skill-foot">
                <span class="small muted">Buff+${item.morale} · 粉+${(item.followers / 1000).toFixed(1)}k${item.babyChance ? ` · 造人${Math.round(item.babyChance * 100)}%` : ''}</span>
                <button class="btn btn-sm btn-orange" data-action="do-nightlife" data-id="${item.id}" ${p.cash < item.cost ? 'disabled' : ''}>出发体验</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="card">
        <div class="card-head">
          <span class="badge-navy">🎲 虚拟球赛竞猜（娱乐模拟）</span>
          <span class="pill pill-soft">非己方赛事</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <div class="btn-row">
            <select id="bet-stake" class="select-input" style="font-size:12.5px;padding:6px 8px">
              <option value="10000">下注 1万</option>
              <option value="50000" selected>下注 5万</option>
              <option value="200000">下注 20万</option>
              <option value="1000000">豪赌 100万</option>
            </select>
          </div>
          <div class="btn-row">
            <button class="btn btn-sm" data-action="place-bet" data-side="home" type="button">押主胜 (~2.0x)</button>
            <button class="btn btn-sm" data-action="place-bet" data-side="draw" type="button">押平局 (~3.3x)</button>
            <button class="btn btn-sm" data-action="place-bet" data-side="away" type="button">押客胜 (~3.0x)</button>
          </div>
        </div>
        ${betHistory.length ? `
          <div class="stat-list mt-8">
            ${betHistory.map((b) => `
              <div class="ticker-item flex-between" style="font-size:11.5px">
                <span>${esc(b.match)} · 押${b.pick}（开${b.outcome}）</span>
                <strong class="tabular" style="color:${b.won ? '#1f6430' : 'var(--red)'}">${b.won ? `+${formatMoney(b.profit)}` : `-${formatMoney(b.stake)}`}</strong>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
    return `
      ${tabs}
      ${dramaCard}
      ${nlTabs}
      ${nlSub === 'marriage' ? marriageCard : ''}
      ${nlSub === 'partners' ? partnersCard : ''}
      ${nlSub === 'wags' ? wagCard : ''}
      ${nlSub === 'kids' ? `${kidsCard}${exCard}` : ''}
      ${nlSub === 'social' ? socialCard : ''}
    `;
  }

  // honors：严格分栏展示「个人荣誉 / 俱乐部荣誉 / 国家队荣誉」，同类自动汇总 ×N 并列出年份！
  const honorBuckets = splitHonorsByCategory(state.honors || []);
  const groupHonors = (list) => {
    const map = new Map();
    list.forEach((h) => {
      const raw = String(h.title || '').trim();
      const norm = raw.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').trim() || raw;
      const iconMatch = raw.match(/^([\p{Extended_Pictographic}\uFE0F\u200D]+)/u);
      const fallbackIcon = /金手套|雅辛/.test(norm) ? '🧤'
        : /金靴/.test(norm) ? '👟'
        : /助攻王/.test(norm) ? '🎯'
          : /MVP|最佳球员/.test(norm) ? '⭐'
            : /金球/.test(norm) ? '🏆'
              : /足球先生/.test(norm) ? '🌍'
                : /金童|科帕/.test(norm) ? '✨'
                  : /普斯卡什/.test(norm) ? '⚡'
                    : /最佳阵容/.test(norm) ? '🌐'
                      : '🏆';
      const icon = iconMatch ? iconMatch[1] : fallbackIcon;
      if (!map.has(norm)) {
        map.set(norm, { title: norm, icon, count: 0, latestYear: h.year || 0, byClub: new Map() });
      }
      const g = map.get(norm);
      g.count += 1;
      if ((h.year || 0) > g.latestYear) g.latestYear = h.year || 0;
      const clubName = h.club || '未知球队';
      if (!g.byClub.has(clubName)) g.byClub.set(clubName, []);
      g.byClub.get(clubName).push(h.year);
    });
    return [...map.values()].sort((a, b) => b.count - a.count || b.latestYear - a.latestYear);
  };
  const renderHonorSection = (badgeCls, label, list, emptyText, accentColor) => {
    const groups = groupHonors(list);
    return `
      <div class="card" style="border-left:4px solid ${accentColor}">
        <div class="card-head">
          <span class="${badgeCls}">${label}（${list.length}）</span>
          <span class="pill pill-soft tabular">${groups.length} 种</span>
        </div>
        ${groups.length ? `
          <div class="stat-list">
            ${groups.map((g) => `
              <div class="ticker-item" style="padding:8px 10px">
                <div class="flex-between" style="gap:8px">
                  <strong style="font-size:13px">${g.icon} ${esc(g.title)}</strong>
                  <span class="pill ${g.count >= 3 ? 'pill-diamond' : 'pill-gold'} tabular">×${g.count}</span>
                </div>
                <div class="small muted mt-6" style="line-height:1.55">
                  ${[...g.byClub.entries()].map(([clubName, years]) => {
                    const sortedYears = [...years].sort((a, b) => a - b);
                    return `<div>${esc(clubName)}：<strong style="color:var(--ink)" class="tabular">${sortedYears.join('、')}</strong></div>`;
                  }).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        ` : `<p class="small muted mb-0">${emptyText}</p>`}
      </div>
    `;
  };

  return `
    ${tabs}
    <div class="photo-banner mb-8" style="background-image:linear-gradient(90deg, rgba(16,22,20,0.74), rgba(16,22,20,0.34)), url('assets/trophy-night.jpg')">
      <div>
        <strong>👑 传奇荣誉陈列殿堂</strong>
        <div class="small" style="color:rgba(255,255,255,0.9)">${esc(p.name)} · 共斩获 ${state.honors.length} 项（个人 ${honorBuckets.personal.length} · 俱乐部 ${honorBuckets.club.length} · 国家队 ${honorBuckets.national.length}）</div>
      </div>
    </div>
    ${renderHonorSection('badge-orange', '🎖️ 个人荣誉', honorBuckets.personal, '暂无个人奖项——刷爆进球助攻、拿金靴/MVP/金童奖或金球奖就会陈列于此！', '#e67e22')}
    ${renderHonorSection('badge-navy', '🏟️ 俱乐部荣誉', honorBuckets.club, '暂无俱乐部奖杯——随队赢下联赛、国内杯赛、欧冠/亚冠或世俱杯就会陈列于此！', '#1d3557')}
    ${renderHonorSection('badge-navy', '🌍 国家队荣誉', honorBuckets.national, '暂无国家队荣誉——代表国青/国奥/成年队赢下世界杯、洲际杯、奥运或亚运奖牌就会陈列于此！', '#1f6430')}
  `;
}

export function renderNatSquadPreviewModal(state, natCode) {
  const natObj = NATIONALITIES.find((x) => x.code === natCode || x.name === natCode) || state.nat;
  const sq = getNationalTeamSquad(state, natObj);
  const lineMeta = [
    ['GK', '🧤 门将'],
    ['DEF', '🛡️ 后卫'],
    ['MID', '⚙️ 中场'],
    ['ATT', '⚔️ 前锋'],
  ];
  return `
    <div class="modal-card">
      <div class="modal-header navy">
        <span class="modal-title">${renderFlagSvg(natObj.name, 20)} ${esc(natObj.name)} · 真实 23 人大名单</span>
        <button class="icon-btn" data-action="close-modal" type="button" aria-label="关闭">✕</button>
      </div>
      <div class="modal-body">
        <div class="small muted">FIFA 第 <strong>${natObj.fifaRank}</strong> 位 · 23人均评 <strong>${sq.avgOvr.toFixed(1)}</strong> · 主力11人 <strong>${sq.starterAvgOvr.toFixed(1)}</strong> · 综合强度 <strong>${sq.derivedStrength}</strong> · 真实球员 <strong>${sq.realCount}/${sq.players.length}</strong>（已剔除退出国家队老将）</div>
        ${lineMeta.map(([key, title]) => {
          const list = sq.groups[key] || [];
          return `
            <div class="card compact">
              <div class="card-head"><span class="badge-navy">${title}</span><span class="pill pill-soft tabular">${list.length}人</span></div>
              <div class="stat-list">
                ${list.map((tm) => `
                  <div class="flex-between" style="padding:5px 7px;border-radius:6px;background:var(--bg-soft);font-size:12px">
                    <span><strong>${esc(tm.name)}${tm.name === 'C罗' ? '（阿伟罗）' : ''}</strong> <span class="pill pill-soft tabular" style="font-size:10px">${esc(tm.pos)} · ${tm.ovr}</span> ${tm.name === '梅西' || tm.name === 'C罗' ? '<span class="pill pill-gold" style="font-size:9.5px">👑 传奇偶像</span>' : ''} ${tm.real ? '<span class="pill pill-soft" style="font-size:9.5px">真实</span>' : tm.isRegen ? '<span class="pill pill-green" style="font-size:9.5px">新生代</span>' : ''}</span>
                    <span class="small muted">${tm.age}岁 · ${esc(tm.club)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

// ==================== 7. 弹窗模板集合 ====================
export function renderPreMatchModal(state, fixture, selectedTactic, selectedPress = 'humble', selectedMatchPos = null) {
  const isNat = Boolean(fixture.isNationalMatch);
  const isCallUp = Boolean(fixture.isCallUp);
  const myTeamName = isNat ? `${state.nat.name}国家队` : (fixture.tempClubName || state.club.name);
  const myTeamStr = isNat ? state.nat.strength : (fixture.tempClubStrength || state.club.strength);
  const senior = canFormRivalry(state, fixture);
  const rivalHeat = senior ? (state.rivals?.clubs?.[fixture.oppName]?.heat || 0) : 0;
  const isRival = senior && (rivalHeat >= 50 || fixture.type.includes('德比'));
  const rotationPlan = evaluatePreMatchRotation(state, fixture, selectedMatchPos);
  return `
    <div class="modal-card">
      <div class="modal-header orange">
        <span class="modal-title">${fixture.isKey ? '★ ' : ''}${isNat ? '🌍 ' : isCallUp ? '🌟 ' : isRival ? '🔥 ' : ''}${esc(fixture.type)} · 赛前部署</span>
        <button class="icon-btn" data-action="close-modal" type="button" aria-label="关闭">✕</button>
      </div>
      <div class="modal-body">
        ${(state.player.injuryDays || 0) > 0 ? `<div class="goal-banner" style="background:linear-gradient(90deg,#991b1b,#dc2626);font-size:12.5px">🏥 伤缺 ${state.player.injuryDays} 天 · 队医禁止登场！请让队友代踢跳过本场，或前往「度假回血 / 商业·瑞士康复」治疗。</div>` : ''}
        ${rotationPlan ? `<div class="goal-banner" style="background:linear-gradient(90deg,#1d4ed8,#0f766e);font-size:12.5px">${esc(rotationPlan.label)} · ${esc(rotationPlan.detail)}</div>` : ''}
        ${getSuspendMatchesLeft(state, fixture) > 0 ? `<div class="goal-banner" style="background:linear-gradient(90deg,#7f1d1d,#b91c1c);font-size:12.5px">🟥 红牌停赛中（${getSuspendBucketLabel(getFixtureSuspendBucket(fixture))}剩余 ${getSuspendMatchesLeft(state, fixture)} 场）· 禁止登场！请由队友代踢观战以消耗停赛场数。</div>` : ''}
        ${isCallUp ? `<div class="goal-banner" style="background:linear-gradient(90deg,#4c27a3,#a05a10);font-size:12px">🌟 临时抽调出战！${esc(fixture.callUpReason || '代表上级梯队驰援')} · 本场不计入原梯队积分榜，额外津贴 +${formatMoney(fixture.tempBonus || 0)}</div>` : ''}
        ${fixture.isOwnerDerby ? `<div class="goal-banner" style="background:linear-gradient(90deg,#5b21b6,#d97706);font-size:12.5px">👑 欧冠老板德比！你即将在欧战赛场亲手对决自己创立的俱乐部【${esc(fixture.oppName)}】！</div>` : ''}
        ${fixture.leg === 1 ? `<div class="goal-banner" style="background:linear-gradient(90deg,#1e3a5f,#2563eb);font-size:12px">🔁 欧战两回合 · 首回合（${fixture.isHome ? '主场作战' : '客场挑战'}） · 取消客场进球规则</div>` : ''}
        ${fixture.leg === 2 ? `<div class="goal-banner" style="background:linear-gradient(90deg,#1e3a5f,#d97706);font-size:12px">🔁 欧战两回合 · 次回合决战！首回合比分 ${fixture.firstLegMy || 0}-${fixture.firstLegOpp || 0}（总比分打平将进入加时/点球大战！）</div>` : ''}
        ${isRival ? `<div class="goal-banner" style="background:linear-gradient(90deg,#a9281a,#d95a11);font-size:12.5px">🔥 宿命死敌战！仇恨值 ${rivalHeat}/100 · 赢球打脸双倍名气粉丝！</div>` : ''}
        <div class="scoreboard photo-scoreboard" style="background-image:linear-gradient(135deg, rgba(16,32,48,0.80), rgba(18,22,20,0.84)), url('assets/match-tunnel.jpg')">
          <div class="sb-side">
            ${isNat ? renderFlagSvg(state.nat.name, 34) : renderClubCrestSvg(myTeamName, 38)}
            <div class="score-team-name">${esc(myTeamName)}</div>
            <div class="score-team-sub">实力 ${myTeamStr}</div>
          </div>
          <div class="score-mid">
            <div class="score-digits" style="font-size:20px">VS</div>
            <div class="score-clock">${fixture.date}</div>
            <div class="small" style="color:rgba(255,255,255,0.8);font-size:10px">🏟️ ${esc(getClubStadiumInfo(fixture.isHome ? myTeamName : fixture.oppName).name)}</div>
          </div>
          <div class="sb-side">
            ${isNat ? renderFlagSvg(fixture.oppName, 34) : renderClubCrestSvg(fixture.oppName, 38)}
            <div class="score-team-name">${esc(fixture.oppName)}</div>
            <div class="score-team-sub">实力 ${fixture.oppStrength}</div>
          </div>
        </div>
        <div class="small muted">
          你的身份：<strong>${(() => {
            if ((state.player.injuryDays || 0) > 0) return `🏥 伤病休战（剩余 ${state.player.injuryDays} 天，禁止登场 · 仅可观战）`;
            if (getSuspendMatchesLeft(state, fixture) > 0) return `🟥 红牌停赛禁赛（${getSuspendBucketLabel(getFixtureSuspendBucket(fixture))}剩余 ${getSuspendMatchesLeft(state, fixture)} 场 · 仅可观战）`;
            const curPlayPos = selectedMatchPos || state.club.assignedPos || state.player.position;
            const isGkPos = curPlayPos === 'GK';
            if (isCallUp) {
              if (state.godMode || fixture.callUpRole === 'starter') return '临时抽调 · 临危首发（预计5次关键突发事件）';
              return isGkPos
                ? '临时抽调 · 替补二门（常规不换门将，遇一门伤退/直红紧急登场）'
                : '临时抽调 · 替补奇兵（先坐替补席，约58\'替补登场！）';
            }
            if (state.godMode && state.club.roleStatus !== 'starter') return '⚡ 炸鱼特权强制首发（原为替补）';
            if (rotationPlan) {
              return isGkPos
                ? `${rotationPlan.label}（替补二门轮休 · 遇突发情况才上）`
                : `${rotationPlan.label}（本场替补待命 · 约60'视局势替补登场）`;
            }
            if (state.club.roleStatus === 'starter') return '首发主力（预计5次关键突发事件）';
            if (state.club.roleStatus === 'sub') {
              return isGkPos
                ? '替补二门（常规不换门将，遇一门伤退/直红紧急登场）'
                : '替补奇兵（先坐替补席，约60\'替补登场！）';
            }
            return isGkPos
              ? '三门候补（仅一门突发伤退/直红时临危替补登场）'
              : '梯队候补（约68\'替补登场）';
          })()}</strong> · 当前体能 <strong class="tabular">${state.player.stamina}</strong>
        </div>
        ${senior ? `
        <div class="badge-navy" style="font-size:11.5px;align-self:flex-start">🎤 赛前发布会发言（可触发${isNat ? '国家宿敌对抗' : '仇敌'}）</div>
        <div class="choice-list">
          ${PRESS_QUOTES.map((q) => `
            <button type="button" class="choice-btn" style="${selectedPress === q.id ? 'border-color:var(--red);background:var(--red-soft)' : ''}" data-action="pick-press" data-press="${q.id}">
              <div class="choice-top"><span>${selectedPress === q.id ? '● ' : '○ '}${q.label}</span></div>
              <div class="choice-sub">${q.sub}</div>
            </button>
          `).join('')}
        </div>` : `<div class="small muted" style="background:var(--bg-soft);padding:6px 10px;border-radius:6px;border:1.5px dashed rgba(23,26,28,.2)">${(fixture.isYouthNatMatch || (!isNat && !isSeniorSquad(state))) ? `青年赛阶段（${esc(fixture.isYouthNatMatch ? '国青/国奥梯队' : state.club.squadLevel)}）不开启恩怨狠话，升入成年队后解锁！` : '本场对手实力悬殊且非历史宿敌，暂不开启赛前恩怨对抗。'}</div>`}
        ${(state.player.secondaryPositions || []).length ? (() => {
          const posOpts = [state.player.position, ...state.player.secondaryPositions].filter((c, i, a) => POSITIONS[c] && a.indexOf(c) === i);
          const curPlayPos = selectedMatchPos || state.club.assignedPos || state.player.position;
          return `
            <div class="badge-navy" style="font-size:11.5px;align-self:flex-start">📍 本场出战位置（按所选位置触发专属剧情与评分）</div>
            <div class="btn-row" style="flex-wrap:wrap;gap:6px">
              ${posOpts.map((code) => {
                const active = curPlayPos === code;
                const posOvr = calcOvrAtPosition(state.player, code);
                const roleTag = code === state.player.position ? '主' : '副';
                return `<button type="button" class="btn btn-sm ${active ? 'btn-orange' : ''}" data-action="pick-match-pos" data-pos="${code}">${code === 'GK' ? '🧤' : '⚽'} ${esc(POSITIONS[code]?.short || code)}（${roleTag}·评${posOvr}）</button>`;
              }).join('')}
            </div>
          `;
        })() : ''}
        <div class="badge-navy" style="font-size:11.5px;align-self:flex-start">🧠 本场战术选择</div>
        <div class="choice-list">
          ${TACTICS.map((t) => `
            <button type="button" class="choice-btn" style="${selectedTactic === t.id ? 'border-color:var(--accent);background:var(--accent-soft)' : ''}" data-action="pick-tactic" data-tactic="${t.id}">
              <div class="choice-top"><span>${selectedTactic === t.id ? '● ' : '○ '}${t.name}</span></div>
              <div class="choice-sub">${t.desc}</div>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="modal-footer">
        ${(state.player.injuryDays || 0) > 0
          ? `<button class="btn-orange" style="flex:1" data-action="quick-sim-match" data-id="${fixture.id}" type="button">⏩ 伤缺观战（队友代踢）</button>
             <button class="btn btn-ghost" data-action="start-live-match" data-id="${fixture.id}" type="button" disabled>🚫 伤缺${state.player.injuryDays}天·禁赛</button>`
          : getSuspendMatchesLeft(state, fixture) > 0
            ? `<button class="btn-orange" style="flex:1" data-action="quick-sim-match" data-id="${fixture.id}" type="button">⏩ 停赛观战（队友代踢）</button>
               <button class="btn btn-ghost" data-action="start-live-match" data-id="${fixture.id}" type="button" disabled>🚫 停赛${getSuspendMatchesLeft(state, fixture)}场·禁赛</button>`
            : `${!fixture.isKey ? `<button class="btn" data-action="quick-sim-match" data-id="${fixture.id}" type="button">⏩ 快速模拟</button>` : ''}
               <button class="btn-orange" style="flex:1" data-action="start-live-match" data-id="${fixture.id}" type="button">⚽ 开球！进入赛场</button>`
        }
      </div>
    </div>
  `;
}

export function renderLiveMatchModal(state, session) {
  const ev = session.activeEvent;
  const f = session.fixture;
  const isNat = Boolean(f.isNationalMatch);
  const myClubLabel = f.tempClubName || state.club.name;
  const myShortName = isNat ? state.nat.name : (f.tempClubShort || state.club.shortName);
  return `
    <div class="modal-card">
      <div class="modal-header ${session.finished ? 'dark' : 'orange'}">
        <span class="modal-title">${esc(f.type)}${session.playingPos && session.playingPos !== state.player.position ? ` · 客串${esc(POSITIONS[session.playingPos]?.short || session.playingPos)}` : ''} · ${session.finished ? '终场哨响' : '实时激战'}</span>
        <span class="pill pill-gold tabular">${session.minute}'</span>
      </div>
      <div class="modal-body">
        <div class="scoreboard photo-scoreboard" style="background-image:linear-gradient(135deg, rgba(16,32,48,0.82), rgba(18,22,20,0.86)), url('assets/match-tunnel.jpg')">
          <div class="sb-side">
            ${isNat ? renderFlagSvg(state.nat.name, 32) : renderClubCrestSvg(myClubLabel, 36)}
            <div class="score-team-name">${esc(myShortName)}</div>
            <div class="score-team-sub">${f.isHome ? '主场' : '客场'}</div>
          </div>
          <div class="score-mid">
            <div class="score-digits tabular">${session.myGoals} - ${session.oppGoals}</div>
            <div class="score-clock tabular">${session.finished ? (session.shootoutDone ? 'PEN' : session.extraTimeDone ? 'AET' : 'FT') : session.inExtraTime ? `加时 ${session.minute}'` : `${session.minute}'`}${f.leg === 2 ? ` · 总 ${(f.firstLegMy || 0) + session.myGoals}-${(f.firstLegOpp || 0) + session.oppGoals}` : f.leg === 1 ? ' · 首回合' : ''}</div>
          </div>
          <div class="sb-side">
            ${isNat ? renderFlagSvg(f.oppName, 32) : renderClubCrestSvg(f.oppName, 36)}
            <div class="score-team-name">${esc(f.oppShort)}</div>
            <div class="score-team-sub">实力 ${f.oppStrength}</div>
          </div>
        </div>

        <div class="momentum-wrap">
          <div class="flex-between small muted"><span>我方攻势 ${Math.round(session.momentum)}%</span><span>对手威胁</span></div>
          <div class="momentum-bar"><div class="momentum-home" style="width:${session.momentum}%"></div></div>
        </div>

        <div class="match-metrics tabular">
          <div class="mini-metric"><div class="mini-metric-label">实时评分</div><div class="mini-metric-val" style="color:var(--accent)">${session.rating.toFixed(1)}</div></div>
          <div class="mini-metric"><div class="mini-metric-label">个人数据</div><div class="mini-metric-val">${session.pGoals}球 ${session.pAssists}助</div></div>
          <div class="mini-metric"><div class="mini-metric-label">体能</div><div class="mini-metric-val">${session.stamina}</div></div>
        </div>

        ${(() => {
          const curPosCode = session.playingPos || state.player.position || 'ST';
          const curPosName = POSITIONS[curPosCode]?.name || curPosCode;
          const shifts = Array.isArray(session.shiftHistory) ? session.shiftHistory : [];
          const lastShift = shifts.length ? shifts[shifts.length - 1] : null;
          const canManualShift = !session.finished && !session.shootout && !session.pendingVar && !session.pendingCelebration && !session.usedManualShift && session.red === 0;
          return `
            <div class="flex-between small" style="gap:6px;margin-bottom:6px;flex-wrap:wrap;align-items:center">
              <span class="pill ${shifts.length ? 'pill-gold' : 'pill-soft'}" style="font-size:10.5px">
                📍 ${lastShift ? `变阵：${esc(POSITIONS[lastShift.from]?.short || lastShift.from)} → ${esc(curPosName)}（${lastShift.minute}'）` : `位置：${esc(curPosName)}`}
              </span>
              ${canManualShift ? `<button type="button" class="pill pill-soft" data-action="${session.showShiftPicker ? 'close-mid-shift' : 'open-mid-shift'}" style="cursor:pointer;font-size:10.5px;font-weight:900">${session.showShiftPicker ? '✕ 收起换位' : '🔄 申请换位'}</button>` : session.usedManualShift && !session.finished ? `<span class="small muted">本场已申请换位</span>` : ''}
            </div>
          `;
        })()}

        ${session.showShiftPicker && !session.finished && !session.shootout ? (() => {
          const ctx = getTacticalShiftContext(session);
          const opts = getTacticalShiftOptions(state, session, { forAuto: false, allowEmergencyGk: false });
          return `
            <div class="match-event-box" style="border-color:var(--green)">
              <div class="match-event-tag">🔄 临场申请换位 · ${esc(ctx.label)}（${session.myGoals}-${session.oppGoals}）</div>
              <h3 class="match-event-title">向主帅主动提出战术换位挑战（每场限 1 次）</h3>
              ${opts.length ? `
                <div class="choice-list mt-6">
                  ${opts.map((o) => `
                    <button type="button" class="choice-btn" data-action="request-mid-shift" data-pos="${o.to}">
                      <div class="choice-top"><span>${esc(o.label)}</span><span class="pill ${o.isTrained ? 'pill-green' : 'pill-soft'} tabular">${o.chance}%</span></div>
                      <div class="choice-sub">${esc(o.reason)}</div>
                    </button>
                  `).join('')}
                </div>
              ` : `<div class="small muted mt-6">门将原则上不临场转外场（可先在球员页新增外场副位置，或终场前落后时触发弃门冲锋）。</div>`}
              <button type="button" class="btn btn-sm btn-full mt-6" data-action="close-mid-shift">返回当前比赛事件</button>
            </div>
          `;
        })() : ''}

        ${session.lastBanner ? `<div class="goal-banner">${esc(session.lastBanner.text)}</div>` : ''}
        ${session.inExtraTime && !session.finished ? `<div class="pill pill-gold" style="align-self:flex-start;margin-bottom:4px">⏱️ 加时赛 91'–120' · 取消客场进球，仍打平进入点球大战！</div>` : ''}
        ${session.pGoals >= 2 ? `<div class="pill pill-gold" style="align-self:flex-start;margin-bottom:4px">${session.pGoals >= 3 ? '👑 戴帽封神之夜（本场行动 +12%！）' : '🔥 梅开二度滚烫（本场行动 +9%！）'}</div>` : session.pGoals === 1 ? `<div class="pill pill-green" style="align-self:flex-start;margin-bottom:4px">🔥 手感滚烫（本场已进1球 · 行动 +5%）</div>` : ''}
        ${session.formBanner ? `<div class="pill ${session.formState === 'cold' ? 'pill-red' : 'pill-gold'}" style="align-self:flex-start;margin-bottom:4px">${esc(session.formBanner)}</div>` : ''}
        ${session.noMercyMode ? `<div class="pill pill-red" style="align-self:flex-start;margin-bottom:4px">🚜 战车不松油门 · 惨案进行中</div>` : session.allOutRival ? `<div class="pill pill-red" style="align-self:flex-start;margin-bottom:4px">🩸 死干模式 · 见仇敌别想战术</div>` : ''}

        ${session.pendingVar ? `
          <div class="match-event-box" style="background:rgba(15,23,42,0.06);border-color:#2563eb">
            <div class="match-event-tag" style="background:#1d4ed8;color:#fff">📺 VAR 划线回放 · ${session.pendingVar.minute}'</div>
            <h3 class="match-event-title">${esc(session.pendingVar.title)}</h3>
            <p class="match-event-desc">${esc(session.pendingVar.desc)}</p>
            ${session.pendingVar.phase === 'review' ? `
              <button type="button" class="btn-orange btn-full mt-6" data-action="var-reveal">📺 揭晓 VAR 最终裁决！</button>
            ` : `
              <div class="choice-list mt-6">
                <button type="button" class="choice-btn" data-action="var-react" data-kind="yell"><div class="choice-top"><span>🤬 怒喷主裁质疑盲哨！</span><span class="pill pill-red">吃黄风险</span></div><div class="choice-sub">粉丝暴涨 +3.8万 · 全网声援，可能吃黄/染红</div></button>
                <button type="button" class="choice-btn" data-action="var-react" data-kind="clap"><div class="choice-top"><span>😏 竖大拇指笑着阴阳鼓掌</span><span class="pill pill-gold">拉满气势</span></div><div class="choice-sub">粉丝 +2.6万 · 攻势 +14%</div></button>
                <button type="button" class="choice-btn" data-action="var-react" data-kind="calm"><div class="choice-top"><span>🧊 深呼吸冷血示意继续踢</span><span class="pill pill-green">自律加分</span></div><div class="choice-sub">自律 +4 · 评分 +0.25 · 攻势 +10%</div></button>
              </div>
            `}
          </div>
        ` : session.shootout && !session.shootout.finished ? (() => {
          const so = session.shootout;
          const renderDots = (hist, maxR) => {
            const cells = [];
            const total = Math.max(maxR, hist.length);
            for (let i = 0; i < total; i++) {
              if (i < hist.length) cells.push(`<span class="so-dot ${hist[i] ? 'in' : 'miss'}">${hist[i] ? '●' : '✕'}</span>`);
              else cells.push('<span class="so-dot">○</span>');
            }
            return cells.join('');
          };
          const gkZoneLabels = {
            tl: '扑左上', tm: '守中上', tr: '扑右上',
            ml: '扑左路', mm: '守中路', mr: '扑右路',
            bl: '扑左下', bm: '守中下', br: '扑右下',
          };
          return `
            <div class="match-event-box goal-glow">
              <div class="match-event-tag">${so.isGkMode ? '🧤 门神扑点大战' : '🥅 生死点球大战'} · 第 ${so.round} 轮（${so.round > so.maxRounds ? '突然死亡' : `共${so.maxRounds}轮`}）</div>
              <h3 class="match-event-title tabular">点球比分：我方 ${so.myScore} - ${so.oppScore} 对手</h3>
              <div class="so-board">
                <div class="so-row"><strong>我方</strong><div class="so-dots">${renderDots(so.myHistory, so.maxRounds)}</div></div>
                <div class="so-row"><strong>对手</strong><div class="so-dots">${renderDots(so.oppHistory, so.maxRounds)}</div></div>
              </div>
              <div class="small mt-6 mb-6" style="font-weight:900;color:var(--green)">${so.isGkMode ? '🧤 门将扑点：点击九宫格预判对手射门方向！' : '🎯 亲自主罚：点选九宫格射门死角！'}</div>
              <div class="goal-grid-box">
                <div class="goal-grid">
                  ${(so.zones || []).map((z) => `
                    <button type="button" class="goal-zone-btn" data-action="so-shot" data-zone="${z.id}">
                      <span class="gz-icon">${z.icon}</span>
                      <span>${esc(so.isGkMode ? (gkZoneLabels[z.id] || z.label) : z.label)}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
            </div>
          `;
        })() : session.pendingCelebration ? `
          <div class="match-event-box goal-glow">
            <div class="match-event-tag">🎉 标志性庆祝时刻</div>
            <h3 class="match-event-title">${esc(session.pendingCelebration.title)}</h3>
            <div class="choice-list mt-6">
              ${session.pendingCelebration.choices.map((c) => `
                <button type="button" class="choice-btn skill-choice" data-action="match-celebrate" data-cel="${c.id}">
                  <div class="choice-top"><span>${esc(c.label)}</span></div>
                  <div class="choice-sub">${esc(c.sub)}</div>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ev ? `
          <div class="match-event-box">
            <div class="match-event-tag">${esc(ev.tag)} · ${ev.minute}'</div>
            <h3 class="match-event-title">${esc(ev.title)}</h3>
            <p class="match-event-desc">${esc(ev.desc)}</p>
            ${ev.goalGrid ? `
              <div class="mb-6">
                <div class="small mb-6" style="font-weight:900;color:var(--green)">🎯 球门九宫格选角（点选射门点，猜错门将扑向即进！）：</div>
                <div class="goal-grid-box">
                  <div class="goal-grid">
                    ${ev.goalGrid.map((z) => `
                      <button type="button" class="goal-zone-btn" data-action="goal-grid-shot" data-zone="${z.id}">
                        <span class="gz-icon">${z.icon}</span>
                        <span>${esc(z.label)}</span>
                        <span class="gz-pct tabular">${z.chance}%</span>
                      </button>
                    `).join('')}
                  </div>
                </div>
              </div>
            ` : ''}
            <div class="choice-list">
              ${ev.choices.map((c) => `
                <button type="button" class="choice-btn ${c.isSkill ? 'skill-choice' : ''}" data-action="match-choice" data-choice="${c.id}">
                  <div class="choice-top">
                    <span>${esc(c.label)}</span>
                    <span class="pill ${c.isSkill ? 'pill-diamond' : 'pill-soft'} tabular">${c.chance}%</span>
                  </div>
                  <div class="choice-sub">${esc(c.sub)}</div>
                </button>
              `).join('')}
            </div>
          </div>
        ` : session.finished && session.finalSummary ? `
          <div class="card dashed compact">
            <div class="badge-navy mb-6">赛后头条</div>
            <div style="font-weight:900;font-size:13.5px;line-height:1.45">${esc(session.finalSummary.headline)}</div>
            <div class="gacha-bonus-list mt-8" style="justify-content:flex-start">
              <span class="pill pill-green tabular">XP +${session.finalSummary.perfXp}</span>
              <span class="pill pill-gold tabular">奖金 +${formatMoney(session.finalSummary.bonusCash)}</span>
              <span class="pill pill-soft tabular">粉丝 +${session.finalSummary.followerDelta.toLocaleString('zh-CN')}</span>
              ${session.finalResult.isMvp ? `<span class="pill pill-diamond">全场MVP ★</span>` : ''}
            </div>
            ${session.finalSummary.callUpSummary ? (() => {
              const cs = session.finalSummary.callUpSummary;
              return `
                <div class="gacha-bonus-list mt-8" style="justify-content:flex-start">
                  <span class="pill ${cs.trustDelta >= 0 ? 'pill-green' : 'pill-red'} tabular">${esc(cs.targetLevel)}主帅信任 ${cs.trustDelta >= 0 ? `+${cs.trustDelta}` : cs.trustDelta}（${cs.trustNow}/55）</span>
                  ${cs.promoted
                    ? `<span class="pill pill-diamond">🚀 正式跳级转正【${esc(cs.clubName)}】！</span>`
                    : cs.spellRemaining > 0
                      ? `<span class="pill pill-gold">🔁 继续留队驰援（余 ${cs.spellRemaining} 场）</span>`
                      : `<span class="pill pill-soft">🔙 完成任务，暂回原梯队</span>`}
                </div>
              `;
            })() : ''}
            ${session.fanComments?.length ? `
              <div class="fan-buzz-box mt-8">
                <div class="small"><strong>💬 懂球帝热评区</strong></div>
                ${session.fanComments.map((c) => `<div class="fan-buzz-item"><strong>@${esc(c.user)}：</strong>${esc(c.text)}</div>`).join('')}
              </div>
            ` : ''}
          </div>
        ` : `
          <div class="muted" style="text-align:center;padding:8px 0">比赛进行中，点击下方推进到下一个关键瞬间…</div>
        `}

        <div class="match-log">
          ${session.log.map((l) => `
            <div class="match-log-item ${l.type}">
              <span class="match-log-min tabular">${l.min}'</span>
              <span>${esc(l.text)}</span>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="modal-footer">
        ${session.finished
          ? `<button class="btn-orange btn-full" data-action="finish-live-match" type="button">返回生涯 ▶</button>`
          : session.pendingVar
            ? `<span class="small muted" style="width:100%;text-align:center">等待 VAR 判定与你的现场反应…</span>`
          : session.shootout && !session.shootout.finished
            ? `<span class="small muted" style="width:100%;text-align:center">${session.shootout.isGkMode ? '🧤 请在九宫格预判本轮飞身扑救方向！' : '请在九宫格选择本轮点球射门角度！'}</span>`
          : session.pendingCelebration
            ? `<span class="small muted" style="width:100%;text-align:center">先选一个封神庆祝动作！</span>`
            : ev
              ? `<span class="small muted" style="width:100%;text-align:center">请先在上方选择你的应对方式</span>`
              : `<button class="btn-orange btn-full" data-action="step-live-match" type="button">⏩ 推进至下一关键时刻</button>`
        }
      </div>
    </div>
  `;
}

export function renderCareerEventModal(ev, outcome = null) {
  return `
    <div class="modal-card">
      <div class="modal-header purple">
        <span class="modal-title">${esc(ev.tag)}</span>
        <span class="pill pill-gold">生涯事件</span>
      </div>
      <div class="modal-body">
        <h3 style="margin:0;font-size:17px;font-weight:900">${esc(ev.title)}</h3>
        ${outcome ? `
          <p class="muted" style="font-size:13px;color:var(--ink);line-height:1.6">${esc(outcome.resultText)}</p>
          <div class="gacha-bonus-list" style="justify-content:flex-start">
            ${outcome.msgs.map((m) => `<span class="pill pill-green">${esc(m)}</span>`).join('')}
          </div>
        ` : `
          <p class="muted" style="font-size:13px;color:var(--ink);line-height:1.55">${esc(ev.desc)}</p>
          <div class="choice-list">
            ${ev.choices.map((c, idx) => `
              <button type="button" class="choice-btn" data-action="event-choice" data-idx="${idx}">
                <div class="choice-top"><span>${esc(c.text)}</span></div>
                <div class="choice-sub">${esc(c.sub)}</div>
              </button>
            `).join('')}
          </div>
        `}
      </div>
      ${outcome ? `
        <div class="modal-footer">
          <button class="btn-orange btn-full" data-action="close-modal" type="button">继续生涯 ▶</button>
        </div>
      ` : ''}
    </div>
  `;
}

export function renderSeasonSummaryModal(summary) {
  return `
    <div class="modal-card">
      <div class="modal-header orange">
        <span class="modal-title">📅 ${summary.year}/${summary.year + 1} 赛季结算</span>
      </div>
      <div class="modal-body">
        <div class="poster-grid" style="margin-top:0">
          <div class="poster-stat"><div class="poster-stat-val tabular">第${summary.rank}</div><div class="poster-stat-lbl">联赛排名</div></div>
          <div class="poster-stat"><div class="poster-stat-val tabular">${summary.goals}球/${summary.assists}助</div><div class="poster-stat-lbl">${summary.apps}场数据</div></div>
          <div class="poster-stat"><div class="poster-stat-val tabular">${Number(summary.avgRating ?? 6.5).toFixed(1)}</div><div class="poster-stat-lbl">场均评分</div></div>
        </div>
        ${summary.awardsCeremony ? `
          <div class="card dashed compact" style="background:linear-gradient(135deg,#fff7db,#efeafd)">
            <div class="flex-between mb-6">
              <strong style="font-size:12.5px">🏆 金球奖 / 世界足球先生评选</strong>
              <span class="pill ${summary.awardsCeremony.bdorRank <= 3 ? 'pill-diamond' : 'pill-soft'} tabular">你的排名 #${summary.awardsCeremony.bdorRank}</span>
            </div>
            ${summary.awardsCeremony.top3.map((x, idx) => `
              <div class="kv-row" style="font-size:11.5px;padding:4px 0">
                <span>${['🥇', '🥈', '🥉'][idx]} ${x.isMe ? `<strong>${esc(x.name)}（你）</strong>` : esc(x.name)} · ${esc(x.club)}</span>
                <span class="tabular" style="font-weight:800">${x.score} 分</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
        ${summary.awards.length ? `
          <div class="gacha-bonus-list">
            ${summary.awards.map((a) => `<span class="pill pill-diamond">🏆 ${esc(a)}</span>`).join('')}
          </div>
        ` : ''}
        <div class="kv-row"><span class="kv-label">代言与资产收益</span><span class="kv-val gold tabular">+${formatMoney(summary.passiveIncome)}</span></div>
        <div class="kv-row"><span class="kv-label">投资理财变动</span><span class="kv-val tabular ${summary.invProfit >= 0 ? 'green' : 'red'}">${summary.invProfit >= 0 ? '+' : '-'}${formatMoney(Math.abs(summary.invProfit))}</span></div>
        ${summary.ladderMsg ? `<div class="card dashed compact" style="background:var(--navy-soft);font-size:12px;font-weight:700">${esc(summary.ladderMsg)}</div>` : ''}
        ${summary.promoRelMsg ? `<div class="card dashed compact" style="background:${/降级/.test(summary.promoRelMsg) && /惨遭/.test(summary.promoRelMsg) ? 'rgba(220,38,38,0.12)' : 'rgba(22,163,74,0.12)'};font-size:12px;font-weight:700">${esc(summary.promoRelMsg)}</div>` : ''}
        ${(summary.returnedLoans || []).length ? `<div class="card dashed compact" style="background:rgba(245,185,66,0.14);font-size:12px;font-weight:700">📥 外租练级归队（${summary.returnedLoans.length} 人）：${summary.returnedLoans.map((x) => `${esc(x.name)} ${x.oldOvr}→${x.newOvr}`).join('、')}</div>` : ''}
        <p class="small muted">新赛季开启！你已年满 <strong>${summary.newAge} 岁</strong>。${esc(summary.agingMsg)}</p>
      </div>
      <div class="modal-footer" style="gap:6px;flex-wrap:wrap">
        <button class="btn" data-action="export-toty-card" type="button">📸 导出TOTY卡</button>
        ${summary.forceRetire
          ? `<button class="btn-danger" style="flex:1" data-action="confirm-retire" type="button">年满40岁 · 进入退役荣誉殿堂</button>`
          : `<button class="btn-orange" style="flex:1" data-action="close-season-to-skills" type="button">进入年度技能突破 / 新赛季 ▶</button>`
        }
      </div>
    </div>
  `;
}

export function renderSkillDraftModal(draft) {
  return `
    <div class="modal-card">
      <div class="modal-header purple">
        <span class="modal-title">✨ 年度技能突破（3 选 1）</span>
        <span class="pill pill-gold">免费领悟/升阶</span>
      </div>
      <div class="modal-body">
        <p class="muted" style="margin:0;color:var(--ink)">
          又磨炼了一整年！本季你已额外获赠 <strong>技能点 +1</strong>。请从下方挑选一项<strong>免费获得新技能或直接升阶</strong>（青铜→白银→黄金→钻石）：
        </p>
        <div class="choice-list">
          ${draft.options.map((o) => `
            <button type="button" class="choice-btn ${o.kind === 'upgrade' ? 'skill-choice' : ''}" data-action="pick-season-skill" data-id="${o.id}" data-lv="${o.targetLv}">
              <div class="choice-top">
                <span>${esc(o.icon)} ${esc(o.name)}</span>
                <span class="pill ${o.tierCls}">${o.kind === 'new' ? '新领悟' : `Lv.${o.fromLv}→Lv.${o.targetLv}`} · ${esc(o.tierLabel)}</span>
              </div>
              <div class="choice-sub">${esc(o.desc)}</div>
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderRetirementModal(summary, state = null) {
  return `
    <div class="modal-card">
      <div class="modal-header dark">
        <span class="modal-title">👑 生涯终章 · 荣耀挂靴</span>
      </div>
      <div class="modal-body">
        <div class="poster-card">
          <div class="small muted">${summary.familyName ? `<strong>${esc(summary.familyName)}</strong> · ` : ''}<strong>${esc(summary.academyName)}</strong> 出身 · ${esc(summary.retireAge)} 岁退役</div>
          <div style="font-size:20px;font-weight:900;margin-top:4px">${esc(summary.name)}（${esc(summary.position)}）</div>
          <div class="poster-rank tabular">${summary.tier}</div>
          <div style="font-weight:900;font-size:15px;color:var(--navy)">${esc(summary.title)}</div>
          <div class="small muted tabular">传奇指数 ${summary.score}</div>
          ${summary.docRevenue > 0 ? `<div class="mt-6"><span class="pill pill-gold tabular">🎬 《最后一舞》纪录片分成 +${formatMoney(summary.docRevenue)}</span></div>` : ''}
          <div class="poster-grid tabular">
            <div class="poster-stat"><div class="poster-stat-val">${summary.apps}</div><div class="poster-stat-lbl">总出场</div></div>
            <div class="poster-stat"><div class="poster-stat-val">${summary.goals}</div><div class="poster-stat-lbl">总进球</div></div>
            <div class="poster-stat"><div class="poster-stat-val">${summary.assists}</div><div class="poster-stat-lbl">总助攻</div></div>
            <div class="poster-stat"><div class="poster-stat-val">${summary.honorsCount}</div><div class="poster-stat-lbl">荣誉奖杯</div></div>
            <div class="poster-stat"><div class="poster-stat-val">${summary.natCaps}</div><div class="poster-stat-lbl">国家队场次</div></div>
            <div class="poster-stat"><div class="poster-stat-val">${formatMoney(summary.cash)}</div><div class="poster-stat-lbl">退役身家</div></div>
          </div>
        </div>

        <div class="coach-teaser">
          <div class="coach-teaser-head">
            <span>🎓 执教资格档案已保存</span>
            <span class="pill pill-green">已就绪 · 可立即执教</span>
          </div>
          <p class="small muted" style="margin:0;color:var(--ink)">
            当前执照：<strong>${esc(summary.licenseName)}</strong> · 执教声望 <strong>${summary.coachingRep}</strong> · 偏好阵型 <strong>${esc(summary.preferredFormation)}</strong>。<br/>
            点击下方 <strong>「🎓 继承档案当主帅」</strong>，直接带着这份执照挑选俱乐部或国家队开启教练生涯！
          </p>
        </div>
      </div>
      <div class="modal-footer" style="flex-wrap:wrap;gap:6px">
        <button class="btn" data-action="copy-retire-report" type="button">📋 复制战报</button>
        <button class="btn-navy" data-action="fm-start-from-retire" type="button">🎓 继承档案当主帅</button>
        ${((state?.children || []).filter((c) => c.recognized && (c.age ?? 0) >= 15).slice(0, 1)).map((ch) => `
          <button class="btn-orange" data-action="prompt-legacy-heir" data-id="${esc(ch.id)}" type="button">👑 由【${esc(ch.name)}】继承开二代</button>
        `).join('')}
        <button class="btn-orange" style="flex:1" data-action="restart-career" type="button">↺ 新生涯</button>
      </div>
    </div>
  `;
}

export function renderCallUpModal(state, call) {
  const cus = ensureCallUpState(state);
  const trustNow = cus.upperTrust[call.targetLevel] || 0;
  const skipLabel = (call.tiersSkipped || 1) >= 2 ? `跨 ${call.tiersSkipped} 级破格抽调！` : '上级临时抽调';
  const isGkPos = state.player.position === 'GK';
  const roleLabel = call.roleType === 'starter'
    ? (isGkPos ? '临危首发（守门）' : '临危首发')
    : (isGkPos ? '替补二门（一门伤退/直红救急）' : '替补奇兵（约58\'登场）');
  const bonus = call.tempWageBonus || call.fixture?.tempBonus || 0;
  return `
    <div class="modal-card">
      <div class="modal-header purple">
        <span class="modal-title">🌟 ${skipLabel} · ${esc(call.clubName)}</span>
        <span class="pill pill-gold">${call.fixture.date}</span>
      </div>
      <div class="modal-body">
        <h3 style="margin:0;font-size:16.5px;font-weight:900">【${esc(call.clubName)}】紧急抽调你进大名单！</h3>
        <p class="muted" style="font-size:13px;color:var(--ink);line-height:1.55">
          缘由：<strong>${esc(call.reason || '上级梯队临时救急')}</strong><br/>
          对阵：<strong>${call.fixture.isHome ? '主场' : '客场'} vs ${esc(call.fixture.oppName)}</strong>（实力 ${call.fixture.oppStrength}）<br/>
          角色：<strong>${roleLabel}</strong> · 期限：<strong>${(call.spellMatches || 1) > 1 ? `连续 ${call.spellMatches} 场临时驰援` : '单场救急'}</strong>${bonus ? ` · 津贴 <strong>+${formatMoney(bonus)}</strong>` : ''}
        </p>
        <div class="card compact" style="margin:0">
          <div class="flex-between small" style="margin-bottom:4px">
            <span><strong>${esc(call.targetLevel)}</strong> 主帅信任进度</span>
            <span class="tabular"><strong>${trustNow}</strong>/55（达标且≥7.0分可提前转正）</span>
          </div>
          <div class="progress-track"><div class="progress-fill ${trustNow >= 40 ? 'green' : 'blue'}" style="width:${Math.min(100, Math.round((trustNow / 55) * 100))}%"></div></div>
          <div class="small muted mt-6">临时抽调期间仍保留原梯队注册身份，比赛结果不影响原梯队联赛积分榜；表现炸裂（8.4+分 / 梅开二度 / 信任达标）可直接提前转正！</div>
        </div>
        <div class="choice-list">
          <button type="button" class="choice-btn skill-choice" data-action="accept-callup-match">
            <div class="choice-top"><span>✅ 接受抽调 · 前往【${esc(call.clubName)}】报到！</span></div>
            <div class="choice-sub">推进至报到日踢本场抽调赛（高曝光名气粉丝加成${bonus ? ` · 津贴+${formatMoney(bonus)}` : ''}）</div>
          </button>
          <button type="button" class="choice-btn" data-action="decline-callup-match">
            <div class="choice-top"><span>❌ 暂时婉拒 · 留在原队休整</span></div>
            <div class="choice-sub">体能 +15，但该队主帅信任 -6（16天内暂不再抽调）</div>
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderNatCallModal(state, fixture) {
  const isYouthNat = Boolean(fixture.isYouthNatMatch);
  const isOly = Boolean(fixture.isOlympic);
  const isOver = Boolean(fixture.isOverageCallUp);
  return `
    <div class="modal-card">
      <div class="modal-header purple">
        <span class="modal-title">${renderFlagSvg(state.nat.name, 20)} ${isOly ? '国奥队奥运征召函' : isYouthNat ? '青年国字号征召函' : '国家队征召函'} · ${esc(state.nat.name)}</span>
        <span class="pill pill-gold">${fixture.date}</span>
      </div>
      <div class="modal-body">
        <h3 style="margin:0;font-size:16.5px;font-weight:900">${isOly ? (isOver ? `【${esc(state.nat.name)}国奥】动用 1 个超龄名额特邀你压阵！` : `【${esc(state.nat.name)}国奥U23】将你列入奥运大名单！`) : `【${esc(state.nat.name)}${isYouthNat ? '国青' : ''}】主帅将你列入本期大名单！`}</h3>
        <p class="muted" style="font-size:13px;color:var(--ink);line-height:1.55">
          赛事：<strong>${esc(fixture.type)}</strong> · ${fixture.isHome ? '主场' : '客场'} vs <strong>${esc(fixture.oppName)}</strong>（实力 ${fixture.oppStrength}）<br/>
          ${isYouthNat
            ? `<span style="color:#15803d;font-weight:800">✅ 按 FIFA 规则：出战青年国字号 / 奥运男足<strong>绝不锁死</strong>成年国家队代表权！</span>${isOly ? `<br/><span style="color:var(--orange);font-weight:700">⚠️ 奥运会非 FIFA 强制放人窗口，俱乐部虽有顾虑但夺牌将收获全国沸腾与巨额关注！</span>` : ''}`
            : !state.player.capTied && state.player.age >= 18
              ? `<span style="color:var(--red);font-weight:800">⚠️ 提醒：代表【${esc(state.nat.name)}】出战成年比赛后将按 FIFA 规则终身锁定唯一国家队！</span>`
              : `代表国家队出战可提升国内足球兴趣度、FIFA 排名与球迷口碑。`
          }
        </p>
        <div class="choice-list">
          <button type="button" class="choice-btn skill-choice" data-action="accept-nat-call">
            <div class="choice-top"><span>✅ 接受征召 · 披上国家队战袍！</span></div>
            <div class="choice-sub">立刻前往国家队报到踢本场比赛（忠诚 +3 / 球迷口碑 +4）</div>
          </button>
          <button type="button" class="choice-btn" data-action="decline-nat-call">
            <div class="choice-top"><span>❌ 婉拒征召 · 留在俱乐部休整</span></div>
            <div class="choice-sub">不耗体能、保留双国籍未锁定资格，但球迷口碑 -4 / 忠诚 -4</div>
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderOfferNegoModal(state, offer, terms) {
  const chance = calcOfferNegotiationChance(state, offer, terms.wageMult, terms.clauseMode);
  const finalWage = Math.round(offer.wage * terms.wageMult);
  const bonusMult = terms.clauseMode === 'high' ? 1.25 : terms.clauseMode === 'low' ? 0.85 : 1.0;
  const finalBonus = Math.round(offer.signingBonus * bonusMult);
  const baseClause = offer.newReleaseClause || Math.round(calcMarketValue(state) * 2.5);
  const finalClause = terms.clauseMode === 'low'
    ? Math.max(1000000, Math.round(baseClause * 0.65 / 100000) * 100000)
    : terms.clauseMode === 'high'
      ? Math.min(1000000000, Math.round(baseClause * 1.35 / 100000) * 100000)
      : baseClause;

  const win = getTransferWindowStatus(state.date);
  const isDeferred = offer.freeTransfer || (!win.isOpen && !state.godMode);
  const effectLabel = offer.freeTransfer
    ? `博斯曼免签预合同 · ${state.date.split('-')[0]}-07-01 生效`
    : !win.isOpen && state.godMode
      ? '⚡ 无敌模式无视闭窗 · 立即注册加盟'
      : isDeferred
        ? `预签协议 · ${win.nextWindowDate}（${win.nextWindowName}）生效`
        : `${win.isDeadlineDay ? '🔥 关窗压哨 · ' : ''}立即完成注册加盟`;

  return `
    <div class="modal-card">
      <div class="modal-header orange">
        <span class="modal-title">✍️ 签约谈判桌 · ${esc(offer.clubName)}</span>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>
      <div class="modal-body">
        <div class="card dashed compact">
          <div class="kv-row"><span class="kv-label">生效时机</span><span class="kv-val" style="font-size:11.5px;color:${isDeferred ? 'var(--navy)' : '#1f6430'}">${effectLabel}</span></div>
          <div class="kv-row"><span class="kv-label">拟定周薪</span><span class="kv-val gold tabular">${formatMoney(finalWage)}</span></div>
          <div class="kv-row"><span class="kv-label">签字费</span><span class="kv-val gold tabular">${formatMoney(finalBonus)}</span></div>
          <div class="kv-row"><span class="kv-label">新违约金 / 买断费</span><span class="kv-val accent tabular">${formatMoney(finalClause)}</span></div>
          <div class="kv-row"><span class="kv-label">俱乐部接受概率</span><span class="kv-val tabular" style="color:${chance >= 75 ? '#1f6430' : chance >= 45 ? '#b46900' : 'var(--red)'}">${chance}%</span></div>
        </div>

        <div class="small" style="font-weight:800">1. 周薪要价</div>
        <div class="btn-row">
          ${[[0.9, '降薪求稳(0.9x)'], [1.0, '原报价(1.0x)'], [1.15, '抬价+15%'], [1.3, '狮口大开+30%']].map(([m, label]) => `
            <button type="button" class="btn btn-sm ${terms.wageMult === m ? 'btn-orange' : ''}" data-action="nego-wage" data-val="${m}">${label}</button>
          `).join('')}
        </div>

        <div class="small" style="font-weight:800">2. 合同年限</div>
        <div class="btn-row">
          ${[2, 3, 4].map((y) => `
            <button type="button" class="btn btn-sm ${terms.years === y ? 'btn-orange' : ''}" data-action="nego-years" data-val="${y}">${y} 年</button>
          `).join('')}
        </div>

        <div class="small" style="font-weight:800">3. 违约金 / 买断费条款</div>
        <div class="btn-row">
          ${[['low', '低买断(易跳槽)'], ['std', '标准条款'], ['high', '高买断(签字费+25%)']].map(([k, label]) => `
            <button type="button" class="btn btn-sm ${terms.clauseMode === k ? 'btn-orange' : ''}" data-action="nego-clause" data-val="${k}">${label}</button>
          `).join('')}
        </div>

        <p class="small muted mb-0">注意：要价过高可能导致谈判破裂、对方直接撤回报价！</p>
      </div>
      <div class="modal-footer">
        <button class="btn" data-action="close-modal" type="button">再想想</button>
        <button class="btn-orange" style="flex:1" data-action="confirm-offer-nego" type="button">🤝 ${isDeferred ? '提交并签署预合同' : '提交条件并签约'}（${chance}%）</button>
      </div>
    </div>
  `;
}

export function renderInjuryChoiceModal(state) {
  const pic = state?.pendingInjuryChoice;
  if (!pic) return '';
  const canSurg = (state.player?.cash || 0) >= 3500000;
  return `
    <div class="modal-card">
      <div class="modal-header red">
        <span class="modal-title">🏥 重大伤病医疗抉择</span>
        <span class="pill pill-gold tabular">预计伤缺 ${pic.days} 天</span>
      </div>
      <div class="modal-body">
        <div style="font-weight:900;font-size:15px">${esc(pic.title || '遭遇严重拉伤')}</div>
        <p class="small muted mt-6">队医、经纪人与主帅意见不一。你的决定将直接影响复出速度、抗伤属性与球迷评价：</p>
        <div class="choice-list mt-8">
          <button type="button" class="choice-btn" data-action="injury-choice" data-kind="rest">
            <div class="choice-top"><span>🛌 保守理疗休养</span><span class="pill pill-soft">免费</span></div>
            <div class="choice-sub">老实养伤 ${pic.days} 天 · 士气 +5 · 零复发隐患</div>
          </button>
          <button type="button" class="choice-btn" data-action="injury-choice" data-kind="injection">
            <div class="choice-top"><span>💉 打封闭强行复出</span><span class="pill pill-red">高风险</span></div>
            <div class="choice-sub">立刻清零伤缺 · 声望 +14 / 球迷 +8 · 体能 -15、抗伤 -2</div>
          </button>
          <button type="button" class="choice-btn skill-choice" data-action="injury-choice" data-kind="surgery" ${canSurg ? '' : 'disabled'}>
            <div class="choice-top"><span>🩺 飞赴瑞士微创手术</span><span class="pill pill-gold tabular">350万</span></div>
            <div class="choice-sub">${canSurg ? `伤缺直接缩减 60%（剩约 ${Math.max(2, Math.round(pic.days * 0.4))} 天）且体能 +12` : '存款不足 350万，无法支付顶级专家会诊费'}</div>
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderProposeModal(state, partner) {
  if (!partner) return '';
  return `
    <div class="modal-card">
      <div class="modal-header orange">
        <span class="modal-title">💍 向【${esc(partner.name)}】求婚</span>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>
      <div class="modal-body">
        <div class="small muted mb-6">性格：<strong>${esc(partner.temperLabel || '温婉贤惠')}</strong> · 职业：${esc(partner.role)} · 当前好感 <strong>${partner.affinity}</strong><br/>法律只能拥有 <strong>1 位合法妻子</strong>（婚礼后仍可结识女友，但出轨暴露将触发天价离婚案！）。</div>
        <label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border:1.5px dashed var(--line);border-radius:8px;margin-bottom:8px;font-size:12.5px;cursor:pointer">
          <input type="checkbox" id="propose-prenup" checked />
          <span><strong>签署婚前财产协议</strong>（离婚仅割 8%～15%，不签则最高 42%！但醋坛/大女主型有 28% 拒婚率）</span>
        </label>
        <label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border:1.5px dashed var(--navy);border-radius:8px;margin-bottom:10px;font-size:12.5px;cursor:pointer;background:rgba(24,52,82,0.04)">
          <input type="checkbox" id="propose-no-divorce" />
          <span><strong>🔒 签下「永不离婚」誓约</strong>（开启后无论触发什么风波都不会被动离婚，也不会误点离婚；婚后可随时开关）</span>
        </label>
        <div class="choice-list">
          ${WEDDING_TIERS.map((w) => {
            const ok = (state.player?.cash || 0) >= w.cost;
            return `
              <button type="button" class="choice-btn ${w.id === 'royal_century' ? 'skill-choice' : ''}" data-action="confirm-propose" data-partner="${esc(partner.id)}" data-tier="${w.id}" ${ok ? '' : 'disabled'}>
                <div class="choice-top">
                  <span>${w.icon} ${esc(w.name)}</span>
                  <span class="pill pill-gold tabular">${formatMoney(w.cost)}</span>
                </div>
                <div class="choice-sub">${esc(w.desc)}（粉+${(w.followers / 10000).toFixed(0)}万 · 绯闻-${w.scandalDrop}${w.endorseMult ? ` · 代言+${Math.round(w.endorseMult * 100)}%` : ''}）</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderConfirmModal(cfg) {
  if (!cfg) return '';
  return `
    <div class="modal-card" style="max-width:420px">
      <div class="modal-header ${cfg.danger ? 'red' : 'dark'}">
        <span class="modal-title">${esc(cfg.title || '确认操作')}</span>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>
      <div class="modal-body">
        <p style="font-size:13.5px;line-height:1.55">${esc(cfg.desc || '确定继续执行此操作吗？')}</p>
        <div class="btn-row mt-10">
          <button class="btn" data-action="close-modal" type="button">取消</button>
          <button class="${cfg.danger ? 'btn-danger' : 'btn-orange'}" data-action="confirm-dialog-yes" type="button">${esc(cfg.confirmLabel || '确定继续')}</button>
        </div>
      </div>
    </div>
  `;
}

export function renderMenuModal(soundOn, archives, state = null, slotsInfo = null, activeSlot = 1, autoBackup = null, cloudInfo = null, preMatchSnap = null) {
  const secretUnlocked = Boolean(state?.secretUnlocked);
  const slots = Array.isArray(slotsInfo) ? slotsInfo : [];
  const hasEmptySlot = slots.some((s) => s.empty);
  const ci = cloudInfo || null;
  const fmtCloudTime = (iso) => {
    if (!iso) return '未同步';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const remoteMap = {};
  (ci?.remoteSlots || []).forEach((r) => { remoteMap[r.slot] = r; });
  return `
    <div class="modal-card">
      <div class="modal-header">
        <span class="modal-title">存档与系统菜单${typeof window !== 'undefined' && window.__GP_BUILD__ ? ` <span class="small" style="opacity:.7;font-weight:600">· ${esc(window.__GP_BUILD__)}</span>` : ''}</span>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>
      <div class="modal-body">
        <div class="btn-row">
          <button class="btn" data-action="toggle-sound" type="button">${soundOn ? '🔊 音效：开' : '🔇 音效：关'}</button>
          <button class="btn" data-action="save-now" type="button">💾 立即存档</button>
        </div>

        ${slots.length ? `
          <div class="card compact">
            <div class="card-head">
              <span class="badge-navy">🗂️ 多存档槽位（当前槽位 ${activeSlot}）</span>
              ${hasEmptySlot ? `<button class="btn btn-sm btn-orange" data-action="new-career-empty-slot" type="button">➕ 空槽位开新档</button>` : ''}
            </div>
            <div class="small muted mb-6">切换槽位前会自动保存当前进度；开新档若目标槽位已有老档，会优先写入空槽位或弹窗确认。</div>
            <div class="slot-grid">
              ${slots.map((s) => `
                <button type="button" class="slot-card ${s.slot === activeSlot ? 'active' : ''}" data-action="slot-switch" data-slot="${s.slot}">
                  <div class="flex-between">
                    <strong>槽位 ${s.slot}</strong>
                    <span class="pill ${s.slot === activeSlot ? 'pill-gold' : 'pill-soft'}" style="font-size:10px">${s.slot === activeSlot ? '使用中' : s.empty ? '空' : '切换'}</span>
                  </div>
                  ${s.empty
                    ? `<div class="small muted mt-6">暂无存档（可开新档或导入）</div>`
                    : `<div class="small mt-6"><strong>${esc(s.name)}</strong> · ${s.pos} · ${s.age}岁</div>
                       <div class="small muted tabular">${esc(s.club)} · ${s.goals}球 · ${s.trophies ?? s.honors}冠${s.personalAwards ? `·${s.personalAwards}奖` : ''}</div>`}
                </button>
              `).join('')}
            </div>
            ${autoBackup ? `
              <button class="btn btn-sm btn-full mt-6" data-action="restore-auto-backup" type="button">
                🛟 恢复上次被覆盖/清空的备份（原槽位${autoBackup.fromSlot}：${esc(autoBackup.name)} · ${autoBackup.age}岁）
              </button>
            ` : ''}
            ${preMatchSnap ? `
              <button class="btn btn-sm btn-full mt-6" data-action="restore-prematch-snapshot" type="button">
                ⏪ 恢复赛前快照（槽位${preMatchSnap.slot} · ${esc(preMatchSnap.date)} ${esc(preMatchSnap.matchLabel)} vs ${esc(preMatchSnap.oppShort)}）
              </button>
            ` : ''}
          </div>
        ` : ''}

        ${ci ? `
          <div id="cloud-save-section" class="card compact" style="border-color:#2563eb;background:#f8fbff">
            <div class="card-head">
              <span class="badge-navy" style="background:#1d4ed8">☁️ 云存档（Supabase 独立账号）</span>
              ${ci.cfg?.configured && !ci.cfg?.fromWindow ? `<button class="btn btn-sm btn-ghost" data-action="cloud-toggle-cfg" type="button">${ci.cfgOpen ? '收起配置' : '配置'}</button>` : ''}
            </div>
            ${ci.lastError ? `<div class="small mb-6" style="padding:5px 8px;border-radius:6px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca">⚠️ ${esc(ci.lastError)}</div>` : ''}
            ${ci.lastMsg ? `<div class="small mb-6" style="padding:5px 8px;border-radius:6px;background:#eefaf0;color:#1f6430;border:1px solid #9fd3ac">✅ ${esc(ci.lastMsg)}</div>` : ''}

            ${(!ci.cfg?.configured || ci.cfgOpen) ? `
              <div class="small muted mb-6">填写 Supabase 项目的 <strong>Project URL</strong> 与 <strong>anon public key</strong>（仅存本机，<strong>切勿填写 service_role</strong>；建表 SQL 见 <code>docs/supabase-setup.sql</code>）。</div>
              <input id="cloud-cfg-url" class="input-text mb-6" type="text" value="${esc(ci.cfg?.url || '')}" placeholder="https://xxxxxxxx.supabase.co" style="width:100%;font-size:11.5px" />
              <input id="cloud-cfg-key" class="input-text mb-6" type="text" value="${esc(ci.cfg?.anonKey || '')}" placeholder="anon public key (eyJ...)" style="width:100%;font-size:11.5px;font-family:monospace" />
              <div class="btn-row" style="gap:6px">
                <button class="btn btn-sm btn-orange" style="flex:1" data-action="cloud-save-cfg" type="button" ${ci.busy ? 'disabled' : ''}>保存云端配置</button>
                ${ci.cfg?.configured ? `<button class="btn btn-sm btn-ghost" data-action="cloud-clear-cfg" type="button" ${ci.busy ? 'disabled' : ''}>清除</button>` : ''}
              </div>
            ` : ci.session ? `
              <div class="flex-between mb-6" style="font-size:12px;gap:6px;flex-wrap:wrap">
                <span>👤 <strong>${esc(ci.session.user?.email || '已登录账号')}</strong></span>
                <div style="display:flex;gap:4px;align-items:center">
                  <button class="btn btn-sm ${ci.autoSync ? 'btn-orange' : 'btn-ghost'}" style="padding:3px 7px;font-size:11px" data-action="cloud-toggle-auto" type="button">⚡ 自动上传：${ci.autoSync ? '开' : '关'}</button>
                  <button class="btn btn-sm btn-ghost" data-action="cloud-signout" type="button" ${ci.busy ? 'disabled' : ''}>退出登录</button>
                </div>
              </div>
              ${ci.autoSync && ci.autoStatus?.msg ? `<div class="small muted mb-6 tabular">☁️ ${esc(ci.autoStatus.msg)}${ci.autoStatus.time ? `（${esc(ci.autoStatus.time)}）` : ''}</div>` : ''}
              <div class="btn-row mb-6" style="gap:6px;flex-wrap:wrap">
                <button class="btn btn-sm btn-orange" style="flex:1" data-action="cloud-upload-all" type="button" ${ci.busy ? 'disabled' : ''}>☁️ 上传全部槽位</button>
                <button class="btn btn-sm" style="flex:1" data-action="cloud-download-all" type="button" ${ci.busy ? 'disabled' : ''}>📥 拉取全部槽位</button>
                <button class="btn btn-sm btn-ghost" data-action="cloud-refresh" type="button" ${ci.busy ? 'disabled' : ''}>🔄</button>
              </div>
              <div style="display:flex;flex-direction:column;gap:4px">
                ${[1, 2, 3, 0].map((slotNum) => {
                  const rm = remoteMap[slotNum];
                  const localSlot = slotNum === 0 ? null : slots.find((x) => x.slot === slotNum);
                  const canUp = slotNum === 0 ? (archives.length > 0) : Boolean(localSlot && !localSlot.empty);
                  const title = slotNum === 0 ? '教练档案包' : `槽位 ${slotNum}`;
                  return `
                    <div class="flex-between" style="padding:5px 7px;border-radius:7px;background:#fff;border:1px solid rgba(24,52,82,0.14);gap:6px">
                      <div style="min-width:0;flex:1">
                        <div class="small" style="font-weight:800;color:var(--navy)">${title}${rm ? ` <span class="pill pill-soft tabular" style="font-size:9.5px">${fmtCloudTime(rm.updated_at)}</span>` : ' <span class="small muted">（云端空）</span>'}</div>
                        <div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${rm ? esc(rm.label || rm.game_date || '已存云端') : (slotNum === 0 ? `本地 ${archives.length} 份` : (localSlot && !localSlot.empty ? `本地：${esc(localSlot.name)} · ${localSlot.age}岁` : '本地为空'))}</div>
                      </div>
                      <div style="display:flex;gap:4px;flex-shrink:0">
                        <button class="btn btn-sm" style="padding:3px 7px;font-size:11px" data-action="cloud-upload-slot" data-slot="${slotNum}" type="button" ${ci.busy || !canUp ? 'disabled' : ''}>上传</button>
                        <button class="btn btn-sm" style="padding:3px 7px;font-size:11px" data-action="cloud-download-slot" data-slot="${slotNum}" type="button" ${ci.busy || !rm ? 'disabled' : ''}>拉取</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
              <div class="small muted mt-6">账号通过 Supabase RLS（<code>auth.uid() = user_id</code>）隔离；上传遇到另一台设备更新的云档时会自动弹窗提醒防覆盖。</div>
            ` : `
              <div class="small muted mb-6">每个玩家用自己的邮箱注册登录，数据库底层按账号严格隔离，跨电脑 / 手机无缝同步。</div>
              <input id="cloud-auth-email" class="input-text mb-6" type="email" autocomplete="email" placeholder="邮箱地址（如 you@example.com）" style="width:100%;font-size:12px" />
              <input id="cloud-auth-pw" class="input-text mb-6" type="password" autocomplete="current-password" placeholder="密码（至少 6 位）" style="width:100%;font-size:12px" />
              <div class="btn-row" style="gap:6px">
                <button class="btn btn-sm btn-orange" style="flex:1" data-action="cloud-signin" type="button" ${ci.busy ? 'disabled' : ''}>登录</button>
                <button class="btn btn-sm" style="flex:1" data-action="cloud-signup" type="button" ${ci.busy ? 'disabled' : ''}>注册新账号</button>
                <button class="btn btn-sm btn-ghost" data-action="cloud-reset-pw" type="button" ${ci.busy ? 'disabled' : ''}>忘记密码</button>
              </div>
            `}
          </div>
        ` : ''}

        <div class="card compact">
          <div class="card-head"><span class="badge-navy">📦 JSON 存档备份与迁移</span></div>
          <div class="btn-row mb-6" style="flex-wrap:wrap;gap:6px">
            <button class="btn btn-sm btn-orange" data-action="export-career-file" type="button" ${state ? '' : 'disabled'}>⬇ 下载 JSON 备份</button>
            <button class="btn btn-sm" data-action="export-career-copy" type="button" ${state ? '' : 'disabled'}>📋 复制备份文本</button>
            <label class="btn btn-sm" style="cursor:pointer">📂 选择文件导入<input type="file" id="import-career-file" accept=".json,application/json" style="display:none" /></label>
          </div>
          <textarea id="import-career-json" class="input-text" rows="2" placeholder="或在此粘贴导出的 JSON 存档文本，再点下方按钮导入当前槽位…" style="width:100%;font-size:11px;font-family:monospace"></textarea>
          <button class="btn btn-sm btn-full mt-6" data-action="import-career-text" type="button">↩ 从文本框导入到槽位 ${activeSlot}</button>
        </div>

        <button class="btn-danger btn-full" data-action="prompt-restart-career" type="button">↺ 清空当前槽位并重新开局</button>

        ${secretUnlocked && state ? `
          <div class="card compact" style="background:var(--purple-soft);border-color:#4c27a3">
            <div class="card-head">
              <span class="badge-orange" style="background:var(--purple)">🧪 秘密开关面板</span>
              <span class="pill pill-gold">已解锁</span>
            </div>
            <div class="btn-row mb-6">
              <button class="btn btn-sm ${state.godMode ? 'btn-orange' : ''}" data-action="toggle-god-mode" type="button">
                ⚡ 炸鱼无敌：${state.godMode ? '开' : '关'}
              </button>
              <button class="btn btn-sm ${state.nightlifeUnlocked ? 'btn-orange' : ''}" data-action="toggle-nightlife" type="button">
                🍾 场外生活：${state.nightlifeUnlocked ? '开' : '关'}
              </button>
              <button class="btn btn-sm ${state.noMercyUnlocked ? 'btn-orange' : ''}" data-action="toggle-no-mercy" type="button">
                🚜 战车不收手：${state.noMercyUnlocked ? '开' : '关'}
              </button>
            </div>
            <div class="small muted mb-6">炸鱼模式开启后，每场关键行动必中（100%）、免疫红黄牌与伤病、常规最多 10 球（选「不收手」追加猛攻回合抬升至 15 球！）；场外生活开启后解锁「简况 → 私生活」。注意：秘密开关按存档槽位独立保存。</div>
            <div class="btn-row">
              <button class="btn btn-sm" data-action="cheat-xp" type="button">经验+10万</button>
              <button class="btn btn-sm" data-action="cheat-cash" type="button">存款+100万</button>
              <button class="btn btn-sm" data-action="cheat-skill" type="button">技能点+5</button>
            </div>
            <div class="btn-row mt-6">
              <button class="btn btn-sm" data-action="cheat-ovr" type="button">全属性+3</button>
              <button class="btn btn-sm" data-action="cheat-heal" type="button">满血满士气</button>
            </div>
          </div>
        ` : ''}

        <div class="card dashed compact mt-6">
          <div class="flex-between mb-6">
            <span class="badge-navy">已归档教练档案（${archives.length}）</span>
            <button class="btn btn-sm btn-orange" data-action="open-fm-mode" type="button">🎓 进入 FM 模式</button>
          </div>
          ${archives.length ? archives.slice(0, 4).map((a) => `
            <div class="kv-row" style="font-size:12px">
              <span><strong>${esc(a.name)}</strong>（${a.tier} · ${esc(a.licenseName)}）</span>
              <span class="tabular muted">${a.goals}球${a.assists}助</span>
            </div>
          `).join('') : `<div class="small muted">可直接点击右上角试玩「足球经理模式」，或退役后自动继承执教档案！</div>`}
        </div>
        <div class="btn-row mt-6" style="gap:6px;margin-bottom:2px">
          <button type="button" class="btn btn-sm" style="flex:1" data-action="open-changelog">
            📋 更新日志（${esc(APP_VERSION)}）
          </button>
          <button type="button" class="btn btn-sm" data-action="force-app-update">
            🔄 强制刷新新版
          </button>
        </div>
        <div data-action="secret-tap" style="text-align:center;font-size:10.5px;color:var(--ink-subtle);cursor:pointer;user-select:none;padding-top:4px">
          绿茵轨迹 · ${esc(APP_VERSION)}${(typeof window !== 'undefined' && window.__GP_BUILD__) ? ` · ${esc(window.__GP_BUILD__)}` : ''}
        </div>
      </div>
    </div>
  `;
}

export function getPrimaryBarLabel(state) {
  if (state.retired) return '查看生涯终章战报 🏆';
  if (state.pendingFirstTeamCall) return `🌟 处理【${state.pendingFirstTeamCall.clubName}】临时抽调 ▶`;
  const nextFix = getNextFixture(state);
  if (!nextFix) return '📅 完成本赛季并结算 ▶';
  const [, m, d] = nextFix.date.split('-').map(Number);
  return `${nextFix.isKey ? '★ ' : ''}下一场比赛 · ${m}月${d}日 vs ${nextFix.oppShort} ▶`;
}

export function getTabTitle(tab) {
  return {
    attr: '属性',
    club: '俱乐部',
    calendar: '赛事日历',
    national: '国家队',
    myclub: '我的俱乐部',
    profile: '简况',
  }[tab] || '绿茵轨迹';
}
