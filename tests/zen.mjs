// zen.mjs — ドリル全開: 土か鉱石を ZEN_MAX マス掘るとたまり、ZEN_T のあいだ速く掘れて燃料が減らず、となり2マスもいっしょに掘る。ボットでも起きる
import { newGame, step, ZEN_MAX, ZEN_T, ZEN_K } from '../src/sim.js';
import { makeBot } from './bot.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const s = newGame(4242); const bot = makeBot();
let zenF = 0, fuelIn = 0, fuelOut = 0, nIn = 0, nOut = 0, durIn = [], durOut = [];
for (let f = 0; f < 60 * 60 * 6; f++) {
  const p = s.p, fu = p.fuel, d0 = p.drill;
  step(s, bot(s));
  if (p.drill && p.drill !== d0 && p.drill.r > 30) (p.zen > 0 ? durIn : durOut).push(p.drill.dur);
  if (p.drill && d0 === p.drill) { if (p.zen > 0) { fuelIn += fu - p.fuel; nIn++; } else { fuelOut += fu - p.fuel; nOut++; } }
  if (p.zen > 0) zenF++;
  if ((p.heat || 0) >= ZEN_MAX) NG('ゲージがあふれた ' + p.heat);
}
if (!s.zens) NG('全開にならない');
if (!s.zenDug) NG('となりを掘らない');
if (fuelIn > 1e-9) NG('全開なのに燃料が減った ' + fuelIn);
if (!(fuelOut > 0)) NG('ふだんの燃料が減らない');
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
if (durIn.length && durOut.length && !(avg(durIn) < avg(durOut) * 0.7)) NG(`全開でも速くならない ${avg(durIn).toFixed(1)} / ${avg(durOut).toFixed(1)}`);
console.log(bad ? `zen ${bad} NG` : `zen OK（${s.zens} 回・となり ${s.zenDug} マス・${ZEN_MAX}マスで ${ZEN_T / 60}秒・×${ZEN_K}）`);
if (bad) process.exitCode = 1;
