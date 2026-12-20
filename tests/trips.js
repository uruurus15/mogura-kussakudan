import { newGame, step, playerRow } from '../src/sim.js';
import { depthM } from '../src/data.js';
import { makeBot } from './bot.js';
const s = newGame(+(process.argv[2] || 100)); const bot = makeBot();
let wasDown = false, cargoMax = 0, maxR = 0, lastEarn = 0, lastF = 0, n = 0;
for (let f = 0; f < 60 * 60 * +(process.argv[3] || 20) && !s.over; f++) {
  step(s, bot(s)); maxR = Math.max(maxR, playerRow(s)); cargoMax = Math.max(cargoMax, s.p.cargo.length);
  const down = playerRow(s) >= 5; if (wasDown && !down) { console.log(`  up f${f} 深${depthM(maxR)}m 荷${cargoMax} 燃料${s.p.fuel.toFixed(1)}`); cargoMax = 0; } wasDown = down;
  if (s.earned !== lastEarn || s.fx.some(e => e.t === 'rescue')) {
    console.log(`trip${++n} ${((f - lastF) / 60).toFixed(0)}s 深${depthM(maxR)}m 売$${s.earned - lastEarn} 所持$${s.money} 燃料${s.p.fuel.toFixed(1)}/${s.lv.tank} 装甲${s.p.hull} lv ${Object.values(s.lv).join('')} ${s.fx.find(e => e.t === 'rescue')?.why || ''}`);
    lastEarn = s.earned; lastF = f; maxR = 0;
  }
}
