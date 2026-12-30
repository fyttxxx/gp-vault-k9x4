// 应用主入口：状态驱动渲染、事件委托、音效联动、自动存档

import { ACADEMIES, FAMILY_BACKGROUNDS, BODY_TYPES, PREFERRED_FEET, RARITY_META, ALL_STAT_KEYS } from './config.js?b=93d997a463';
import {
  rollAcademy, rollFamily, rollPhysical, rollStartingSkills, applySeasonSkillDraft,
  randomPlayerName, createNewCareer, calcOvr, setGkStyle,
  getFixtureSuspendBucket, getSuspendBucketLabel, getSuspendMatchesLeft,
  upgradeStat, upgradeSkill, exchangeSkillPts, upgradeTrainer, investPositionTraining,
  switchMainPosition, toggleSecondaryPosition, getNextFixture, advanceDays, commitMatchResult,
  quickSimulateMatch, resolveCareerEvent, acceptTransferOffer, cancelPendingTransfer, getTransferWindowStatus,
  negotiateRenewal, investNationalFootball, signEndorsement, renewEndorsement, buyAsset,
  investMoney, redeemInvestment, takeAllProfitInvestments, upgradeEmpire, buyProService, actOwnedClub,
  doCommercialGig, buyOwnedClubPlayer, sellOwnedClubPlayer, ensureEmpireState,
  switchOwnedClub, acquireCurrentPlayingClub, transferPlayerBetweenOwnedClubs,
  recruitOwnedClubPartner, buyBackOwnedClubShare,
  toggleOwnedClubPlayerLock, toggleOwnedClubAutoTransfers,
  inviteBrotherToClub, inviteMultipleBrothersToClub, startBrotherBusiness,
  meetWorldFriend, hostStarFriendMixer, interactDynamicFriend,
  signOwnedClubSponsor, signChildToOwnedClub, returnToOwnedClubAsPlayer,
  updateOwnedClubCrest, renameOwnedClub, resolveInjuryChoice,
  captainTeamTalk, challengeShirtNumber, recommendClubSigning,
  maybePushSocialPost, respondSocialPost,
  finalizeSeason, retirePlayer, maybeGenerateTransferOffers,
  doNightlifeActivity, resolveDramaChoice, hostHaremParty, hostPropertyParty, runPrCleanup, managePartner,
  ensureFamilyState, getSpouse, calcDivorceCost, proposeMarriage, divorceSpouse, toggleNoDivorce, doMarriageAction,
  ensureHomeLifeState, setFamilyAutoRate, depositFamilyFund, withdrawFamilyFund,
  givePartnerFromFund, requestPartnerFundContribution, investPartnerCareer, togglePartnerFullTime,
  spendFamilyFundExpense, spendChildFromFund, meetWholesomePartner,
  adoptFamilyPet, playWithFamilyPet, setFamilyHomeAsset, inviteFamilyToMatch,
  datePartner, giftPartner, tryBabyWithPartner, doPrenatalCare,
  getWagTargets, interactWag,
  switchAgent, forceTransferStrike, upgradeHomeAcademy, createLegacyHeirCareer,
  placeVirtualBet, refreshSquadRole, applyPreMatchPress, drinkNrg, nssSocialAction, buyOrEquipBoots,
  createNationalMatchFixture, switchNationality, acquireNationality, interactTeammate, advanceNatCampaign,
  acceptTempCallUp, declineTempCallUp, requestTempCallUp,
  announceFarewellTour, playKingsLeagueTournament, challengeSetPieceDuty,
  foundKingsLeagueEmpire, renameKingsLeague, inviteKingsLeaguePresident,
  upgradeKingsLeagueMedia, expandKingsLeagueRegion, toggleKingsLeagueRule, hostKingsLeagueFinals,
  startYouthNatCampaign, advanceYouthOrOlympicCampaign,
  enterNatCamp, skipClubMatchesForNatCamp,
  trainChild,
  formatDate, formatMoney, randInt, clamp, addDays,
} from './engine.js?b=93d997a463';
import {
  createMatchSession, stepMatchToNextEvent, resolveMatchChoice, finishMatch,
  resolveCelebration, buildFanComments, resolveGoalGridShot, resolveShootoutRound,
  resolveVarReview, resolveVarReaction, requestMidMatchShift,
} from './match.js?b=93d997a463';
import { SFX, isSoundEnabled, setSoundEnabled } from './audio.js?b=93d997a463';
import { downloadTotyCardPng } from './cardExporter.js?b=93d997a463';
import {
  saveGame, loadGame, clearGame, saveCoachArchive, loadCoachArchives, saveCoachArchivesBulk,
  getActiveSlot, setActiveSlot, listSaveSlots, exportCareerJson, importCareerJson, getLastSaveError,
  findFirstEmptySlot, slotHasData, backupSlotBeforeOverwrite, getAutoBackup, restoreAutoBackup,
  savePreMatchSnapshot, getPreMatchSnapshot, restorePreMatchSnapshot,
} from './storage.js?b=93d997a463';
import {
  getCloudConfig, saveCloudConfig, clearCloudConfig, getCloudSession,
  getAutoCloudSync, setAutoCloudSync,
  cloudSignUp, cloudSignIn, cloudSignOut, cloudResetPassword,
  cloudListSlots, cloudUploadSlot, cloudDownloadSlot,
} from './cloud.js?b=93d997a463';
import {
  renderCoverScreen, renderSetupScreen, renderChangelogModal, renderAttrTab, renderClubTab, renderCalendarTab,
  renderNationalTab, renderMyClubTab, renderProfileTab, renderPreMatchModal,
  renderLiveMatchModal, renderCareerEventModal, renderSeasonSummaryModal, renderSkillDraftModal,
  renderRetirementModal, renderOfferNegoModal, renderNatCallModal, renderCallUpModal,
  renderInjuryChoiceModal, renderConfirmModal, renderProposeModal, renderMenuModal, renderNatSquadPreviewModal, getPrimaryBarLabel, getTabTitle,
} from './ui.js?b=93d997a463';
import {
  loadFmGame, saveFmGame, clearFmGame, createFmCareer, refreshFmMarket,
  toggleFmStarter, buyFmPlayer, sellFmPlayer, promoteFmYouthPlayer, fmTeamTalk,
  startFmMatch, finishFmMatchWithOrder, quickSimFmRound, resolveFmEvent, finalizeFmSeason,
  autoPickBestXI, setFmCaptain, renewFmPlayer, loanOutFmPlayer, recallFmLoan,
  resolveFmDemand, setFmFormation, setFmSlider, setFmTrainingFocus,
  respondIncomingOffer, upgradeFmFacility, upgradeFmStaff, applyFmSub,
  applyFmLiveTactic, switchFmJob, resignFmClub,
  advanceFmMatchTo70, finishFmMatchFrom70, resolveFmPresser,
  studyFmLicense, takeFmNatJob, resignFmNatJob, startFmNatCampaign, playFmNatMatch,
  simFmToNextKeyMatch, setFmPreMatchFocus, bulkRenewExpiringFm,
  hireBrotherAsFmStaff,
  setFmManMark, scoutFmBlindbox, signFmBlindboxPlayer, resolveFmHijack,
  toggleFmOlympicOverage,
} from './manager.js?b=93d997a463';
import { renderFmClubPicker, renderFmModal } from './managerUi.js?b=93d997a463';

const elHeader = document.getElementById('app-header');
const elHeaderTitle = document.getElementById('header-title');
const elHeaderDate = document.getElementById('header-date');
const elHeaderStatus = document.getElementById('header-status-pill');
const elContent = document.getElementById('app-content');
const elBottomWrap = document.getElementById('bottom-action-wrap');
const elPrimaryBtn = document.getElementById('btn-primary-action');
const elBottomNav = document.getElementById('bottom-nav');
const elModal = document.getElementById('modal-root');
const elToastRoot = document.getElementById('toast-root');
const elAsideSummary = document.getElementById('aside-player-summary');
const elAsideLog = document.getElementById('aside-log-list');
const elSoundBtn = document.getElementById('btn-toggle-sound');
const elHeaderSound = document.getElementById('btn-header-sound');

let state = null;
let fmState = loadFmGame();
let liveMatch = null;
let preMatchFixture = null;
let selectedTactic = 'control';
let selectedPress = 'humble';
let selectedMatchPos = null;
let negoOffer = null;
let negoTerms = { wageMult: 1.0, years: 3, clauseMode: 'std' };
let modalMode = null; // 'prematch' | 'match' | 'event' | 'season' | 'retire' | 'menu' | 'nego' | 'injuryChoice' | 'confirm'
let previewNatCode = null;
let pendingConfirm = null;
let confirmReturnMode = null;
let proposePartnerId = null;
let fmPickFilter = { league: '全部', q: '' };
let lastEventOutcome = null;
let screenMode = 'cover'; // 'cover' | 'setup'（未进入存档时默认先展示独立封面首页）
let changelogReturnMode = null;
let secretTapCount = 0;
let secretTapTimer = null;
const AUTO_UPLOAD_INTERVAL_MS = 5 * 60 * 1000; // 5 分钟自动保存并上传周期

const cloudState = {
  cfgOpen: false,
  busy: false,
  remoteSlots: [],
  lastError: '',
  lastMsg: '',
  loadedForUserId: '',
  autoDirty: false,
  autoPendingSlot: null,
  autoPausedByConflict: false,
  autoStatus: { state: 'idle', time: '', msg: '' },
};

function fmtNowHms() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

async function flushAutoCloudUpload({ saveLocalFirst = false, reason = 'auto' } = {}) {
  if (saveLocalFirst && state) {
    saveGame(state);
    cloudState.autoDirty = true;
    cloudState.autoPendingSlot = getActiveSlot();
  }
  const slotNum = cloudState.autoPendingSlot ?? getActiveSlot();
  if (!getCloudConfig().configured || !getCloudSession() || !getAutoCloudSync() || cloudState.busy || cloudState.autoPausedByConflict) return { skipped: true };
  if (reason !== 'manual' && !cloudState.autoDirty) return { skipped: true };
  const payload = loadGame(slotNum);
  if (!payload) return { skipped: true };
  cloudState.autoStatus = { state: 'syncing', time: fmtNowHms(), msg: `正在${reason === 'manual' ? '同步' : '自动'}上传槽位 ${slotNum}…` };
  if (modalMode === 'menu') renderModal();
  const res = await cloudUploadSlot(slotNum, payload, { force: false });
  if (res.conflict) {
    cloudState.autoPausedByConflict = true;
    cloudState.autoStatus = { state: 'conflict', time: fmtNowHms(), msg: `云端槽位 ${slotNum} 有较新版本，已暂停自动上传（请点上传/拉取确认）` };
    toast(`☁️ 云端槽位 ${slotNum} 有较新存档，已暂停自动上传防覆盖！`, 'bad');
  } else if (!res.ok) {
    cloudState.autoStatus = { state: 'err', time: fmtNowHms(), msg: `自动上传暂缓：${res.reason || '网络异常'}` };
  } else {
    cloudState.autoDirty = false;
    cloudState.autoPendingSlot = null;
    cloudState.autoStatus = { state: 'ok', time: fmtNowHms(), msg: `已${reason === 'manual' ? '立即' : '定时'}上传槽位 ${slotNum}` };
    const idx = cloudState.remoteSlots.findIndex((x) => x.slot === slotNum);
    if (idx >= 0) cloudState.remoteSlots[idx] = res.meta;
    else cloudState.remoteSlots.push(res.meta);
  }
  if (modalMode === 'menu') renderModal();
  return res;
}

function markCloudDirty(slotNum = getActiveSlot()) {
  cloudState.autoDirty = true;
  cloudState.autoPendingSlot = slotNum;
  if (getCloudConfig().configured && getCloudSession() && getAutoCloudSync() && !cloudState.autoPausedByConflict) {
    cloudState.autoStatus = { state: 'pending', time: fmtNowHms(), msg: '有新进度未上传（点「💾 立即存档」立刻同步，或每 5 分钟自动上传）' };
  }
}

async function refreshCloudSlotsUi(silent = false) {
  const sess = getCloudSession();
  if (!sess) {
    cloudState.remoteSlots = [];
    cloudState.loadedForUserId = '';
    return;
  }
  cloudState.busy = true;
  if (!silent) { cloudState.lastError = ''; cloudState.lastMsg = ''; }
  if (modalMode === 'menu') renderModal();
  const res = await cloudListSlots();
  cloudState.busy = false;
  if (!res.ok) {
    cloudState.lastError = res.reason || '刷新云端失败';
  } else {
    cloudState.remoteSlots = res.slots || [];
    cloudState.loadedForUserId = res.user?.id || sess.user.id;
    if (!silent) cloudState.lastMsg = `已刷新云端列表（${cloudState.remoteSlots.length} 项）`;
  }
  if (modalMode === 'menu') renderModal();
}

let savedInitial = null;
try {
  savedInitial = loadGame();
} catch (err) {
  console.error('[BootLoadError]', err);
}
const setupState = {
  name: randomPlayerName('CN'),
  natCode: 'CN',
  secondNatCode: '',
  extraNatCodes: [],
  position: 'ST',
  secondaryPositions: [],
  physical: rollPhysical('ST'),
  startingSkills: rollStartingSkills('ST', 4),
  skillRerollsLeft: 2,
  family: null,
  familyRerollsLeft: 2,
  isFamilyRolling: false,
  academy: null,
  rerollsLeft: 2,
  isRolling: false,
  hasSaved: Boolean(savedInitial),
  savedHint: savedInitial ? `${savedInitial.player.name} · ${savedInitial.player.age}岁 · OVR ${calcOvr(savedInitial.player)}` : '',
};

function resetScrollTop() {
  if (elContent.scrollTo) elContent.scrollTo({ top: 0, behavior: 'instant' });
  else elContent.scrollTop = 0;
}

// 全屏多巴胺爆闪 + 屏幕震动 + 彩带雨 FX（零依赖、不挡点击）
function triggerFxBanner(text, variant = '', confetti = false, shake = true) {
  const layer = document.getElementById('fx-layer');
  if (!layer) return;
  const b = document.createElement('div');
  b.className = `fx-banner ${variant}`;
  b.textContent = text;
  layer.appendChild(b);
  setTimeout(() => b.remove(), 1100);
  if (shake) {
    const app = document.getElementById('modal-root') || document.body;
    app.classList.remove('fx-shake');
    void app.offsetWidth;
    app.classList.add('fx-shake');
    setTimeout(() => app.classList.remove('fx-shake'), 380);
  }
  if (confetti) {
    const colors = ['#f5b942', '#ff6b2c', '#3b82f6', '#22c55e', '#ef4444', '#ffffff'];
    for (let i = 0; i < 28; i++) {
      const c = document.createElement('div');
      c.className = 'fx-confetti';
      c.style.left = `${Math.random() * 100}%`;
      c.style.background = colors[i % colors.length];
      c.style.setProperty('--dur', `${1.1 + Math.random() * 0.9}s`);
      c.style.setProperty('--rot', `${360 + Math.random() * 540}deg`);
      c.style.animationDelay = `${Math.random() * 0.25}s`;
      layer.appendChild(c);
      setTimeout(() => c.remove(), 2400);
    }
  }
}

function toast(msg, kind = '', durationMs = 2900) {
  while (elToastRoot.children.length >= 3) {
    elToastRoot.firstElementChild.remove();
  }
  const div = document.createElement('div');
  div.className = `toast ${kind}`;
  div.textContent = msg;
  const dismiss = () => {
    if (div.dataset.closing) return;
    div.dataset.closing = '1';
    div.style.opacity = '0';
    div.style.transform = 'translateY(-6px)';
    div.style.transition = 'opacity 0.22s ease, transform 0.22s ease';
    setTimeout(() => div.remove(), 230);
  };
  div.addEventListener('click', dismiss);
  elToastRoot.appendChild(div);
  setTimeout(dismiss, durationMs);
}

// 跳过/快进模拟比赛专属完整比分卡 Toast（绝不截断队名/比分/个人数据！）
function toastScoreCard(fixture, result, { tag = '⏭ 跳过模拟', xpGained = 0, extra = '' } = {}) {
  while (elToastRoot.children.length >= 3) {
    elToastRoot.firstElementChild.remove();
  }
  const myG = Number(result?.myGoals ?? 0);
  const oppG = Number(result?.oppGoals ?? 0);
  const isWin = myG > oppG;
  const isDraw = myG === oppG;
  const kind = isWin ? 'good' : isDraw ? '' : 'bad';
  const resText = isWin ? '胜' : isDraw ? '平' : '负';
  const oppLabel = fixture?.oppName || fixture?.oppShort || '对手';
  const matchType = fixture?.type ? ` · ${fixture.type}` : '';
  const stats = [];
  if (result?.didNotPlay) {
    stats.push(result.didNotPlayReason === 'suspended' ? '🟥 停赛缺阵（队友代踢）' : '🏥 伤缺代踢');
  } else {
    stats.push(`⚽ ${result?.pGoals ?? 0}球`);
    stats.push(`🎯 ${result?.pAssists ?? 0}助`);
    if (result?.rating !== undefined) stats.push(`⭐ 评分 ${Number(result.rating).toFixed(1)}`);
  }
  if (xpGained > 0) stats.push(`📈 经验 +${xpGained}`);
  if (extra) stats.push(extra);

  const div = document.createElement('div');
  div.className = `toast toast-score ${kind}`;
  const escT = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  div.innerHTML = `
    <div class="toast-score-top">
      <span class="toast-score-tag">${escT(tag)}${escT(matchType)}</span>
      <span class="toast-score-res">${resText} · 点此关闭</span>
    </div>
    <div class="toast-score-main">
      <span class="toast-score-vs">${fixture?.isHome === false ? '客' : '主'} vs ${escT(oppLabel)}</span>
      <span class="toast-score-digits">${myG} - ${oppG}</span>
    </div>
    <div class="toast-score-meta">${stats.map((x) => `<span>${escT(x)}</span>`).join('')}</div>
  `;
  const dismiss = () => {
    if (div.dataset.closing) return;
    div.dataset.closing = '1';
    div.style.opacity = '0';
    div.style.transform = 'translateY(-6px)';
    div.style.transition = 'opacity 0.22s ease, transform 0.22s ease';
    setTimeout(() => div.remove(), 230);
  };
  div.addEventListener('click', dismiss);
  elToastRoot.appendChild(div);
  setTimeout(dismiss, 4200);
}

function persist() {
  if (!state) return false;
  const ok = saveGame(state);
  if (!ok) {
    const err = getLastSaveError();
    toast(err === 'quota' ? '⚠️ 本地存储空间已满，请先下载 JSON 备份或清理旧槽位！' : '⚠️ 自动存档失败，请手动导出 JSON 备份', 'bad');
  } else {
    markCloudDirty(getActiveSlot());
  }
  return ok;
}

function openConfirmModal(cfg) {
  confirmReturnMode = modalMode;
  pendingConfirm = cfg;
  modalMode = 'confirm';
  renderModal();
}

function updateSoundButtons() {
  const on = isSoundEnabled();
  if (elSoundBtn) elSoundBtn.textContent = on ? '🔊 音效：开' : '🔇 音效：关';
  if (elHeaderSound) elHeaderSound.textContent = on ? '🔊' : '🔇';
}

