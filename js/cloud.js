// 零依赖 Supabase 云存档客户端（GoTrue Auth + PostgREST + RLS 多人独立账号隔离）
// 安全原则：仅允许填写项目公开 URL 与 anon public key（严禁使用 service_role 密钥）

import { compactSaveState } from './storage.js?b=93d997a463';

const CFG_KEY = 'green_pitch_supabase_cfg_v1';
const SESSION_KEY = 'green_pitch_supabase_session_v1';
const SYNC_META_KEY = 'green_pitch_cloud_sync_meta_v1';
const AUTO_SYNC_KEY = 'green_pitch_cloud_auto_sync_v1';
const TABLE = 'player_saves';
const FETCH_TIMEOUT_MS = 12000;

function readJson(key, fallback = null) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, val) {
  try {
    if (typeof localStorage === 'undefined') return false;
    if (val === null || val === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch {
    return false;
  }
}

function normalizeUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

// 解析 JWT payload 仅用于检测是否误贴了高权限 service_role key
function decodeJwtRole(token) {
  try {
    const parts = String(token || '').trim().split('.');
    if (parts.length !== 3) return '';
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const json = typeof atob === 'function'
      ? atob(pad)
      : Buffer.from(pad, 'base64').toString('utf8');
    return String(JSON.parse(json)?.role || '');
  } catch {
    return '';
  }
}

export function getCloudConfig() {
  const winCfg = (typeof window !== 'undefined' && window.__GP_SUPABASE__ && typeof window.__GP_SUPABASE__ === 'object')
    ? window.__GP_SUPABASE__
    : null;
  const saved = readJson(CFG_KEY, null);
  const src = (saved?.url && saved?.anonKey) ? saved : (winCfg?.url && winCfg?.anonKey ? winCfg : null);
  if (!src) return { configured: false, url: '', anonKey: '', fromWindow: false };
  return {
    configured: true,
    url: normalizeUrl(src.url),
    anonKey: String(src.anonKey).trim(),
    fromWindow: src === winCfg,
  };
}

export function saveCloudConfig(rawUrl, rawAnonKey) {
  const url = normalizeUrl(rawUrl);
  const anonKey = String(rawAnonKey || '').trim();
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(url)) {
    return { ok: false, reason: 'Project URL 须为 https:// 开头的完整地址（如 https://xxxx.supabase.co）' };
  }
  if (anonKey.length < 20) {
    return { ok: false, reason: 'anon key 长度异常，请复制 Supabase 的 anon public key' };
  }
  const role = decodeJwtRole(anonKey);
  if (role === 'service_role') {
    return { ok: false, reason: '安全拦截：请勿填写 service_role 管理密钥！仅允许填写公开的 anon key' };
  }
  writeJson(CFG_KEY, { url, anonKey });
  // 若更换了项目，清空旧会话以免串库
  const sess = getCloudSession();
  if (sess && sess.projectUrl && sess.projectUrl !== url) {
    writeJson(SESSION_KEY, null);
  }
  return { ok: true, config: getCloudConfig() };
}

export function clearCloudConfig() {
  writeJson(CFG_KEY, null);
  writeJson(SESSION_KEY, null);
  return { ok: true };
}

export function getCloudSession() {
  const s = readJson(SESSION_KEY, null);
  if (!s?.access_token || !s?.user?.id) return null;
  return s;
}

function persistSession(data, projectUrl) {
  if (!data?.access_token || !data?.user?.id) return null;
  const expiresAt = data.expires_at
    ? Number(data.expires_at)
    : Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600);
  const session = {
    projectUrl: normalizeUrl(projectUrl),
    access_token: data.access_token,
    refresh_token: data.refresh_token || '',
    expires_at: expiresAt,
    user: {
      id: data.user.id,
      email: data.user.email || '',
    },
  };
  writeJson(SESSION_KEY, session);
  return session;
}

function getSyncMetaMap() {
  return readJson(SYNC_META_KEY, {}) || {};
}

function setSyncMeta(userId, slot, updatedAt) {
  if (!userId) return;
  const map = getSyncMetaMap();
  map[`${userId}:${slot}`] = String(updatedAt || new Date().toISOString());
  writeJson(SYNC_META_KEY, map);
}

export function getLocalLastSync(userId, slot) {
  if (!userId) return '';
  return getSyncMetaMap()[`${userId}:${slot}`] || '';
}

export function getAutoCloudSync() {
  const val = readJson(AUTO_SYNC_KEY, true);
  return val !== false;
}

export function setAutoCloudSync(enabled) {
  writeJson(AUTO_SYNC_KEY, Boolean(enabled));
  return Boolean(enabled);
}

