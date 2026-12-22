// node tests/test.js [N] … ボットで眠り鐘まで掘れるか、どのくらいかかるかを見る
import { newGame, step, summary, playerRow } from '../src/sim.js';
import { depthM } from '../src/data.js';
import { makeBot } from './bot.js';
const N = +(process.argv[2] || 3);
let bad = 0, wins = 0; const NG = (...a) => { bad++; console.log('NG', ...a); };
for (let i = 0; i < N; i++) {
  const s = newGame(100 + i * 977); const bot = makeBot();
  const log = []; let lastEarn = 0, lastEarnF = 0;
  for (let f = 0; f < 60 * 60 * 120 && !s.over; f++) {
    step(s, bot(s));
    if (!Number.isFinite(s.p.x) || !Number.isFinite(s.p.y)) { NG('NaN', i); break; }
    if (s.earned !== lastEarn) { lastEarn = s.earned; lastEarnF = f; }
    if (f - lastEarnF > 60 * 60 * 10) { console.log(`WARN #${i} 10分かせぎなし（ボットの迷子）`); break; }
    if (f % (60 * 60 * 10) === 0 && f) log.push(`${f / 3600}分:最深${s.maxDepth}m/稼${s.earned}/救${s.rescues}/${Object.values(s.lv).join('')}`);
  }
  const sm = summary(s);
  if (s.over === 'win') wins++;
  console.log(`#${i} ${s.over === 'win' ? '鐘' : '未達'} ${(sm.time / 60).toFixed(1)}分 稼ぎ$${sm.earned} 救助${sm.rescues} 最深${sm.maxDepth}m 強化 ${Object.entries(sm.lv).map(([k, v]) => k[0] + v).join(' ')}`);
  console.log('   ', log.join('  '));
  if (s.over === 'win' && sm.time > 90 * 60) NG(`#${i} 90分超え`);
  if (sm.rescues > 15) NG(`#${i} 救助が多い`);
}
if (wins < Math.ceil(N * 2 / 3)) NG(`鐘まで ${wins}/${N}`);
console.log(bad ? bad + ' NG' : 'all OK');
await import('./falls.mjs'); // 落石
await import('./geode.mjs'); // 晶洞
await import('./dive.mjs'); // ひと潜りの記録
await import('./orechain.mjs'); // 連掘
await import('./zen.mjs'); // ドリル全開
await import('./pup.mjs'); // 子分もぐら
await import('./worm.mjs'); // 大ミミズ
await import('./oil.mjs'); // 油だまり
await import('./gas.mjs'); // ガスの誘爆
await import('./render-smoke.mjs'); // 描画が止まらないか（偽の canvas）