function renderAside() {
  if (!state) {
    elAsideSummary.innerHTML = '尚未创建球员';
    elAsideLog.innerHTML = '<li class="ticker-empty">开启生涯后，这里将滚动显示训练突破、转会传闻与赛场高光。</li>';
    return;
  }
  const ovr = calcOvr(state.player);
  elAsideSummary.innerHTML = `
    <div><strong>${state.player.name}</strong> · OVR <span style="color:var(--accent)">${ovr}</span></div>
    <div style="font-size:11.5px;color:var(--ink-muted)">${state.player.age}岁 · ${state.club.name}</div>
    <div style="font-size:11.5px;color:var(--ink-muted)">存款 ${formatMoney(state.player.cash)} · 进球 ${state.careerStats.goals} · 助攻 ${state.careerStats.assists}</div>
  `;
  elAsideLog.innerHTML = state.logs.slice(0, 12).map((l) => `
    <li class="ticker-item"><span class="ticker-date tabular">${l.date.slice(5)}</span>${l.text}</li>
  `).join('');
}

function renderModal() {
  if (!modalMode) {
    elModal.classList.add('hidden');
    elModal.innerHTML = '';
    return;
  }
  elModal.classList.remove('hidden');
  if (modalMode === 'prematch' && preMatchFixture) {
    elModal.innerHTML = renderPreMatchModal(state, preMatchFixture, selectedTactic, selectedPress, selectedMatchPos);
  } else if (modalMode === 'match' && liveMatch) {
    elModal.innerHTML = renderLiveMatchModal(state, liveMatch);
  } else if (modalMode === 'event' && state?.pendingEvent) {
    elModal.innerHTML = renderCareerEventModal(state.pendingEvent, lastEventOutcome);
  } else if (modalMode === 'season' && state?.pendingSeasonSummary) {
    elModal.innerHTML = renderSeasonSummaryModal(state.pendingSeasonSummary);
  } else if (modalMode === 'skillDraft' && state?.pendingSkillDraft) {
    elModal.innerHTML = renderSkillDraftModal(state.pendingSkillDraft);
  } else if (modalMode === 'retire' && state?.retirementSummary) {
    elModal.innerHTML = renderRetirementModal(state.retirementSummary, state);
  } else if (modalMode === 'nego' && negoOffer) {
    elModal.innerHTML = renderOfferNegoModal(state, negoOffer, negoTerms);
  } else if (modalMode === 'natCall' && preMatchFixture) {
    elModal.innerHTML = renderNatCallModal(state, preMatchFixture);
  } else if (modalMode === 'callup' && state?.pendingFirstTeamCall) {
    elModal.innerHTML = renderCallUpModal(state, state.pendingFirstTeamCall);
  } else if (modalMode === 'injuryChoice' && state?.pendingInjuryChoice) {
    elModal.innerHTML = renderInjuryChoiceModal(state);
  } else if (modalMode === 'confirm' && pendingConfirm) {
    elModal.innerHTML = renderConfirmModal(pendingConfirm);
  } else if (modalMode === 'propose' && proposePartnerId && state) {
    const pt = (state.partners || []).find((x) => x.id === proposePartnerId);
    elModal.innerHTML = pt ? renderProposeModal(state, pt) : '';
    if (!pt) modalMode = null;
  } else if (modalMode === 'changelog') {
    elModal.innerHTML = renderChangelogModal();
  } else if (modalMode === 'natSquadPreview' && state && previewNatCode) {
    elModal.innerHTML = renderNatSquadPreviewModal(state, previewNatCode);
  } else if (modalMode === 'menu') {
    const cloudInfo = {
      cfg: getCloudConfig(),
      session: getCloudSession(),
      cfgOpen: cloudState.cfgOpen,
      busy: cloudState.busy,
      remoteSlots: cloudState.remoteSlots,
      lastError: cloudState.lastError,
      lastMsg: cloudState.lastMsg,
      autoSync: getAutoCloudSync(),
      autoStatus: cloudState.autoStatus,
    };
    elModal.innerHTML = renderMenuModal(isSoundEnabled(), loadCoachArchives(), state, listSaveSlots(), getActiveSlot(), getAutoBackup(), cloudInfo, getPreMatchSnapshot());
  } else if (modalMode === 'fmPick') {
    elModal.innerHTML = renderFmClubPicker(loadCoachArchives(), state?.player || null, state?.empire?.ownedClub || null, fmPickFilter);
  } else if (modalMode === 'fm' && fmState) {
    elModal.innerHTML = renderFmModal(fmState);
  } else {
    modalMode = null;
    elModal.classList.add('hidden');
    elModal.innerHTML = '';
  }
}

function render() {
  updateSoundButtons();
  renderAside();

  if (!state) {
    elHeader.classList.add('hidden');
    elBottomWrap.classList.add('hidden');
    elBottomNav.classList.add('hidden');
    const cloudInfo = {
      cfg: getCloudConfig(),
      session: getCloudSession(),
    };
    try {
      elContent.innerHTML = screenMode === 'setup'
        ? renderSetupScreen(setupState, listSaveSlots(), getActiveSlot())
        : renderCoverScreen(setupState, listSaveSlots(), getActiveSlot(), cloudInfo);
    } catch (err) {
      console.error('[CoverRenderError]', err);
      elContent.innerHTML = `<div class="card" style="margin:16px"><div class="badge-navy">启动异常</div><p class="small muted mt-8">${String(err?.message || err).slice(0, 180)}</p><button class="btn btn-sm btn-orange mt-8" data-action="enter-setup" type="button">直接开启新档</button></div>`;
    }
    renderModal();
    return;
  }

  elHeader.classList.remove('hidden');
  elBottomWrap.classList.remove('hidden');
  elBottomNav.classList.remove('hidden');

  elHeaderTitle.textContent = getTabTitle(state.activeTab);
  elHeaderDate.textContent = formatDate(state.date);
  elHeaderStatus.textContent = state.godMode
    ? '⚡炸鱼无敌'
    : state.retired
      ? '已退役'
      : state.player.age <= 18
        ? '青训期'
        : state.player.age <= 24
          ? '上升期'
          : state.player.age <= 31
            ? '巅峰期'
            : '老将期';

  document.querySelectorAll('#bottom-nav .nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
  });

  try {
    if (state.activeTab === 'attr') elContent.innerHTML = renderAttrTab(state);
    else if (state.activeTab === 'club') elContent.innerHTML = renderClubTab(state);
    else if (state.activeTab === 'calendar') elContent.innerHTML = renderCalendarTab(state);
    else if (state.activeTab === 'national') elContent.innerHTML = renderNationalTab(state);
    else if (state.activeTab === 'myclub') elContent.innerHTML = renderMyClubTab(state);
    else if (state.activeTab === 'profile') elContent.innerHTML = renderProfileTab(state);
  } catch (err) {
    console.error('[RenderError]', err);
    elContent.innerHTML = `<div class="card"><div class="badge-navy">界面渲染异常</div><p class="small muted mt-8">${String(err?.message || err).slice(0, 180)}</p><button class="btn btn-sm btn-orange mt-8" data-action="save-now" type="button">保存当前状态</button></div>`;
  }

  elPrimaryBtn.textContent = getPrimaryBarLabel(state);
  elPrimaryBtn.classList.toggle('match-ready', Boolean(getNextFixture(state)));

  renderModal();
}

function getNatCampKey(fixture) {
  if (!fixture) return '';
  if (['intl_group', 'intl', 'olympic_group', 'olympic', 'youth_nat_group', 'youth_nat'].includes(fixture.cupGroup)) {
    return `tour_${fixture.tourYear || ''}_${fixture.cupLabel || 'intl'}`;
  }
  return `win_${(fixture.date || '').slice(0, 7)}`;
}

// 同一期大赛（小组赛1/2/3轮及后续淘汰赛）或同一国际比赛周，接受过一次大名单征召后不再重复弹窗！
function shouldPromptNatCall(state, fixture) {
  if (!fixture?.isNationalMatch) return false;
  const key = getNatCampKey(fixture);
  if (state.acceptedNatCamps && state.acceptedNatCamps.includes(key)) return false;
  if (['intl_group', 'intl', 'olympic_group', 'olympic', 'youth_nat_group', 'youth_nat'].includes(fixture.cupGroup)) {
    const alreadyInTour = (state.fixtures || []).some(
      (f) => f.played && !f.skipped && ['intl_group', 'intl', 'olympic_group', 'olympic', 'youth_nat_group', 'youth_nat'].includes(f.cupGroup) && f.cupLabel === fixture.cupLabel
    );
    if (alreadyInTour) return false;
  }
  return true;
}

function handleAdvanceAlerts(adv) {
  if (!adv) return;
  if (adv.executedTransfer) {
    SFX.ssr();
    toast(`🎉 预签合同正式生效！欢迎加盟【${adv.executedTransfer.clubName}】！`, 'gold');
  } else if (adv.windowAlerts && adv.windowAlerts.length) {
    toast(adv.windowAlerts[adv.windowAlerts.length - 1], 'gold');
  }
}

function openNextMatchFlow() {
  if (!state) return;
  if (state.retired) {
    modalMode = 'retire';
    renderModal();
    return;
  }
  if (state.pendingInjuryChoice) {
    modalMode = 'injuryChoice';
    SFX.event();
    renderModal();
    return;
  }
  if (state.pendingFirstTeamCall) {
    modalMode = 'callup';
    SFX.event();
    renderModal();
    return;
  }
  // 正在国家队/国青/国奥/奥运会/亚运会集训期间：自动代踢并跳过所有撞期的俱乐部比赛，绝不双线分身！
  const campSkipped = skipClubMatchesForNatCamp(state);
  if (campSkipped.length) {
    toast(`✈️ 为国征战【${state.activeNatCamp?.label || '国家队'}】，期间 ${campSkipped.length} 场撞期俱乐部赛已由队友代踢缺阵！`, 'gold');
  }
  const nextFix = getNextFixture(state);
  if (!nextFix) {
    const summary = finalizeSeason(state);
    SFX.levelUp();
    modalMode = 'season';
    persist();
    render();
    return;
  }

  // 自动快进日期到比赛日（每天获得日常训练经验入池）
  const curDate = new Date(state.date);
  const fixDate = new Date(nextFix.date);
  const diffDays = Math.max(0, Math.round((fixDate - curDate) / 86400000));
  if (diffDays > 0) {
    const adv = advanceDays(state, Math.min(diffDays, 40));
    handleAdvanceAlerts(adv);
    if (adv.triggeredCallUp) {
      SFX.ssr();
      modalMode = 'callup';
      persist();
      render();
      toast(`🌟 收到【${adv.triggeredCallUp.clubName}】临时抽调函！`, 'gold');
      return;
    }
    if (adv.triggeredEvent) {
      SFX.event();
      lastEventOutcome = null;
      modalMode = 'event';
      persist();
      render();
      toast(`训练获得 +${adv.xpGained} 经验，触发新事件！`, 'gold');
      return;
    }
    if (adv.xpGained > 0) {
      toast(`备战 ${diffDays} 天，经验池 +${adv.xpGained}${adv.leveledUp ? ` · 升级+${adv.leveledUp}!` : ''}`, 'good');
    }
  }

  // 如果该场已被标记跳过且不是焦点战，直接模拟
  if (nextFix.skipped && !nextFix.isKey) {
    const { result } = quickSimulateMatch(state, nextFix);
    SFX.whistle();
    toastScoreCard(nextFix, result, { tag: '⏭ 跳过模拟' });
    persist();
    render();
    return;
  }

  // 如果该场是国家队新一期征召（尚未入队大名单），才弹出「接受 / 婉拒征召」；已在名单内直接进赛前部署！
  if (shouldPromptNatCall(state, nextFix)) {
    preMatchFixture = nextFix;
    modalMode = 'natCall';
    SFX.event();
    persist();
    render();
    return;
  }

  preMatchFixture = nextFix;
  selectedMatchPos = state?.club?.assignedPos || state?.player?.position || null;
  modalMode = 'prematch';
  persist();
  render();
}

function startLiveMatch(fixture) {
  if ((state?.player?.injuryDays || 0) > 0) {
    SFX.miss();
    toast(`🏥 你仍在伤缺中（剩余 ${state.player.injuryDays} 天），队医禁止登场！请选「伤缺观战（队友代踢）」或先休养/治疗！`, 'bad');
    return;
  }
  const banLeft = getSuspendMatchesLeft(state, fixture);
  if (banLeft > 0) {
    const bLabel = getSuspendBucketLabel(getFixtureSuspendBucket(fixture));
    SFX.miss();
    toast(`🟥 你仍在红牌停赛中（${bLabel}剩余 ${banLeft} 场），禁止登场！请选「停赛观战（队友代踢）」！`, 'bad');
    return;
  }
  const pressCtx = applyPreMatchPress(state, fixture, selectedPress);
  savePreMatchSnapshot(state, fixture, getActiveSlot());
  if (pressCtx.createdNemesis) {
    SFX.ssr();
    toast(`⚔️ 诞生一生之敌：【${pressCtx.createdNemesis.name}】(${fixture.oppShort})！`, 'gold');
  } else if (pressCtx.trashTalked) {
    SFX.event();
    toast(pressCtx.msg, 'gold');
  } else {
    SFX.whistle();
  }
  liveMatch = createMatchSession(state, fixture, selectedTactic, pressCtx, selectedMatchPos);
  stepMatchToNextEvent(state, liveMatch);
  modalMode = 'match';
  persist();
  renderModal();
}

