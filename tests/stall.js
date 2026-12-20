import { newGame, step, tileAt } from '../src/sim.js';
import { makeBot } from './bot.js';
const s = newGame(+process.argv[2]); const bot = makeBot();
let le = 0, lf = 0, f = 0;
for (; f < 60 * 60 * 120 && !s.over; f++) { step(s, bot(s)); if (s.earned !== le) { le = s.earned; lf = f; } if (f - lf > 60 * 60 * 6) break; }
const p = s.p, pc = Math.floor(p.x / 16), pr = Math.floor(p.y / 16);
console.log('f', f, 'x', p.x.toFixed(1), 'y', p.y.toFixed(1), 'c', pc, 'r', pr, 'g', p.ground, 'fuel', p.fuel.toFixed(2), 'cargo', p.cargo.length, 'hull', p.hull, 'money', s.money, 'lv', Object.values(s.lv).join(''));
for (let r = pr - 6; r <= pr + 4; r++) { let line = String(r).padStart(3) + ' '; for (let c = 0; c < 40; c++) line += (c === pc && r === pr) ? '@' : '.#R$gL*W$'[tileAt(s, c, r)]; console.log(line); }
for (let i = 0; i < 400; i++) { const inp = bot(s); step(s, inp); if (i % 20 === 0) console.log(i, Math.floor(p.x/16), Math.floor(p.y/16), 'inp', inp, p.x.toFixed(1), p.y.toFixed(1), p.vx.toFixed(2), p.vy.toFixed(2), p.ground, s.fx.filter(e => e.t !== 'snd').map(e => e.t + (e.text || '')).join(' ')); }
