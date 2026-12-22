// gas.mjs — ガスの誘爆: 掘ると痛い・まわりの土と鉱石がくずれる・2マス以内のガスに燃え移る・荷台がいっぱいなら鉱石は残る・村と休み処の床はこわれない
import { newGame, step, useItem, maxCargo, GAS_REACH } from '../src/sim.js';
import { T, W, SURF, AIR, DIRT, ORE, GAS, ROCK, K } from '../src/data.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const c0 = 20, r0 = SURF + 30, at = (s, c, r) => s.g[r * W + c];
function setup() {
  const s = newGame(2), p = s.p;
  for (let r = r0 - 6; r <= r0 + 12; r++) for (let c = c0 - 8; c <= c0 + 8; c++) { s.g[r * W + c] = DIRT; s.sub[r * W + c] = 0; }
  s.g[r0 * W + c0] = AIR; s.mobs = []; s.worms = [];
  p.x = c0 * T + 8; p.y = r0 * T + 10; p.vx = p.vy = 0; p.hull = 100; p.fuel = 10;
  for (let i = 0; i < 10; i++) step(s, 0);
  return s;
}
const put = (s, c, r, v, k = 0) => { s.g[r * W + c] = v; s.sub[r * W + c] = k; };
function dig(s) { let boom = 0; for (let i = 0; i < 200 && at(s, c0, r0 + 1) === GAS; i++) step(s, K.D); for (let i = 0; i < 80; i++) { step(s, 0); boom += s.fx.filter(e => e.t === 'gasChain').length; } return boom; }
{ // 連なり: 真下から2マスおきに3つ。4つ目は3マス離れているので燃え移らない
  const s = setup();
  put(s, c0, r0 + 1, GAS); put(s, c0, r0 + 3, GAS); put(s, c0, r0 + 5, GAS); put(s, c0, r0 + 5 + GAS_REACH + 1, GAS);
  put(s, c0 + 1, r0 + 3, ORE, 0); put(s, c0 - 1, r0 + 3, ROCK); put(s, c0 - 1, r0 + 4, ROCK); put(s, c0 - 1, r0 + 5, ROCK); put(s, c0 - 1, r0 + 6, ROCK); // 下も岩で支える
  const h0 = s.p.hull, n0 = s.p.cargo.length, boom = dig(s);
  if (boom !== 2) NG('誘爆の数 ' + boom);
  if (s.bestGas !== 3) NG('bestGas ' + s.bestGas);
  if (at(s, c0, r0 + 8) !== GAS) NG('遠いガスまで爆ぜた');
  if (!(s.p.hull < h0)) NG('痛くない');
  if (s.p.cargo.length <= n0) NG('鉱石が手に入らない');
  if (at(s, c0 - 1, r0 + 3) !== ROCK) NG('岩がこわれた');
}
{ // 荷台がいっぱい
  const s = setup(); put(s, c0, r0 + 1, GAS); put(s, c0 + 1, r0 + 2, ORE, 0);
  while (s.p.cargo.length < maxCargo(s)) s.p.cargo.push({ kind: 'ore', i: 0, name: 'x', value: 1 });
  dig(s); if (at(s, c0 + 1, r0 + 2) !== ORE) NG('いっぱいなのに鉱石が消えた');
}
{ // ダイナマイトで火がつく
  const s = setup(); put(s, c0 + 1, r0 + 1, GAS); put(s, c0 + 3, r0 + 1, GAS); s.items.dyn = 1;
  useItem(s, 'dyn'); if (at(s, c0 + 1, r0 + 1) !== GAS) NG('すぐ爆ぜた');
  for (let i = 0; i < 60; i++) step(s, 0);
  if (at(s, c0 + 1, r0 + 1) !== AIR || at(s, c0 + 3, r0 + 1) !== AIR) NG('ダイナマイトで誘爆しない');
}
{ // 休み処の床: 下のガスが全部爆ぜても、床の岩は落ちもこわれもしない
  const s = setup(), d = s.depot, floor = [];
  s.fuses = []; for (let c = d.c0; c <= d.c0 + 6; c++) { floor.push(at(s, c, d.r + 1)); put(s, c, d.r + 2, GAS); s.fuses.push({ c, r: d.r + 2, t: 2, n: 1 }); }
  for (let i = 0; i < 300; i++) step(s, 0);
  for (let c = d.c0; c <= d.c0 + 6; c++) { if (at(s, c, d.r + 2) !== AIR) NG('休み処の下のガスが爆ぜない'); if (at(s, c, d.r + 1) !== floor[c - d.c0]) NG('休み処の床がこわれた ' + c); }
}
console.log(bad ? `gas ${bad} NG` : 'gas OK（燃え移り・鉱石・荷台いっぱい・ダイナマイト・休み処の床）');
if (bad) process.exitCode = 1;
