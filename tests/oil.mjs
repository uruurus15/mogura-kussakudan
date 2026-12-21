// oil.mjs — 油だまり: 深さ12m より下の土に少しだけある（sub=OIL_K）。掘ると燃料 +OIL_FUEL（満タンまで）。浅いところにはない
import { newGame, step, OIL_K, OIL_FUEL, maxFuel } from '../src/sim.js';
import { T, W, H, SURF, AIR, DIRT, K } from '../src/data.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
{ const s = newGame(5); let n = 0, shallow = 0;
  for (let i = 0; i < s.g.length; i++) if (s.sub[i] === OIL_K) { if (s.g[i] !== DIRT) NG('土でない油 ' + s.g[i]); n++; if (Math.floor(i / W) < SURF + 12) shallow++; }
  if (n < 15 || n > 120) NG('油の数 ' + n);
  if (shallow) NG('浅いところに油 ' + shallow);
}
function digDown(s) { const p = s.p; let f = 0; const c = Math.floor(p.x / T), r = Math.floor(p.y / T) + 1; while (s.g[r * W + c] !== AIR && f++ < 600) step(s, K.D); return f; }
{ const s = newGame(2), p = s.p; const c0 = 20, r0 = SURF + 20;
  for (let r = r0 - 3; r <= r0 + 4; r++) for (let c = c0 - 3; c <= c0 + 3; c++) { s.g[r * W + c] = DIRT; s.sub[r * W + c] = 0; }
  s.g[r0 * W + c0] = AIR; s.g[(r0 - 1) * W + c0] = AIR;
  s.sub[(r0 + 1) * W + c0] = OIL_K;
  p.x = c0 * T + 8; p.y = r0 * T + 10; p.vx = p.vy = 0; p.fuel = 3;
  for (let i = 0; i < 20; i++) step(s, 0);
  const f0 = p.fuel; digDown(s);
  const gain = p.fuel - f0;
  if (!(gain > OIL_FUEL * 0.7)) NG('燃料が増えない ' + gain.toFixed(2));
  if (s.oilGot !== 1) NG('oilGot ' + s.oilGot);
  // 満タンなら増えない
  p.fuel = maxFuel(s); s.sub[(r0 + 3) * W + c0] = OIL_K; s.sub[(r0 + 2) * W + c0] = 0;
  for (let i = 0; i < 30; i++) step(s, 0);
  digDown(s); digDown(s);
  if (p.fuel > maxFuel(s) + 1e-9) NG('満タンを超えた');
  console.log(bad ? `oil ${bad} NG` : `oil OK（掘ると燃料 +${gain.toFixed(2)}L）`);
}
if (bad) process.exitCode = 1;
