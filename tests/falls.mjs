// falls.mjs — 落石: ぐらついてから落ちる・地面で砕けて穴をふさがない・下にいると当たる
import { newGame, step, FALL_SHAKE } from '../src/sim.js';
import { T, W, SURF, AIR, ROCK, DIRT } from '../src/data.js';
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
console.log(bad ? `falls ${bad} NG` : 'falls OK');
if (bad) process.exitCode = 1;
