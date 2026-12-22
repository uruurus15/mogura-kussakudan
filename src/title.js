// title.js — タイトルの絵: 夕暮れの村の下、もぐら号が地の底の眠り鐘へ掘り進む断面図
import { VW, VH } from './data.js';
import { mk, h2, css, mix, glow, puff, shadow, blob, poly, rr, oval, body, ball, stroke, vignette } from './art.js';
import { strip, gem, drawRock, drawOre, drawTreasure } from './soil.js';
import { drawRig, drawBell, drawHoleDeco, drawPup, drawBat } from './crew.js';
import { drawTree, drawHouse } from './village.js';
let base = null, vig = null;
const GY = 46, CAVE = [214, 92, 262, 74, 340, 70, 414, 80, 446, 112, 436, 152, 452, 190, 446, 238, 396, 258, 330, 252, 306, 214, 262, 190, 222, 160, 202, 124];
function layers(g, back) { // 深い土ほど下に。境目は波うたせる
  const cy = [3, 9, 17, 27, 36, 43], hh = (VH - GY) / 5.2; cy.forEach((c, i) => { const y = GY + i * hh - (i ? 8 : 0), s = strip(c, back); g.save(); g.beginPath(); g.moveTo(-2, VH + 2); for (let x = -2; x <= VW + 4; x += 3) g.lineTo(x, i ? y + 8 + Math.sin(x * 0.021 + i * 2) * 5 + Math.sin(x * 0.06 + i) * 2 : y); g.lineTo(VW + 4, VH + 2); g.closePath(); g.clip(); for (let r = 0; r < 2; r++) for (let x = -((i * 61) % 170); x < VW; x += 234) g.drawImage(s, x, y + r * 88, 234.2, 88.2); g.restore(); });
}
function bake() {
  base = mk(VW, VH); const g = base.g, q = g.createLinearGradient(0, 0, 0, GY + 6); q.addColorStop(0, '#3a4a94'); q.addColorStop(0.5, '#d87a70'); q.addColorStop(1, '#ffd48a'); g.fillStyle = q; g.fillRect(0, 0, VW, GY + 8); glow(g, 330, GY, 130, '#fff0a0', 0.9, 60); ball(g, 330, GY - 8, 11, '#fff2c0', { lo: 0, lw: 0 }); for (let i = 0; i < 16; i++) puff(g, h2(i, 1) * VW, 8 + h2(i, 2) * 18, 16 + h2(i, 3) * 14, '#ffc8a8', 0.5, i % 4, 5);
  for (const [b, a, c] of [[30, 12, '#8a6a9c'], [38, 8, '#5e5a80']]) { g.beginPath(); g.moveTo(0, GY + 4); for (let x = 0; x <= VW; x += 3) g.lineTo(x, b - Math.sin(x * 0.024 + b) * a * 0.6 - Math.sin(x * 0.057 + b) * a * 0.4); g.lineTo(VW, GY + 4); g.closePath(); g.fillStyle = c; g.fill(); }
  for (const [x, c] of [[232, 1], [262, 2], [452, 3], [472, 4], [22, 5]]) drawTree(g, x, GY + 1, c, 0); drawHouse(g, 382, GY + 1); drawHouse(g, 424, GY + 1); g.fillStyle = 'rgba(70,24,80,0.26)'; g.fillRect(0, 0, VW, GY + 2); for (const x of [403, 445]) { glow(g, x, GY - 10, 17, '#ffc050', 0.95); rr(g, x - 3.4, GY - 13, 7.4, 6, 0.4); g.fillStyle = '#ffe08a'; g.fill(); }
  layers(g, false); // 草
  { const p = [-4, GY - 1]; for (let x = -4; x <= VW + 8; x += 7) p.push(x, GY + 3 + ((x * 7) % 5)); p.push(VW + 8, GY - 1); poly(g, p); const e = g.createLinearGradient(0, GY - 1, 0, GY + 8); e.addColorStop(0, '#b0d85a'); e.addColorStop(1, '#3a7a34'); g.fillStyle = e; g.fill(); }
  // 空洞: 奥の壁・ふちの影と光
  const cave = mk(VW, VH), c = cave.g; blob(c, CAVE); c.fillStyle = '#fff'; c.fill(); c.globalCompositeOperation = 'source-in'; { const t = mk(VW, VH); layers(t.g, true); c.drawImage(t.c, 0, 0, VW, VH); } c.globalCompositeOperation = 'source-atop'; c.save(); c.shadowColor = 'rgba(0,0,0,0.95)'; c.shadowBlur = 36; c.shadowOffsetY = 18; c.shadowOffsetX = 9; c.beginPath(); c.rect(-60, -60, VW + 120, VH + 120); const P = CAVE, n = P.length / 2; c.moveTo((P[0] + P[n * 2 - 2]) / 2, (P[1] + P[n * 2 - 1]) / 2); for (let i = 0; i < n; i++) { const j = (i + 1) % n; c.quadraticCurveTo(P[i * 2], P[i * 2 + 1], (P[i * 2] + P[j * 2]) / 2, (P[i * 2 + 1] + P[j * 2 + 1]) / 2); } c.fillStyle = '#000'; c.fill('evenodd'); c.restore();
  g.drawImage(cave.c, 0, 0, VW, VH); g.save(); g.beginPath(); g.rect(0, 130, VW, VH); g.clip(); blob(g, CAVE); stroke(g, 'rgba(255,196,130,0.55)', 1.3); g.restore(); blob(g, CAVE); stroke(g, 'rgba(12,4,16,0.55)', 0.7);
  const at = (x, y, s, f) => { g.save(); g.translate(x, y); g.scale(s, s); f(); g.restore(); };
  for (const [x, y, s, k, v] of [[196, 78, 1.3, 0, 0], [462, 84, 1.3, 1, 2], [178, 142, 1.5, 3, 1], [466, 140, 1.5, 2, 2], [240, 216, 1.7, 4, 0], [288, 240, 1.6, 5, 2], [468, 208, 1.7, 6, 1], [206, 194, 1.4, 3, 3], [462, 250, 1.6, 5, 0], [24, 88, 1.3, 1, 1], [14, 168, 1.5, 3, 0], [30, 246, 1.7, 6, 3], [176, 250, 1.6, 4, 2]]) at(x, y, s, () => drawOre(g, k, v));
  for (const [x, y, s, v] of [[222, 66, 1.2, 1], [464, 172, 1.4, 2], [184, 222, 1.5, 0]]) at(x, y, s, () => drawRock(g, v, mix('#5a4040', '#3a2a4a', y / VH), false)); at(200, 164, 1.5, () => drawTreasure(g, 0));
  shadow(g, 392, 250, 46, 7, 0.6); vig = vignette(VW, VH, '#08030e', 0.62);
  const L = g.createLinearGradient(0, 0, 230, 0); L.addColorStop(0, 'rgba(14,6,12,0.66)'); L.addColorStop(0.7, 'rgba(14,6,12,0.44)'); L.addColorStop(1, 'rgba(14,6,12,0)'); g.fillStyle = L; g.fillRect(0, GY + 6, 230, VH); void body; void css; void oval;
}
export function drawTitle(g, t) {
  if (!base) bake(); g.drawImage(base.c, 0, 0, VW, VH); const dec = (k, x, y, s, h, c) => { g.save(); g.translate(x, y); g.scale(s, s); drawHoleDeco(g, k, 0, 0, h, t, c); g.restore(); };
  dec(1, 278, 70, 1.6, 0.3, 2); dec(1, 356, 68, 1.7, 0.7, 5); dec(3, 402, 78, 1.7, 0.4, 3); dec(2, 316, 210, 1.8, 0.8, 4); dec(2, 424, 214, 1.5, 0.35, 7);
  g.save(); g.translate(384, 196); g.scale(1.55, 1.55); g.rotate(Math.sin(t * 0.02) * 0.02); drawBell(g, t, 0.5 + 0.5 * Math.sin(t * 0.03)); g.restore(); // 眠り鐘
  g.save(); g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; for (let i = 0; i < 3; i++) { const k = (t * 0.004 + i / 3) % 1; g.globalAlpha = Math.sin(k * 3.14) * 0.85; g.fillStyle = '#ffe9a8'; g.font = `bold ${7 + k * 7}px sans-serif`; g.fillText('z', 412 + k * 20 + Math.sin(k * 6) * 4, 192 - k * 38); } g.restore();
  drawBat(g, 416 + Math.sin(t * 0.013) * 16, 118 + Math.sin(t * 0.04) * 6, t, false);
  // もぐら号
  const x = 296 + Math.sin(t * 0.9) * 0.35, y = 132 + Math.cos(t * 1.1) * 0.35; glow(g, x + 10, y, 90, '#ffd890', 0.4); g.save(); g.globalCompositeOperation = 'lighter'; g.translate(x + 30, y - 14); g.rotate(0.62); const q = g.createLinearGradient(0, 0, 150, 0); q.addColorStop(0, 'rgba(255,236,170,0.5)'); q.addColorStop(1, 'rgba(255,236,170,0)'); poly(g, [0, -5, 150, -42, 150, 42, 0, 5]); g.fillStyle = q; g.fill(); g.restore();
  g.save(); g.translate(x, y); g.rotate(0.2); g.scale(4.1, 4.1); drawRig(g, { f: t, lv: { drill: 3, hull: 1, tank: 1 }, thrust: true, digging: true, cargo: ['銀', '金', 'ルビー', '翡翠', '星'].flatMap(() => [{}, {}]) }); g.restore();
  g.save(); g.translate(250 + Math.sin(t * 0.02) * 3, 168 + Math.sin(t * 0.03) * 2); g.scale(1.7, 1.7); drawPup(g, 0, 0, t, 1, false, '#ff5a78'); g.restore();
  for (let i = 0; i < 16; i++) { const k = (t * 0.012 + h2(i, 9)) % 1, a = -0.5 + h2(i, 10) * 1.6, r = 6 + k * 46, px = x + 66 + Math.cos(a) * r, py = y + 16 + Math.sin(a) * r * 0.8 + k * k * 30; g.save(); g.translate(px, py); g.rotate(k * 6 + i); g.globalAlpha = 1 - k; const z = 1 + h2(i, 11) * 1.8; poly(g, [-z, -z * 0.6, z * 0.6, -z, z, z * 0.5, -z * 0.4, z]); g.fillStyle = i % 4 ? '#c88850' : '#ffe070'; g.fill(); g.restore(); }
  for (const [a, b, c, d] of [[250, 228, 0, '#6affb0'], [292, 250, 40, '#ff8aa0'], [466, 204, 80, '#c0b0ff'], [180, 138, 120, '#ffe080']]) { const k = Math.max(0, Math.sin(t * 0.03 + c)) ** 8; g.save(); g.globalCompositeOperation = 'lighter'; glow(g, a, b, 12, d, k); g.fillStyle = css('#ffffff', k); const L = 7 * k; poly(g, [a, b - L, a + 0.6, b - 0.6, a + L, b, a + 0.6, b + 0.6, a, b + L, a - 0.6, b + 0.6, a - L, b, a - 0.6, b - 0.6]); g.fill(); g.restore(); }
  g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const k = (t * 0.0016 + h2(i, 40)) % 1; glow(g, 210 + h2(i, 41) * 240 + Math.sin(t * 0.01 + i) * 6, 250 - k * 170, 1.6 + h2(i, 42) * 1.8, '#ffe0a0', Math.sin(k * 3.14) * 0.7); } g.restore(); g.drawImage(vig.c, 0, 0, VW, VH); void gem;
}
