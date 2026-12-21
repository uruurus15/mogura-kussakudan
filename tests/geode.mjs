// geode.mjs — 晶洞: 深い岩の一部が結晶を抱えていて、ダイナマイトで割ると宝石が荷台に入る。落石にはならない
import { newGame, step, geodeValue, GEODE_P } from '../src/sim.js';
import { T, W, H, SURF, AIR, ROCK, DIRT, K } from '../src/data.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const s = newGame(3);
const idx = []; for (let i = 0; i < s.g.length; i++) if (s.g[i] === ROCK && s.sub[i] === 1) idx.push(i);
const rocks = s.g.filter(v => v === ROCK).length;
if (idx.length < 20) NG('晶洞が少ない ' + idx.length);
if (idx.some(i => Math.floor(i / W) < SURF + 25)) NG('浅い所に晶洞がある');
// ダイナマイトで割る
const i0 = idx[Math.floor(idx.length / 2)], c = i0 % W, r = Math.floor(i0 / W);
s.g[r * W + c - 1] = AIR; s.p.x = (c - 1) * T + 8; s.p.y = r * T + 8; s.p.vx = s.p.vy = 0; s.p.cargo = []; s.items.dyn = 1; s.p.hull = 999;
step(s, K.I3);
const gem = s.p.cargo.find(o => o.kind === 'gem');
if (!gem) NG('ダイナマイトで宝石が出ない');
else if (gem.value !== geodeValue(r - SURF)) NG('宝石の値がちがう ' + gem.value);
if (s.g[r * W + c] !== AIR) NG('晶洞の岩が消えない');
// 落石にならない
{ const t = newGame(3); const j = idx.find(i => t.g[i + W] !== undefined); const cc = j % W, rr = Math.floor(j / W); t.g[(rr + 1) * W + cc] = DIRT; t.p.x = cc * T + 8; t.p.y = (rr + 2) * T + 8;
  t.g[(rr + 1) * W + cc] = AIR; const n0 = (t.falls || []).length; for (let k = 0; k < 3; k++) step(t, 0); if ((t.falls || []).some(q => q.c === cc && q.r === rr)) NG('晶洞が落ちてきた'); }
console.log(bad ? `geode ${bad} NG` : `geode OK（晶洞 ${idx.length}/${rocks} 岩・宝石 $${gem.value}）`);
if (bad) process.exitCode = 1;