function translateAuthErr(msg) {
  const m = String(msg || '');
  if (/invalid login credentials/i.test(m)) return '邮箱或密码错误';
  if (/email not confirmed/i.test(m)) return '邮箱尚未验证，请先去收件箱点确认链接（或在 Supabase 后台关闭 Confirm email）';
  if (/already registered|user already exists/i.test(m)) return '该邮箱已注册，请直接点击登录';
  if (/password.*least|should be at least/i.test(m)) return '密码长度至少需要 6 位';
  if (/invalid.*email|unable to validate email/i.test(m)) return '邮箱格式不正确';
  if (/rate limit|too many/i.test(m)) return '操作太频繁，请稍后再试';
  if (/JWT expired/i.test(m)) return '登录已过期，请重新登录';
  return m || '云端请求失败';
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('网络超时（12秒）：请检查网络，或确认免费 Supabase 项目未因 7 天无访问进入休眠');
    }
    throw new Error(`网络连接失败：${err?.message || '请检查网络或 URL 是否正确'}`);
  } finally {
    clearTimeout(timer);
  }
}

async function authFetch(path, body, cfg = getCloudConfig()) {
  if (!cfg.configured) return { ok: false, reason: '请先填写 Supabase Project URL 和 anon key' };
  try {
    const res = await fetchWithTimeout(`${cfg.url}${path}`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body || {}),
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : {};
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        reason: translateAuthErr(json.error_description || json.msg || json.message || json.error || `HTTP ${res.status}`),
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}

export async function cloudSignUp(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPw = String(password || '');
  if (!cleanEmail.includes('@')) return { ok: false, reason: '请输入有效的邮箱地址' };
  if (cleanPw.length < 6) return { ok: false, reason: '密码至少需要 6 位' };
  const cfg = getCloudConfig();
  const res = await authFetch('/auth/v1/signup', { email: cleanEmail, password: cleanPw }, cfg);
  if (!res.ok) return res;
  if (res.data?.access_token && res.data?.user?.id) {
    return { ok: true, loggedIn: true, session: persistSession(res.data, cfg.url) };
  }
  return {
    ok: true,
    loggedIn: false,
    needEmailConfirm: true,
    reason: '注册成功！请前往邮箱点击验证链接后再回来登录。',
  };
}

export async function cloudSignIn(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPw = String(password || '');
  if (!cleanEmail.includes('@') || !cleanPw) return { ok: false, reason: '请输入邮箱和密码' };
  const cfg = getCloudConfig();
  const res = await authFetch('/auth/v1/token?grant_type=password', { email: cleanEmail, password: cleanPw }, cfg);
  if (!res.ok) return res;
  const session = persistSession(res.data, cfg.url);
  if (!session) return { ok: false, reason: '登录返回缺少会话信息' };
  return { ok: true, session };
}

export async function cloudResetPassword(email) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail.includes('@')) return { ok: false, reason: '请输入注册邮箱' };
  const res = await authFetch('/auth/v1/recover', { email: cleanEmail });
  if (!res.ok) return res;
  return { ok: true, reason: '若该邮箱已注册，重置密码邮件已发送，请查收收件箱。' };
}

export async function cloudSignOut() {
  const cfg = getCloudConfig();
  const sess = getCloudSession();
  if (cfg.configured && sess?.access_token) {
    try {
      await fetchWithTimeout(`${cfg.url}/auth/v1/logout`, {
        method: 'POST',
        headers: {
          apikey: cfg.anonKey,
          Authorization: `Bearer ${sess.access_token}`,
        },
      });
    } catch {}
  }
  writeJson(SESSION_KEY, null);
  return { ok: true };
}

async function ensureFreshSession() {
  const cfg = getCloudConfig();
  if (!cfg.configured) return { ok: false, reason: '尚未配置 Supabase 项目' };
  const sess = getCloudSession();
  if (!sess) return { ok: false, needLogin: true, reason: '请先登录云存档账号' };
  const nowSec = Math.floor(Date.now() / 1000);
  if (sess.expires_at && sess.expires_at - 60 > nowSec) {
    return { ok: true, cfg, session: sess };
  }
  if (!sess.refresh_token) {
    writeJson(SESSION_KEY, null);
    return { ok: false, needLogin: true, reason: '登录已过期，请重新登录' };
  }
  const ref = await authFetch('/auth/v1/token?grant_type=refresh_token', { refresh_token: sess.refresh_token }, cfg);
  if (!ref.ok) {
    writeJson(SESSION_KEY, null);
    return { ok: false, needLogin: true, reason: '登录凭证已失效，请重新登录' };
  }
  const fresh = persistSession(ref.data, cfg.url);
  return { ok: true, cfg, session: fresh };
}