async function handleAction(action, target) {
  // ===== 秘密开关彩蛋（连点 5 次解锁） =====
  if (action === 'secret-tap') {
    clearTimeout(secretTapTimer);
    secretTapCount += 1;
    secretTapTimer = setTimeout(() => { secretTapCount = 0; }, 2200);
    if (secretTapCount >= 5) {
      secretTapCount = 0;
      if (!state) {
        toast('💡 请先进入生涯存档后再连点顶栏标题或菜单版本号解锁秘密控制台！', 'gold');
        return;
      }
      state.secretUnlocked = true;
      SFX.ssr();
      modalMode = 'menu';
      persist();
      render();
      toast('🔓 秘密控制台已解锁！可开关【炸鱼无敌】与【场外生活】', 'gold');
    }
    return;
  }

  // ===== 开局创建与抽卡 =====
  if (action === 'continue-saved') {
    const curSlot = getActiveSlot();
    const loaded = loadGame(curSlot);
    if (!loaded) {
      setupState.hasSaved = false;
      setupState.savedHint = '';
      toast(`槽位 ${curSlot} 暂无存档，请选择其他槽位或开新档`, 'bad');
      render();
      return;
    }
    SFX.click();
    state = loaded;
    refreshSquadRole(state);
    persist();
    render();
    resetScrollTop();
    toast(`欢迎回到槽位 ${curSlot}：【${state.player.name}】！`, 'good');
    return;
  }
  if (action === 'setup-random-name') {
    SFX.click();
    setupState.name = randomPlayerName(setupState.natCode);
    render();
    return;
  }
  if (action === 'setup-pos') {
    SFX.click();
    setupState.position = target.dataset.pos;
    setupState.secondaryPositions = (setupState.secondaryPositions || []).filter((c) => c !== setupState.position);
    setupState.physical = rollPhysical(setupState.position);
    setupState.startingSkills = rollStartingSkills(setupState.position, 4);
    setupState.skillRerollsLeft = 2;
    render();
    return;
  }
  if (action === 'setup-extra-nat') {
    const code = target.dataset.code;
    if (!code || code === setupState.natCode) return;
    if (!Array.isArray(setupState.extraNatCodes)) setupState.extraNatCodes = [];
    const idx = setupState.extraNatCodes.indexOf(code);
    if (idx >= 0) {
      setupState.extraNatCodes.splice(idx, 1);
      SFX.click();
    } else if (setupState.extraNatCodes.length >= 12) {
      SFX.miss();
      toast('开局最多额外勾选 12 个国籍（后续也可在外国踢满 5 季继续入籍）！', 'bad');
      return;
    } else {
      setupState.extraNatCodes.push(code);
      SFX.click();
    }
    setupState.secondNatCode = setupState.extraNatCodes[0] || '';
    render();
    return;
  }
  if (action === 'setup-sec-pos') {
    const code = target.dataset.pos;
    if (code === setupState.position) return;
    if (!Array.isArray(setupState.secondaryPositions)) setupState.secondaryPositions = [];
    const idx = setupState.secondaryPositions.indexOf(code);
    if (idx >= 0) {
      setupState.secondaryPositions.splice(idx, 1);
      SFX.click();
    } else if (setupState.secondaryPositions.length >= 3) {
      SFX.miss();
      toast('最多只能选择 3 个副位置（副1/副2/副3）！', 'bad');
      return;
    } else {
      setupState.secondaryPositions.push(code);
      SFX.click();
    }
    render();
    return;
  }
  if (action === 'setup-roll-skills') {
    if (setupState.skillRerollsLeft <= 0) return;
    setupState.skillRerollsLeft -= 1;
    SFX.flip();
    setupState.startingSkills = rollStartingSkills(setupState.position, 4);
    render();
    toast('已重新抽取 4 个位置专属初始技能！', 'gold');
    return;
  }
  if (action === 'setup-roll-physical') {
    SFX.flip();
    setupState.physical = rollPhysical(setupState.position);
    toast(`体检结果：${setupState.physical.bodyTypeName} · ${setupState.physical.preferredFootName} · ${setupState.physical.injuryTraitName}`);
    render();
    return;
  }
  if (action === 'setup-roll-family') {
    if (setupState.isFamilyRolling) return;
    if (setupState.family && setupState.familyRerollsLeft <= 0) return;
    if (setupState.family) setupState.familyRerollsLeft -= 1;
    setupState.isFamilyRolling = true;
    SFX.flip();
    render();
    let ticks = 0;
    const timer = setInterval(() => {
      setupState.family = FAMILY_BACKGROUNDS[Math.floor(Math.random() * FAMILY_BACKGROUNDS.length)];
      ticks += 1;
      if (ticks >= 6) {
        clearInterval(timer);
        setupState.family = rollFamily();
        setupState.isFamilyRolling = false;
        if (setupState.family.rarity === 'SSR') {
          SFX.ssr();
          toast(`${setupState.family.icon} 天胡开局！出身【${setupState.family.name}】！`, 'gold');
        } else {
          SFX.flip();
          toast(`${setupState.family.icon} 抽中家庭出身：【${setupState.family.name}】`);
        }
      }
      render();
    }, 75);
    return;
  }
  if (action === 'setup-roll') {
    if (setupState.isRolling) return;
    if (setupState.academy && setupState.rerollsLeft <= 0) return;
    if (setupState.academy) setupState.rerollsLeft -= 1;
    setupState.isRolling = true;
    SFX.flip();
    render();
    let ticks = 0;
    const timer = setInterval(() => {
      setupState.academy = ACADEMIES[Math.floor(Math.random() * ACADEMIES.length)];
      ticks += 1;
      if (ticks >= 7) {
        clearInterval(timer);
        setupState.academy = rollAcademy(false);
        setupState.isRolling = false;
        if (setupState.academy.rarity === 'SSR') {
          SFX.ssr();
          toast(`🌟 欧皇降临！抽中传说青训【${setupState.academy.name}】！`, 'gold');
        } else if (setupState.academy.rarity === 'SR') {
          SFX.upgrade();
          toast(`抽中顶级青训【${setupState.academy.name}】！`, 'good');
        } else {
          SFX.flip();
          toast(`抽中【${RARITY_META[setupState.academy.rarity].label}】${setupState.academy.name}！`);
        }
      }
      render();
    }, 75);
    return;
  }
  if (action === 'setup-start') {
    if (!setupState.academy || !setupState.family) return;
    const launchNewCareer = (targetSlot, autoMovedFrom = null, overwriteExisting = false) => {
      if (overwriteExisting) backupSlotBeforeOverwrite(targetSlot);
      setActiveSlot(targetSlot);
      SFX.whistle();
      state = createNewCareer({
        name: setupState.name,
        natCode: setupState.natCode,
        secondNatCode: setupState.secondNatCode,
        extraNatCodes: setupState.extraNatCodes || [],
        position: setupState.position,
        secondaryPositions: setupState.secondaryPositions || [],
        academy: setupState.academy,
        family: setupState.family,
        physical: setupState.physical,
        startingSkills: setupState.startingSkills,
      });
      persist();
      render();
      resetScrollTop();
      if (autoMovedFrom) {
        toast(`🛡️ 槽位 ${autoMovedFrom} 已有老档，已自动将新档存入空【槽位 ${targetSlot}】，老档完好无损！`, 'gold');
      } else {
        toast(`欢迎加盟 ${state.club.name}（槽位 ${targetSlot}）！点击下方「下一场比赛」开启征程`, 'good');
      }
    };
    const curSlot = getActiveSlot();
    if (slotHasData(curSlot)) {
      const existing = loadGame(curSlot);
      const emptySlot = findFirstEmptySlot();
      if (emptySlot) {
        // 保护老档铁律：只要还有空槽位，开新档绝对不覆盖老档，自动落入空槽位！
        launchNewCareer(emptySlot, curSlot, false);
        return;
      }
      openConfirmModal({
        title: `⚠️ 三个槽位均已占满`,
        desc: `槽位 ${curSlot} 已有存档【${existing?.player?.name || '旧球员'} · ${existing?.player?.age || 15}岁】。确认覆盖吗？（系统会自动留一份安全备份，也可先取消去菜单导 JSON）`,
        confirmLabel: `覆盖槽位 ${curSlot} 开新档`,
        danger: true,
        onConfirm: () => launchNewCareer(curSlot, null, true),
      });
      return;
    }
    launchNewCareer(curSlot, null, false);
    return;
  }

  // ===== 通用菜单与弹窗 =====
  if (action === 'close-season-to-skills') {
    SFX.click();
    state.pendingSeasonSummary = null;
    if (state.pendingSkillDraft) {
      modalMode = 'skillDraft';
    } else {
      modalMode = null;
    }
    persist();
    render();
    return;
  }
  if (action === 'pick-season-skill') {
    const res = applySeasonSkillDraft(state, target.dataset.id, Number(target.dataset.lv));
    if (res.ok) {
      SFX.ssr();
      toast(`🎉 掌握【${res.skill.name} · ${res.tierLabel} Lv.${res.lv}】！`, 'gold');
    }
    modalMode = null;
    persist();
    render();
    return;
  }
  if (action === 'cover-new-game') {
    SFX.click();
    screenMode = 'setup';
    render();
    resetScrollTop();
    return;
  }
  if (action === 'cover-back') {
    SFX.click();
    screenMode = 'cover';
    render();
    resetScrollTop();
    return;
  }
  if (action === 'cover-load-local') {
    SFX.click();
    modalMode = 'menu';
    renderModal();
    return;
  }
  if (action === 'cover-load-cloud') {
    SFX.click();
    modalMode = 'menu';
    renderModal();
    const sess = getCloudSession();
    if (sess && getCloudConfig().configured) refreshCloudSlotsUi(true);
    setTimeout(() => {
      document.getElementById('cloud-save-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return;
  }
  if (action === 'open-changelog') {
    SFX.click();
    changelogReturnMode = modalMode;
    modalMode = 'changelog';
    renderModal();
    return;
  }
  if (action === 'force-app-update') {
    SFX.click();
    if (state) persist();
    let remoteVer = '';
    const localVer = typeof window.__GP_BUILD__ === 'string' ? window.__GP_BUILD__ : '';
    try {
      const vr = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (vr.ok) {
        const vj = await vr.json();
        if (vj && vj.version) remoteVer = String(vj.version);
      }
    } catch {}
    if (remoteVer && localVer && remoteVer === localVer) {
      toast(`✅ 线上当前已是最新版本（${remoteVer}），正在强制重载页面…`, 'gold');
    } else if (remoteVer) {
      toast(`🔄 发现线上新版 ${remoteVer}，正在彻底清缓存并直拉新版（不删存档）…`, 'gold');
    } else {
      toast('🔄 正在彻底清缓存并拉取最新版（不会删存档）…', 'gold');
    }
    const jobs = [];
    try {
      // 通知仍驻留内存的 Safari 旧 Service Worker 线程自毁清库，避免仅靠 unregister 假刷新！
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        const nukeAck = new Promise((resolve) => {
          const done = setTimeout(resolve, 1000);
          try {
            const mc = new MessageChannel();
            mc.port1.onmessage = () => { clearTimeout(done); resolve(); };
            navigator.serviceWorker.controller.postMessage({ type: 'NUKE_CACHE_AND_UNREGISTER' }, [mc.port2]);
          } catch {
            clearTimeout(done);
            resolve();
          }
        });
        jobs.push(nukeAck);
      }
      if ('serviceWorker' in navigator) {
        jobs.push(navigator.serviceWorker.getRegistrations().then((rs) => Promise.all(rs.map((r) => r.unregister()))).catch(() => {}));
      }
      if ('caches' in window) {
        jobs.push(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).catch(() => {}));
      }
    } catch {}
    await Promise.all(jobs);
    const nextQuery = `?${remoteVer ? `b=${encodeURIComponent(remoteVer)}&` : ''}t=${Date.now()}`;
    try { await fetch(`${location.pathname}${nextQuery}`, { cache: 'reload' }); } catch {}
    location.replace(`${location.pathname}${nextQuery}`);
    return;
  }
  if (action === 'close-modal') {
    SFX.click();
    if (modalMode === 'changelog' && changelogReturnMode === 'menu') {
      modalMode = 'menu';
      changelogReturnMode = null;
      renderModal();
      return;
    }
    if (modalMode === 'event' && state?.pendingEvent && !lastEventOutcome) return;
    if (modalMode === 'injuryChoice' && state?.pendingInjuryChoice) return;
    if (modalMode === 'season') state.pendingSeasonSummary = null;
    if (modalMode === 'confirm') {
      const prev = confirmReturnMode;
      pendingConfirm = null;
      confirmReturnMode = null;
      modalMode = prev && prev !== 'confirm' ? prev : null;
      lastEventOutcome = null;
      renderModal();
      return;
    }
    modalMode = null;
    lastEventOutcome = null;
    persist();
    render();
    return;
  }
  if (action === 'confirm-dialog-yes') {
    const fn = pendingConfirm?.onConfirm;
    pendingConfirm = null;
    confirmReturnMode = null;
    modalMode = null;
    if (typeof fn === 'function') fn();
    else renderModal();
    return;
  }
  if (action === 'prompt-restart-career') {
    openConfirmModal({
      title: '⚠️ 清空当前槽位存档',
      desc: `确定清空【槽位 ${getActiveSlot()}】的当前生涯并重新开局吗？该操作不可撤销，建议先下载 JSON 备份。`,
      confirmLabel: '确定清空重开',
      danger: true,
      onConfirm: () => handleAction('restart-career'),
    });
    return;
  }
  if (action === 'new-career-empty-slot') {
    const emptySlot = findFirstEmptySlot();
    if (!emptySlot) {
      toast('3 个存档槽位均已占满，请先在菜单中清理一个槽位或导出备份', 'bad');
      return;
    }
    // 切换去空槽位前先把当前进度稳妥保存！
    if (state) persist();
    setActiveSlot(emptySlot);
    state = null;
    liveMatch = null;
    preMatchFixture = null;
    modalMode = null;
    setupState.hasSaved = false;
    setupState.savedHint = '';
    setupState.physical = rollPhysical(setupState.position);
    setupState.startingSkills = rollStartingSkills(setupState.position, 4);
    setupState.skillRerollsLeft = 2;
    setupState.family = null;
    setupState.familyRerollsLeft = 2;
    setupState.academy = null;
    setupState.rerollsLeft = 2;
    setupState.name = randomPlayerName(setupState.natCode);
    SFX.click();
    render();
    resetScrollTop();
    toast(`已切至空【槽位 ${emptySlot}】，老档已完整保留！`, 'good');
    return;
  }
  if (action === 'restore-prematch-snapshot') {
    const res = restorePreMatchSnapshot();
    if (!res.ok) {
      toast(res.reason || '恢复赛前快照失败', 'bad');
      return;
    }
    state = res.state;
    refreshSquadRole(state);
    liveMatch = null;
    preMatchFixture = null;
    modalMode = null;
    SFX.ssr();
    toast(`⏪ 已恢复赛前快照（槽位 ${res.slot} · ${res.date} ${res.matchLabel}）！`, 'gold');
    render();
    resetScrollTop();
    return;
  }
  if (action === 'cloud-toggle-cfg') {
    cloudState.cfgOpen = !cloudState.cfgOpen;
    cloudState.lastError = '';
    renderModal();
    return;
  }
  if (action === 'cloud-save-cfg') {
    const url = document.getElementById('cloud-cfg-url')?.value || '';
    const key = document.getElementById('cloud-cfg-key')?.value || '';
    const res = saveCloudConfig(url, key);
    if (!res.ok) {
      cloudState.lastError = res.reason;
      renderModal();
      return;
    }
    cloudState.cfgOpen = false;
    cloudState.lastError = '';
    cloudState.lastMsg = 'Supabase 配置已保存到本机，请登录或注册账号！';
    SFX.click();
    renderModal();
    return;
  }
  if (action === 'cloud-clear-cfg') {
    clearCloudConfig();
    cloudState.remoteSlots = [];
    cloudState.loadedForUserId = '';
    cloudState.cfgOpen = false;
    cloudState.lastError = '';
    cloudState.lastMsg = '已清除本机云存档配置';
    renderModal();
    return;
  }
  if (action === 'cloud-signin' || action === 'cloud-signup') {
    const email = document.getElementById('cloud-auth-email')?.value || '';
    const pw = document.getElementById('cloud-auth-pw')?.value || '';
    cloudState.busy = true;
    cloudState.lastError = '';
    cloudState.lastMsg = '';
    renderModal();
    const res = action === 'cloud-signup' ? await cloudSignUp(email, pw) : await cloudSignIn(email, pw);
    cloudState.busy = false;
    if (!res.ok) {
      cloudState.lastError = res.reason || '认证失败';
      renderModal();
      return;
    }
    if (res.needEmailConfirm) {
      cloudState.lastMsg = res.reason;
      renderModal();
      return;
    }
    cloudState.lastMsg = `已登录：${res.session?.user?.email || email}`;
    SFX.levelUp();
    await refreshCloudSlotsUi(true);
    return;
  }
  if (action === 'cloud-reset-pw') {
    const email = document.getElementById('cloud-auth-email')?.value || '';
    cloudState.busy = true;
    cloudState.lastError = '';
    cloudState.lastMsg = '';
    renderModal();
    const res = await cloudResetPassword(email);
    cloudState.busy = false;
    if (!res.ok) cloudState.lastError = res.reason;
    else cloudState.lastMsg = res.reason;
    renderModal();
    return;
  }
  if (action === 'cloud-toggle-auto') {
    const next = setAutoCloudSync(!getAutoCloudSync());
    cloudState.autoPausedByConflict = false;
    cloudState.lastMsg = next ? '已开启自动上传（点「💾 立即存档」立刻同步；否则每 5 分钟自动保存并上传）' : '已关闭自动上传（仍可随时手动上传/拉取）';
    SFX.click();
    renderModal();
    return;
  }
  if (action === 'cloud-signout') {
    await cloudSignOut();
    cloudState.remoteSlots = [];
    cloudState.loadedForUserId = '';
    cloudState.lastError = '';
    cloudState.lastMsg = '已退出云端账号';
    renderModal();
    return;
  }
  if (action === 'cloud-refresh') {
    await refreshCloudSlotsUi(false);
    return;
  }
  if (action === 'cloud-upload-slot') {
    const slotNum = Number(target.dataset.slot || 0);
    if (slotNum === getActiveSlot() && state) persist();
    const payload = slotNum === 0 ? loadCoachArchives() : loadGame(slotNum);
    if (slotNum !== 0 && !payload) {
      cloudState.lastError = `本地槽位 ${slotNum} 为空，无法上传`;
      renderModal();
      return;
    }
    const doUpload = async (force) => {
      cloudState.busy = true;
      cloudState.lastError = '';
      cloudState.lastMsg = '';
      renderModal();
      const res = await cloudUploadSlot(slotNum, payload, { force });
      cloudState.busy = false;
      if (res.conflict) {
        const rmTime = String(res.remote?.updated_at || '').slice(0, 16).replace('T', ' ');
        openConfirmModal({
          title: '云端已有较新存档',
          desc: `${slotNum === 0 ? '教练档案包' : `槽位 ${slotNum}`} 在云端有另一设备保存的版本（${res.remote?.label || ''} · ${rmTime}）。是否强行用本机进度覆盖云端？`,
          danger: true,
          confirmLabel: '强行覆盖云端',
          onConfirm: () => { modalMode = 'menu'; doUpload(true); },
        });
        return;
      }
      if (!res.ok) {
        cloudState.lastError = res.reason || '上传失败';
        renderModal();
        return;
      }
      SFX.click();
      cloudState.autoDirty = false;
      cloudState.autoPendingSlot = null;
      cloudState.autoPausedByConflict = false;
      cloudState.autoStatus = { state: 'ok', time: fmtNowHms(), msg: `已同步槽位 ${slotNum}` };
      cloudState.lastMsg = `${slotNum === 0 ? '教练档案包' : `槽位 ${slotNum}`} 已同步上传至云端！`;
      await refreshCloudSlotsUi(true);
    };
    await doUpload(false);
    return;
  }
  if (action === 'cloud-download-slot') {
    const slotNum = Number(target.dataset.slot || 0);
    cloudState.busy = true;
    cloudState.lastError = '';
    cloudState.lastMsg = '';
    renderModal();
    const res = await cloudDownloadSlot(slotNum);
    cloudState.busy = false;
    if (!res.ok) {
      cloudState.lastError = res.reason || '拉取失败';
      renderModal();
      return;
    }
    if (slotNum === 0) {
      saveCoachArchivesBulk(res.payload);
      cloudState.lastMsg = `已拉取云端教练档案（${Array.isArray(res.payload) ? res.payload.length : 0} 份）！`;
      SFX.ssr();
      renderModal();
      return;
    }
    if (!res.payload?.player || !res.payload?.club) {
      cloudState.lastError = '云端存档格式异常';
      renderModal();
      return;
    }
    if (slotHasData(slotNum)) backupSlotBeforeOverwrite(slotNum);
    saveGame(res.payload, slotNum);
    if (slotNum === getActiveSlot()) {
      state = res.payload;
      refreshSquadRole(state);
      liveMatch = null;
      preMatchFixture = null;
      render();
    }
    SFX.ssr();
    cloudState.lastMsg = `已拉取云端槽位 ${slotNum}（${res.payload.player.name}）并覆盖本机（原档已自动备份）！`;
    renderModal();
    return;
  }
  if (action === 'cloud-upload-all') {
    if (state) persist();
    cloudState.busy = true;
    cloudState.lastError = '';
    cloudState.lastMsg = '';
    renderModal();
    let okCount = 0;
    const conflicts = [];
    for (const sNum of [1, 2, 3, 0]) {
      const payload = sNum === 0 ? loadCoachArchives() : loadGame(sNum);
      if (sNum === 0 ? (!Array.isArray(payload) || !payload.length) : !payload) continue;
      const res = await cloudUploadSlot(sNum, payload, { force: false });
      if (res.conflict) conflicts.push(sNum === 0 ? '教练档案' : `槽位${sNum}`);
      else if (res.ok) okCount += 1;
      else { cloudState.busy = false; cloudState.lastError = res.reason || '批量上传失败'; renderModal(); return; }
    }
    cloudState.busy = false;
    if (conflicts.length) {
      cloudState.lastError = `以下项云端有较新版本，已跳过防覆盖（如需覆盖请单独点「上传」）：${conflicts.join('、')}`;
    }
    cloudState.lastMsg = `已成功上传 ${okCount} 项至云端！`;
    SFX.levelUp();
    await refreshCloudSlotsUi(true);
    return;
  }
  if (action === 'cloud-download-all') {
    cloudState.busy = true;
    cloudState.lastError = '';
    cloudState.lastMsg = '';
    renderModal();
    const listRes = await cloudListSlots();
    if (!listRes.ok) {
      cloudState.busy = false;
      cloudState.lastError = listRes.reason || '获取云端列表失败';
      renderModal();
      return;
    }
    let pulled = 0;
    for (const rm of (listRes.slots || [])) {
      const dl = await cloudDownloadSlot(rm.slot);
      if (!dl.ok) continue;
      if (rm.slot === 0) {
        saveCoachArchivesBulk(dl.payload);
        pulled += 1;
      } else if (dl.payload?.player && dl.payload?.club) {
        if (slotHasData(rm.slot)) backupSlotBeforeOverwrite(rm.slot);
        saveGame(dl.payload, rm.slot);
        if (rm.slot === getActiveSlot()) {
          state = dl.payload;
          refreshSquadRole(state);
          liveMatch = null;
          preMatchFixture = null;
        }
        pulled += 1;
      }
    }
    cloudState.busy = false;
    cloudState.remoteSlots = listRes.slots || [];
    cloudState.lastMsg = `已从云端拉取 ${pulled} 项存档（被覆盖的本地档已自动备份）！`;
    SFX.ssr();
    render();
    renderModal();
    return;
  }
  if (action === 'restore-auto-backup') {
    const bk = getAutoBackup();
    if (!bk) {
      toast('暂无可恢复的自动安全备份', 'bad');
      return;
    }
    const emptySlot = findFirstEmptySlot();
    const targetSlot = emptySlot || getActiveSlot();
    if (state) persist();
    const res = restoreAutoBackup(targetSlot);
    if (!res.ok) {
      toast(res.reason || '恢复失败', 'bad');
      return;
    }
    state = res.state;
    refreshSquadRole(state);
    modalMode = null;
    SFX.ssr();
    toast(`🛟 已将备份【${res.name}】恢复至槽位 ${res.slot}！`, 'gold');
    render();
    resetScrollTop();
    return;
  }
  if (action === 'slot-switch') {
    const prevSlot = getActiveSlot();
    const nextSlot = Number(target.dataset.slot || 1);
    // 切换前先自动保存当前槽位，避免任何进度丢失！
    if (state && prevSlot !== nextSlot) persist();
    const slot = setActiveSlot(nextSlot);
    const loaded = loadGame(slot);
    liveMatch = null;
    preMatchFixture = null;
    if (loaded) {
      state = loaded;
      refreshSquadRole(state);
      setupState.hasSaved = true;
      setupState.savedHint = `${loaded.player.name} · ${loaded.player.age}岁 · OVR ${calcOvr(loaded.player)}`;
      SFX.click();
      toast(`已切换至槽位 ${slot}：${loaded.player.name}`, 'good');
      modalMode = modalMode === 'menu' ? 'menu' : null;
    } else {
      state = null;
      setupState.hasSaved = false;
      setupState.savedHint = '';
      modalMode = null;
      SFX.click();
      toast(`已切换至空槽位 ${slot}，可直接创建新球员（其他槽位完好无损！）`, 'gold');
    }
    render();
    return;
  }
  if (action === 'export-career-file' && state) {
    try {
      const json = exportCareerJson(state);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `green-pitch-slot${getActiveSlot()}-${state.date || 'backup'}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      SFX.click();
      toast('JSON 存档备份已开始下载！', 'good');
    } catch (err) {
      toast(`导出失败：${err.message}`, 'bad');
    }
    return;
  }
  if (action === 'export-career-copy' && state) {
    const json = exportCareerJson(state);
    navigator.clipboard?.writeText(json).then(
      () => { SFX.click(); toast('备份 JSON 已复制到剪贴板！', 'good'); },
      () => toast('复制失败，请使用下载按钮', 'bad')
    );
    return;
  }
  if (action === 'import-career-text') {
    const raw = document.getElementById('import-career-json')?.value || '';
    const res = importCareerJson(raw, getActiveSlot());
    if (!res.ok) {
      toast(res.reason || '导入失败', 'bad');
      return;
    }
    state = res.state;
    refreshSquadRole(state);
    modalMode = null;
    SFX.ssr();
    toast(`✅ 已成功导入存档至槽位 ${res.slot}：${state.player.name}！`, 'gold');
    render();
    return;
  }
  if (action === 'toggle-sound') {
    setSoundEnabled(!isSoundEnabled());
    SFX.click();
    render();
    return;
  }
  if (action === 'save-now') {
    if (persist()) {
      SFX.click();
      if (getCloudConfig().configured && getCloudSession() && getAutoCloudSync()) {
        toast('💾 本地已保存，正在自动上传云端…', 'good');
        const upRes = await flushAutoCloudUpload({ reason: 'manual' });
        if (upRes?.ok) toast('☁️ 存档已同步上传至云端！', 'gold');
        else if (upRes?.conflict) toast('⚠️ 本地已存；云端有较新版本，已暂停覆盖，请打开菜单确认', 'bad');
        else if (!upRes?.skipped) toast(`⚠️ 本地已存；云端暂未上传：${upRes?.reason || '网络异常'}`, 'bad');
      } else {
        toast('存档已保存至本地浏览器', 'good');
      }
    }
    return;
  }
  if (action === 'restart-career') {
    clearGame();
    state = null;
    liveMatch = null;
    modalMode = null;
    setupState.hasSaved = false;
    setupState.physical = rollPhysical(setupState.position);
    setupState.startingSkills = rollStartingSkills(setupState.position, 4);
    setupState.skillRerollsLeft = 2;
    setupState.family = null;
    setupState.familyRerollsLeft = 2;
    setupState.academy = null;
    setupState.rerollsLeft = 2;
    setupState.name = randomPlayerName(setupState.natCode);
    render();
    resetScrollTop();
    toast('已重置存档，重新抽取你的青训学院吧！');
    return;
  }

  // FM 主帅模式与多槽位/导入备份操作允许在无球员存档时直接触发
  if (!state && action !== 'open-fm-mode' && !action.startsWith('fm-') && !['slot-switch', 'import-career-text', 'confirm-dialog-yes', 'prompt-restart-career', 'new-career-empty-slot', 'restore-auto-backup'].includes(action)) return;

  // ===== 主/二级标签切换 =====
  if (action === 'goto-tab') {
    SFX.click();
    state.activeTab = target.dataset.tab || 'profile';
    if (target.dataset.sub && state.subTabs) state.subTabs[state.activeTab] = target.dataset.sub;
    render();
    resetScrollTop();
    return;
  }
  if (action === 'nl-partner-filter') {
    SFX.click();
    state.nlPartnerFilter = target.dataset.filter || 'all';
    state.nlPartnerExpanded = false;
    render();
    return;
  }
  if (action === 'nl-partner-expand') {
    SFX.click();
    state.nlPartnerExpanded = !state.nlPartnerExpanded;
    render();
    return;
  }
  if (action === 'subtab') {
    SFX.click();
    state.subTabs[target.dataset.main] = target.dataset.sub;
    render();
    return;
  }
  if (action === 'stat-cat') {
    SFX.click();
    state.selectedStatCat = target.dataset.cat;
    render();
    return;
  }
  if (action === 'set-gk-style') {
    const res = setGkStyle(state, target.dataset.style);
    if (!res.ok) {
      toast(res.reason || '切换失败', 'bad');
      return;
    }
    SFX.click();
    persist();
    render();
    toast(`${res.style.icon} 已切换为【${res.style.name}】· OVR ${res.ovr}`, 'gold');
    return;
  }

  // ===== 属性与技能 =====
  if (action === 'upgrade-stat') {
    const res = upgradeStat(state, target.dataset.stat);
    if (res.ok) {
      SFX.upgrade();
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'upgrade-skill') {
    const res = upgradeSkill(state, target.dataset.id);
    if (res.ok) {
      SFX.upgrade();
      toast(`技能升级至 Lv.${res.lv}！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'exchange-skill-pt') {
    const res = exchangeSkillPts(state, target.dataset.kind || 'xp');
    if (res.ok) {
      SFX.upgrade();
      toast(`♻️ 兑换成功：${res.label}！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'upgrade-trainer') {
    const res = upgradeTrainer(state, target.dataset.id);
    if (res.ok) {
      SFX.upgrade();
      toast(`训练师升级至 Lv.${res.lv}！`, 'good');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'train-pos') {
    const res = investPositionTraining(state, target.dataset.pos);
    if (res.ok) {
      SFX.upgrade();
      toast(`熟练度提升至 ${res.fam}！`, 'good');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'toggle-sec-pos') {
    const res = toggleSecondaryPosition(state, target.dataset.pos);
    if (res.ok) {
      SFX.upgrade();
      toast(res.added ? `已装备副位置 ${target.dataset.pos}（副${res.slot}），排兵将自动纳入评估！` : `已移出副位置 ${target.dataset.pos}`, 'good');
      persist();
      render();
    } else {
      SFX.miss();
      toast(res.reason || '操作失败', 'bad');
    }
    return;
  }
  if (action === 'switch-pos') {
    const res = switchMainPosition(state, target.dataset.pos);
    if (res.ok) {
      SFX.click();
      toast('位置切换成功！', 'gold');
      persist();
      render();
    } else {
      toast(res.reason || '切换失败', 'bad');
    }
    return;
  }

  // ===== 俱乐部与世界球员库 =====
  if ((action === 'play-callup-match' || action === 'accept-callup-match') && state.pendingFirstTeamCall) {
    const call = acceptTempCallUp(state);
    if (!call) return;
    const diffDays = Math.max(1, Math.round((new Date(call.fixture.date) - new Date(state.date)) / 86400000));
    const adv = advanceDays(state, Math.min(diffDays, 14), { skipCallUp: true });
    handleAdvanceAlerts(adv);
    call.fixture.date = state.date;
    toast(`已推进 ${diffDays} 天前往【${call.clubName}】报到（训练经验 +${adv.xpGained}）`, 'good');
    preMatchFixture = call.fixture;
    modalMode = 'prematch';
    persist();
    render();
    return;
  }
  if (action === 'decline-callup-match' && state.pendingFirstTeamCall) {
    SFX.click();
    const res = declineTempCallUp(state);
    if (res.ok) {
      modalMode = null;
      persist();
      render();
      toast(`已婉拒【${res.clubName}】临时抽调，留队休整（体能 +15 / 信任 -6）`);
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'request-temp-callup') {
    const res = requestTempCallUp(state, target.dataset.target || null);
    if (res.ok && res.call) {
      SFX.ssr();
      modalMode = 'callup';
      persist();
      render();
      toast(`🙋 自荐成功（${res.chance}%）！收到【${res.call.clubName}】临时抽调！`, 'gold');
    } else {
      SFX.click();
      persist();
      render();
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'tm-interact') {
    const res = interactTeammate(state, target.dataset.id, target.dataset.kind);
    if (res.ok) {
      SFX.click();
      toast(res.msg, target.dataset.kind === 'clash' ? 'gold' : 'good');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'db-filter') {
    SFX.click();
    state.dbFilter = target.dataset.filter;
    render();
    return;
  }
  if (action === 'ask-agent-offers') {
    SFX.click();
    const win = getTransferWindowStatus(state.date);
    const before = state.transferOffers.length;
    maybeGenerateTransferOffers(state, true);
    state.activeTab = 'club';
    state.subTabs.club = 'transfer';
    persist();
    render();
    if (state.pendingTransfer) {
      toast(`已签下前往【${state.pendingTransfer.clubName}】的预合同，等待 ${state.pendingTransfer.effectiveDate} 开窗生效`);
    } else if (!win.isOpen) {
      toast(state.transferOffers.length > before ? `闭窗期打探到预签意向！（距${win.nextWindowName} ${win.daysToNext} 天）` : `当前闭窗期，仅可收集下窗预签意向`);
    } else {
      toast(state.transferOffers.length > before ? '经纪人带回了新报价！' : '已为你展示当前最佳报价');
    }
    return;
  }
  if (action === 'cancel-pending-transfer') {
    const res = cancelPendingTransfer(state);
    if (res.ok) {
      SFX.miss();
      toast(`已撤回【${res.clubName}】的预签合同（违约费 ${formatMoney(res.fee)}）`, 'bad');
    } else {
      toast(res.reason || '操作失败', 'bad');
    }
    persist();
    render();
    return;
  }
  if (action === 'open-offer-nego') {
    const found = state.transferOffers.find((o) => o.id === target.dataset.id);
    if (found) {
      SFX.click();
      negoOffer = found;
      negoTerms = { wageMult: 1.0, years: found.years || 3, clauseMode: 'std' };
      modalMode = 'nego';
      renderModal();
    }
    return;
  }
  if (action === 'nego-wage') {
    SFX.click();
    negoTerms.wageMult = Number(target.dataset.val);
    renderModal();
    return;
  }
  if (action === 'nego-years') {
    SFX.click();
    negoTerms.years = Number(target.dataset.val);
    renderModal();
    return;
  }
  if (action === 'nego-clause') {
    SFX.click();
    negoTerms.clauseMode = target.dataset.val;
    renderModal();
    return;
  }
  if (action === 'confirm-offer-nego' && negoOffer) {
    const res = acceptTransferOffer(state, negoOffer.id, negoTerms);
    modalMode = null;
    negoOffer = null;
    if (res.ok) {
      SFX.ssr();
      if (res.pending) {
        toast(`📝 预签成功！将于 ${res.pendingTransfer.effectiveDate}（${res.pendingTransfer.windowName}）正式加盟 ${res.offer.clubName}`, 'gold');
      } else {
        toast(`🎉 ${res.bypassedWindow ? '无敌模式无视闭窗 · ' : ''}谈薪签约成功！加盟 ${res.offer.clubName}，周薪 ${formatMoney(res.offer.wage)}`, 'gold');
      }
    } else {
      SFX.miss();
      toast(res.reason || '谈判破裂', 'bad');
    }
    persist();
    render();
    return;
  }
  if (action === 'accept-offer') {
    const res = acceptTransferOffer(state, target.dataset.id);
    if (res.ok) {
      SFX.ssr();
      toast(`正式加盟 ${res.offer.clubName}！`, 'gold');
      persist();
      render();
    }
    return;
  }
  if (action === 'renew-contract') {
    const res = negotiateRenewal(state);
    if (res.ok) {
      SFX.upgrade();
      toast(`续约成功！涨薪 +${res.raisePct}%，买断费升至 ${formatMoney(res.releaseClause)}${res.whyText || ''}`, 'good');
    } else {
      SFX.miss();
      toast(res.reason, 'bad');
    }
    persist();
    render();
    return;
  }

  // ===== 日历 =====
  if (action === 'select-month') {
    SFX.click();
    state.selectedMonth = Number(target.dataset.month);
    render();
    return;
  }
  if (action === 'toggle-skip') {
    const f = state.fixtures.find((x) => x.id === target.dataset.id);
    if (f && !f.played) {
      SFX.click();
      f.skipped = !f.skipped;
      persist();
      render();
    }
    return;
  }
  if (action === 'skip-nonkey') {
    SFX.click();
    let count = 0;
    state.fixtures.forEach((f) => {
      if (!f.played && !f.isKey) { f.skipped = true; count += 1; }
    });
    persist();
    render();
    toast(`已标记跳过 ${count} 场普通联赛`, 'good');
    return;
  }
  if (action === 'set-life-mode') {
    SFX.click();
    state.lifeMode = target.dataset.mode;
    persist();
    render();
    return;
  }
  if (action === 'accept-nat-call' && preMatchFixture) {
    SFX.whistle();
    const campKey = getNatCampKey(preMatchFixture);
    if (!state.acceptedNatCamps) state.acceptedNatCamps = [];
    if (campKey && !state.acceptedNatCamps.includes(campKey)) {
      state.acceptedNatCamps.push(campKey);
    }
    const isTour = ['intl_group', 'intl', 'olympic_group', 'olympic', 'youth_nat_group', 'youth_nat'].includes(preMatchFixture.cupGroup);
    const camp = enterNatCamp(state, preMatchFixture);
    state.personality.loyalty = clamp(state.personality.loyalty + 3, 10, 100);
    if (state.relations) state.relations.fans = clamp(state.relations.fans + 4, 10, 100);
    modalMode = 'prematch';
    persist();
    renderModal();
    toast(isTour ? `🌍 已入选【${camp?.label || state.nat.name}】大名单！集训期间撞期俱乐部赛自动缺阵代踢，后续淘汰赛不再重复弹窗！` : `🌍 已接受【${state.nat.name}】本期征召！集训期间撞期俱乐部赛自动缺阵！`, 'gold');
    return;
  }
  if (action === 'decline-nat-call' && preMatchFixture) {
    SFX.click();
    // 婉拒征召时由国家队自行踢完比赛，真实计入预选赛/小组赛积分
    const simMy = randInt(0, 2);
    const simOpp = randInt(0, 2);
    preMatchFixture.played = true;
    preMatchFixture.skipped = true;
    preMatchFixture.result = { myGoals: simMy, oppGoals: simOpp, pGoals: 0, pAssists: 0, rating: 0, isWon: simMy > simOpp, isDraw: simMy === simOpp };
    if (preMatchFixture.cupGroup === 'intl_qual' || preMatchFixture.cupGroup === 'intl_group') {
      advanceNatCampaign(state, preMatchFixture, simMy, simOpp);
    } else if (preMatchFixture.cupGroup === 'olympic_group' || preMatchFixture.cupGroup === 'youth_nat_group') {
      advanceYouthOrOlympicCampaign(state, preMatchFixture, simMy, simOpp);
    }
    state.personality.loyalty = clamp(state.personality.loyalty - 4, 10, 100);
    if (state.relations) state.relations.fans = clamp(state.relations.fans - 4, 10, 100);
    state.player.stamina = clamp(state.player.stamina + 20, 0, 100);
    state.date = addDays(state.date, 1);
    preMatchFixture = null;
    modalMode = null;
    persist();
    render();
    toast(`已婉拒本期国家队征召，队友客场战成 ${simMy}-${simOpp}（体能+20 / 口碑-4）`);
    return;
  }
  if (action === 'start-youth-nat') {
    const res = startYouthNatCampaign(state, target.dataset.tier || 'u20_wc');
    if (res.ok) {
      SFX.ssr();
      toast(`🏅 已入选【${res.label}】${res.isOverage ? '（超龄核心特邀！）' : ''}！首战 ${res.firstDate}，已加入赛程！`, 'gold');
    } else {
      SFX.miss();
      toast(res.reason || '暂不符合参赛资格', 'bad');
    }
    persist();
    render();
    return;
  }
  if (action === 'play-nat-match') {
    if (state.player.age < 16) {
      toast('需年满 16 岁才能出战国际比赛！', 'bad');
      return;
    }
    if ((state.player?.injuryDays || 0) > 0) {
      SFX.miss();
      toast(`🏥 你目前伤缺 ${state.player.injuryDays} 天，无法赴国家队报到！`, 'bad');
      return;
    }
    const natBan = Number(state.player?.suspensions?.national || 0);
    if (natBan > 0) {
      SFX.miss();
      toast(`🟥 你仍在国家队红牌停赛中（剩余 ${natBan} 场），本场只能观战！`, 'bad');
      return;
    }
    const natFix = createNationalMatchFixture(state);
    const adv = advanceDays(state, 3);
    handleAdvanceAlerts(adv);
    natFix.date = state.date;
    preMatchFixture = natFix;
    modalMode = 'prematch';
    persist();
    render();
    toast(`🌍 赴国家队报到！备战经验 +${adv.xpGained}`, 'gold');
    return;
  }
  if (action === 'switch-nat') {
    const res = switchNationality(state, target.dataset.code);
    if (res.ok) {
      SFX.ssr();
      toast(`🌍 轰动归化！${res.oldName} → ${res.newName}！（已保留全部国籍护照）`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason || '归化失败', 'bad');
    }
    return;
  }
  if (action === 'acquire-nat') {
    const res = acquireNationality(state, target.dataset.code);
    if (res.ok) {
      SFX.ssr();
      toast(`🛂 入籍成功！已取得【${res.natName}】护照（共 ${res.totalCount} 国籍）`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason || '入籍失败', 'bad');
    }
    return;
  }
  if (action === 'preview-nat-squad') {
    previewNatCode = target.dataset.code || state.nat?.code;
    modalMode = 'natSquadPreview';
    SFX.flip();
    renderModal();
    return;
  }
  if (action === 'advance-7') {
    const nextFix = getNextFixture(state);
    let stepDays = 7;
    let hitFixture = null;
    if (nextFix) {
      const diff = Math.round((new Date(nextFix.date) - new Date(state.date)) / 86400000);
      if (diff <= 0) {
        openNextMatchFlow();
        return;
      }
      if (diff <= 7) {
        stepDays = diff;
        hitFixture = nextFix;
      }
    }
    const adv = advanceDays(state, stepDays);
    handleAdvanceAlerts(adv);
    if (adv.triggeredCallUp) {
      SFX.ssr();
      modalMode = 'callup';
      persist();
      render();
      toast(`🌟 收到【${adv.triggeredCallUp.clubName}】临时抽调函！`, 'gold');
      return;
    }
    if (adv.triggeredEvent) {
      SFX.event();
      lastEventOutcome = null;
      modalMode = 'event';
      persist();
      render();
      return;
    }
    if (hitFixture) {
      persist();
      render();
      if (hitFixture.skipped && !hitFixture.isKey) {
        const { result } = quickSimulateMatch(state, hitFixture);
        SFX.whistle();
        toastScoreCard(hitFixture, result, { tag: '⏭ 跳过模拟', xpGained: adv.xpGained });
        persist();
        render();
      } else if ((state.player?.injuryDays || 0) > 0) {
        preMatchFixture = hitFixture;
        modalMode = 'prematch';
        renderModal();
        toast(`🏥 抵达比赛日，但你仍伤缺 ${state.player.injuryDays} 天，仅可由队友代踢观战！`, 'bad');
      } else if (getSuspendMatchesLeft(state, hitFixture) > 0) {
        const bLeft = getSuspendMatchesLeft(state, hitFixture);
        const bLabel = getSuspendBucketLabel(getFixtureSuspendBucket(hitFixture));
        preMatchFixture = hitFixture;
        modalMode = 'prematch';
        renderModal();
        toast(`🟥 抵达比赛日，但你因红牌停赛（${bLabel}剩余 ${bLeft} 场），仅可观战！`, 'bad');
      } else if (shouldPromptNatCall(state, hitFixture)) {
        preMatchFixture = hitFixture;
        modalMode = 'natCall';
        SFX.event();
        renderModal();
        toast(`🌍 国家队比赛日到达！收到【${state.nat.name}】征召函！`, 'gold');
      } else {
        preMatchFixture = hitFixture;
        modalMode = 'prematch';
        renderModal();
        toast(`已推进至比赛日！备战经验 +${adv.xpGained}`, 'good');
      }
      return;
    }
    SFX.click();
    toast(`推进 ${stepDays} 天：训练经验 +${adv.xpGained}${adv.weeksPaid ? ` · 周薪已发` : ''}`, 'good');
    persist();
    render();
    return;
  }
  if (action === 'go-next-match') {
    openNextMatchFlow();
    return;
  }

  // ===== 比赛流程 =====
  if (action === 'pick-tactic') {
    SFX.click();
    selectedTactic = target.dataset.tactic;
    renderModal();
    return;
  }
  if (action === 'pick-match-pos') {
    SFX.click();
    selectedMatchPos = target.dataset.pos || null;
    renderModal();
    return;
  }
  if (action === 'pick-press') {
    SFX.click();
    selectedPress = target.dataset.press;
    renderModal();
    return;
  }
  if (action === 'start-live-match' && preMatchFixture) {
    startLiveMatch(preMatchFixture);
    return;
  }
  if (action === 'quick-sim-match' && preMatchFixture) {
    const playedFix = preMatchFixture;
    const { result } = quickSimulateMatch(state, playedFix);
    SFX.whistle();
    modalMode = null;
    preMatchFixture = null;
    persist();
    render();
    const watchTag = result.didNotPlay
      ? (result.didNotPlayReason === 'suspended' ? '🟥 停赛观战' : '🏥 伤缺观战')
      : '⚡ 快速模拟';
    toastScoreCard(playedFix, result, { tag: watchTag });
    return;
  }
  if (action === 'step-live-match' && liveMatch) {
    SFX.click();
    stepMatchToNextEvent(state, liveMatch);
    if (liveMatch.finished && liveMatch.finalResult && !liveMatch.finalSummary) {
      liveMatch.fanComments = buildFanComments(state, liveMatch);
      liveMatch.finalSummary = commitMatchResult(state, liveMatch.fixture, liveMatch.finalResult);
      SFX.whistle();
      persist();
    }
    renderModal();
    return;
  }
  if (action === 'match-celebrate' && liveMatch) {
    const msg = resolveCelebration(state, liveMatch, target.dataset.cel);
    SFX.champion();
    triggerFxBanner('ICONIC!!', 'gold', true, true);
    if (msg) toast(msg, 'gold');
    if (!liveMatch.finished) {
      stepMatchToNextEvent(state, liveMatch);
      if (liveMatch.finished && liveMatch.finalResult && !liveMatch.finalSummary) {
        liveMatch.fanComments = buildFanComments(state, liveMatch);
        liveMatch.finalSummary = commitMatchResult(state, liveMatch.fixture, liveMatch.finalResult);
        SFX.whistle();
      }
    }
    persist();
    renderModal();
    return;
  }
  if (action === 'so-shot' && liveMatch) {
    const out = resolveShootoutRound(state, liveMatch, target.dataset.zone);
    if (out) {
      if (out.isGkMode ? out.isGkSaved : out.myScored) SFX.goal();
      else SFX.postHit();
      if (out.finished) {
        if (out.won) { SFX.champion(); triggerFxBanner(`点球 ${out.soScore} 绝杀!!`, 'gold', true, true); }
        else { SFX.miss(); triggerFxBanner(`点球惜败 ${out.soScore}`, 'red', false, true); }
        if (liveMatch.finished && liveMatch.finalResult && !liveMatch.finalSummary) {
          liveMatch.fanComments = buildFanComments(state, liveMatch);
          liveMatch.finalSummary = commitMatchResult(state, liveMatch.fixture, liveMatch.finalResult);
        }
      }
      persist();
      renderModal();
    }
    return;
  }
  if (action === 'goal-grid-shot' && liveMatch) {
    const out = resolveGoalGridShot(state, liveMatch, target.dataset.zone);
    if (out) {
      if (out.scored) {
        if (liveMatch.pGoals >= 3) { SFX.champion(); triggerFxBanner('HAT-TRICK!!', 'gold', true, true); }
        else { SFX.goal(); triggerFxBanner('GOAL!!', '', true, true); }
      } else if (out.banner?.kind === 'miss') {
        SFX.postHit();
      } else {
        SFX.click();
      }
      if (liveMatch.finished && liveMatch.finalResult && !liveMatch.finalSummary) {
        liveMatch.fanComments = buildFanComments(state, liveMatch);
        liveMatch.finalSummary = commitMatchResult(state, liveMatch.fixture, liveMatch.finalResult);
        SFX.whistle();
      }
    }
    persist();
    renderModal();
    return;
  }
  if (action === 'open-mid-shift' && liveMatch) {
    SFX.click();
    liveMatch.showShiftPicker = true;
    renderModal();
    return;
  }
  if (action === 'close-mid-shift' && liveMatch) {
    SFX.click();
    liveMatch.showShiftPicker = false;
    renderModal();
    return;
  }
  if (action === 'request-mid-shift' && liveMatch) {
    const out = requestMidMatchShift(state, liveMatch, target.dataset.pos);
    if (out?.ok) {
      if (out.approved) { SFX.upgrade(); toast(out.banner?.text || '临场变阵获批！', 'gold'); }
      else { SFX.postHit(); toast(out.banner?.text || '主帅拒绝换位', 'danger'); }
      persist();
    } else if (out?.reason) {
      toast(out.reason, 'danger');
    }
    renderModal();
    return;
  }
  if (action === 'match-choice' && liveMatch) {
    const out = resolveMatchChoice(state, liveMatch, target.dataset.choice);
    if (out) {
      if (out.banner.kind === 'goal') {
        if (liveMatch.pGoals >= 3) { SFX.champion(); triggerFxBanner('HAT-TRICK!!', 'gold', true, true); }
        else { SFX.goal(); triggerFxBanner('GOAL!!', '', true, true); }
      } else if (out.banner.kind === 'miss') {
        SFX.postHit();
      } else {
        SFX.upgrade();
      }
    }
    if (liveMatch.red > 0 || liveMatch.subbedOff) {
      finishMatch(liveMatch, state);
      if (liveMatch.finished && liveMatch.finalResult && !liveMatch.finalSummary) {
        liveMatch.fanComments = buildFanComments(state, liveMatch);
        liveMatch.finalSummary = commitMatchResult(state, liveMatch.fixture, liveMatch.finalResult);
        persist();
      }
      if (liveMatch.red > 0) triggerFxBanner('RED CARD!', 'red', false, true);
      else if (liveMatch.subbedOffReason === 'injury') triggerFxBanner('INJURY SUB!', 'red', false, true);
      else triggerFxBanner('SUBBED OFF!', 'gold', false, true);
      renderModal();
      return;
    }
    // 自动推进到下一个选项点（保留 VAR 悬念、庆祝时刻、连招窗口与加时/点球提示横幅不跳过！）
    if (!out?.triggeredCombo && !liveMatch.pendingVar && !liveMatch.pendingCelebration && !liveMatch.finished) {
      const savedBanner = liveMatch.lastBanner;
      const wasEt = Boolean(liveMatch.inExtraTime);
      const wasSo = Boolean(liveMatch.shootout);
      stepMatchToNextEvent(state, liveMatch);
      if (!liveMatch.finished && Boolean(liveMatch.inExtraTime) === wasEt && Boolean(liveMatch.shootout) === wasSo) {
        liveMatch.lastBanner = savedBanner;
      } else if (!wasEt && liveMatch.inExtraTime) {
        SFX.whistle();
        triggerFxBanner('加时赛 91\'-120\'!', 'gold', false, true);
      } else if (!wasSo && liveMatch.shootout) {
        SFX.whistle();
        triggerFxBanner('生死点球大战!', 'red', false, true);
      }
      if (liveMatch.finished && liveMatch.finalResult && !liveMatch.finalSummary) {
        liveMatch.fanComments = buildFanComments(state, liveMatch);
        liveMatch.finalSummary = commitMatchResult(state, liveMatch.fixture, liveMatch.finalResult);
        SFX.whistle();
        persist();
      }
    }
    renderModal();
    return;
  }
  if (action === 'finish-live-match') {
    SFX.click();
    liveMatch = null;
    preMatchFixture = null;
    if (state?.pendingInjuryChoice) {
      modalMode = 'injuryChoice';
      SFX.event();
    } else {
      modalMode = null;
    }
    persist();
    render();
    return;
  }
  if (action === 'injury-choice') {
    const res = resolveInjuryChoice(state, target.dataset.kind);
    if (!res.ok) {
      toast(res.reason || '操作失败', 'bad');
      return;
    }
    SFX.upgrade();
    modalMode = null;
    toast(res.msg, target.dataset.kind === 'surgery' ? 'gold' : 'good');
    persist();
    render();
    return;
  }
  if (action === 'oc-save-crest') {
    const c1 = document.getElementById('oc-crest-c1')?.value;
    const c2 = document.getElementById('oc-crest-c2')?.value;
    const pat = document.getElementById('oc-crest-pat')?.value;
    const abbr = document.getElementById('oc-crest-abbr')?.value;
    const res = updateOwnedClubCrest(state, { c1, c2, pat, abbr });
    if (res.ok) {
      SFX.upgrade();
      toast(`🎨 专属队徽已保存并同步（${res.crest.abbr}）！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason || '保存失败', 'bad');
    }
    return;
  }

  // ===== 生涯事件 =====
  if (action === 'event-choice') {
    const idx = Number(target.dataset.idx);
    const out = resolveCareerEvent(state, idx);
    if (out) {
      SFX.upgrade();
      lastEventOutcome = out;
      persist();
      render();
    }
    return;
  }

  // ===== 国家队 & 商业 =====
  if (action === 'nat-invest') {
    const res = investNationalFootball(state, target.dataset.type);
    if (res.ok) {
      SFX.upgrade();
      toast(`出资成功！FIFA 排名升至第 ${state.nat.fifaRank} 位`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'invest-money') {
    const mult = target.dataset.mult === 'half' ? 'half' : Number(target.dataset.mult || 1);
    const res = investMoney(state, target.dataset.id, mult);
    if (res.ok) {
      SFX.click();
      toast(`已追加投资 ${formatMoney(res.amount)}，季末自动复利计入持仓`, 'good');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'redeem-money') {
    const frac = Number(target.dataset.frac || 1);
    const res = redeemInvestment(state, target.dataset.id, frac);
    if (res.ok) {
      SFX.upgrade();
      toast(`已从【${res.item.name}】套现 ${formatMoney(res.amount)}（本笔${res.profit >= 0 ? '盈利 +' : '亏损 -'}${formatMoney(Math.abs(res.profit))}）`, res.profit >= 0 ? 'gold' : 'bad');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'invest-take-all-profit') {
    const res = takeAllProfitInvestments(state, 20, 0.5);
    if (res.ok) {
      SFX.ssr();
      toast(`🎯 一键止盈 ${res.count} 个赛道，回笼现金 ${formatMoney(res.totalCash)}（净赚 +${formatMoney(res.totalProfit)}）！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'upgrade-empire') {
    const res = upgradeEmpire(state, target.dataset.id);
    if (res.ok) {
      SFX.ssr();
      toast(`${res.cfg.icon} 【${res.cfg.name}】升至 Lv.${res.level}！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'buy-pro-service') {
    const res = buyProService(state, target.dataset.id);
    if (res.ok) {
      SFX.upgrade();
      toast(res.msg, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'oc-rename') {
    const newName = document.getElementById('oc-rename-input')?.value || '';
    const res = renameOwnedClub(state, newName);
    if (res.ok) {
      SFX.upgrade();
      toast(`✏️ 已更名为【${res.newName}】！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason || '更名失败', 'bad');
    }
    return;
  }
  if (action === 'oc-draft-country') {
    if (!state.ocDraft) state.ocDraft = {};
    SFX.click();
    state.ocDraft.country = target.dataset.country;
    state.ocDraft.poolFilter = 'all';
    state.ocDraft.selectedClub = '';
    persist();
    render();
    return;
  }
  if (action === 'oc-draft-mode') {
    if (!state.ocDraft) state.ocDraft = {};
    SFX.click();
    state.ocDraft.mode = target.dataset.mode === 'acquire' ? 'acquire' : 'found';
    persist();
    render();
    return;
  }
  if (action === 'oc-draft-pool') {
    if (!state.ocDraft) state.ocDraft = {};
    SFX.click();
    state.ocDraft.poolFilter = target.dataset.pool || 'all';
    state.ocDraft.selectedClub = '';
    persist();
    render();
    return;
  }
  if (action === 'oc-draft-pick') {
    if (!state.ocDraft) state.ocDraft = {};
    SFX.click();
    state.ocDraft.selectedClub = target.dataset.name;
    state.ocDraft.selectedPool = target.dataset.pool;
    persist();
    render();
    return;
  }
  if (action === 'oc-draft-keepname') {
    if (!state.ocDraft) state.ocDraft = {};
    SFX.click();
    state.ocDraft.keepOriginalName = target.dataset.keep === '1';
    persist();
    render();
    return;
  }
  if (action === 'oc-switch') {
    const res = switchOwnedClub(state, Number(target.dataset.idx || 0));
    if (res.ok) { SFX.click(); toast(`🏢 已切换管理【${res.club.name}】`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'oc-open-new') {
    const emp = ensureEmpireState(state);
    emp.showFoundNewClub = true;
    SFX.click();
    render();
    return;
  }
  if (action === 'oc-cancel-new') {
    const emp = ensureEmpireState(state);
    emp.showFoundNewClub = false;
    SFX.click();
    render();
    return;
  }
  if (action === 'oc-acquire-home') {
    const res = acquireCurrentPlayingClub(state);
    if (res.ok) { SFX.champion(); triggerFxBanner('PLAYER-OWNER!!', 'gold', true, true); toast(res.msg, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'oc-move-player') {
    const res = transferPlayerBetweenOwnedClubs(state, target.dataset.from, target.dataset.to, target.dataset.name);
    if (res.ok) { SFX.upgrade(); toast(`⇄ 【${res.player.name}】已免转会费调至【${res.to.name}】！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'owned-club-act') {
    const kind = target.dataset.kind;
    let opts = {};
    if (kind === 'found') {
      const d = state.ocDraft || {};
      const customName = (document.getElementById('oc-draft-name')?.value || document.getElementById('oc-draft-rename')?.value || d.customName || '').trim();
      opts = {
        mode: d.mode === 'acquire' ? 'acquire' : 'found',
        country: d.country,
        poolKey: d.selectedPool,
        clubName: d.selectedClub,
        keepOriginalName: d.keepOriginalName !== false,
        customName,
      };
    }
    const res = actOwnedClub(state, kind, opts);
    if (res.ok) {
      SFX.ssr();
      toast(res.msg, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'sign-endorse') {
    const res = signEndorsement(state, target.dataset.id);
    if (res.ok) {
      SFX.ssr();
      const termTxt = res.termYears === 0 ? '终身约' : `${res.termYears}年合约`;
      toast(`签约【${res.item.name}】（${termTxt}）！首款 +${formatMoney(res.signingBonus || Math.round(res.item.annualPay * 0.5))} 已入账`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason || '签约失败', 'bad');
    }
    return;
  }
  if (action === 'renew-endorse') {
    const res = renewEndorsement(state, target.dataset.id);
    if (res.ok) {
      SFX.ssr();
      toast(`🔄 续约【${res.item.name}】+${res.termYears}年（含10%忠诚奖）+${formatMoney(res.signingBonus)}！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason || '续约失败', 'bad');
    }
    return;
  }
  if (action === 'do-gig') {
    const res = doCommercialGig(state, target.dataset.id);
    if (res.ok) {
      SFX.ssr();
      toast(`${res.gig.icon} 【${res.gig.name}】+${formatMoney(res.payout)}（占档 ${res.busyDays} 天 · 冷却 ${res.cdDays} 天${res.isOffSeason ? ' · 休赛期短CD' : ''}）！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'goto-profile-sub') {
    SFX.click();
    state.activeTab = 'profile';
    state.subTabs.profile = target.dataset.sub || 'endorse';
    render();
    return;
  }
  if (action === 'oc-filter') {
    const emp = ensureEmpireState(state);
    if (emp.ownedClub) {
      SFX.click();
      emp.ownedClub.marketFilter = target.dataset.filter || 'wonderkid';
      persist();
      render();
    }
    return;
  }
  if (action === 'oc-recruit-partner') {
    const res = recruitOwnedClubPartner(state, target.dataset.id);
    if (res.ok) {
      SFX.ssr();
      toast(`🤝 成功引入【${res.cfg.name}】，公账入账 +${formatMoney(res.cfg.inject)}（你仍持股 ${res.myShare}%）！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'oc-buyback-share') {
    const partnerId = target.dataset.partner || null;
    const pct = target.dataset.pct === 'all' ? 'all' : Number(target.dataset.pct || 10);
    const res = buyBackOwnedClubShare(state, pct, partnerId);
    if (res.ok) {
      SFX.upgrade();
      toast(res.partnerName ? `👑 已定向全额回购【${res.partnerName}】的 ${res.take}% 股权，当前持股 ${res.myShare}%！` : `👑 回购 ${res.take}% 股权成功，当前本人持股 ${res.myShare}%！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'oc-buy-player') {
    const res = buyOwnedClubPlayer(state, target.dataset.name);
    if (res.ok) {
      SFX.ssr();
      const src = res.fromClub > 0 && res.fromCash > 0 ? `（公账${formatMoney(res.fromClub)}+个人${formatMoney(res.fromCash)}）` : res.fromClub > 0 ? '（公账支付）' : '';
      toast(`✍️ 签下【${res.player.name}】(${res.player.ovr})，${formatMoney(res.price)}${src}${res.promo || ''}`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'oc-toggle-lock') {
    const res = toggleOwnedClubPlayerLock(state, target.dataset.name);
    if (res.ok) {
      SFX.click();
      toast(res.locked ? `🔒 已将【${res.player.name}】设为非卖品，AI 不会出售他！` : `🏷️ 已解锁【${res.player.name}】，允许挂牌或 AI 出售。`, 'good');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'oc-toggle-auto') {
    const res = toggleOwnedClubAutoTransfers(state);
    if (res.ok) {
      SFX.click();
      toast(res.enabled ? '🤖 已开启体育总监 AI 自主买人卖人！' : '⏸️ 已暂停 AI 自主买卖。', 'good');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'bro-set-pct') {
    const inp = [...document.querySelectorAll('.bro-pct-input')].find((el) => el.dataset.broPctFor === target.dataset.name);
    if (inp) inp.value = String(target.dataset.pct || 5);
    SFX.click();
    return;
  }
  if (action === 'bro-fill-uniform') {
    const val = String(target.dataset.pct || 5);
    document.querySelectorAll('.bro-pct-input').forEach((el) => { el.value = val; });
    SFX.click();
    toast(`已将所有好友入股比例统一设为 ${val}%，勾选后即可一键组团！`, 'good');
    return;
  }
  if (action === 'oc-invite-brother') {
    const name = target.dataset.name;
    const inp = [...document.querySelectorAll('.bro-pct-input')].find((el) => el.dataset.broPctFor === name);
    const customPct = inp ? Number(inp.value) : null;
    const res = inviteBrotherToClub(state, name, customPct);
    if (res.ok) {
      SFX.ssr();
      toast(`🫂 与好兄弟【${res.bro.name}】${res.isTopUp ? '增持' : '联合入股'} ${res.pct}%！公账 +${formatMoney(res.investAmt)}（你持股 ${res.myShare}%）`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'oc-invite-bro-group') {
    const checks = [...document.querySelectorAll('.bro-group-check:checked')];
    const entries = checks.map((ck) => {
      const nm = ck.dataset.broName;
      const inp = [...document.querySelectorAll('.bro-pct-input')].find((el) => el.dataset.broPctFor === nm);
      return { name: nm, pct: inp ? Number(inp.value) : 5 };
    });
    const res = inviteMultipleBrothersToClub(state, entries);
    if (res.ok) {
      SFX.champion();
      toast(`👑 ${res.count} 位好兄弟组团入股 ${res.totalPct}%！公账暴增 +${formatMoney(res.totalInject)}（你持股 ${res.myShare}%）`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'meet-world-friend') {
    const res = meetWorldFriend(state, target.dataset.name);
    if (res.ok) {
      SFX.upgrade();
      toast(`🤝 成功结识【${res.name}】（友情 ${res.affinity}），现可一起做生意或入股俱乐部！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'host-star-mixer') {
    const res = hostStarFriendMixer(state);
    if (res.ok) {
      SFX.ssr();
      toast(`🥂 球星饭局圆满成功！新结识：${res.added.join('、')}`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'refresh-friend-pool') {
    state.friendPoolSeed = (state.friendPoolSeed || 1) + 1;
    SFX.click();
    render();
    return;
  }
  if (action === 'dyn-friend-interact') {
    const res = interactDynamicFriend(state, target.dataset.name, target.dataset.kind);
    if (res.ok) {
      SFX.click();
      toast(`与【${res.name}】友情 +${res.gain} → ${res.affinity}！`, 'good');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'bro-start-biz') {
    const res = startBrotherBusiness(state, target.dataset.name);
    if (res.ok) {
      SFX.ssr();
      toast(`💼 与好兄弟【${res.bro.name}】合伙创办【${res.bizName}】，预计年分红 +${formatMoney(res.annualIncome)}！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'oc-sell-player') {
    const res = sellOwnedClubPlayer(state, target.dataset.name);
    if (res.ok) {
      SFX.upgrade();
      toast(`💸 出售【${res.player.name}】进账公账 +${formatMoney(res.sellPrice)}（净${res.profit >= 0 ? `赚 +${formatMoney(res.profit)}` : `亏 ${formatMoney(res.profit)}`}）`, res.profit >= 0 ? 'gold' : '');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'property-party') {
    const res = hostPropertyParty(state, target.dataset.id);
    if (res.ok) {
      SFX.ssr();
      toast(`🎉 ${res.spec.label}圆满炸场！粉丝 +${res.spec.followers.toLocaleString('zh-CN')}${res.added ? ` · 新结识 ${res.added} 位佳人` : ''}！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'buy-asset') {
    const res = buyAsset(state, target.dataset.id);
    if (res.ok) {
      SFX.upgrade();
      toast(`购置【${res.item.name}】成功！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }

  // ===== New Star Soccer 灵感：能量饮 / 关系互动 / 定制战靴 =====
  if (action === 'drink-nrg') {
    const res = drinkNrg(state);
    if (res.ok) {
      SFX.upgrade();
      toast(`🥤 体能恢复至 ${res.stamina}！`, 'good');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'nss-social') {
    const res = nssSocialAction(state, target.dataset.kind);
    if (res.ok) {
      SFX.click();
      toast(res.msg, 'good');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'buy-boots') {
    const res = buyOrEquipBoots(state, target.dataset.id);
    if (res.ok) {
      SFX.upgrade();
      toast(`👟 已穿戴【${res.boots.name}】（关键球 +${res.boots.bonus}%）`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }

  // ===== 秘密开关控制台操作 =====
  if (action === 'toggle-god-mode') {
    state.godMode = !state.godMode;
    if (state.godMode) {
      state.player.injuryDays = 0;
      state.pendingInjuryChoice = null;
      if (liveMatch) {
        liveMatch.injuryDays = 0;
        liveMatch.yellow = 0;
        liveMatch.red = 0;
      }
    }
    SFX.ssr();
    persist();
    render();
    toast(state.godMode ? '⚡ 炸鱼无敌模式已开启！免疫所有伤病与红黄牌，每场轻松狂轰进球！' : '已关闭炸鱼无敌模式', 'gold');
    return;
  }
  if (action === 'toggle-nightlife') {
    state.nightlifeUnlocked = !state.nightlifeUnlocked;
    if (!state.nightlifeUnlocked && state.subTabs?.profile === 'nightlife') {
      state.subTabs.profile = 'overview';
    }
    SFX.flip();
    persist();
    render();
    toast(state.nightlifeUnlocked ? '🍾 隐藏页签已开启！去「简况 → 私生活」看看吧' : '已隐藏场外私生活页签', 'gold');
    return;
  }
  if (action === 'toggle-no-mercy') {
    state.noMercyUnlocked = !state.noMercyUnlocked;
    SFX.ssr();
    persist();
    render();
    toast(state.noMercyUnlocked ? '🚜 隐藏彩蛋【战车不松油门】已开启！领先 ≥3 球触发不收手惨案模式！' : '已关闭战车不松油门彩蛋', 'gold');
    return;
  }
  if (action === 'cheat-xp') {
    state.player.xpPool += 100000;
    SFX.upgrade();
    persist();
    render();
    toast('经验池 +100,000！', 'gold');
    return;
  }
  if (action === 'cheat-cash') {
    state.player.cash += 1000000;
    SFX.ssr();
    persist();
    render();
    toast('存款 +100万！', 'gold');
    return;
  }
  if (action === 'cheat-skill') {
    state.player.skillPts += 5;
    SFX.upgrade();
    persist();
    render();
    toast('技能点 +5！', 'gold');
    return;
  }
  if (action === 'cheat-ovr') {
    ALL_STAT_KEYS.forEach((k) => {
      state.player.stats[k] = clamp(state.player.stats[k] + 3, 30, 99);
      if (state.player.stats[k] > state.player.caps[k]) state.player.caps[k] = state.player.stats[k];
    });
    refreshSquadRole(state);
    SFX.levelUp();
    persist();
    render();
    toast(`全属性 +3！当前 OVR ${calcOvr(state.player)}`, 'gold');
    return;
  }
  if (action === 'cheat-heal') {
    state.player.stamina = 100;
    state.player.morale = 100;
    state.player.injuryDays = 0;
    SFX.upgrade();
    persist();
    render();
    toast('已满体能、满士气、伤病清零！', 'good');
    return;
  }

  // ===== 隐藏场外生活与虚拟竞猜 =====
  if (action === 'do-nightlife') {
    const res = doNightlifeActivity(state, target.dataset.id);
    if (res.ok) {
      if (res.drama) {
        SFX.ssr();
        toast(res.drama.type === 'baby_news' ? '🚨 突发大瓜：女方通知你怀孕了！请在上方处理！' : '💥 突发修罗场！两位佳人撞见了！', 'gold');
      } else if (res.newPartner) {
        SFX.upgrade();
        toast(`💘 新结识【${res.newPartner.name}】(${res.newPartner.role}) · 下场成功率+5%！`, 'gold');
      } else if (res.scandal) {
        SFX.event();
        toast('📰 被狗仔拍到上热搜了！（士气与粉丝暴涨）', 'gold');
      } else {
        SFX.upgrade();
        toast(`${res.item.icon} ${res.item.name}完成，下场状态Buff已激活！`, 'good');
      }
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'drama-choice') {
    const res = resolveDramaChoice(state, target.dataset.id);
    if (res) {
      SFX.upgrade();
      toast(res.msg, 'gold');
      persist();
      render();
    }
    return;
  }
  if (action === 'harem-party') {
    const res = hostHaremParty(state);
    if (res.ok) {
      SFX.ssr();
      toast(`👑 派对嗨爆！新结识 ${res.added} 位佳人，后宫现已 ${res.total} 人！`, 'gold');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'pr-cleanup') {
    const res = runPrCleanup(state);
    if (res.ok) {
      SFX.click();
      toast(`公关成功！花边热度降至 ${res.scandalLevel}/100`, 'good');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }
  if (action === 'partner-promote' || action === 'partner-breakup' || action === 'partner-secret' || action === 'partner-casual') {
    const map = { 'partner-promote': 'promote', 'partner-breakup': 'breakup', 'partner-secret': 'secret', 'partner-casual': 'casual' };
    const res = managePartner(state, target.dataset.id, map[action]);
    if (res.ok) {
      SFX.click();
      toast(res.msg, 'gold');
      persist();
      render();
    } else if (res.msg) {
      toast(res.msg, 'bad');
    }
    return;
  }
  if (action === 'partner-date') {
    const res = datePartner(state, target.dataset.id);
    if (res.ok) {
      if (res.drama) SFX.ssr(); else SFX.upgrade();
      toast(res.msg, res.drama ? 'gold' : 'good');
      persist();
      render();
    } else toast(res.reason, 'bad');
    return;
  }
  if (action === 'partner-gift') {
    const res = giftPartner(state, target.dataset.id);
    if (res.ok) {
      SFX.upgrade();
      toast(res.msg, 'gold');
      persist();
      render();
    } else toast(res.reason, 'bad');
    return;
  }
  if (action === 'partner-baby') {
    const res = tryBabyWithPartner(state, target.dataset.id);
    if (res.ok) {
      if (res.drama) SFX.ssr(); else SFX.click();
      toast(res.msg, res.drama ? 'gold' : '');
      persist();
      render();
    } else toast(res.reason, 'bad');
    return;
  }
  if (action === 'open-propose') {
    proposePartnerId = target.dataset.id;
    modalMode = 'propose';
    SFX.click();
    renderModal();
    return;
  }
  if (action === 'confirm-propose') {
    const hasPrenup = Boolean(document.getElementById('propose-prenup')?.checked);
    const noDivorce = Boolean(document.getElementById('propose-no-divorce')?.checked);
    const res = proposeMarriage(state, target.dataset.partner, target.dataset.tier, hasPrenup, noDivorce);
    if (res.ok) {
      modalMode = null;
      proposePartnerId = null;
      SFX.champion();
      triggerFxBanner('JUST MARRIED!!', 'gold', true, true);
      toast(`💍 恭喜与【${res.spouse.name}】喜结连理（${res.tier.name}${res.noDivorce ? ' · 🔒永不离婚' : ''}）！`, 'gold');
      persist();
      render();
    } else {
      SFX.miss();
      toast(res.reason, 'bad');
      if (res.rejected) {
        modalMode = null;
        proposePartnerId = null;
        persist();
        render();
      }
    }
    return;
  }
  if (action === 'home-auto-rate') {
    const res = setFamilyAutoRate(state, Number(target.dataset.rate || 0));
    if (res.ok) { SFX.click(); toast(`💰 自动划转工资比例已设为 ${Math.round(res.rate * 100)}%`, 'gold'); persist(); render(); }
    return;
  }
  if (action === 'home-fund-deposit') {
    const raw = target.dataset.amt === 'custom' ? Number(document.getElementById('home-fund-amount')?.value || 0) : Number(target.dataset.amt || 0);
    const res = depositFamilyFund(state, raw);
    if (res.ok) { SFX.upgrade(); toast(`💰 已向家庭基金存入 ${formatMoney(res.amount)}！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-fund-withdraw') {
    const raw = target.dataset.amt === 'custom' ? Number(document.getElementById('home-fund-amount')?.value || 0) : Number(target.dataset.amt || 0);
    const res = withdrawFamilyFund(state, raw);
    if (res.ok) { SFX.click(); toast(`💵 已取出 ${formatMoney(res.amount)} 至个人存款（${res.note}）`, 'good'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-fund-expense') {
    const res = spendFamilyFundExpense(state, target.dataset.id);
    if (res.ok) { SFX.upgrade(); toast(`${res.item.icon} 完成【${res.item.name}】，家庭幸福度 ${res.happiness}！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-child-fund') {
    const res = spendChildFromFund(state, target.dataset.child, target.dataset.item);
    if (res.ok) { SFX.upgrade(); toast(`${res.item.icon} 【${res.child.name}】报名【${res.item.name}】，潜力升至 ${res.child.talent}！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-give-partner') {
    const res = givePartnerFromFund(state, target.dataset.id, Number(target.dataset.amt || 50000), target.dataset.source || 'fund');
    if (res.ok) { SFX.upgrade(); toast(`💸 已拨付 ${formatMoney(res.amount)} 给【${res.partner.name}】（好感 +${res.affGain}）！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-ask-partner') {
    const res = requestPartnerFundContribution(state, target.dataset.id);
    if (res.ok) {
      SFX.ssr();
      const reliefTxt = res.wifeRelief ? `（妻子消气了：怀疑度 -${res.wifeRelief}%！）` : '';
      toast(`🏦 【${res.partner.name}】向家庭基金注资 +${formatMoney(res.amount)}！${reliefTxt}`, 'gold');
      persist();
      render();
    }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-career-up') {
    const res = investPartnerCareer(state, target.dataset.id, target.dataset.source || 'fund');
    if (res.ok) { SFX.ssr(); toast(`🏢 【${res.partner.name}】事业升至 Lv.${res.lv}，年薪涨至 ${formatMoney(res.annualIncome)}！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-toggle-fulltime') {
    const res = togglePartnerFullTime(state, target.dataset.id);
    if (res.ok) { SFX.click(); toast(res.mode === 'home' ? `🏡 【${res.partner.name}】转为全职顾家，幸福度 +8！` : `💼 【${res.partner.name}】重返职场担任【${res.partner.careerName}】！`, 'good'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-meet-partner') {
    const res = meetWholesomePartner(state);
    if (res.ok) { SFX.ssr(); toast(`🌸 结识【${res.partner.name}】（${res.partner.careerName} · 年薪${formatMoney(res.partner.annualIncome)}）！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-adopt-pet') {
    const res = adoptFamilyPet(state, target.dataset.id);
    if (res.ok) { SFX.ssr(); toast(`${res.pet.icon} 欢迎新成员【${res.pet.name}】回家！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-play-pet') {
    const res = playWithFamilyPet(state, target.dataset.uid || null);
    if (res.ok) {
      SFX.click();
      toast(res.all && res.count >= 2
        ? `🐾 陪家里 ${res.count} 只毛孩子玩疯了，士气+${res.moraleGain}！`
        : `${res.pet.icon} 陪【${res.pet.name}】玩得超开心，士气+${res.moraleGain}！`, 'good');
      persist();
      render();
    } else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-set-asset') {
    const res = setFamilyHomeAsset(state, target.dataset.id);
    if (res.ok) { SFX.upgrade(); toast(`🔑 已将【${res.name}】设为家庭大本营！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'home-invite-match') {
    const res = inviteFamilyToMatch(state);
    if (res.ok) { SFX.champion(); toast('🏟️ 家人坐进VIP包厢助威，接下来 2 场比赛状态 +5%！', 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'partner-prenatal') {
    const res = doPrenatalCare(state, target.dataset.id);
    if (res.ok) { SFX.upgrade(); toast(res.msg, 'gold'); persist(); render(); }
    else { SFX.miss(); toast(res.reason || '操作失败', 'bad'); }
    return;
  }
  if (action === 'marriage-action') {
    const res = doMarriageAction(state, target.dataset.kind);
    if (res.ok) {
      if (res.drama) SFX.ssr(); else SFX.upgrade();
      toast(res.drama ? `👶 ${res.drama.title}` : `💑 完成「${res.label}」！`, res.drama ? 'gold' : 'good');
      persist();
      render();
    } else toast(res.reason, 'bad');
    return;
  }
  if (action === 'toggle-no-divorce') {
    const res = toggleNoDivorce(state);
    if (res.ok) {
      SFX.upgrade();
      toast(res.noDivorce ? '🔒 已开启「永不离婚」誓约保护！' : '🔓 已关闭「永不离婚」保护', res.noDivorce ? 'gold' : 'good');
      persist();
      render();
    } else toast(res.reason, 'bad');
    return;
  }
  if (action === 'prompt-divorce') {
    if (state.marriage?.noDivorce) {
      toast('🔒 已开启「永不离婚」誓约保护！如需离婚请先关闭该选项。', 'gold');
      return;
    }
    const sp = getSpouse(state);
    const est = calcDivorceCost(state, false);
    openConfirmModal({
      title: '💔 协议离婚确认',
      desc: `确定与妻子【${sp?.name || ''}】离婚吗？根据当前${state.marriage?.hasPrenup ? '婚前协议' : '无婚前协议'}，需支付财产分割 ${formatMoney(est)}。离婚后可重新求婚再娶！`,
      confirmLabel: '确认离婚',
      danger: true,
      onConfirm: () => {
        const res = divorceSpouse(state, { isCheating: false, reason: '双方协议离婚' });
        if (res.ok) {
          SFX.miss();
          toast(`已与【${res.exName}】离婚，支付分割 ${formatMoney(res.cost)}`, 'gold');
          persist();
          render();
        }
      },
    });
    return;
  }
  if (action === 'var-reveal' && liveMatch) {
    const out = resolveVarReview(state, liveMatch);
    if (out) {
      if (out.valid) { SFX.goal(); triggerFxBanner('VAR: GOAL!!', 'gold', true, true); }
      else { SFX.postHit(); triggerFxBanner('VAR 改判无效!', 'red', false, true); }
      toast(out.text, out.valid ? 'good' : 'bad');
      persist();
      renderModal();
    }
    return;
  }
  if (action === 'var-react' && liveMatch) {
    const txt = resolveVarReaction(state, liveMatch, target.dataset.kind);
    if (liveMatch.red > 0 || liveMatch.subbedOff) {
      finishMatch(liveMatch, state);
      if (liveMatch.finished && liveMatch.finalResult && !liveMatch.finalSummary) {
        liveMatch.fanComments = buildFanComments(state, liveMatch);
        liveMatch.finalSummary = commitMatchResult(state, liveMatch.fixture, liveMatch.finalResult);
        persist();
      }
      if (liveMatch.red > 0) triggerFxBanner('RED CARD!', 'red', false, true);
      else if (liveMatch.subbedOffReason === 'injury') triggerFxBanner('INJURY SUB!', 'red', false, true);
      else triggerFxBanner('SUBBED OFF!', 'gold', false, true);
    } else if (liveMatch.finished && liveMatch.finalResult && !liveMatch.finalSummary) {
      liveMatch.fanComments = buildFanComments(state, liveMatch);
      liveMatch.finalSummary = commitMatchResult(state, liveMatch.fixture, liveMatch.finalResult);
      SFX.whistle();
    } else {
      SFX.click();
    }
    toast(txt, 'gold');
    persist();
    renderModal();
    return;
  }
  if (action === 'export-toty-card' && state) {
    const res = downloadTotyCardPng(state);
    if (res.ok) {
      SFX.ssr();
      toast(`📸 已生成并下载【${res.data.name} · ${res.data.ovr}】TOTY 纪念卡 PNG！`, 'gold');
    } else {
      toast(`导出失败：${res.reason}`, 'bad');
    }
    return;
  }
  if (action === 'switch-agent') {
    const res = switchAgent(state, target.dataset.id);
    if (res.ok) {
      SFX.upgrade();
      toast(`🐍 已签约新经纪人【${res.agent.name}】！`, 'gold');
      persist();
      render();
    } else toast(res.reason, 'bad');
    return;
  }
  if (action === 'force-strike') {
    openConfirmModal({
      title: '⚡ 发动罢训逼宫转会',
      desc: '确定删除俱乐部社媒关注并拒训逼宫吗？违约金将暴降 30% 并强制刷新转会报价，但高层信任 -20、球迷口碑 -12、花边 +18（每季限 1 次）。',
      confirmLabel: '狠心罢训',
      danger: true,
      onConfirm: () => {
        const res = forceTransferStrike(state);
        if (res.ok) {
          SFX.event();
          triggerFxBanner('STRIKE!!', 'red', false, true);
          toast(`⚡ 罢训逼宫成功！违约金降至 ${formatMoney(res.newClause)}，已引来 ${res.offersCount} 份报价！`, 'gold');
          persist();
          render();
        } else toast(res.reason, 'bad');
      },
    });
    return;
  }
  if (action === 'upgrade-home-academy') {
    const res = upgradeHomeAcademy(state);
    if (res.ok) {
      SFX.ssr();
      toast(`🏫 家乡青训足校升至 Lv.${res.lv}！国足实力与 FIFA 排名同步飙升！`, 'gold');
      persist();
      render();
    } else toast(res.reason, 'bad');
    return;
  }
  if (action === 'prompt-legacy-heir') {
    const childId = target.dataset.id;
    const ch = (state.children || []).find((c) => c.id === childId);
    openConfirmModal({
      title: `👑 开启第二代星二代生涯`,
      desc: `确定让【${ch?.name || '子女'}】继承 35% 现金、名下豪宅资产与私人足球俱乐部，覆盖当前槽位开启二代传奇吗？（建议先在右上菜单下载 JSON 备份父亲存档！）`,
      confirmLabel: '开启二代征程',
      danger: true,
      onConfirm: () => {
        const res = createLegacyHeirCareer(state, childId);
        if (!res.ok) { toast(res.reason, 'bad'); return; }
        backupSlotBeforeOverwrite(getActiveSlot());
        const emptySlot = findFirstEmptySlot();
        if (emptySlot) setActiveSlot(emptySlot);
        state = res.state;
        liveMatch = null;
        preMatchFixture = null;
        modalMode = null;
        SFX.champion();
        triggerFxBanner('LEGEND HEIR!', 'gold', true, true);
        toast(emptySlot
          ? `👑 二代【${res.childName}】已存入空【槽位 ${emptySlot}】，父亲存档完好保留！`
          : `👑 第 ${state.player.generation} 代星二代【${res.childName}】正式出道！去打破父亲纪录吧！`, 'gold');
        persist();
        render();
        resetScrollTop();
      },
    });
    return;
  }
  if (action === 'wag-act') {
    const res = interactWag(state, target.dataset.id, target.dataset.kind);
    if (res.ok) {
      if (res.poached) {
        SFX.champion();
        triggerFxBanner('友妻门大爆!!', 'red', true, true);
      } else if (res.drama) {
        SFX.ssr();
      } else {
        SFX.upgrade();
      }
      toast(res.msg, res.poached || res.drama ? 'gold' : 'good');
      persist();
      render();
    } else {
      toast(res.reason || '操作失败', 'bad');
    }
    return;
  }
  if (action === 'place-bet') {
    const stake = document.getElementById('bet-stake')?.value || 50000;
    const res = placeVirtualBet(state, stake, target.dataset.side);
    if (res.ok) {
      if (res.rec.won) SFX.goal(); else SFX.miss();
      toast(res.rec.won ? `🎉 猜中${res.rec.outcome}！净赚 +${formatMoney(res.rec.profit)}` : `遗憾黑单（开${res.rec.outcome}），亏掉 ${formatMoney(res.rec.stake)}`, res.rec.won ? 'good' : 'bad');
      persist();
      render();
    } else {
      toast(res.reason, 'bad');
    }
    return;
  }

  // ===== 足球经理（FM）主帅模式 =====
  if (action === 'open-fm-mode') {
    SFX.click();
    modalMode = fmState ? 'fm' : 'fmPick';
    renderModal();
    return;
  }
  // 从退役战报一键传承刚退役传奇的执照/声望开启新主帅生涯！
  if (action === 'fm-start-from-retire') {
    SFX.ssr();
    modalMode = 'fmPick';
    renderModal();
    toast('🎓 已载入退役传奇执照档案！请选择你要执教的首站俱乐部。', 'gold');
    return;
  }
  if (action === 'fm-nat-take' && fmState) {
    const res = takeFmNatJob(fmState, target.dataset.nat);
    if (res.ok) {
      SFX.ssr();
      toast(`🌍 正式兼任【${res.natJob.name}国家队】主教练！`, 'gold');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-nat-resign' && fmState) {
    openConfirmModal({
      title: '卸任国家队主帅',
      desc: `确定卸任【${fmState.natJob?.name || ''}国家队】主帅一职吗？俱乐部工作不受影响。`,
      confirmLabel: '确定卸任',
      danger: true,
      onConfirm: () => {
        resignFmNatJob(fmState);
        SFX.click();
        saveFmGame(fmState);
        modalMode = 'fm';
        renderModal();
      },
    });
    return;
  }
  if (action === 'fm-nat-overage' && fmState) {
    const res = toggleFmOlympicOverage(fmState, target.dataset.name);
    if (res.ok) { SFX.click(); toast(res.added ? `已选入超龄球员【${target.dataset.name}】(${res.selected.length}/3)` : `已移出【${target.dataset.name}】(${res.selected.length}/3)`, 'good'); }
    else { SFX.miss(); toast(res.reason || '选择失败', 'bad'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-nat-tour' && fmState) {
    const res = startFmNatCampaign(fmState, target.dataset.tour);
    if (res.ok) { SFX.whistle(); toast(`🏆 率队出征【${res.campaign.label}】！`, 'gold'); }
    else toast(res.reason || '无法开赛', 'bad');
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-nat-play' && fmState) {
    const res = playFmNatMatch(fmState, target.dataset.order);
    if (res.ok) {
      if (res.wonTie) SFX.goal(); else SFX.whistle();
      toast(res.msg, res.wonTie ? 'good' : '');
    } else {
      toast(res.reason || '操作失败', 'bad');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-close') {
    SFX.click();
    modalMode = null;
    renderModal();
    return;
  }
  if (action === 'fm-switch-club') {
    SFX.click();
    clearFmGame();
    fmState = null;
    modalMode = 'fmPick';
    renderModal();
    return;
  }
  if (action === 'fm-pick-league') {
    SFX.click();
    fmPickFilter.league = target.dataset.league || '全部';
    renderModal();
    return;
  }
  if (action === 'fm-start-club') {
    SFX.ssr();
    const archives = loadCoachArchives();
    const legend = archives[0] || null;
    const coachName = legend?.name || state?.player?.name || '绿茵少帅';
    const licenseName = legend?.licenseName || (state?.coachProfile ? `UEFA Lv.${state.coachProfile.licenseLevel}` : 'UEFA A级');
    const coachingRep = legend?.coachingRep || state?.coachProfile?.coachingRep || 50;
    const preferredFormation = legend?.preferredFormation || state?.club?.formation || '4-3-3';
    fmState = createFmCareer({ clubName: target.dataset.club, coachName, licenseName, coachingRep, preferredFormation });
    saveFmGame(fmState);
    modalMode = 'fm';
    renderModal();
    toast(`🎓 已签约出任【${fmState.clubName}】主教练！`, 'gold');
    return;
  }
  if (action === 'fm-subtab' && fmState) {
    SFX.click();
    fmState.subTab = target.dataset.sub;
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-formation' && fmState) {
    SFX.click();
    setFmFormation(fmState, target.dataset.id);
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-slider' && fmState) {
    SFX.click();
    setFmSlider(fmState, target.dataset.key, Number(target.dataset.val));
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-training' && fmState) {
    SFX.click();
    const tr = setFmTrainingFocus(fmState, target.dataset.id);
    if (tr) toast(`训练重点已切为：${tr.label}`);
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-auto-xi' && fmState) {
    SFX.click();
    autoPickBestXI(fmState);
    toast('已按阵型/体能/伤停自动排定最佳 11 人！', 'good');
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-set-captain' && fmState) {
    const res = setFmCaptain(fmState, target.dataset.id);
    if (res.ok) { SFX.upgrade(); toast(`©️ 任命 ${res.name} 为新任队长！`, 'gold'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-renew-player' && fmState) {
    const res = renewFmPlayer(fmState, target.dataset.id);
    if (res.ok) { SFX.upgrade(); toast(`✍️ 成功续约 ${res.name}（${res.years}年，周薪 ${formatMoney(res.wage)}）`, 'gold'); }
    else { SFX.miss(); toast(res.reason || '续约失败', 'bad'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-loan-out' && fmState) {
    const res = loanOutFmPlayer(fmState, target.dataset.id);
    if (res.ok) { SFX.click(); toast(`📤 ${res.name} 已外租练级，租借费 +${formatMoney(res.fee)}`, 'good'); }
    else { SFX.miss(); toast(res.reason || '外租失败', 'bad'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-recall-loan' && fmState) {
    const res = recallFmLoan(fmState, target.dataset.id);
    if (res.ok) { SFX.click(); toast(`📥 已提前召回 ${res.name}`); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-demand-ok' && fmState) {
    const res = resolveFmDemand(fmState, target.dataset.id, 'promise');
    if (res.ok) { SFX.click(); toast(res.msg, 'good'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-make-sub' && fmState) {
    const outId = document.getElementById('fm-sub-out')?.value;
    const inId = document.getElementById('fm-sub-in')?.value;
    const res = applyFmSub(fmState, outId, inId);
    if (res.ok) { SFX.click(); toast(`🔄 换人：${res.inName} 替换 ${res.outName}`, 'good'); }
    else { SFX.miss(); toast(res.reason || '换人失败', 'bad'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-live-tactic' && fmState) {
    const res = applyFmLiveTactic(fmState, target.dataset.id);
    if (res.ok) { SFX.click(); toast(`场边指令：切换为 ${res.label}`); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-sim-3' && fmState) {
    let last = null;
    for (let i = 0; i < 3; i++) {
      if (fmState.status === 'fired' || fmState.pendingEvent) break;
      const r = quickSimFmRound(fmState);
      if (!r) break;
      last = r;
    }
    SFX.whistle();
    if (last) toast(`连续模拟完成！最新战报：${last.myGoals}-${last.oppGoals} vs ${last.oppName}`, last.isWon ? 'good' : '');
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-pre-focus' && fmState) {
    const f = setFmPreMatchFocus(fmState, target.dataset.id);
    SFX.click();
    toast(`🎯 赛前部署：${f.label}`);
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-bulk-renew' && fmState) {
    const res = bulkRenewExpiringFm(fmState);
    if (res.ok) { SFX.upgrade(); toast(`✍️ 成功续约 ${res.count} 名到期球员（-${formatMoney(res.cost)}）`, 'gold'); }
    else { SFX.miss(); toast(res.reason || '无需续约', 'bad'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-export-save' && fmState) {
    const data = JSON.stringify(fmState, null, 2);
    navigator.clipboard?.writeText(data).then(
      () => toast('💾 完整 FM 存档已复制到剪贴板，可粘贴保存备份！', 'good'),
      () => toast('浏览器不支持自动复制，请检查权限', 'bad')
    );
    return;
  }
  if (action === 'fm-sim-to-key' && fmState) {
    const res = simFmToNextKeyMatch(fmState, 10);
    SFX.whistle();
    toast(`🚀 快进模拟 ${res.played} 场！已停在：${res.stoppedFor}`, 'gold');
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-offer-resp' && fmState) {
    const res = respondIncomingOffer(fmState, target.dataset.id, target.dataset.decision);
    if (res.ok) { SFX.upgrade(); toast(res.msg, 'gold'); }
    else { SFX.miss(); toast(res.reason || '处理失败', 'bad'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-up-facility' && fmState) {
    const res = upgradeFmFacility(fmState, target.dataset.key);
    if (res.ok) { SFX.ssr(); toast(`🏗️ ${res.label} 升级至 Lv.${res.level}！`, 'gold'); }
    else { SFX.miss(); toast(res.reason || '升级失败', 'bad'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'duty-challenge') {
    const res = challengeSetPieceDuty(state, target.dataset.duty || 'penalty', target.dataset.style || 'form');
    if (res.ok) { SFX.ssr(); toast(`🎯 成功抢下本队第一${res.label}主罚权！`, 'gold'); }
    else { SFX.miss(); toast(res.reason || '争夺未果', 'bad'); }
    persist();
    render();
    return;
  }
  if (action === 'announce-farewell') {
    const res = announceFarewellTour(state);
    if (res.ok) { SFX.ssr(); toast('🎬 《最后一舞》告别巡演正式开启！粉丝+18万、名气+30！', 'gold'); }
    else { SFX.miss(); toast(res.reason || '暂不可开启', 'bad'); }
    persist();
    render();
    return;
  }
  if (action === 'play-kings-league') {
    const res = playKingsLeagueTournament(state, target.dataset.card || 'double_goal');
    if (res.ok) {
      const sm = res.summary;
      if (sm.wonAll) { SFX.ssr(); triggerFxBanner('👑 国王联赛冠军!', 'gold', true, true); }
      else { SFX.upgrade(); }
      toast(`${sm.wonAll ? '👑 横扫夺冠！' : '狂欢赛收官！'}奖金 +${formatMoney(sm.cashGain)} · 粉丝 +${formatMoney(sm.folGain)}`, sm.wonAll ? 'gold' : 'good');
    } else {
      SFX.miss();
      toast(res.reason || '暂不可参赛', 'bad');
    }
    persist();
    render();
    return;
  }
  if (action === 'kl-found') {
    const nm = document.getElementById('kl-found-name')?.value || '';
    const rg = document.getElementById('kl-found-region')?.value || '西班牙';
    const res = foundKingsLeagueEmpire(state, nm, rg);
    if (res.ok) { SFX.champion(); triggerFxBanner('👑 皮克时刻!', 'gold', true, true); toast(`👑 成功创立【${res.kl.name}】！快去招主播/好兄弟当主席吧！`, 'gold'); }
    else { SFX.miss(); toast(res.reason, 'bad'); }
    persist();
    render();
    return;
  }
  if (action === 'kl-rename') {
    const nm = document.getElementById('kl-rename-input')?.value || '';
    const res = renameKingsLeague(state, nm);
    if (res.ok) { SFX.click(); toast(`✏️ 已更名为【${res.name}】！`, 'good'); }
    else { toast(res.reason, 'bad'); }
    persist();
    render();
    return;
  }
  if (action === 'kl-invite-pres') {
    const res = inviteKingsLeaguePresident(state, target.dataset.name, target.dataset.kind || 'brother');
    if (res.ok) { SFX.ssr(); toast(`🤝 ${res.name} 携【${res.clubName}】加盟！特许费 +${formatMoney(res.franchiseFee)}`, 'gold'); }
    else { toast(res.reason, 'bad'); }
    persist();
    render();
    return;
  }
  if (action === 'kl-upgrade-media') {
    const res = upgradeKingsLeagueMedia(state);
    if (res.ok) { SFX.ssr(); toast(`📺 签下【${res.deal.name}】！全联赛收益倍率 ×${res.deal.mult}！`, 'gold'); }
    else { toast(res.reason, 'bad'); }
    persist();
    render();
    return;
  }
  if (action === 'kl-expand-region') {
    const res = expandKingsLeagueRegion(state, target.dataset.region);
    if (res.ok) { SFX.champion(); toast(`🌍 成功开拓【${res.region.name}】！特许回血 +${formatMoney(res.region.franchiseBonus)}！`, 'gold'); }
    else { toast(res.reason, 'bad'); }
    persist();
    render();
    return;
  }
  if (action === 'kl-toggle-rule') {
    const res = toggleKingsLeagueRule(state, target.dataset.rule);
    if (res.ok) { SFX.click(); }
    else { toast(res.reason, 'bad'); }
    persist();
    render();
    return;
  }
  if (action === 'kl-host-finals') {
    const res = hostKingsLeagueFinals(state);
    if (res.ok) {
      const s = res.summary;
      SFX.champion();
      triggerFxBanner('👑 国王总决赛之夜!', 'gold', true, true);
      toast(`🏟️ ${s.champClub} 夺冠！门票+PPV狂揽 +${formatMoney(s.windfall)}，峰值 ${s.peakWan} 万！`, 'gold');
    } else {
      toast(res.reason, 'bad');
    }
    persist();
    render();
    return;
  }
  if (action === 'cap-talk') {
    const res = captainTeamTalk(state);
    if (res.ok) { SFX.upgrade(); toast(`©️ 队长训话点燃全队！接下来 ${res.buff} 场状态 Buff 加持！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'shirt-challenge') {
    const res = challengeShirtNumber(state, target.dataset.num);
    if (res.ok) { SFX.ssr(); toast(`👕 成功接过传奇 ${res.num} 号球衣！名气+16，粉丝+15万！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'cap-recommend') {
    const res = recommendClubSigning(state, target.dataset.name);
    if (res.ok) { SFX.ssr(); toast(`🗣️ 高层听从你的举荐签下【${res.player.name}】！`, 'gold'); persist(); render(); }
    else { toast(res.reason, 'bad'); persist(); render(); }
    return;
  }
  if (action === 'oc-sign-sponsor') {
    const res = signOwnedClubSponsor(state, target.dataset.id);
    if (res.ok) { SFX.ssr(); toast(`📺 签下【${res.cfg.name}】，公账入账首款 +${formatMoney(res.upfront)}！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'child-nurture') {
    const res = trainChild(state, target.dataset.id, target.dataset.mode || 'academy');
    if (res.ok) {
      if (res.delta > 0) SFX.upgrade(); else SFX.miss();
      toast(`👨‍👦 ${res.child.name}：${res.note}`, res.delta > 0 ? 'gold' : 'bad');
    } else {
      SFX.miss();
      toast(res.reason || '培养失败', 'bad');
    }
    persist();
    render();
    return;
  }
  if (action === 'oc-sign-child') {
    const res = signChildToOwnedClub(state, target.dataset.id);
    if (res.ok) {
      if (res.isNepo) { SFX.miss(); toast(`😅 靠爹硬塞关系户！【${res.child.name}】潜仅 ${res.pa}，已入自家青训营！`, 'bad'); }
      else { SFX.ssr(); toast(`👨‍👦 虎父无犬子！【${res.child.name}】已签约自家青训营（潜${res.pa}）！`, 'gold'); }
      persist(); render();
    } else toast(res.reason, 'bad');
    return;
  }
  if (action === 'oc-return-player') {
    const res = returnToOwnedClubAsPlayer(state);
    if (res.ok) { SFX.ssr(); toast(`👑 传奇归家！自由身回归【${res.clubName}】并接过队长袖标！`, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'soc-refresh') {
    SFX.click();
    maybePushSocialPost(state, true);
    persist();
    render();
    return;
  }
  if (action === 'soc-reply') {
    const res = respondSocialPost(state, target.dataset.id, target.dataset.stance);
    if (res.ok) { SFX.upgrade(); toast(res.note, 'gold'); persist(); render(); }
    else toast(res.reason, 'bad');
    return;
  }
  if (action === 'fm-start-owned') {
    SFX.ssr();
    const archives = loadCoachArchives();
    const legend = archives[0] || null;
    const ownedSnap = legend?.ownedClubSnapshot || state?.empire?.ownedClub || null;
    if (!ownedSnap) { toast('暂未找到自创俱乐部档案', 'bad'); return; }
    fmState = createFmCareer({
      clubName: ownedSnap.name,
      coachName: legend?.name || state?.player?.name || '传奇少帅',
      licenseName: legend?.licenseName || '欧足联 A 级执照',
      coachingRep: legend?.coachingRep || state?.coachProfile?.coachingRep || 60,
      preferredFormation: legend?.preferredFormation || state?.club?.formation || '4-3-3',
      ownedClubSnapshot: ownedSnap,
      brothersList: legend?.brothersList || [],
    });
    modalMode = 'fm';
    saveFmGame(fmState);
    renderModal();
    toast(`👑 欢迎回到你自己亲手创立的【${ownedSnap.name}】教练席！`, 'gold');
    return;
  }
  if (action === 'fm-hire-brother' && fmState) {
    const res = hireBrotherAsFmStaff(fmState, target.dataset.name);
    if (res.ok) { SFX.ssr(); toast(`🫂 老友【${res.name}】正式出任助教，全队士气 +8！`, 'gold'); }
    else { SFX.miss(); toast(res.reason, 'bad'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-up-staff' && fmState) {
    const res = upgradeFmStaff(fmState, target.dataset.key);
    if (res.ok) { SFX.upgrade(); toast(`👔 ${res.label} 升级至 Lv.${res.level}！`, 'gold'); }
    else { SFX.miss(); toast(res.reason || '聘请失败', 'bad'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-study-license' && fmState) {
    const res = studyFmLicense(fmState);
    if (res.ok) {
      SFX.ssr();
      toast(`🎓 荣获【${res.license.name}】！战力 +${res.license.strBonus}，声望 +${res.license.repBonus}`, 'gold');
    } else {
      SFX.miss();
      toast(res.reason || '暂未满足考证条件', 'bad');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-apply-job' && fmState) {
    const meta = switchFmJob(fmState, target.dataset.club, '高薪跳槽');
    SFX.ssr();
    fmState.subTab = 'overview';
    toast(`✈️ 走马上任【${meta.name}】主教练！`, 'gold');
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-resign' && fmState) {
    openConfirmModal({
      title: '主动辞去俱乐部帅位',
      desc: `确定主动辞去【${fmState.clubName}】主教练职务，前往全球帅位市场寻找新东家吗？`,
      confirmLabel: '确定辞职',
      danger: true,
      onConfirm: () => {
        resignFmClub(fmState);
        SFX.miss();
        saveFmGame(fmState);
        modalMode = 'fm';
        renderModal();
      },
    });
    return;
  }
  if (action === 'fm-toggle-filter' && fmState) {
    if (!fmState.scoutFilters) fmState.scoutFilters = { keyword: '', pos: 'ALL', minOvr: 68, maxAge: 35, maxFee: 150000000, wonderkidOnly: false, freeOnly: false };
    const k = target.dataset.key;
    fmState.scoutFilters[k] = !fmState.scoutFilters[k];
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-apply-scout' && fmState) {
    if (!fmState.scoutFilters) fmState.scoutFilters = {};
    fmState.scoutFilters.keyword = document.getElementById('fm-scout-kw')?.value || '';
    fmState.scoutFilters.pos = document.getElementById('fm-scout-pos')?.value || 'ALL';
    fmState.scoutFilters.maxAge = Number(document.getElementById('fm-scout-age')?.value || 40);
    fmState.scoutFilters.minOvr = Number(document.getElementById('fm-scout-ovr')?.value || 60);
    SFX.click();
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-tactic' && fmState) {
    SFX.click();
    fmState.tacticId = target.dataset.id;
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-talk' && fmState) {
    const res = fmTeamTalk(fmState, target.dataset.kind);
    if (res.ok) {
      SFX.upgrade();
      toast(res.msg, 'good');
      saveFmGame(fmState);
      renderModal();
    } else {
      SFX.miss();
      toast(res.reason || '操作失败', 'bad');
    }
    return;
  }
  if (action === 'fm-play-match' && fmState) {
    SFX.whistle();
    startFmMatch(fmState);
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-to-70' && fmState) {
    const prevG = fmState.liveMatch?.myGoals || 0;
    SFX.heartbeat();
    advanceFmMatchTo70(fmState, target.dataset.order);
    if ((fmState.liveMatch?.myGoals || 0) > prevG) {
      SFX.goal();
      triggerFxBanner('GOAL!!', '', false, true);
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-70-order' && fmState) {
    const prevG = fmState.liveMatch?.myGoals || 0;
    const res = finishFmMatchFrom70(fmState, target.dataset.order);
    if (res?.shootout?.won) { SFX.champion(); triggerFxBanner('点球晋级!!', 'gold', true, true); }
    else if (res?.shootout && !res.shootout.won) { SFX.boo(); triggerFxBanner('饮恨点球', 'red', false, true); }
    else if ((res?.myGoals || 0) > (res?.oppGoals || 0)) {
      if ((res?.events || []).some((e) => e.min >= 90 && e.type === 'goal')) {
        SFX.champion(); triggerFxBanner('读秒绝杀!!', 'gold', true, true);
      } else {
        SFX.goal(); triggerFxBanner('FULL-TIME WIN!', 'navy', (res?.myGoals - res?.oppGoals) >= 3, (res?.myGoals || 0) > prevG);
      }
    } else {
      SFX.whistle();
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-play-next-now' && fmState) {
    fmState.liveMatch = null;
    const lm = startFmMatch(fmState);
    if (lm) { SFX.whistle(); triggerFxBanner('KICK OFF!', 'navy', false, false); }
    else toast('本季赛程已全部踢完！请前往总览结算。', 'gold');
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-sim-next-close' && fmState) {
    fmState.liveMatch = null;
    const res = quickSimFmRound(fmState);
    if (res) {
      if (res.isWon) { SFX.goal(); toast(`✅ 模拟获胜：${res.myGoals}-${res.oppGoals} vs ${res.oppName}`, 'good'); }
      else { SFX.whistle(); toast(`模拟战报：${res.myGoals}-${res.oppGoals} vs ${res.oppName}`); }
    } else {
      toast('本季赛程已全部踢完！请前往总览结算。', 'gold');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-presser' && fmState) {
    const msg = resolveFmPresser(fmState, target.dataset.id);
    SFX.event();
    if (msg) toast(msg, 'gold');
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-ht-order' && fmState) {
    SFX.whistle();
    const res = finishFmMatchWithOrder(fmState, target.dataset.order);
    if (res) {
      toast(`终场哨响：${res.myGoals}-${res.oppGoals} vs ${res.oppName}`, res.myGoals >= res.oppGoals ? 'gold' : '');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-close-match' && fmState) {
    SFX.click();
    fmState.liveMatch = null;
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-sim-round' && fmState) {
    const res = quickSimFmRound(fmState);
    if (res) {
      SFX.whistle();
      toast(`第 ${fmState.logs[0]?.round || ''} 轮：${res.myGoals}-${res.oppGoals} vs ${res.oppName}`, res.isWon ? 'good' : '');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-event-choice' && fmState) {
    const msg = resolveFmEvent(fmState, Number(target.dataset.idx));
    SFX.event();
    if (msg) toast(msg, 'gold');
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-toggle-starter' && fmState) {
    const res = toggleFmStarter(fmState, target.dataset.id);
    if (res.ok) {
      SFX.click();
      toast(`${res.name} 已调整为${res.starter ? '首发主力' : '替补待命'}`);
    } else {
      toast(res.reason || '调整失败', 'bad');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-buy-player' && fmState) {
    const mult = Number(target.dataset.mult || 1);
    const res = buyFmPlayer(fmState, target.dataset.id, mult);
    if (res.ok) {
      SFX.ssr();
      toast(`🎉 官宣签下 ${res.player.name}（${res.player.fee ? formatMoney(res.player.fee) : '免签'}）！`, 'gold');
    } else if (res.hijacked) {
      SFX.miss();
      toast(res.reason || '遭遇 AI 豪门截胡竞价！', 'gold');
    } else {
      SFX.miss();
      toast(res.reason || '引援失败', 'bad');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-buy-sellon' && fmState) {
    const res = buyFmPlayer(fmState, target.dataset.id, 0.75, { sellOnPct: 20 });
    if (res.ok) {
      SFX.ssr();
      toast(`🎉 附带 20% 二转分成签下 ${res.player.name}（首付 ${formatMoney(res.player.fee)}）！`, 'gold');
    } else if (res.hijacked) {
      SFX.miss();
      toast(res.reason || '遭遇 AI 豪门截胡竞价！', 'gold');
    } else {
      SFX.miss();
      toast(res.reason || '引援失败', 'bad');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-hijack-resp' && fmState) {
    const accept = target.dataset.accept === '1';
    const res = resolveFmHijack(fmState, accept);
    if (res.ok) {
      if (accept) { SFX.ssr(); toast(`🔥 强势反截胡签下 ${res.player?.name || '目标'}！`, 'gold'); }
      else { SFX.click(); toast(res.msg || '已放弃竞逐'); }
    } else {
      SFX.miss();
      toast(res.reason || '处理截胡失败', 'bad');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-man-mark' && fmState) {
    const res = setFmManMark(fmState, target.dataset.id || 'none');
    if (res.ok) { SFX.click(); toast('🎯 针对性盯防指令已生效！', 'good'); }
    else toast(res.reason || '切换失败', 'bad');
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-blindbox-scout' && fmState) {
    const res = scoutFmBlindbox(fmState, target.dataset.region || '南美');
    if (res.ok) { SFX.upgrade(); toast(`🎁 球探从${target.dataset.region}发回 3 份盲盒迷雾报告（-${formatMoney(res.cost)}）！`, 'gold'); }
    else { SFX.miss(); toast(res.reason || '考察失败', 'bad'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-blindbox-sign' && fmState) {
    const res = signFmBlindboxPlayer(fmState, target.dataset.id);
    if (res.ok) { SFX.ssr(); toast(`🎲 豪赌签下【${res.player.name}】！踢满 5 场揭晓真实天赋！`, 'gold'); }
    else { SFX.miss(); toast(res.reason || '签约失败', 'bad'); }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-sell-player' && fmState) {
    const res = sellFmPlayer(fmState, target.dataset.id);
    if (res.ok) {
      SFX.upgrade();
      toast(`出售 ${res.name}，预算 +${formatMoney(res.fee)}`, 'good');
    } else {
      SFX.miss();
      toast(res.reason || '出售失败', 'bad');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-promote-youth' && fmState) {
    const res = promoteFmYouthPlayer(fmState);
    if (res.ok) {
      SFX.ssr();
      toast(`🌟 青训天才【${res.player.name}】(CA ${res.player.ovr}/PA ${res.player.pa}) 升入一线队！`, 'gold');
    } else {
      SFX.miss();
      toast(res.reason || '本季已提拔过青训', 'bad');
    }
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-refresh-market' && fmState) {
    SFX.click();
    refreshFmMarket(fmState);
    saveFmGame(fmState);
    renderModal();
    toast('球探已带回新一批引援目标！');
    return;
  }
  if (action === 'fm-finalize-season' && fmState) {
    const rec = finalizeFmSeason(fmState);
    SFX.levelUp();
    toast(`🏆 ${rec.year} 赛季收官：第 ${rec.rank} 名！`, 'gold');
    saveFmGame(fmState);
    renderModal();
    return;
  }
  if (action === 'fm-dismiss-season' && fmState) {
    SFX.click();
    fmState.seasonSummary = null;
    saveFmGame(fmState);
    renderModal();
    return;
  }

  // ===== 退役与报告 =====
  if (action === 'prompt-retire') {
    openConfirmModal({
      title: '挂靴退役确认',
      desc: '确定要挂靴退役吗？退役后将生成不可逆的生涯终章战报并保存教练资格档案。',
      confirmLabel: '确认退役',
      danger: true,
      onConfirm: () => {
        const summary = retirePlayer(state);
        saveCoachArchive(summary);
        SFX.ssr();
        modalMode = 'retire';
        persist();
        render();
      },
    });
    return;
  }
  if (action === 'confirm-retire') {
    const summary = retirePlayer(state);
    saveCoachArchive(summary);
    SFX.ssr();
    modalMode = 'retire';
    persist();
    render();
    return;
  }
  if (action === 'copy-retire-report' && state?.retirementSummary) {
    const s = state.retirementSummary;
    const text = `【绿茵轨迹 · 生涯终章】\n球员：${s.name}（${s.position}）\n青训出身：${s.academyName}\n退役年龄：${s.retireAge}岁 · 评级：${s.tier}（${s.title}）\n总数据：${s.apps}场 ${s.goals}球 ${s.assists}助 · 均分${s.avgRating}\n荣誉奖杯：${s.honorsCount}项 · 国家队${s.natCaps}场\n教练执照：${s.licenseName}（已保存至执教档案）`;
    navigator.clipboard?.writeText(text).then(
      () => toast('生涯战报已复制到剪贴板！', 'good'),
      () => toast('复制失败，请手动截图分享', 'bad')
    );
  }
}

// 全局事件委托
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action]');
  if (!target || target.disabled) return;
  handleAction(target.dataset.action, target);
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'setup-name') {
    setupState.name = e.target.value;
  } else if (e.target.id === 'fm-club-search') {
    fmPickFilter.q = e.target.value;
    const pos = e.target.selectionStart;
    renderModal();
    const next = document.getElementById('fm-club-search');
    if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch {} }
  } else if (e.target.id === 'world-db-search' && state) {
    state.dbQuery = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const next = document.getElementById('world-db-search');
    if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch {} }
  } else if (e.target.id === 'oc-draft-name' && state) {
    if (!state.ocDraft) state.ocDraft = {};
    state.ocDraft.customName = e.target.value;
  } else if (e.target.id === 'oc-draft-rename' && state) {
    if (!state.ocDraft) state.ocDraft = {};
    state.ocDraft.customName = e.target.value;
  } else if (e.target.id === 'oc-search-input' && state) {
    const emp = ensureEmpireState(state);
    if (emp.ownedClub) {
      emp.ownedClub.marketQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const next = document.getElementById('oc-search-input');
      if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch {} }
    }
  }
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'setup-nat') {
    setupState.natCode = e.target.value;
    setupState.extraNatCodes = (setupState.extraNatCodes || []).filter((c) => c !== setupState.natCode);
    setupState.secondNatCode = setupState.extraNatCodes[0] || '';
    setupState.name = randomPlayerName(setupState.natCode);
    render();
  } else if (e.target.id === 'setup-second-nat') {
    setupState.secondNatCode = e.target.value;
    setupState.extraNatCodes = e.target.value ? [e.target.value] : [];
    render();
  } else if (e.target.id === 'setup-pick-body') {
    const b = BODY_TYPES.find((x) => x.id === e.target.value);
    if (b && setupState.physical) {
      setupState.physical.bodyTypeId = b.id;
      setupState.physical.bodyTypeName = b.name;
      setupState.physical.bodyDesc = b.desc;
      setupState.physical.heightCm = randInt(b.heightRange[0], b.heightRange[1]);
      setupState.physical.weightKg = randInt(b.weightRange[0], b.weightRange[1]);
      SFX.click();
      render();
    }
  } else if (e.target.id === 'setup-pick-foot') {
    const f = PREFERRED_FEET.find((x) => x.id === e.target.value);
    if (f && setupState.physical) {
      setupState.physical.preferredFootId = f.id;
      setupState.physical.preferredFootName = f.name;
      setupState.physical.footChanceBonus = f.chanceBonus;
      setupState.physical.footDesc = f.desc;
      SFX.click();
      render();
    }
  } else if (e.target.id === 'setup-pick-family') {
    const found = FAMILY_BACKGROUNDS.find((f) => f.id === e.target.value);
    if (found) {
      setupState.family = found;
      SFX.flip();
      render();
    }
  } else if (e.target.id === 'setup-pick-academy') {
    const found = ACADEMIES.find((a) => a.id === e.target.value);
    if (found) {
      setupState.academy = found;
      SFX.flip();
      render();
    }
  } else if (e.target.id === 'import-career-file') {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importCareerJson(String(reader.result || ''), getActiveSlot());
      if (!res.ok) {
        toast(res.reason || '导入失败', 'bad');
        return;
      }
      state = res.state;
      refreshSquadRole(state);
      modalMode = null;
      SFX.ssr();
      toast(`✅ 已从文件导入存档至槽位 ${res.slot}：${state.player.name}！`, 'gold');
      render();
    };
    reader.onerror = () => toast('读取 JSON 文件失败', 'bad');
    reader.readAsText(file);
    e.target.value = '';
  }
});

// 固定底部与侧栏按钮绑定
elBottomNav.addEventListener('click', (e) => {
  const btn = e.target.closest('.nav-item');
  if (!btn || !state) return;
  SFX.click();
  state.activeTab = btn.dataset.tab;
  render();
  resetScrollTop();
});

elPrimaryBtn.addEventListener('click', openNextMatchFlow);
elSoundBtn?.addEventListener('click', () => handleAction('toggle-sound'));
elHeaderSound?.addEventListener('click', () => handleAction('toggle-sound'));
document.getElementById('btn-save-now')?.addEventListener('click', () => handleAction('save-now'));
document.getElementById('btn-new-career')?.addEventListener('click', () => {
  handleAction('prompt-restart-career');
});
document.getElementById('btn-header-menu')?.addEventListener('click', () => {
  SFX.click();
  modalMode = 'menu';
  renderModal();
  const sess = getCloudSession();
  if (sess && getCloudConfig().configured && cloudState.loadedForUserId !== sess.user.id) {
    refreshCloudSlotsUi(true);
  }
});
elHeaderTitle?.addEventListener('click', () => handleAction('secret-tap'));

// 全局未捕获异常友好兜底，避免白屏卡死
window.addEventListener('error', (ev) => {
  console.error('[GlobalError]', ev.error || ev.message);
  toast(`运行异常已拦截：${String(ev.message || '未知错误').slice(0, 48)}`, 'bad');
});
window.addEventListener('unhandledrejection', (ev) => {
  console.error('[UnhandledRejection]', ev.reason);
  toast(`异步异常已拦截：${String(ev.reason?.message || ev.reason || '未知错误').slice(0, 48)}`, 'bad');
});

// 未手动点击保存键时，每 5 分钟自动保存本地并上传有变更的云存档
setInterval(() => {
  if (state && getCloudConfig().configured && getCloudSession() && getAutoCloudSync() && cloudState.autoDirty) {
    flushAutoCloudUpload({ saveLocalFirst: true, reason: 'timer' });
  }
}, AUTO_UPLOAD_INTERVAL_MS);

const isLocalPreview = /^(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(location.hostname || '');
let lastVersionCheckAt = 0;
async function checkRemoteVersion() {
  if (isLocalPreview || !/^https?:$/i.test(location.protocol)) return;
  const now = Date.now();
  if (now - lastVersionCheckAt < 60000) return;
  lastVersionCheckAt = now;
  const localVer = typeof window.__GP_BUILD__ === 'string' ? window.__GP_BUILD__ : '';
  if (!localVer) return;
  try {
    const res = await fetch(`version.json?t=${now}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data?.version && data.version !== localVer) {
      toast(`🎉 线上已更新到新版本（${data.version}），点右上角 🔄 即可秒更！`, 'gold');
    }
  } catch {}
}

let swRegRef = null;
document.addEventListener('visibilitychange', () => {
  if (document.hidden && cloudState.autoDirty) {
    flushAutoCloudUpload({ saveLocalFirst: true, reason: 'visibility' });
  } else if (!document.hidden) {
    if (swRegRef) swRegRef.update().catch(() => {});
    checkRemoteVersion();
  }
});

// 首次渲染优先（避免 SW 注册与首屏抢带宽）
render();

// 注册离线 PWA Service Worker（本地预览跳过 SW 避免缓存混载/二次刷新；线上发现新版本平滑提示并在非比赛中自动重载！）
if ('serviceWorker' in navigator && /^https?:$/i.test(location.protocol)) {
  if (isLocalPreview) {
    navigator.serviceWorker.getRegistrations()
      .then((rs) => Promise.all(rs.map((r) => r.unregister())))
      .catch(() => {});
  } else {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let swRefreshing = false;
    if (hadController) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (swRefreshing) return;
        swRefreshing = true;
        if (liveMatch) {
          toast('🔄 新版本已下载完成，赛后点顶栏 🔄 即可切换', 'gold');
          return;
        }
        toast('🔄 检测到新版本已就绪，正在刷新…', 'gold');
        setTimeout(() => location.replace(`${location.pathname}?t=${Date.now()}`), 650);
      });
    }
    const regSw = () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
        swRegRef = reg;
        reg.update().catch(() => {});
      }).catch(() => {});
      checkRemoteVersion();
    };
    if (document.readyState === 'complete') regSw();
    else window.addEventListener('load', regSw, { once: true });
  }
}
