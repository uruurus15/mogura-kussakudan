// icons.js — 店の札に付ける絵（強化・道具・鉱石）。1つずつ描いて画像の文字列にしておく
import { mk, css, lite, dark, glow, shadow, blob, poly, rr, oval, body, ball, stroke, flame } from './art.js';
import { drawOre, drawTreasure } from './soil.js';
import { drawPup, moleHead } from './crew.js';

const line = (g, pts, c, w) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); stroke(g, c, w); };
const rivet = (g, x, y, r = 0.7) => { oval(g, x, y, r); body(g, '#e8d8a0', y - r, y + r, { lw: 0.25 }); };
const DRAW = {
  drill(g) {
    g.rotate(-0.6); rr(g, -10, -4.4, 7, 8.8, 1); body(g, '#e8a830', -4.4, 4.4, { lw: 0.7 }); rr(g, -4, -5.6, 3, 11.2, 0.8); body(g, '#8a8894', -5.6, 5.6, { lw: 0.6 });
    poly(g, [-1, -5, 11, 0, -1, 5]); body(g, '#d4d8e4', -5, 5, { hi: 0.6, lo: 0.5, lw: 0.7 }); for (const x of [0.6, 3.6, 6.6]) { const h = 5 * (1 - (x + 1) / 12); line(g, [x, -h, x + 1.8, h * 0.72], '#5a5c6c', 0.9); line(g, [x + 0.7, -h * 0.85, x + 2.3, h * 0.5], 'rgba(255,255,255,0.7)', 0.4); }
  },
  hull(g) {
    blob(g, [-8.4, -7, 0, -9.4, 8.4, -7, 8, 2, 0, 9.8, -8, 2]); body(g, '#5a8ec4', -9, 10, { hi: 0.5, lo: 0.45, lw: 0.9 }); blob(g, [-5.8, -4.8, 0, -6.6, 5.8, -4.8, 5.4, 1, 0, 6.6, -5.4, 1]); body(g, '#8cbce4', -7, 7, { hi: 0.55, lw: 0.5 });
    line(g, [-2.8, 0, -0.6, 2.4, 3.4, -2.6], '#ffffff', 1.5); for (const [x, y] of [[-6.6, -5.4], [6.6, -5.4], [0, 8]]) rivet(g, x, y);
  },
  tank(g) {
    rr(g, -7, -8, 14, 16.4, 2.4); body(g, '#d8542c', -8, 8, { hi: 0.35, lw: 0.9 }); for (const y of [-4, 3]) { rr(g, -7.6, y, 15.2, 1.6, 0.7); body(g, '#a83a1c', y, y + 1.6, { lw: 0.4 }); } rr(g, -3, -10.4, 6, 3, 0.8); body(g, '#9a98a4', -10.4, -7, { lw: 0.5 });
    g.beginPath(); g.moveTo(0, -2.8); g.bezierCurveTo(3.6, 1, 2.6, 3, 0, 3); g.bezierCurveTo(-2.6, 3, -3.6, 1, 0, -2.8); g.closePath(); body(g, '#ffd860', -3, 3, { lw: 0.5 }); g.fillStyle = 'rgba(255,255,255,0.35)'; rr(g, -5.6, -7, 1.6, 14, 0.8); g.fill();
  },
  cargo(g) {
    for (const [x, y, k] of [[-4.4, -4.4, 3], [4, -4, 0], [0, -6.6, 5]]) { g.save(); g.translate(x, y); g.scale(0.72, 0.72); drawOre(g, k, 1); g.restore(); }
    poly(g, [-9.6, -2, 9.6, -2, 8, 7, -8, 7]); body(g, '#a8703c', -2, 7, { lw: 0.8 }); line(g, [-9, 1, 9, 1], 'rgba(60,28,10,0.6)', 0.6); line(g, [-8.6, 4, 8.6, 4], 'rgba(60,28,10,0.6)', 0.6); for (const x of [-6, 6]) { rr(g, x - 1, -2.4, 2, 9.6, 0.4); body(g, '#7a7884', -2.4, 7, { lw: 0.4 }); ball(g, x, 8.4, 2.2, '#4a4854', { lw: 0.5 }); }
  },
  engine(g) {
    flame(g, 0, 11, 8, 10, 7); poly(g, [-4, -2, 4, -2, 6.4, 3.4, -6.4, 3.4]); body(g, '#6e6c7a', -2, 3.4, { lw: 0.7 }); rr(g, -6, -9.6, 12, 8.4, 2); body(g, '#e8a830', -9.6, -1, { lw: 0.8 }); for (const x of [-3.4, 0, 3.4]) { rr(g, x - 0.7, -8, 1.4, 5.4, 0.6); g.fillStyle = 'rgba(70,30,6,0.75)'; g.fill(); } g.globalCompositeOperation = 'lighter'; glow(g, 0, 6, 9, '#ff9a30', 0.4); g.globalCompositeOperation = 'source-over';
  },
  rad(g) {
    rr(g, -9, -8, 18, 16, 2); body(g, '#3c6a8c', -8, 8, { lw: 0.9 }); for (let i = 0; i < 6; i++) { rr(g, -7.4 + i * 2.6, -6.4, 1.5, 12.8, 0.6); body(g, '#a8dcf4', -6.4, 6.4, { lw: 0.3 }); } oval(g, 0, 0, 5.2); g.fillStyle = 'rgba(12,34,58,0.86)'; g.fill(); stroke(g, '#d8f4ff', 0.5); for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * 1.047); line(g, [-3.8, 0, 3.8, 0], '#e8fbff', 0.8); for (const d of [-1, 1]) line(g, [d * 2.4, -1.1, d * 1.4, 0, d * 2.4, 1.1], '#e8fbff', 0.5); g.restore(); }
  },
  repair(g) {
    g.save(); g.rotate(0.78); rr(g, -1.8, -4, 3.6, 14, 1.6); body(g, '#aeb4c4', -4, 10, { hi: 0.5, lw: 0.7 }); g.beginPath(); g.arc(0, -6, 5, -0.98, 4.12); g.lineTo(-1.9, -5.4); g.lineTo(1.9, -5.4); g.closePath(); body(g, '#ccd2e0', -11, -1, { hi: 0.5, lw: 0.7 }); g.restore();
    g.save(); g.rotate(-0.78); rr(g, -1.4, -9, 2.8, 8, 0.7); body(g, '#c8ccd8', -9, -1, { lw: 0.5 }); rr(g, -2.4, -1, 4.8, 10.4, 1.8); body(g, '#d8442c', -1, 9, { lw: 0.7 }); g.restore();
  },
  fuel(g) {
    poly(g, [-7.4, -5, -4, -8.4, 7.4, -8.4, 7.4, 9, -7.4, 9]); body(g, '#e04a34', -8, 9, { hi: 0.4, lw: 0.9 }); line(g, [-4.6, -3, 4.8, 6.2], 'rgba(120,20,12,0.6)', 1.3); line(g, [4.8, -3, -4.6, 6.2], 'rgba(120,20,12,0.6)', 1.3); rr(g, 0.4, -10.8, 6, 2.6, 0.9); stroke(g, '#8c2418', 1.3); g.save(); g.translate(-5.8, -7); g.rotate(-0.78); rr(g, -1.6, -2.6, 3.2, 3.4, 0.6); body(g, '#ffd040', -2.6, 1, { lw: 0.5 }); g.restore();
  },
  dyn(g) {
    for (const x of [-4.4, 4.4, 0]) { rr(g, x - 2.3, -5, 4.6, 14, 1); body(g, x ? '#c83224' : '#e4462e', -5, 9, { hi: 0.35, lw: 0.7 }); oval(g, x, -5, 2.2, 0.9); g.fillStyle = '#f4dcb0'; g.fill(); } rr(g, -7.2, 0, 14.4, 2.6, 0.5); body(g, '#5a4632', 0, 2.6, { lw: 0.4 }); g.beginPath(); g.moveTo(0, -5); g.quadraticCurveTo(0.4, -9, 4.8, -9.4); stroke(g, '#d8c49a', 0.9); glow(g, 5.4, -9.4, 5, '#ffb040', 0.95); poly(g, [5.4, -12, 6.2, -10, 8.2, -9.4, 6.2, -8.6, 5.4, -6.6, 4.6, -8.6, 2.8, -9.4, 4.6, -10]); g.fillStyle = '#fff4b0'; g.fill();
  },
  tele(g) {
    glow(g, 0, 0, 12, '#7ad8ff', 0.55); g.rotate(0.12); rr(g, -5, -10, 10, 20, 0.7); body(g, '#fbf2d8', -10, 10, { lo: 0.14, lw: 0.7 }); g.fillStyle = '#d0382a'; g.fillRect(-5, -10, 10, 2.6); poly(g, [0, -5.6, 5, -0.6, 2, -0.6, 2, 4.4, -2, 4.4, -2, -0.6, -5, -0.6]); g.fillStyle = '#2c6ea8'; g.fill(); line(g, [-3, 7, 3, 7], '#d0382a', 0.8);
  },
  map(g) {
    blob(g, [-10, -6, -3.4, -7.8, 3.4, -5.8, 10, -7.6, 9.6, 6.4, 3.4, 8, -3.4, 6, -9.8, 7.8]); body(g, '#ead09a', -8, 8, { lo: 0.2, lw: 0.8 }); line(g, [-3.4, -7, -3.4, 5.8], 'rgba(120,80,40,0.45)', 0.5); line(g, [3.4, -5.6, 3.4, 7.4], 'rgba(120,80,40,0.45)', 0.5); g.setLineDash([1.6, 1.3]); g.beginPath(); g.moveTo(-7.4, 4.4); g.bezierCurveTo(-5, -3, -1, 4, 2.6, 0); stroke(g, '#7a4a24', 0.9); g.setLineDash([]); line(g, [3.6, -3.4, 7.4, 0.6], '#d8301c', 1.4); line(g, [7.4, -3.4, 3.6, 0.6], '#d8301c', 1.4);
  },
  lamp(g) {
    glow(g, 0, 1, 14, '#8affd8', 0.7); g.beginPath(); g.arc(0, -7, 3.4, Math.PI, 0); stroke(g, '#b88a3c', 1.1); poly(g, [-4, -6.6, 4, -6.6, 6, -3.6, -6, -3.6]); body(g, '#d8a040', -7, -3, { lw: 0.6 }); rr(g, -5, -3.6, 10, 9.6, 1); g.fillStyle = 'rgba(16,54,56,0.85)'; g.fill(); stroke(g, '#7a5420', 0.7); poly(g, [0, -2.8, 2.8, 0.8, 1.6, 5, -1.6, 5, -2.8, 0.8]); body(g, '#7affdc', -3, 5, { hi: 0.7, lw: 0.4 }); rr(g, -6, 6, 12, 2.8, 0.7); body(g, '#d8a040', 6, 9, { lw: 0.6 });
  },
  pup(g) { g.scale(1.55, 1.55); drawPup(g, -0.6, 1.4, 0, 1, false, 0); },
  mole(g) { g.translate(0, 1.6); moleHead(g, 7.4); },
};
const memo = {};
const bake = (key, fn) => memo[key] || (memo[key] = (() => { const m = mk(26, 26, 4), g = m.g; g.save(); g.translate(13, 13); shadow(g, 0, 10, 9, 2.4, 0.5); fn(g); g.restore(); return m.c.toDataURL(); })());
const tag = (url, cls = '') => `<i class="ico ${cls}" style="background-image:url(${url})"></i>`;
export const icon = id => (DRAW[id] ? tag(bake(id, DRAW[id])) : '');
export const oreIcon = (i, cls) => tag(bake('ore' + i, g => { g.scale(1.45, 1.45); drawOre(g, i, 1); }), cls);
export const treasureIcon = (i, cls) => tag(bake('tr' + i, g => { g.scale(1.35, 1.35); drawTreasure(g, i); }), cls);
void css; void lite; void dark;
