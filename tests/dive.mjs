// dive.mjs — ひと潜りの記録: ボットで潜って戻ると、地上で記録（深さ・掘ったマス）が出る
import { newGame, step, DIVE_MIN } from '../src/sim.js';
import { makeBot } from './bot.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const s = newGame(4242); const bot = makeBot(); const got = [];
for (let f = 0; f < 60 * 60 * 6 && got.length < 4; f++) { step(s, bot(s)); for (const e of s.fx) if (e.t === 'dive') got.push(e); s.fx.length = 0; }
if (got.length < 2) NG('記録が出ない ' + got.length);
for (const e of got) { if (e.deep < DIVE_MIN) NG('浅すぎる記録 ' + e.deep); if (!(e.dug > 0)) NG('掘ったマスが0'); if (!(e.sec > 0)) NG('時間が0'); }
if (got.length >= 2 && !got.some(e => e.best)) NG('いちばん深いの印が出ない');
console.log(bad ? `dive ${bad} NG` : `dive OK（${got.map(e => e.deep + 'm/' + e.dug + 'マス/' + e.sec + '秒' + (e.best ? '★' : '')).join('・')}）`);
if (bad) process.exitCode = 1;
