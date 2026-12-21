// worm.mjs — 大ミミズ: 土だけを食べて穴にし、岩・鉱石・宝は食べない。範囲の外へ出ない。頭にぶつかると傷、プレイヤーから遠いと止まっている
import { newGame, step, spawnWorms, WORM_NEAR } from '../src/sim.js';
import { T, W, H, SURF, AIR, DIRT, ROCK, ORE, TREASURE } from '../src/data.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const s = newGame(3);
if (!s.worms || s.worms.length !== 3) NG('ミミズの数 ' + (s.worms && s.worms.length));
const w = s.worms[1], p = s.p;
const before = s.g.slice();
// 主人公をミミズの近くの宙に止めておく（落ちないように毎フレーム戻す）
let eaten = 0, bad2 = 0;
for (let f = 0; f < 60 * 60; f++) {
  p.x = w.x + 200; p.y = w.y; p.vx = p.vy = 0; p.fuel = 99; p.hull = 999;
  step(s, 0);
  if (w.r < SURF + 6 || w.r >= H - 6 || w.c < 1 || w.c >= W - 1) bad2++;
}
for (let i = 0; i < s.g.length; i++) if (before[i] !== s.g[i]) { if (before[i] === DIRT && s.g[i] === AIR) eaten++; else if (before[i] === ROCK || before[i] === ORE || before[i] === TREASURE) NG('食べてはいけないマス ' + before[i]); }
if (eaten < 20) NG('土をあまり食べない ' + eaten);
if (bad2) NG('範囲の外 ' + bad2);
// 遠いミミズは動かない
const far = s.worms.find(o => Math.hypot(o.x - p.x, o.y - p.y) > WORM_NEAR + 50);
if (far) { const x0 = far.x, y0 = far.y; for (let i = 0; i < 60; i++) { p.x = w.x + 200; p.y = w.y; p.vx = p.vy = 0; step(s, 0); } if (far.x !== x0 || far.y !== y0) NG('遠いミミズが動いた'); }
// 頭にぶつかる
{ const hull0 = 999; p.hull = hull0; p.hurt = 0; w.cd = 0; p.x = w.x; p.y = w.y; p.vx = p.vy = 0; step(s, 0); if (!(p.hull < hull0)) NG('頭にぶつかっても痛くない'); }
// 読み込み直しても同じ場所から（seed で決まる）
{ const a = spawnWorms(s), b = spawnWorms(s); if (JSON.stringify(a.map(o => [o.c, o.r])) !== JSON.stringify(b.map(o => [o.c, o.r]))) NG('出る場所が変わる'); }
console.log(bad ? `worm ${bad} NG` : `worm OK（1分で土 ${eaten} マス）`);
if (bad) process.exitCode = 1;
