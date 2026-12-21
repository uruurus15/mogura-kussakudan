// pup.mjs — 子分もぐら: 40秒のあいだ近くの空きに面した鉱石を掘って荷台に入れる。2つ目は重ねて使えない。時間が来ると帰る
import { newGame, step, useItem } from '../src/sim.js';
import { T, W, SURF, AIR, ORE, DIRT, PUP_T, K } from '../src/data.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const s = newGame(1); s.items.pup = 2;
const p = s.p; const c0 = 20, r0 = SURF + 10;
for (let r = r0 - 7; r <= r0 + 8; r++) for (let c = c0 - 8; c <= c0 + 8; c++) s.g[r * W + c] = DIRT;
// 主人公のまわりを空けて、すぐそばに鉱石を3つ
for (let r = r0 - 2; r <= r0 + 2; r++) for (let c = c0 - 3; c <= c0 + 3; c++) s.g[r * W + c] = AIR;
for (let r = r0 + 3; r <= r0 + 4; r++) for (let c = c0 - 3; c <= c0 + 3; c++) s.g[r * W + c] = DIRT;
const ores = [[c0 - 4, r0], [c0 + 4, r0], [c0, r0 + 3]];
for (const [c, r] of ores) { s.g[r * W + c] = ORE; s.sub[r * W + c] = 0; }
p.x = c0 * T + 8; p.y = (r0 + 2) * T + 10; p.vx = p.vy = 0; p.fuel = 99;
if (!useItem(s, 'pup')) NG('使えない');
if (useItem(s, 'pup')) NG('重ねて使えた');
const n0 = p.cargo.length;
for (let i = 0; i < 60 * 12; i++) { step(s, 0); p.x = c0 * T + 8; p.y = (r0 + 2) * T + 10; p.vx = p.vy = 0; p.fuel = 99; }
const got = p.cargo.length - n0;
if (got !== 3) NG('運んだ鉱石 ' + got + '（3のはず）');
for (const [c, r] of ores) if (s.g[r * W + c] === ORE) NG('残った鉱石 ' + c + ',' + r);
for (let i = 0; i < PUP_T; i++) step(s, 0);
if (s.pup || s.pupT) NG('帰らない');
if (s.items.pup !== 1) NG('数 ' + s.items.pup);
console.log(bad ? `pup ${bad} NG` : `pup OK（鉱石 ${got} 個・${PUP_T / 60}秒）`);
if (bad) process.exitCode = 1;
