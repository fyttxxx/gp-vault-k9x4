// 轻量 Web Audio API 音效引擎（无外部音频依赖）

let audioCtx = null;
let soundEnabled = true;

function getCtx() {
  if (!soundEnabled) return null;
  if (!audioCtx && typeof window !== 'undefined') {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setSoundEnabled(val) {
  soundEnabled = Boolean(val);
}

export function isSoundEnabled() {
  return soundEnabled;
}

function playTone(freq, duration = 0.08, type = 'triangle', volume = 0.08, endFreq = null) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

export const SFX = {
  click() {
    playTone(520, 0.045, 'square', 0.03, 620);
  },
  upgrade() {
    playTone(440, 0.07, 'triangle', 0.07, 660);
    setTimeout(() => playTone(660, 0.09, 'triangle', 0.07, 880), 65);
  },
  flip() {
    playTone(300, 0.06, 'sine', 0.06, 540);
  },
  ssr() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.16, 'triangle', 0.09), idx * 90);
    });
  },
  whistle() {
    playTone(2300, 0.11, 'sine', 0.045, 2450);
    setTimeout(() => playTone(2380, 0.18, 'sine', 0.045, 2150), 120);
  },
  goal() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.18, 'sawtooth', 0.055), idx * 75);
    });
    // 模拟短暂看台欢呼声
    const ctx = getCtx();
    if (!ctx) return;
    const bufferSize = ctx.sampleRate * 0.45;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 950;
    const gain = ctx.createGain();
    gain.gain.value = 0.06;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  },
  miss() {
    playTone(260, 0.18, 'sawtooth', 0.05, 160);
  },
  event() {
    playTone(587, 0.09, 'triangle', 0.065);
    setTimeout(() => playTone(740, 0.12, 'triangle', 0.065), 85);
  },
  levelUp() {
    [392, 523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.14, 'triangle', 0.075), idx * 70);
    });
  },
  // 门柱金属撞击声（惊呼时刻）
  postHit() {
    playTone(185, 0.22, 'sawtooth', 0.09, 120);
    setTimeout(() => playTone(740, 0.16, 'triangle', 0.05, 510), 25);
  },
  // 绝杀/点球心跳重低音
  heartbeat() {
    playTone(92, 0.12, 'sine', 0.14, 58);
    setTimeout(() => playTone(84, 0.14, 'sine', 0.11, 52), 180);
  },
  // 夺冠/戴帽盛大狂欢号角
  champion() {
    [392, 523, 659, 784, 1046, 1318].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.24, 'triangle', 0.09), idx * 80);
    });
    setTimeout(() => this.goal(), 260);
  },
  // 全场嘘声/遗憾失点
  boo() {
    playTone(210, 0.26, 'sawtooth', 0.06, 145);
    setTimeout(() => playTone(165, 0.30, 'sawtooth', 0.055, 118), 110);
  },
};
