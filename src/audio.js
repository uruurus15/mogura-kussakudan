// audio.js — 効果音（WebAudio で前もって合成。音程が滑る音は使わない）
const SR = 44100;
let ctx = null, master = null, bufs = {}, on = true, vol = 0.55;
const last = {};

try { const sv = JSON.parse(localStorage.getItem('mogura.audio') || 'null'); if (sv) { on = sv.on; vol = sv.vol ?? vol; } } catch (e) { /* 無視 */ }

function save() { try { localStorage.setItem('mogura.audio', JSON.stringify({ on, vol })); } catch (e) { /* 無視 */ } }

// ---- 合成の道具 ----
function rng(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1; }; }
function mk(sec) { return new Float32Array(Math.floor(sec * SR)); }
function noise(d, seed = 1, amp = 1) { const r = rng(seed); for (let i = 0; i < d.length; i++) d[i] += r() * amp; return d; }
function env(d, a, dcy, curve = 3) { // a/dcy は秒
  const A = a * SR, n = d.length;
  for (let i = 0; i < n; i++) { const e = i < A ? i / A : Math.pow(Math.max(0, 1 - (i - A) / (dcy * SR)), curve); d[i] *= e; }
  return d;
}
function lp(d, fc) { const k = 1 - Math.exp(-2 * Math.PI * fc / SR); let y = 0; for (let i = 0; i < d.length; i++) { y += (d[i] - y) * k; d[i] = y; } return d; }
function hp(d, fc) { const k = Math.exp(-2 * Math.PI * fc / SR); let y = 0, x0 = 0; for (let i = 0; i < d.length; i++) { const x = d[i]; y = k * (y + x - x0); x0 = x; d[i] = y; } return d; }
function bp(d, f, q) { // 双二次の帯域通過
  const w = 2 * Math.PI * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al;
  const b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y; }
  return d;
}
function sine(d, f, amp, start = 0, decay = 0.2, ph = 0) { // 減衰するサイン（音程は一定）
  const s0 = Math.floor(start * SR);
  for (let i = s0; i < d.length; i++) { const t = (i - s0) / SR; d[i] += Math.sin(2 * Math.PI * f * t + ph) * amp * Math.exp(-t / decay) * Math.min(1, t * 2000); }
  return d;
}
function ring(d, f, parts, amp, start = 0, decay = 0.3) { // 金属・木の響き（倍音は非整数）
  for (const [m, a, dk] of parts) sine(d, f * m, amp * a, start, decay * dk);
  return d;
}
function norm(d, peak) { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= peak / m; return taper(d); }
function taper(d) { const n = Math.min(400, d.length >> 2); for (let i = 0; i < n; i++) { d[d.length - 1 - i] *= i / n; } return d; }
function mix(...arrs) { const n = Math.max(...arrs.map(a => a.length)); const o = new Float32Array(n); for (const a of arrs) for (let i = 0; i < a.length; i++) o[i] += a[i]; return o; }

const BELL = [[1, 1, 1], [2.76, 0.45, 0.55], [5.4, 0.25, 0.3], [8.93, 0.12, 0.18]];
const METAL = [[1, 1, 1], [2.32, 0.7, 0.6], [4.25, 0.5, 0.4], [6.63, 0.3, 0.25]];
const WOOD = [[1, 1, 1], [2.57, 0.4, 0.4], [4.9, 0.15, 0.2]];
const GLASS = [[1, 1, 1], [2.1, 0.6, 0.6], [3.6, 0.4, 0.4], [5.3, 0.2, 0.3]];

