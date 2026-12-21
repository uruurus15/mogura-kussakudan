// falls.mjs — 落石: ぐらついてから落ちる・地面で砕けて穴をふさがない・下にいると当たる
import { newGame, step, FALL_SHAKE, QUAKE_F, QUAKE_T } from '../src/sim.js';
import { T, W, SURF, AIR, ROCK, DIRT, ORE } from '../src/data.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
// 縦の穴を作って、いちばん上に岩を置く
function shaft(s, c, r0, len) {
  for (let r = r0 + 1; r <= r0 + len; r++) s.g[r * W + c] = AIR;
  s.g[r0 * W + c] = ROCK; s.g[(r0 + len + 1) * W + c] = DIRT;
}
// 1. 誰もいない穴: 落ちて砕ける。岩はどこにも残らない
{
  const s = newGame(7); const c = 30, r0 = SURF + 20;
  s.p.x = 5 * T; s.p.y = (SURF - 1) * T + 8; // 地上の左はし
  shaft(s, c, r0, 6);
  s.falls = [{ c, r: r0, t: 0, y: r0 * T, vy: 0, fall: false }];
  for (let i = 0; i < FALL_SHAKE - 2; i++) step(s, 0);
  if (s.g[r0 * W + c] !== ROCK) NG('ぐらついている間に岩が消えた');
  for (let i = 0; i < 120; i++) step(s, 0);
  if (s.falls.length) NG('落ちた岩が残っている');
  let rocks = 0; for (let r = r0; r <= r0 + 7; r++) if (s.g[r * W + c] === ROCK) rocks++;
  if (rocks) NG('岩が穴に残った（ふさいだ）');
}
// 2. 穴の底にもぐら号: 当たって装甲が減る
{
  const s = newGame(7); const c = 30, r0 = SURF + 20;
  shaft(s, c, r0, 5);
  s.p.x = c * T + 8; s.p.y = (r0 + 5) * T + T - s.p.h / 2 - 0.01; s.p.vx = s.p.vy = 0;
  const h0 = s.p.hull;
  s.falls = [{ c, r: r0, t: 0, y: r0 * T, vy: 0, fall: false }];
  for (let i = 0; i < FALL_SHAKE + 60; i++) step(s, 0);
  if (!(s.p.hull < h0) || !s.rockHits) NG('下にいたのに当たらない');
}
// 3. 地震: 地下にいると QUAKE_F ごとに起きて、むき出しの土が鉱石になる。地上では起きない
{
  const s = newGame(7); const c = 20, r0 = SURF + 30;
  for (let r = r0 - 2; r <= r0; r++) for (let cc = c - 4; cc <= c + 4; cc++) s.g[r * W + cc] = AIR; // 小部屋
  s.p.x = c * T + 8; s.p.y = r0 * T + T - s.p.h / 2 - 0.01;
  const ores0 = s.g.filter(v => v === ORE).length;
  s.f = QUAKE_F / 2 - 1; step(s, 0);
  if (!(s.quakeT > 0)) NG('地下なのに地震が起きない');
  if (!(s.g.filter(v => v === ORE).length > ores0)) NG('地震で鉱石が出ない');
  for (let i = 0; i < QUAKE_T + 5; i++) step(s, 0);
  if (s.quakeT !== 0) NG('地震が終わらない');
  const s2 = newGame(7); s2.f = QUAKE_F / 2 - 1; step(s2, 0);
  if (s2.quakeT) NG('地上でも地震が起きた');
}
console.log(bad ? `falls ${bad} NG` : 'falls OK');
if (bad) process.exitCode = 1;