async function restFetch(path, options = {}) {
  const auth = await ensureFreshSession();
  if (!auth.ok) return auth;
  const { cfg, session } = auth;
  try {
    const res = await fetchWithTimeout(`${cfg.url}/rest/v1/${path}`, {
      ...options,
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const msg = json?.message || json?.hint || json?.error || `HTTP ${res.status}`;
      if (res.status === 401) {
        writeJson(SESSION_KEY, null);
        return { ok: false, needLogin: true, reason: '登录已过期，请重新登录' };
      }
      if (/relation.*player_saves.*does not exist/i.test(msg)) {
        return { ok: false, reason: '数据库尚未建表：请先在 Supabase SQL Editor 执行 docs/supabase-setup.sql' };
      }
      return { ok: false, status: res.status, reason: translateAuthErr(msg) };
    }
    return { ok: true, data: json, session };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}

export async function cloudListSlots() {
  const res = await restFetch(`${TABLE}?select=slot,label,game_date,season_year,updated_at&order=slot.asc`);
  if (!res.ok) return res;
  return { ok: true, slots: Array.isArray(res.data) ? res.data : [], user: res.session.user };
}

function buildSlotLabel(slot, payload) {
  if (slot === 0) {
    const count = Array.isArray(payload) ? payload.length : 0;
    return `教练档案（${count} 份）`;
  }
  const p = payload?.player;
  const c = payload?.club;
  return `${p?.name || '未知球员'} · ${p?.age || 15}岁 · ${c?.shortName || c?.name || ''} · ${payload?.careerStats?.goals || 0}球`;
}

export async function cloudUploadSlot(slot, payload, { force = false } = {}) {
  const slotNum = Number(slot);
  if (![0, 1, 2, 3].includes(slotNum)) return { ok: false, reason: '无效槽位' };
  const auth = await ensureFreshSession();
  if (!auth.ok) return auth;
  const userId = auth.session.user.id;

  // 冲突防覆盖：若云端已有较新版本且不是强行覆盖，返回冲突提示让玩家选择
  if (!force) {
    const check = await restFetch(`${TABLE}?slot=eq.${slotNum}&select=slot,label,game_date,updated_at&limit=1`);
    if (!check.ok) return check;
    const remote = check.data?.[0];
    if (remote?.updated_at) {
      const localSync = getLocalLastSync(userId, slotNum);
      const remoteMs = Date.parse(remote.updated_at) || 0;
      const localMs = localSync ? (Date.parse(localSync) || 0) : 0;
      if (remoteMs > localMs + 1500) {
        return { ok: false, conflict: true, remote, slot: slotNum };
      }
    }
  }

  const cleanPayload = slotNum === 0
    ? (Array.isArray(payload) ? payload : [])
    : compactSaveState(JSON.parse(JSON.stringify(payload)));
  const row = {
    user_id: userId,
    slot: slotNum,
    label: buildSlotLabel(slotNum, cleanPayload),
    game_date: slotNum === 0 ? '' : String(cleanPayload?.date || ''),
    season_year: slotNum === 0 ? 0 : Number(cleanPayload?.seasonYear || 2026),
    save_json: cleanPayload,
    updated_at: new Date().toISOString(),
  };

  const res = await restFetch(`${TABLE}?on_conflict=user_id,slot`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(row),
  });
  if (!res.ok) return res;
  const saved = Array.isArray(res.data) ? res.data[0] : row;
  setSyncMeta(userId, slotNum, saved?.updated_at || row.updated_at);
  return { ok: true, slot: slotNum, meta: { slot: slotNum, label: saved?.label || row.label, game_date: saved?.game_date || row.game_date, updated_at: saved?.updated_at || row.updated_at } };
}

export async function cloudDownloadSlot(slot) {
  const slotNum = Number(slot);
  if (![0, 1, 2, 3].includes(slotNum)) return { ok: false, reason: '无效槽位' };
  const res = await restFetch(`${TABLE}?slot=eq.${slotNum}&select=slot,label,game_date,season_year,updated_at,save_json&limit=1`);
  if (!res.ok) return res;
  const row = res.data?.[0];
  if (!row) return { ok: false, notFound: true, reason: slotNum === 0 ? '云端暂无教练档案' : `云端槽位 ${slotNum} 为空` };
  setSyncMeta(res.session.user.id, slotNum, row.updated_at);
  return {
    ok: true,
    slot: slotNum,
    payload: row.save_json,
    meta: { slot: row.slot, label: row.label, game_date: row.game_date, season_year: row.season_year, updated_at: row.updated_at },
  };
}
