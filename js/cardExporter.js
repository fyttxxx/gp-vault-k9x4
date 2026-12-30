// 零依赖 HTML5 Canvas 2D TOTY 炫酷黑金/蓝金球星卡 PNG 导出器
import { calcOvr, formatMoney, calcMarketValue } from './engine.js?b=93d997a463';

function avgStat(st, keys) {
  const vals = keys.map((k) => Number(st?.[k] ?? 60)).filter((v) => Number.isFinite(v));
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 60;
}

export function buildTotyCardData(state) {
  const p = state.player || {};
  const st = p.stats || {};
  const ovr = calcOvr(p);
  const ss = state.seasonStats || {};
  const honors = state.honors || [];
  const bdorCount = honors.filter((h) => /金球/.test(h.title || '')).length;
  const uclCount = honors.filter((h) => /欧冠/.test(h.title || '')).length;
  const tier = (ovr >= 92 || bdorCount > 0) ? 'TOTY_GOLD' : ovr >= 85 ? 'TOTY_BLUE' : 'IF_BLACK';
  return {
    name: p.name || '传奇球星',
    pos: p.position || 'ST',
    ovr,
    age: p.age || 18,
    club: state.club?.name || '自由身',
    nat: state.nat?.name || '未知',
    seasonYear: state.seasonYear || 2026,
    generation: p.generation || 1,
    goals: ss.goals || 0,
    assists: ss.assists || 0,
    careerGoals: state.careerStats?.goals || 0,
    careerAssists: state.careerStats?.assists || 0,
    avgRating: ss.apps > 0 ? (ss.ratingSum / ss.apps).toFixed(1) : '—',
    value: formatMoney(calcMarketValue(state)),
    bdorCount,
    uclCount,
    tier,
    six: [
      ['PAC', avgStat(st, ['acceleration', 'topSpeed', 'burst'])],
      ['SHO', avgStat(st, ['finishing', 'longShot', 'shotPower', 'positioning'])],
      ['PAS', avgStat(st, ['vision', 'shortPass', 'longPass', 'crossing'])],
      ['DRI', avgStat(st, ['ballControl', 'dribbling', 'agility', 'balance'])],
      ['DEF', avgStat(st, ['tackling', 'interceptions', 'marking', 'heading'])],
      ['PHY', avgStat(st, ['stamina', 'strength', 'injuryRes'])],
    ],
  };
}

export function drawTotyCardToCanvas(canvas, data) {
  const ctx = canvas.getContext('2d');
  const W = 720;
  const H = 1020;
  canvas.width = W;
  canvas.height = H;

  const isBlue = data.tier === 'TOTY_BLUE';
  const grad = ctx.createLinearGradient(0, 0, W, H);
  if (isBlue) {
    grad.addColorStop(0, '#0a1931');
    grad.addColorStop(0.5, '#133b7a');
    grad.addColorStop(1, '#081226');
  } else if (data.tier === 'TOTY_GOLD') {
    grad.addColorStop(0, '#181207');
    grad.addColorStop(0.45, '#3b2c0c');
    grad.addColorStop(1, '#0e0b05');
  } else {
    grad.addColorStop(0, '#101418');
    grad.addColorStop(0.5, '#1e293b');
    grad.addColorStop(1, '#090c10');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 金色/亮蓝外框盾牌
  const accent = isBlue ? '#60a5fa' : '#f5b942';
  const accent2 = isBlue ? '#f5b942' : '#fde68a';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(68, 56);
  ctx.lineTo(W - 68, 56);
  ctx.quadraticCurveTo(W - 36, 56, W - 36, 94);
  ctx.lineTo(W - 36, H - 150);
  ctx.quadraticCurveTo(W / 2, H - 34, W / 2, H - 34);
  ctx.quadraticCurveTo(36, H - 150, 36, H - 150);
  ctx.lineTo(36, 94);
  ctx.quadraticCurveTo(36, 56, 68, 56);
  ctx.closePath();
  ctx.stroke();

  // 光芒斜带装饰
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = accent2;
  ctx.beginPath();
  ctx.moveTo(140, 56);
  ctx.lineTo(340, 56);
  ctx.lineTo(140, H - 100);
  ctx.lineTo(-40, H - 100);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 顶部徽记与评分
  ctx.fillStyle = accent;
  ctx.font = 'bold 26px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(data.tier === 'TOTY_GOLD' ? '★ TOTY 传奇黑金卡' : data.tier === 'TOTY_BLUE' ? '★ TOTY 年度蓝卡' : '★ 赛季精选黑卡', 72, 114);
  if (data.generation > 1) {
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 22px system-ui, "Microsoft YaHei", sans-serif';
    ctx.fillText(`第 ${data.generation} 代星二代传承`, W - 265, 114);
  }

  ctx.fillStyle = accent2;
  ctx.font = '900 132px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(String(data.ovr), 76, 266);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(data.pos, 86, 326);

  // 右侧荣誉与俱乐部标签
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 30px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(`${data.nat} · ${data.age}岁`, W - 74, 210);
  ctx.fillStyle = accent;
  ctx.font = 'bold 28px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(data.club, W - 74, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = 'bold 24px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(`身价 ${data.value}`, W - 74, 298);
  if (data.bdorCount || data.uclCount) {
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 24px system-ui, "Microsoft YaHei", sans-serif';
    ctx.fillText(`${data.bdorCount ? `金球×${data.bdorCount} ` : ''}${data.uclCount ? `欧冠×${data.uclCount}` : ''}`, W - 74, 340);
  }

  // 中央球员大名
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 66px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(data.name, W / 2, 470);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(96, 502);
  ctx.lineTo(W - 96, 502);
  ctx.stroke();

  // 本季与生涯数据横条
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 28px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(`${data.seasonYear} 季：${data.goals} 球 · ${data.assists} 助 · 均分 ${data.avgRating}`, W / 2, 558);
  ctx.fillStyle = accent2;
  ctx.font = 'bold 24px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(`生涯总计：${data.careerGoals} 球 · ${data.careerAssists} 助`, W / 2, 602);

  // 六维属性双列排布
  ctx.textAlign = 'left';
  data.six.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = col === 0 ? 118 : 412;
    const y = 690 + row * 72;
    ctx.fillStyle = accent2;
    ctx.font = '900 46px system-ui, "Microsoft YaHei", sans-serif';
    ctx.fillText(String(val), x, y);
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.font = 'bold 34px system-ui, "Microsoft YaHei", sans-serif';
    ctx.fillText(label, x + 76, y - 3);
  });

  // 底部水印
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = 'bold 22px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText('绿茵轨迹 · 传奇档案纪念卡', W / 2, 926);
  return data;
}

export function downloadTotyCardPng(state) {
  if (typeof document === 'undefined') return { ok: false, reason: '非浏览器环境' };
  try {
    const canvas = document.createElement('canvas');
    const data = buildTotyCardData(state);
    drawTotyCardToCanvas(canvas, data);
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `TOTY-${data.name}-${data.seasonYear}-${data.ovr}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return { ok: true, data };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}
