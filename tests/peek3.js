import { newGame, step } from '../src/sim.js';
import { makeBot } from './bot.js';
const s = newGame(+process.argv[2]); const bot = makeBot();
const F = +process.argv[3], E = +process.argv[4];
for (let f = 0; f < E; f++) { const i = bot(s); step(s, i); if (f >= F && f % +(process.argv[5] || 1) === 0) console.log(f, 'inp', i, 'x', s.p.x.toFixed(1), 'y', s.p.y.toFixed(1), 'vx', s.p.vx.toFixed(2), 'vy', s.p.vy.toFixed(2), 'g', s.p.ground, 'fuel', s.p.fuel.toFixed(3), 'drill', s.p.drill ? s.p.drill.c + ',' + s.p.drill.r : '-', s.fx.filter(e => e.t !== 'snd').map(e => e.t + (e.text || '')).join(' ')); }
