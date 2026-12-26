// 本地多存档槽位、JSON 导入导出备份与未来教练模式档案持久化

const SLOT_KEYS = {
  1: 'green_pitch_career_save_v1', // 槽位 1 沿用旧键，100% 无损兼容已有存档！
  2: 'green_pitch_career_slot_2',
  3: 'green_pitch_career_slot_3',
};
const ACTIVE_SLOT_KEY = 'green_pitch_active_slot_v1';
const COACH_ARCHIVE_KEY = 'green_pitch_coach_archives_v1';

let lastSaveErr = null;

export function getLastSaveError() {
  return lastSaveErr;
}

export function getActiveSlot() {
  try {
    const n = Number(localStorage.getItem(ACTIVE_SLOT_KEY) || 1);
    return SLOT_KEYS[n] ? n : 1;
  } catch {
    return 1;
  }
}

export function setActiveSlot(slot) {
  const s = SLOT_KEYS[Number(slot)] ? Number(slot) : 1;
  try {
    localStorage.setItem(ACTIVE_SLOT_KEY, String(s));
  } catch {}
  return s;
}

function slotKey(slot) {
  return SLOT_KEYS[Number(slot)] || SLOT_KEYS[getActiveSlot()];
}

// 存档自动瘦身：仅裁剪可再生的旧流水账，绝不删除球员、奖杯、伴侣、子女或俱乐部阵容！
export function compactSaveState(state) {
  if (!state || typeof state !== 'object') return state;
  if (Array.isArray(state.logs) && state.logs.length > 60) state.logs = state.logs.slice(0, 60);
  if (Array.isArray(state.highlights) && state.highlights.length > 80) state.highlights = state.highlights.slice(0, 80);
  if (Array.isArray(state.socialFeed) && state.socialFeed.length > 40) state.socialFeed = state.socialFeed.slice(0, 40);
  if (Array.isArray(state.betHistory) && state.betHistory.length > 30) state.betHistory = state.betHistory.slice(0, 30);
  if (Array.isArray(state.clubTransfers) && state.clubTransfers.length > 28) state.clubTransfers = state.clubTransfers.slice(0, 28);
  if (Array.isArray(state.exPartners) && state.exPartners.length > 24) state.exPartners = state.exPartners.slice(0, 24);
  if (state.empire?.ownedClub && Array.isArray(state.empire.ownedClub.recentMatches) && state.empire.ownedClub.recentMatches.length > 16) {
    state.empire.ownedClub.recentMatches = state.empire.ownedClub.recentMatches.slice(0, 16);
  }
  if (state.empire?.ownedClub && Array.isArray(state.empire.ownedClub.transferLog) && state.empire.ownedClub.transferLog.length > 20) {
    state.empire.ownedClub.transferLog = state.empire.ownedClub.transferLog.slice(0, 20);
  }
  if (state.worldRosterMoves && typeof state.worldRosterMoves === 'object') {
    const entries = Object.entries(state.worldRosterMoves);
    if (entries.length > 160) {
      entries.sort((a, b) => String(b[1]?.date || '').localeCompare(String(a[1]?.date || '')));
      state.worldRosterMoves = Object.fromEntries(entries.slice(0, 160));
    }
  }
  return state;
}

export function saveGame(state, slot = getActiveSlot()) {
  lastSaveErr = null;
  try {
    compactSaveState(state);
    localStorage.setItem(slotKey(slot), JSON.stringify(state));
    return true;
  } catch (err) {
    lastSaveErr = err?.name === 'QuotaExceededError' ? 'quota' : (err?.message || 'unknown');
    console.warn('存档失败:', err);
    return false;
  }
}

export function loadGame(slot = getActiveSlot()) {
  try {
    const raw = localStorage.getItem(slotKey(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.player || !parsed.club) return null;
    return parsed;
  } catch (err) {
    console.warn('读档失败:', err);
    return null;
  }
}

export function clearGame(slot = getActiveSlot()) {
  try {
    localStorage.removeItem(slotKey(slot));
  } catch (err) {
    console.warn('清档失败:', err);
  }
}

export function listSaveSlots() {
  return [1, 2, 3].map((slot) => {
    const data = loadGame(slot);
    if (!data) return { slot, empty: true };
    return {
      slot,
      empty: false,
      name: data.player?.name || '未知球员',
      age: data.player?.age || 15,
      club: data.club?.shortName || data.club?.name || '',
      date: data.date || '',
      pos: data.player?.position || 'ST',
      goals: data.careerStats?.goals || 0,
      honors: (data.honors || []).length,
    };
  });
}

export function exportCareerJson(state) {
  return JSON.stringify({ app: 'green_pitch_career_ai', version: 2, exportedAt: new Date().toISOString(), state });
}

export function importCareerJson(rawStr, targetSlot = getActiveSlot()) {
  try {
    const obj = JSON.parse(String(rawStr || ''));
    const next = obj?.state && obj.state.player && obj.state.club ? obj.state : (obj?.player && obj?.club ? obj : null);
    if (!next) return { ok: false, reason: 'JSON 格式无效：缺少 player / club 核心存档字段' };
    const saved = saveGame(next, targetSlot);
    if (!saved) return { ok: false, reason: lastSaveErr === 'quota' ? '浏览器存储空间已满，请先清理空槽位' : '写入存档失败' };
    setActiveSlot(targetSlot);
    return { ok: true, state: next, slot: targetSlot };
  } catch (err) {
    return { ok: false, reason: `解析失败：${err.message}` };
  }
}

// 保存退役后的教练资格档案，供「足球经理模式」无缝衔接
export function saveCoachArchive(archive) {
  try {
    const list = loadCoachArchives();
    const filtered = list.filter((x) => x.id !== archive.id);
    filtered.unshift(archive);
    localStorage.setItem(COACH_ARCHIVE_KEY, JSON.stringify(filtered.slice(0, 12)));
    return true;
  } catch (err) {
    console.warn('保存教练档案失败:', err);
    return false;
  }
}

export function loadCoachArchives() {
  try {
    const raw = localStorage.getItem(COACH_ARCHIVE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