const MAKE = {
  // 掘る: 土をこする低いざらつき（音程なし）
  drill: () => { const d = lp(bp(noise(mk(0.3), 21), 420, 0.9), 1500); for (let i = 0; i < d.length; i++) d[i] *= 0.6 + 0.4 * Math.sin(i / SR * 2 * Math.PI * 34); return norm(env(d, 0.02, 0.28, 1.2), 0.2); },
  clank: () => norm(mix(ring(mk(0.3), 760, METAL, 0.8, 0, 0.08), env(hp(noise(mk(0.05), 22), 2000), 0.001, 0.03)), 0.3),
  ore: () => norm(mix(ring(mk(0.5), 1568, GLASS, 0.6, 0, 0.18), ring(mk(0.5), 2093, GLASS, 0.4, 0.05, 0.16)), 0.26),
  treasure: () => norm(mix(ring(mk(1.2), 659, BELL, 0.5, 0, 0.5), ring(mk(1.2), 880, BELL, 0.45, 0.1, 0.5), ring(mk(1.2), 1319, BELL, 0.4, 0.2, 0.6)), 0.36),
  boom: () => norm(mix(env(lp(noise(mk(1), 23), 500), 0.003, 0.8, 1.6), sine(mk(1), 52, 1, 0, 0.25), env(lp(noise(mk(0.4), 24), 2500), 0.001, 0.15)), 0.62),
  creak: () => norm(env(bp(noise(mk(0.5), 31), 420, 1.2), 0.08, 0.4, 2), 0.22), // 岩がぐらつく
  rumble: () => norm(mix(env(lp(noise(mk(0.6), 32), 300), 0.02, 0.5, 2), sine(mk(0.6), 60, 0.6, 0, 0.3)), 0.4), // 岩が落ちはじめる
  thud: () => norm(mix(sine(mk(0.3), 70, 1, 0, 0.12), env(lp(noise(mk(0.25), 33), 900), 0.001, 0.12)), 0.45), // 岩が地面で砕ける
  sizzle: () => norm(mix(env(hp(noise(mk(0.7), 25), 3000), 0.02, 0.6, 1.4), env(lp(noise(mk(0.7), 26), 300), 0.01, 0.5)), 0.3),
  hurt: () => norm(mix(sine(mk(0.25), 90, 1, 0, 0.07), env(lp(noise(mk(0.2), 27), 900), 0.002, 0.12), ring(mk(0.25), 430, METAL, 0.25, 0, 0.06)), 0.5),
  land: () => norm(mix(sine(mk(0.15), 75, 1, 0, 0.04), env(lp(noise(mk(0.1), 28), 700), 0.001, 0.06)), 0.3),
  rescue: () => norm(mix(ring(mk(1.2), 392, BELL, 0.6, 0, 0.5), ring(mk(1.2), 330, BELL, 0.5, 0.25, 0.5), ring(mk(1.2), 262, BELL, 0.5, 0.5, 0.6)), 0.4),
  sell: () => { let d = mk(0.6); for (let k = 0; k < 6; k++) ring(d, 2200 + (k % 3) * 340, METAL, 0.5, k * 0.06, 0.06); return norm(d, 0.24); },
  fuelup: () => norm(env(bp(noise(mk(0.5), 29), 700, 2), 0.05, 0.4, 1.3), 0.22),
  repair: () => norm(mix(ring(mk(0.5), 980, METAL, 0.6, 0, 0.06), ring(mk(0.5), 980, METAL, 0.6, 0.14, 0.06), ring(mk(0.5), 1180, METAL, 0.6, 0.28, 0.08)), 0.26),
  upgrade: () => norm(mix(ring(mk(0.8), 784, BELL, 0.5, 0, 0.3), ring(mk(0.8), 988, BELL, 0.45, 0.07, 0.3), ring(mk(0.8), 1175, BELL, 0.4, 0.14, 0.35)), 0.34),
  buy: () => norm(mix(ring(mk(0.3), 2637, METAL, 0.5, 0, 0.07), ring(mk(0.3), 2093, METAL, 0.4, 0.05, 0.07)), 0.2),
  no: () => norm(ring(mk(0.15), 300, WOOD, 1, 0, 0.05), 0.28),
  mile: () => norm(mix(ring(mk(1.6), 784, BELL, 0.5, 0, 0.5), ring(mk(1.6), 988, BELL, 0.45, 0.12, 0.5), ring(mk(1.6), 1175, BELL, 0.4, 0.24, 0.6), ring(mk(1.6), 1568, BELL, 0.35, 0.36, 0.7)), 0.34),
  zen: () => norm(mix(env(bp(noise(mk(0.7), 61), 420, 0.8), 0.02, 0.6, 1.5), sine(mk(0.7), 98, 0.6, 0, 0.3), ring(mk(0.7), 1175, BELL, 0.25, 0, 0.3), ring(mk(0.7), 1568, BELL, 0.22, 0.08, 0.3)), 0.4), // ドリル全開: うなりと鈴
  pup: () => norm(mix(ring(mk(0.6), 1319, BELL, 0.5, 0, 0.18), ring(mk(0.6), 1760, BELL, 0.45, 0.09, 0.2), env(bp(noise(mk(0.2), 66), 900, 0.6), 0.004, 0.08, 2)), 0.26), // 子分もぐら: ぽんと鈴ふたつ
  rare: () => norm(mix(ring(mk(1.2), 2093, GLASS, 0.5, 0, 0.35), ring(mk(1.2), 2637, GLASS, 0.4, 0.06, 0.35), ring(mk(1.2), 3136, GLASS, 0.3, 0.12, 0.4)), 0.26),
  click: () => norm(ring(mk(0.08), 1400, WOOD, 1, 0, 0.03), 0.2),
  tele: () => norm(mix(env(hp(noise(mk(0.8), 30), 4000), 0.3, 0.4, 1.2), ring(mk(0.8), 1760, GLASS, 0.3, 0.25, 0.3), ring(mk(0.8), 2349, GLASS, 0.3, 0.35, 0.3)), 0.3),
  win: () => norm(mix(ring(mk(3), 262, BELL, 0.7, 0, 1.4), ring(mk(3), 523, BELL, 0.5, 0.4, 1), ring(mk(3), 659, BELL, 0.5, 0.55, 1), ring(mk(3), 784, BELL, 0.5, 0.7, 1.1)), 0.5),
  low: () => norm(mix(ring(mk(0.4), 880, WOOD, 0.7, 0, 0.06), ring(mk(0.4), 880, WOOD, 0.7, 0.18, 0.06)), 0.26),
};

function build() {
  for (const k in MAKE) {
    const d = MAKE[k]();
    const b = ctx.createBuffer(1, d.length, SR);
    b.getChannelData(0).set(d);
    bufs[k] = b;
  }
}

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = on ? vol : 0; master.connect(ctx.destination);
    build();
  } catch (e) { ctx = null; }
}

export function play(n, v = 1) {
  if (!ctx || !on || !bufs[n]) return;
  const now = ctx.currentTime;
  if (last[n] && now - last[n] < 0.035) return; // 同じ音の連打は間引く
  last[n] = now;
  const src = ctx.createBufferSource(); src.buffer = bufs[n];
  src.playbackRate.value = 0.96 + Math.random() * 0.08;
  const g = ctx.createGain(); g.gain.value = v;
  src.connect(g); g.connect(master); src.start();
}

export function isOn() { return on; }
export function setOn(v) { on = v; if (master) master.gain.value = on ? vol : 0; save(); }
export function getVol() { return vol; }
export function setVol(v) { vol = v; if (master) master.gain.value = on ? vol : 0; save(); }
export const _make = MAKE; export const _SR = SR;
