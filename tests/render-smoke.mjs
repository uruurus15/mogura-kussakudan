// 描画の煙テスト: ボットで掘り進めながら、偽の canvas に描いて止まらないかを見る
import { installDom, fakeCanvas } from './fakecanvas.mjs';
installDom();
const { createRenderer } = await import('../src/render.js');
const { newGame, step } = await import('../src/sim.js');
const { makeBot } = await import('./bot.js');
let ng = 0;
for (let i = 0; i < 3; i++) {
  const R = createRenderer(fakeCanvas());
  const s = newGame(7 + i * 13); const bot = makeBot();
  try {
    R.draw(s, { snap: true });
    for (let f = 0; f < 60 * 60 * 40 && !s.over; f++) {
      step(s, bot(s));
      if (f % 11 === 0) R.draw(s, {});
      if (f === 60 * 30) s.lampT = 600;
    }
    R.draw(s, {});
  } catch (e) { ng++; console.log('NG render run', i, e.stack.split('\n').slice(0, 3).join(' / ')); }
}
console.log(ng ? `${ng} NG` : 'render OK');
if (ng) process.exitCode = 1;
