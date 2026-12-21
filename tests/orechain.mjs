// orechain.mjs — 連掘: 続けて鉱石を掘ると1つごとに値打ちが上がる。間があくと1からやり直し
import { newGame, step, ORE_GAP, ORE_STEP, ORE_MAX } from '../src/sim.js';
import { makeBot } from './bot.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const s = newGame(31337); const bot = makeBot();
let best = 0, ups = 0;
for (let f = 0; f < 60 * 60 * 8; f++) {
  const before = s.p.cargo.length; step(s, bot(s));
  if (s.p.cargo.length > before) { const it = s.p.cargo[s.p.cargo.length - 1]; if (it.kind === 'ore' && s.oreChain >= 2 && !it.first) { ups++; } }
  best = Math.max(best, s.oreChain || 0);
}
if (best < 3) NG('連掘がのびない ' + best);
if (!ups) NG('値打ちが上がらない');
const mx = Math.round(ORE_STEP * ORE_MAX * 100);
console.log(bad ? `orechain ${bad} NG` : `orechain OK（いちばん長い連掘 ${s.bestOreChain}・上がった鉱石 ${ups}・最大 +${mx}%）`);
if (bad) process.exitCode = 1;
