// input.js — キーボードとゲームパッドをビット列にまとめる
import { K } from './data.js';

const KEYMAP = {
  ArrowLeft: K.L, ArrowRight: K.R, ArrowUp: K.U, ArrowDown: K.D,
  KeyA: K.L, KeyD: K.R, KeyW: K.U, KeyS: K.D, Space: K.U,
  Digit1: K.I1, Digit2: K.I2, Digit3: K.I3, Digit4: K.I4, Digit5: K.I5, Digit6: K.I6, Digit7: K.I7,
  Numpad1: K.I1, Numpad2: K.I2, Numpad3: K.I3, Numpad4: K.I4, Numpad5: K.I5, Numpad6: K.I6, Numpad7: K.I7,
};
const held = new Set(), tapped = new Set();
const listeners = [];
let padPrev = 0;
export function onKey(fn) { listeners.push(fn); }
function emit(code, e) { for (const fn of listeners) fn(code, e); }

window.addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT')) return;
  if (e.repeat) { if (KEYMAP[e.code] !== undefined || e.code === 'Escape') e.preventDefault(); return; }
  held.add(e.code); tapped.add(e.code);
  emit(e.code, e);
  if (KEYMAP[e.code] !== undefined || e.code === 'Escape' || e.code === 'Enter' || e.code === 'KeyE') e.preventDefault();
});
window.addEventListener('keyup', e => { held.delete(e.code); });
window.addEventListener('blur', () => { held.clear(); });

// 標準配置のゲームパッドだけ（USB スピーカーなどの偽パッドを無視）
const PAD = [[14, K.L], [15, K.R], [12, K.U], [13, K.D], [0, K.U], [2, K.D]];
function pollPad() {
  let b = 0;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p || p.mapping !== 'standard') continue;
    for (const [i, bit] of PAD) if (p.buttons[i] && p.buttons[i].pressed) b |= bit;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    if (ax < -0.5) b |= K.L; if (ax > 0.5) b |= K.R; if (ay < -0.6) b |= K.U; if (ay > 0.6) b |= K.D;
    // 押した瞬間だけ知らせる（Y=入る、Start=ポーズ、LB/RB/LT/RT=道具）
    const ev = [[3, 'KeyE'], [9, 'Escape'], [0, 'PadA'], [1, 'PadB'], [12, 'PadUp'], [13, 'PadDown'], [4, 'Digit1'], [5, 'Digit2'], [6, 'Digit3'], [7, 'Digit4']];
    let now = 0;
    ev.forEach(([i], k) => { if (p.buttons[i] && p.buttons[i].pressed) now |= 1 << k; });
    ev.forEach(([, code], k) => { if ((now & (1 << k)) && !(padPrev & (1 << k))) { if (code.startsWith('Digit')) tapped.add(code); else emit(code, null); } });
    padPrev = now;
    return b;
  }
  padPrev = 0;
  return b;
}

export function readInput() {
  let b = 0;
  for (const c of held) if (KEYMAP[c] !== undefined && !c.startsWith('Digit') && !c.startsWith('Numpad')) b |= KEYMAP[c];
  for (const c of tapped) if (KEYMAP[c] !== undefined) b |= KEYMAP[c];
  tapped.clear();
  return b | pollPad();
}
export function clearInput() { held.clear(); tapped.clear(); }
