// render.js — 並べる順・カメラ・明かり・粒・文字（座標は 480×270 のまま、3倍の細かさで描く）
import { maxFuel, maxHull, playerRow, FALL_SHAKE } from './sim.js';
import { villageLv, T, W, H, SURF, VW, VH, AIR, DIRT, ROCK, ORE, GAS, LAVA, CORE, WALL, TREASURE, ORES, BUILD, depthM } from './data.js';
import { SS, mk, snap, css, glow, puff, shadow, oval, rr, poly, body, stroke, lite, dark as darkC, h2, blob, ball } from './art.js';
import { createSoil, lavaTile, rockSprite, soilAt, gem, drawOre, drawTreasure } from './soil.js';
import { drawRig, drawFolk, drawBuddy, drawPup, drawBat, drawWorm, drawHoleDeco, drawSpring, drawDepot, drawBell } from './crew.js';
import { drawSky, drawShop, drawTree, drawHouse, drawFlowerBed, drawBench, drawStatue, drawFlags } from './village.js';
import { drawTitle } from './title.js';

const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const LS = 0.5, FONT = '"Hiragino Maru Gothic ProN","BIZ UDPGothic","Yu Gothic UI","Meiryo",sans-serif';
const dirtRGB = row => soilAt(row - SURF)[2];
const rgb = (a, m = 1) => css([Math.min(255, a[0] * m), Math.min(255, a[1] * m), Math.min(255, a[2] * m)]);

export function createRenderer(canvas) {
  canvas.width = VW * SS; canvas.height = VH * SS;
  const g = canvas.getContext('2d'), soil = createSoil();
  const cam = { x: 0, y: 0, shake: 0 };
  const parts = [], floats = [], rings = []; let flash = 0, dive = null;
  const dark = document.createElement('canvas'); dark.width = VW * LS; dark.height = VH * LS; const dg = dark.getContext('2d');
  const begin = () => { g.setTransform(SS, 0, 0, SS, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; };
  const add = f => { g.save(); g.globalCompositeOperation = 'lighter'; f(); g.restore(); };
  function label(t, x, y, size, col, al = 'center') { g.font = `bold ${size}px ${FONT}`; g.textAlign = al; g.lineJoin = 'round'; g.strokeStyle = 'rgba(28,14,10,0.92)'; g.lineWidth = size * 0.3; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }

  function addPart(x, y, n, col, sp = 1.5, life = 30, grav = 0.08) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = Math.random() * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.4, life, max: life, col, grav }); }
  }

  let fxq = null; // 1コマに何回か進んでも、間の効果を落とさないようにためておく（push を使わないときは s.fx をそのまま）
  const push = fx => { (fxq || (fxq = [])).push(...fx); };
  function events(s) {
    for (const e of fxq ? fxq.splice(0) : s.fx) {
      if (e.t === 'dust' && s.p.zen > 0) addPart(e.x + (Math.random() - 0.5) * 6, e.y + (Math.random() - 0.5) * 6, 3, Math.random() < 0.5 ? '#ffd060' : '#ff8030', 2.6, 16, 0.1);
      if (e.t === 'dust') { const col = rgb(dirtRGB(e.r), 1.1); addPart(e.c * T + 8 + (Math.random() - 0.5) * 8, e.r * T + 4 + Math.random() * 8, 2 + (s.p.combo >> 1), col, 1.2 + s.p.combo * 0.2, 20); if (s.p.combo >= 2) addPart((e.x + e.c * T + 8) / 2, (e.y + e.r * T + 8) / 2, s.p.combo - 1, '#ffe080', 2.2, 12, 0.05); }
      else if (e.t === 'break') {
        const col = e.v === ROCK ? '#9a98a0' : e.v === ORE ? ORES[e.k].color : e.v === LAVA ? '#ff8030' : rgb(dirtRGB(e.r), 1.1);
        addPart(e.c * T + 8, e.r * T + 8, 8, col, 1.8, 28);
      } else if (e.t === 'oil') { floats.push({ x: e.x, y: e.y - 6, text: e.add > 0 ? `燃料 +${e.add}L` : '油（燃料は満タン）', life: 60, col: '#ffcf70' }); for (let i = 0; i < 14; i++) parts.push({ x: e.x + (Math.random() - 0.5) * 8, y: e.y, vx: (Math.random() - 0.5) * 2.2, vy: -1.2 - Math.random() * 2.2, life: 34, max: 34, col: i % 3 ? '#1a120c' : '#6a4ac8', grav: 0.14 }); }
      else if (e.t === 'got') floats.push({ x: e.x, y: e.y, text: `${e.name} $${e.value}`, life: 70, col: e.treasure ? '#ffe080' : '#e8f4ff' });
      else if (e.t === 'quakeOre') for (const [c, r] of e.tiles) { addPart(c * T + 8, r * T + 8, 8, e.col, 1.4, 34, 0); addPart(c * T + 8, r * T + 8, 4, '#ffffff', 1, 24, 0); }
      else if (e.t === 'geode') { addPart(e.c * T + 8, e.r * T + 8, 14, '#b080f0', 2, 34, 0.06); addPart(e.c * T + 8, e.r * T + 8, 10, '#70e0f0', 1.6, 30, 0.06); }
      else if (e.t === 'quake') cam.shake = Math.max(cam.shake || 0, 6);
      else if (e.t === 'grit') addPart(e.x + (Math.random() - 0.5) * 12, e.y, 2, '#8a8478', 0.4, 24, 0.12);
      else if (e.t === 'loose') { cam.shake = Math.max(cam.shake || 0, 2); addPart(e.c * T + 8, e.r * T + T, 5, '#8a8478', 0.6, 26, 0.12); }
      else if (e.t === 'rockBreak') { addPart(e.x, e.y, e.hit ? 18 : 12, '#9a98a0', 2.2, 30, 0.14); addPart(e.x, e.y + 4, 8, 'rgba(180,170,150,0.7)', 1, 36, -0.01); cam.shake = Math.max(cam.shake || 0, e.hit ? 7 : 3); }
      else if (e.t === 'gasLit') addPart(e.c * T + 8, e.r * T + 8, 8, '#d8ff70', 1, 14, -0.02);
      else if (e.t === 'gasChain') { rings.push({ x: e.x, y: e.y, r: 4, life: 18, col: '#d8ff70' }); addPart(e.x, e.y, 12, '#a8e050', 2.4, 28, 0.02); if (e.n >= 2) { const o = floats.findIndex(q => q.gas); if (o >= 0) floats.splice(o, 1); } if (e.n >= 2) floats.push({ gas: true, x: e.x, y: e.y + 26, text: `誘爆 ×${e.n}`, life: 60, col: e.n >= 4 ? '#ff9a50' : '#d8ff70', big: e.n >= 3 }); }
      else if (e.t === 'boom') { addPart(e.x, e.y, e.big ? 40 : 24, '#ffb040', 3, 34, 0.02); addPart(e.x, e.y, 18, '#605860', 2, 50, -0.02); cam.shake = e.big ? 10 : 6; }
      else if (e.t === 'lava') { addPart(e.x, e.y, 20, '#ff6020', 2.4, 36); cam.shake = 4; }
      else if (e.t === 'hurt') { cam.shake = Math.max(cam.shake, 4); floats.push({ x: e.x, y: e.y - 10, text: `-${e.dmg}`, life: 50, col: '#ff7070' }); }
      else if (e.t === 'win') { cam.shake = 12; }
      else if (e.t === 'rare') { cam.shake = Math.max(cam.shake, 5); flash = 8; rings.push({ x: e.x, y: e.y, r: 4, life: 24, col: e.col }); addPart(e.x, e.y, 26, e.col, 3, 40, 0.05); addPart(e.x, e.y, 10, '#ffffff', 2, 26, 0); }
      else if (e.t === 'land') addPart(e.x, e.y, 6, 'rgba(200,180,150,0.8)', 1, 18, 0.02);
      else if (e.t === 'crewFound') { floats.push({ x: e.x, y: e.y - 12, text: `${e.name}を見つけた！`, life: 100, col: '#ffe8a0', big: true }); rings.push({ x: e.x, y: e.y, r: 4, life: 30, col: '#ffe8a0' }); }
      else if (e.t === 'crewHome') { flash = 10; floats.push({ x: s.p.x, y: s.p.y - 30, text: `${e.name}が帰った！ +$${e.pay}`, life: 120, col: '#ffe070', big: true }); }
      else if (e.t === 'batDie') { rings.push({ x: e.x, y: e.y, r: 3, life: 20, col: '#ffd070' }); floats.push({ x: e.x, y: e.y - 6, text: '+$' + e.pay, life: 50, col: '#ffe080' }); }
      else if (e.t === 'wormEat') addPart(e.x, e.y, 5, '#8a6440', 1.2, 22);
      else if (e.t === 'wormPoke') addPart(e.x, e.y, 8, '#e8a8a8', 1.8, 20);
      else if (e.t === 'pupIn' || e.t === 'pupOut') { addPart(e.x, e.y, 14, '#ffe080', 1.8, 26); rings.push({ x: e.x, y: e.y, r: 4, life: 30, col: '#ffd040' }); }
      else if (e.t === 'pupDig') addPart(e.x, e.y, 4, '#a07850', 1.4, 18);
      else if (e.t === 'pupGive') { addPart(e.x, e.y, 8, ORES[e.k] ? ORES[e.k].color : '#fff', 1.4, 22); }
      else if (e.t === 'lamp') rings.push({ x: e.x, y: e.y, r: 6, life: 50, col: '#ffe080' });
      else if (e.t === 'meteor') meteorAnim = { t: 0, tx: e.c * T + 8, ty: e.r * T + 8, x0: (e.c < W / 2 ? 1 : -1) };
      else if (e.t === 'soak') { for (let i = 0; i < 4; i++) parts.push({ x: e.x + (Math.random() - 0.5) * 12, y: e.y - 2, vx: 0, vy: -0.5, life: 30, max: 30, col: i % 2 ? '#a8ffb8' : '#ffffff', grav: 0 }); }
      else if (e.t === 'mark') rings.push({ x: e.x, y: e.y, r: 4, life: 40, col: '#ff6040' });
      else if (e.t === 'cave') { flash = 8; floats.push({ x: e.x, y: e.y - 10, text: `洞窟発見！ +$${e.bonus}`, life: 110, col: '#a0e8ff', big: true }); rings.push({ x: e.x, y: e.y, r: 6, life: 30, col: '#a0e8ff' }); }
      else if (e.t === 'vein') { cam.shake = Math.max(cam.shake, 4); flash = 6; for (const [vc, vr] of e.tiles) { rings.push({ x: vc * T + 8, y: vr * T + 8, r: 2, life: 22, col: e.col }); addPart(vc * T + 8, vr * T + 8, 6, e.col, 2, 30, 0.03); } floats.push({ x: e.x, y: e.y - 28, text: `${e.name}の鉱脈！ ×${e.n}`, life: 100, col: e.col, big: true }); }
      else if (e.t === 'zen') { cam.shake = Math.max(cam.shake, 6); flash = 8; floats.push({ x: e.x, y: e.y - 30, text: 'ドリル全開！', life: 110, col: '#ffb040', big: true }); rings.push({ x: e.x, y: e.y, r: 4, life: 30, col: '#ffb040' }); rings.push({ x: e.x, y: e.y, r: 10, life: 24, col: '#fff0b0' }); addPart(e.x, e.y, 24, '#ffc050', 3, 34, 0.05); }
      else if (e.t === 'zenEnd') floats.push({ x: s.p.x, y: s.p.y - 18, text: '全開おわり', life: 50, col: '#d8c8b0' });
      else if (e.t === 'oreChain') { floats.push({ x: e.x + 46, y: e.y + 2, text: e.n + '連掘 +' + e.pct + '%', life: 60, col: e.n >= 9 ? '#ff9a50' : e.n >= 6 ? '#ffd060' : '#c8f0a0', big: e.n >= 6 }); if (e.n % 5 === 0) rings.push({ x: e.x, y: e.y + 10, r: 4, life: 26, col: '#ffe080' }); }
      else if (e.t === 'first') { floats.push({ x: e.x, y: e.y - 22, text: `初発見！ ${e.name}`, life: 90, col: '#9ff0ff', big: true }); rings.push({ x: e.x, y: e.y + 8, r: 4, life: 26, col: '#9ff0ff' }); }
      else if (e.t === 'bookDone') { flash = 14; floats.push({ x: s.p.x, y: s.p.y - 34, text: '図鑑そろった！', life: 140, col: '#ffe070', big: true }); }
      else if (e.t === 'dive') { dive = { ...e, life: 300 }; }
      else if (e.t === 'mile') { flash = 10; floats.push({ x: s.p.x, y: s.p.y - 26, text: `${e.m}m 到達！ +$${e.bonus}`, life: 110, col: '#ffe070', big: true }); }
      else if (e.t === 'sold') { floats.push({ x: s.p.x, y: s.p.y - 20, text: `+$${e.v}`, life: 90, col: '#ffe070', big: true }); for (let i = 0; i < Math.min(40, 6 + e.n * 3); i++) parts.push({ x: s.p.x + (Math.random() - 0.5) * 30, y: s.p.y - 30 - Math.random() * 20, vx: (Math.random() - 0.5) * 1.5, vy: -1.5 - Math.random() * 2, life: 50, max: 50, col: Math.random() < 0.5 ? '#ffd040' : '#fff0a0', grav: 0.15 }); }
    }
  }


  function draw(s, opts = {}) {
    events(s); begin();
    const p = s.p, f = s.f;
    const tx = Math.max(0, Math.min(W * T - VW, p.x - VW / 2)), ty = Math.max(-40, Math.min(H * T - VH, p.y - VH * 0.45));
    if (opts.snap) { cam.x = tx; cam.y = ty; } else { cam.x += (tx - cam.x) * 0.2; cam.y += (ty - cam.y) * 0.2; }
    let sx = 0, sy = 0;
    if (cam.shake > 0) { sx = (Math.random() - 0.5) * cam.shake; sy = (Math.random() - 0.5) * cam.shake; cam.shake *= 0.85; if (cam.shake < 0.3) cam.shake = 0; }
    const ox = snap(cam.x + sx), oy = snap(cam.y + sy), gy = SURF * T - oy;
    g.fillStyle = '#0a0610'; g.fillRect(0, 0, VW, VH);
    if (gy > 0) { drawSurface(s, ox, oy); drawMeteor(s, ox, oy); }
    const r0 = Math.max(0, Math.floor(oy / T)), r1 = Math.min(H - 1, Math.floor((oy + VH) / T)), c0 = Math.max(0, Math.floor(ox / T)), c1 = Math.min(W - 1, Math.floor((ox + VW) / T)), rs = Math.max(r0, SURF), inside = (x, y, m) => x > -m && x < VW + m && y > -m && y < VH + m;
    // マグマ（土のかたまりの下に敷く）
    { const L = lavaTile(); for (let r = Math.max(SURF, r0 - 1); r <= Math.min(H - 1, r1 + 1); r++) for (let c = c0; c <= c1; c++) if (s.g[r * W + c] === LAVA) { const x = c * T - ox, y = r * T - oy, u = ((c * T + Math.sin(f * 0.008 + r) * 5) % L.w + L.w) % L.w, v = ((r * T + f * 0.03) % L.h + L.h) % L.h; const up = s.g[(r - 1) * W + c] === AIR ? 0 : 4; g.save(); g.beginPath(); g.rect(x - 4, y - up, T + 8, T + 4 + up); g.clip(); for (const a of [-L.w, 0, L.w]) for (const b of [-L.h, 0, L.h]) if (a - u < T + 4 && b - v < T + 4 && a - u > -L.w - 4 && b - v > -L.h - 4) g.drawImage(L.c, x + a - u, y + b - v, L.w, L.h); g.restore(); if (s.g[(r - 1) * W + c] === AIR) { g.beginPath(); for (let i = 0; i <= 8; i++) g[i ? 'lineTo' : 'moveTo'](x + i * 2, y + 0.8 + Math.sin(f * 0.07 + c * 2 + i) * 0.7); stroke(g, '#fff0a0', 1.4); } } }
    soil.draw(g, s, ox, oy);
    // 穴の飾り・きらめき・マグマのてり
    for (let r = rs; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const v = s.g[r * W + c], x = c * T - ox, y = r * T - oy;
      if (v === AIR) { const dk = decoAt(s, c, r); if (dk) drawHoleDeco(g, dk, x, y, hash(c + 5, r + 7), f, c); continue; }
      const k = s.sub[r * W + c], ph = (f + Math.floor(hash(r, c) * 240)) % 130;
      if ((v === ORE || v === TREASURE || (v === ROCK && k === 1)) && ph < 26) { const a = Math.sin(ph / 26 * 3.14), px = x + 4 + hash(c + 1, r) * 8, py = y + 4 + hash(c, r + 1) * 8, L = (v === ORE && k < 2 ? 2.6 : 4.6) * a; add(() => { glow(g, px, py, L * 1.7, v === ORE ? ORES[k].color : '#fff0b0', a); g.fillStyle = '#ffffff'; poly(g, [px, py - L, px + 0.5, py - 0.5, px + L, py, px + 0.5, py + 0.5, px, py + L, px - 0.5, py + 0.5, px - L, py, px - 0.5, py - 0.5]); g.fill(); }); }
    }
    // 掘っている先のくぼみ
    if (p.drill && !opts.noMole) { const d = p.drill, k = Math.min(1, d.t / d.dur), x = p.x - ox, y = p.y - oy, col = css([soilAt(d.r - SURF)[0][0] * 0.42, soilAt(d.r - SURF)[0][1] * 0.42, soilAt(d.r - SURF)[0][2] * 0.5]), px = []; for (let i = 0; i < 12; i++) { const a = i * 0.5236, q = 9.4 + hash(i, d.c * 7 + d.r) * 2.4; px.push(x + Math.cos(a) * q, y + 0.5 + Math.sin(a) * q * 0.86); } g.save(); g.beginPath(); g.rect(-4, gy, VW + 8, VH); g.clip(); blob(g, px); g.fillStyle = col; g.fill(); stroke(g, 'rgba(0,0,0,0.4)', 1); g.restore(); void k; }
    drawCore(s, ox, oy);
    if (s.spring) { const d = s.spring, x0 = d.c0 * T - ox, yb = (d.r + 1) * T - oy; if (x0 > -110 && x0 < VW + 20 && yb > -20 && yb < VH + 60) drawSpring(g, x0, yb, f); }
    if (s.depot) { const d = s.depot, x0 = d.c0 * T - ox, yb = (d.r + 1) * T - oy; if (x0 > -130 && x0 < VW + 10 && yb > -10 && yb < VH + 60) drawDepot(g, x0, yb, f); }
    for (const m of s.lost || []) if (m.state === 'wait') { const mx = m.c * T + 8 - ox, my = m.r * T + 10 - oy; if (inside(mx, my, 24)) drawBuddy(g, mx, my + 2.6, f, true); }
    for (const m of s.mobs || []) if (!m.dead && inside(m.x - ox, m.y - oy, 16)) drawBat(g, m.x - ox, m.y - oy, m.t, m.cd === 0 && Math.hypot(p.x - m.x, p.y - m.y) < 96);
    for (const w of s.worms || []) if (inside(w.x - ox, w.y - oy, 80)) { drawWorm(g, w, ox, oy, WDIRS[w.dir], f); if (w.cd > 90) label('!', w.x - ox, w.y - oy - 9, 9, '#ffe070'); }
    if (s.quakeT > 0) { cam.shake = Math.max(cam.shake || 0, s.quakeT > 100 ? 4 : 2); if (f % 4 === 0) addPart(p.x + (Math.random() - 0.5) * VW * 0.8, p.y - VH * 0.45 + Math.random() * VH * 0.5, 1, '#8a8478', 0.3, 40, 0.1); }
    // 落石: ぐらつく岩（落ちる前はひびが赤く光る）と、落ちてくる岩
    for (const q of s.falls || []) {
      const x = q.c * T - ox + 8, y = (q.fall ? q.y : q.r * T) - oy + 8; if (!inside(x, y, 16)) continue;
      const j = q.fall ? 0 : Math.sin(q.t * 1.7) * (0.8 + q.t / FALL_SHAKE), on = !q.fall && (q.t >> 3) % 2; g.save(); g.translate(x + j, y); g.rotate(q.fall ? Math.sin(q.y * 0.05) * 0.25 : j * 0.04); if (on) glow(g, 0, 0, 20, '#ff5020', 0.75); g.drawImage(rockSprite(Math.floor(h2(q.c, q.r, 1) * 6), q.r - SURF, false).c, -12, -12, 24, 24); if (!q.fall) { g.beginPath(); g.moveTo(-1, -7); g.lineTo(1, -2.6); g.lineTo(-2, 1); g.lineTo(1.4, 6.6); g.moveTo(1, -2.6); g.lineTo(5.6, -0.6); stroke(g, on ? '#ffb060' : '#2a1420', 1.1); } else for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-5 + i * 5, -9); g.lineTo(-5 + i * 5, -15 - i % 2 * 4); stroke(g, 'rgba(230,214,190,0.55)', 1); } g.restore(); if (on) label('!', x, y - 10, 10, '#ff9a60');
    }
    if (!opts.noMole) drawMole(s, p, ox, oy);
    if (s.pup) { const q = s.pup, x = q.x - ox, y = q.y - oy + (q.st === 'follow' ? Math.sin(q.t * 0.15) * 1.5 : 0); g.globalAlpha = s.pupT < 120 && (s.pupT >> 3) % 2 ? 0.45 : 1; drawPup(g, x, y, f, q.x < p.x ? 1 : -1, q.st === 'dig', q.carry != null ? (ORES[q.carry] ? ORES[q.carry].color : '#ffe080') : null); g.globalAlpha = 1; }
    if (!opts.noMole && !s.over && playerRow(s) >= SURF) {
      const fr = p.fuel / maxFuel(s), hr = p.hull / maxHull(s);
      if (fr < 0.2 && f % (fr < 0.1 ? 7 : 13) === 0) parts.push({ x: p.x - p.face * 6, y: p.y - 9, vx: -p.face * 0.3 + (Math.random() - 0.5) * 0.2, vy: -0.5 - Math.random() * 0.3, life: 40, max: 40, col: 'rgba(40,36,36,0.8)', grav: -0.004 });
      if (hr < 0.25 && f % 9 === 0) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; parts.push({ x: p.x + (Math.random() - 0.5) * 10, y: p.y - 2, vx: Math.cos(a) * 1.2, vy: Math.sin(a) * 1.2 - 0.6, life: 14, max: 14, col: i ? '#ffd040' : '#ffffff', grav: 0.12 }); }
    }
    if (s.lost) { let k = 0; for (const m of s.lost) if (m.state === 'ride') { g.save(); g.translate(p.x - ox - 4 + k * 7, p.y - oy - 10); g.scale(0.7, 0.7); drawBuddy(g, 0, 0, f + k * 9, false); g.restore(); k++; } }
    drawParts(ox, oy, p, f);
    drawLight(s, p, ox, oy, rs, r1, c0, c1, opts);
    // 浮かぶ文字
    for (let i = floats.length - 1; i >= 0; i--) { const t = floats[i]; t.life--; t.y -= 0.35; if (t.life <= 0) { floats.splice(i, 1); continue; } t.age = (t.age || 0) + 1; const z = t.age < 6 ? 0.5 + t.age * 0.12 : t.age < 11 ? 1.22 - (t.age - 6) * 0.044 : 1; g.save(); g.globalAlpha = Math.min(1, t.life / 20); g.translate(t.x - ox, t.y - oy); g.scale(z, z); label(t.text, 0, 0, t.big ? 11.5 : 8.4, t.col); g.restore(); }
    if (!opts.noMole && !s.over && playerRow(s) > SURF + 1 && p.fuel / maxFuel(s) < 0.25) {
      const x = p.x - ox, y = p.y - oy - 25 + Math.sin(f * 0.15) * 1.5, m = depthM(playerRow(s)), blink = p.fuel / maxFuel(s) < 0.1 && (f >> 4) % 2, t = `↑ 地上まで ${m}m`; g.font = `bold 8px ${FONT}`; const w = Math.max(56, g.measureText(t).width + 12); rr(g, x - w / 2, y - 9, w, 13, 4); body(g, blink ? '#ff5a3a' : '#3a1c18', y - 9, y + 4, { hi: 0.2, lw: 0.8 }); g.textAlign = 'center'; g.fillStyle = blink ? '#ffffff' : '#ffb090'; g.fillText(t, x, y + 0.6);
    }
    // 宝の地図の印
    if (s.mark) {
      const mx = s.mark.c * T + 8 - ox, my = s.mark.r * T + 8 - oy, pul = 0.6 + 0.4 * Math.sin(s.f * 0.15);
      if (mx > -8 && mx < VW + 8 && my > -8 && my < VH + 8) {
        g.strokeStyle = `rgba(255,80,60,${pul})`; g.lineWidth = 2;
        g.beginPath(); g.moveTo(mx - 5, my - 5); g.lineTo(mx + 5, my + 5); g.moveTo(mx + 5, my - 5); g.lineTo(mx - 5, my + 5); g.stroke();
        g.beginPath(); g.arc(mx, my, 9 + 2 * pul, 0, 6.28); g.stroke(); g.lineWidth = 1;
      } else {
        const px = p.x - ox, py = p.y - oy, a = Math.atan2(my - py, mx - px);
        const ex = Math.max(14, Math.min(VW - 14, VW / 2 + Math.cos(a) * 200)), ey = Math.max(24, Math.min(VH - 14, VH / 2 + Math.sin(a) * 110));
        g.save(); g.translate(ex, ey); g.rotate(a); g.fillStyle = `rgba(255,90,60,${pul})`;
        g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, -6); g.lineTo(-2, 0); g.lineTo(-5, 6); g.closePath(); g.fill(); g.restore();
        g.fillStyle = '#ffd8c8'; g.font = '7px sans-serif'; g.textAlign = 'center'; g.fillText(`宝 ${Math.round(Math.hypot(s.mark.c * T + 8 - p.x, s.mark.r * T + 8 - p.y) / T)}マス`, ex, ey + 14); g.textAlign = 'left';
      }
    }

    // ひと潜りの記録（地上へ戻ったとき、上のまん中に5秒）
    if (dive && !s.over) {
      if (opts.tick !== false) dive.life--;
      const L = dive.life, a = Math.max(0, Math.min(1, (300 - L) / 12, L / 30)), sl = Math.max(0, 1 - (300 - L) / 12) * -16;
      if (L <= 0) dive = null;
      else {
        const w = 204, h = dive.best ? 70 : 57, x = (VW - w) / 2, y = 37 + sl; g.save(); g.globalAlpha = a; shadow(g, x + w / 2, y + h, w * 0.5, 7, 0.5); rr(g, x, y, w, h, 4); body(g, '#5c3c22', y, y + h, { hi: 0.2, lo: 0.4, lw: 1.4 }); rr(g, x + 3, y + 3, w - 6, h - 6, 2.4); stroke(g, dive.best ? '#ffd45a' : '#c89858', 0.8); for (const [a1, b] of [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]]) ball(g, x + a1, y + b, 1.7, '#e8b850', { lw: 0.4 });
        label('ひと潜りの記録', x + w / 2, y + 14.5, 9.4, '#ffe6a0'); g.fillStyle = 'rgba(255,220,150,0.35)'; g.fillRect(x + 14, y + 19, w - 28, 0.6);
        [['潜った深さ', dive.deep + 'm'], ['掘ったマス', dive.dug + ''], ['荷台', dive.n + '個 $' + dive.v], ['時間', Math.floor(dive.sec / 60) + '分' + String(dive.sec % 60).padStart(2, '0') + '秒']].forEach((r, i) => { const cx = x + 12 + (i % 2) * 94, cy = y + 31 + Math.floor(i / 2) * 13; g.font = `8px ${FONT}`; g.textAlign = 'left'; g.fillStyle = '#d8b484'; g.fillText(r[0], cx, cy); g.font = `bold 8.4px ${FONT}`; g.textAlign = 'right'; g.fillStyle = '#fff6dc'; g.fillText(r[1], cx + 86, cy); });
        if (dive.best) label('★ いちばん深くまで潜った！', x + w / 2, y + 62, 9, (f >> 3) & 1 ? '#ffe070' : '#ffb040'); g.restore();
      }
    }
    if (flash > 0) { add(() => { g.fillStyle = `rgba(255,240,190,${flash / 40})`; g.fillRect(0, 0, VW, VH); }); flash--; }
    if (p.hurt > 0) { const a = p.hurt / 20 * 0.6; for (const [x, y, w, h, x0, y0, x1, y1] of [[0, 0, VW, 30, 0, 0, 0, 30], [0, VH - 30, VW, 30, 0, VH, 0, VH - 30], [0, 0, 40, VH, 0, 0, 40, 0], [VW - 40, 0, 40, VH, VW, 0, VW - 40, 0]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, `rgba(255,30,20,${a})`); q.addColorStop(1, 'rgba(255,30,20,0)'); g.fillStyle = q; g.fillRect(x, y, w, h); } }
  }
  function drawParts(ox, oy, p, f) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]; q.x += q.vx; q.y += q.vy; q.vy += q.grav; q.vx *= 0.97; q.life--; if (q.life <= 0) { parts.splice(i, 1); continue; }
      const k = q.life / q.max, x = q.x - ox, y = q.y - oy; if (x < -20 || x > VW + 20 || y < -20 || y > VH + 20) continue; if (q.r === undefined) { q.r = 0.6 + Math.random() * 0.75; q.a = Math.random() * 6; }
      if (q.grav <= 0.0001 && q.vy < 0.9 && q.grav < 0) { puff(g, x, y, (1 - k) * 9 + 3.4, q.col.startsWith('rgba') ? '#' + q.col.match(/[\d.]+/g).slice(0, 3).map(v => (+v | 0).toString(16).padStart(2, '0')).join('') : q.col, 0.6 * k, (q.a | 0) % 4); continue; }
      const hot = /^#ff|^#e8|^#f0|^#d8ff/.test(q.col); g.globalAlpha = Math.min(1, k * 1.6); if (hot) { add(() => glow(g, x, y, q.r * 5, q.col, 0.7 * k)); oval(g, x, y, q.r * (0.5 + k * 0.6)); g.fillStyle = q.col; g.fill(); } else { g.save(); g.translate(x, y); g.rotate(q.a + q.life * 0.15); const r = q.r * 1.5; poly(g, [-r, -r * 0.6, r * 0.5, -r, r, r * 0.4, -r * 0.3, r]); g.fillStyle = q.col; g.fill(); g.restore(); }
    }
    g.globalAlpha = 1;
    for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; q.r += 2.2; q.life--; if (q.life <= 0) { rings.splice(i, 1); continue; } const a = Math.min(1, q.life / 24); add(() => { oval(g, q.x - ox, q.y - oy, q.r); g.globalAlpha = a; g.strokeStyle = q.col; g.lineWidth = 1 + a * 3; g.stroke(); g.globalAlpha = a * 0.35; g.lineWidth = 7 * a; g.stroke(); }); }
    g.globalAlpha = 1;
    if (p.thrust && (f & 3) === 0) parts.push({ x: p.x + (Math.random() - 0.5) * 8, y: p.y + 14, vx: (Math.random() - 0.5) * 0.7, vy: 0.8, life: 26, max: 26, col: '#c8bcae', grav: -0.03 });
    if (parts.length > 420) parts.splice(0, parts.length - 420);
  }
  // 暗さ: 深いほど暗く、もぐら号の灯と、光るもののまわりだけ明るい
  function drawLight(s, p, ox, oy, rs, r1, c0, c1, opts) {
    const f = s.f, depthT = Math.max(0, p.y / T - SURF), a = Math.min(0.8, 0.1 * Math.min(1, depthT / 3) + depthT * 0.009 + nightness(s) * 0.46 * Math.max(0, 1 - depthT / 16)), lx = p.x - ox, ly = p.y - oy; if (a < 0.02) return;
    const rad = 112 + (opts.light || 0) + (s.lampT > 0 ? 80 * Math.min(1, s.lampT / 60) : 0), warm = [];
    dg.setTransform(LS, 0, 0, LS, 0, 0); dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, VW, VH); const gy = SURF * T - oy; dg.fillStyle = `rgba(8,4,20,${a})`; dg.fillRect(0, Math.max(0, gy), VW, VH); dg.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, k) => { const q = dg.createRadialGradient(x, y, r * 0.08, x, y, r); q.addColorStop(0, `rgba(0,0,0,${k})`); q.addColorStop(0.55, `rgba(0,0,0,${k * 0.68})`); q.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = q; dg.fillRect(x - r, y - r, r * 2, r * 2); };
    if (!opts.noMole) { hole(lx, ly, rad, 1); const fx = p.drill && p.drill.r * T > p.drill.y0 ? 0 : p.face, fy = fx ? 0 : 1; hole(lx + fx * 58, ly + fy * 58, 74, 0.6); warm.push([lx + fx * 22, ly + fy * 22, rad * 0.8, '#ffcf80', 0.2 * Math.min(1, a * 2)]); }
    if (s.spring) { const d = s.spring, x = d.c0 * T + 40 - ox, y = d.r * T - oy; if (x > -100 && x < VW + 100 && y > -100 && y < VH + 100) hole(x, y, 76, 0.85); }
    if (s.depot) { const d = s.depot, x = d.c0 * T + 56 - ox, y = d.r * T - 6 - oy; if (x > -110 && x < VW + 110 && y > -100 && y < VH + 100) { hole(x, y, 104, 0.98); warm.push([x, y, 90, '#ffa040', 0.2]); } }
    for (let r = rs; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const v = s.g[r * W + c], x = c * T + 8 - ox, y = r * T + 8 - oy; if (v === AIR) { const dk = decoAt(s, c, r); if (dk === 2 || dk === 3) glow(dg, x, y + (dk === 2 ? 4 : -5), 30 + Math.sin(f * 0.05 + c) * 2, '#000000', 0.85); continue; }
      if (v === LAVA) { glow(dg, x, y, 40, '#000000', 0.9); warm.push([x, y, 30, '#ff6a1c', 0.26]); } else if (v === CORE) glow(dg, x, y, 72, '#000000', 0.9);
      else if ((v === ORE && (s.sub[r * W + c] >= 4 || s.lampT > 0)) || (v === TREASURE && s.sub[r * W + c] === 3) || (v === ROCK && s.sub[r * W + c] === 1)) { glow(dg, x, y, 21, '#000000', 0.85); if (v === ORE) warm.push([x, y, 14, ORES[s.sub[r * W + c]].color, 0.28]); }
    }
    g.drawImage(dark, 0, 0, VW, VH); add(() => { for (const [x, y, r, c, k] of warm) glow(g, x, y, r, c, k); });
    if (!opts.noMole) add(() => { const dn = p.drill && p.drill.r * T > p.drill.y0; g.save(); g.translate(lx + (dn ? 0 : p.face * 7), ly + (dn ? 6 : -4.4)); g.rotate(dn ? 1.5708 : p.face > 0 ? 0.04 : 3.1); const q = g.createLinearGradient(0, 0, 100, 0); q.addColorStop(0, `rgba(255,236,170,${0.36 * Math.min(1, a * 2.4)})`); q.addColorStop(1, 'rgba(255,236,170,0)'); poly(g, [0, -1.4, 100, -30, 100, 30, 0, 1.4]); g.fillStyle = q; g.fill(); g.restore(); });
    // ただようほこり
    add(() => { for (let i = 0; i < 26; i++) { const x = ((h2(i, 71) * 520 + f * (0.06 + h2(i, 72) * 0.1) - ox * 0.6) % 500 + 500) % 500 - 10, y = ((h2(i, 73) * 300 + Math.sin(f * 0.01 + i) * 8 - oy * 0.6) % 290 + 290) % 290 - 10, d = Math.hypot(x - lx, y - ly); if (y < SURF * T - oy) continue; const k = Math.max(0, 1 - d / 130) * (0.35 + 0.25 * Math.sin(f * 0.03 + i * 2)); if (k > 0.02) { g.fillStyle = `rgba(255,232,190,${k})`; oval(g, x, y, 0.4 + h2(i, 74) * 0.5); g.fill(); } } });
  }

  // 昼と夜: 4分でひとめぐり。0=朝 0.25=昼 0.5=夕 0.75=夜
  const DAY_F = 60 * 240;
  function dayPhase(s) { return ((s.f + DAY_F * 0.15) % DAY_F) / DAY_F; }
  function nightness(s) { const d = dayPhase(s); return d < 0.55 ? 0 : d < 0.65 ? (d - 0.55) / 0.1 : d < 0.92 ? 1 : 1 - (d - 0.92) / 0.08; }
  function duskness(s) { const d = dayPhase(s); const a = Math.max(0, 1 - Math.abs(d - 0.58) / 0.07), b = Math.max(0, 1 - Math.abs(d - 0.96) / 0.05); return Math.max(a, b * 0.7); }
  const mixRGB = (a, b, k) => { const m = s2 => parseInt(s2.slice(1), 16); return '#' + [16, 8, 0].map(sh => Math.round(((m(a) >> sh) & 255) * (1 - k) + ((m(b) >> sh) & 255) * k).toString(16).padStart(2, '0')).join(''); };
  function skyCols(s) {
    const n = nightness(s), d = duskness(s);
    let top = mixRGB('#6fa8dc', '#0e1630', n), bot = mixRGB('#cfe6f0', '#283a64', n);
    if (d > 0) { top = mixRGB(top, '#c0605a', d * 0.6); bot = mixRGB(bot, '#f0b070', d * 0.75); }
    const rk = rainK(s);
    if (rk > 0) { top = mixRGB(top, '#5a6470', rk * 0.7); bot = mixRGB(bot, '#8a949c', rk * 0.6); }
    return [top, bot];
  }
  // 雨の日: 4日に1日ほど（最初の日はなし）。その日の朝から昼すぎまで降って、やんだあとに虹（見た目だけ）
  function rainDay(s) { const n = Math.floor((s.f + DAY_F * 0.15) / DAY_F); if (n < 1) return false; let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) % 100 < 26; }
  function rainK(s) { if (!rainDay(s)) return 0; const ph = dayPhase(s); return ph < 0.06 ? 0 : ph < 0.12 ? (ph - 0.06) / 0.06 : ph < 0.42 ? 1 : ph < 0.48 ? 1 - (ph - 0.42) / 0.06 : 0; }
  function rainbowK(s) { if (!rainDay(s)) return 0; const ph = dayPhase(s); return ph < 0.46 || ph > 0.58 ? 0 : ph < 0.49 ? (ph - 0.46) / 0.03 : ph < 0.54 ? 1 : 1 - (ph - 0.54) / 0.04; }
  let meteorAnim = null;
  function drawMeteor(s, ox, oy) { // 空を横切って地面に落ちる光の筋
    const m = meteorAnim; if (!m) return; m.t++;
    const gy = SURF * T - oy, tx = m.tx - ox, k = Math.min(1, m.t / 45), sx = tx + m.x0 * 260, sy = gy - 170, at = q => [sx + (tx - sx) * q, sy + (gy - sy) * q], [x, y] = at(k);
    if (m.t <= 45) add(() => { for (const [w, a, b] of [[9, 0.2, 0.5], [4, 0.5, 0.4], [1.8, 1, 0.3]]) { const [x0, y0] = at(Math.max(0, k - b)), gr = g.createLinearGradient(x0, y0, x, y); gr.addColorStop(0, 'rgba(120,190,255,0)'); gr.addColorStop(1, `rgba(230,246,255,${a})`); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); stroke(g, gr, w); } glow(g, x, y, 30, '#a8d8ff', 1); oval(g, x, y, 2.8); g.fillStyle = '#fff'; g.fill(); });
    else if (m.t <= 80) { const a = 1 - (m.t - 45) / 35; add(() => { glow(g, tx, gy, 90 * (1 - a) + 30, '#c0e4ff', a); oval(g, tx, gy, 70 * (1 - a), 18 * (1 - a)); g.strokeStyle = `rgba(230,246,255,${a})`; g.lineWidth = 2; g.stroke(); }); if (m.t === 46) for (let i = 0; i < 16; i++) parts.push({ x: m.tx, y: SURF * T, vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2, life: 30, max: 30, col: i % 2 ? '#e8f4ff' : '#8ac8ff', grav: 0.1 }); } else meteorAnim = null;
  }
  function drawSurface(s, ox, oy) {
    const gy = SURF * T - oy, f = s.f, night = nightness(s), dusk = duskness(s), ph = dayPhase(s), rk = rainK(s), vl = villageLv(s.earned || 0), lit = Math.max(night, dusk * 0.6);
    drawSky(g, gy, ox, skyCols(s), { night, dusk, ph, f, rk, bow: rainbowK(s), tt: performance.now() / 1000 });
    if (night < 0.5) for (let i = 0; i < 3; i++) { const x = ((f * (0.35 + i * 0.07) + i * 170) % 620) - 70 - ox * 0.1, y = gy - 74 - i * 14 + Math.sin(f * 0.03 + i) * 4, w = Math.sin(f * 0.25 + i * 2) * 2.4; g.beginPath(); g.moveTo(x - 5, y - w); g.quadraticCurveTo(x - 2, y - w * 0.4 - 1.4, x, y); g.quadraticCurveTo(x + 2, y - w * 0.4 - 1.4, x + 5, y - w); stroke(g, '#38405c', 1); }
    if (vl >= 2) for (const c of [1, 9.5, 21.5, 31, 38.5]) drawTree(g, c * T - ox, gy, c, f);
    if (vl >= 3) drawHouse(g, 18 * T - ox, gy);
    for (const b of BUILD) drawShop(g, b, ox, gy);
    { const bx = 27.35 * T - ox, by = gy - 63; for (let i = 0; i < 6; i++) { const k = ((f * 0.6 + i * 20) % 120) / 120; puff(g, bx + Math.sin(k * 6 + i) * 3 + k * 12, by - k * 40, 4 + k * 11, '#eef0f8', 0.75 * (1 - k), i % 4); } }
    if (vl >= 1) for (const [a, b] of [[7.4, 10.4], [29.4, 32.4]]) drawFlowerBed(g, a * T - ox, b * T - ox, gy, Math.round(a));
    if (vl >= 2) drawBench(g, 16 * T - ox, gy);
    if (vl >= 4) { drawStatue(g, 22.3 * T - ox, gy, f); drawFlags(g, 15.2 * T - ox, 23.8 * T - ox, gy, f); drawFlags(g, 29.2 * T - ox, 32.8 * T - ox, gy, f); }
    // 草の葉
    for (const [c, w] of [['#3c7a2c', 1.2], ['#8ad04c', 0.8]]) { g.beginPath(); for (let x = -((ox * 1) % 4) - 4; x < VW + 4; x += 4) { const wx = Math.round((x + ox) / 4), col = Math.floor(wx * 4 / T); if (col < 0 || col >= W || s.g[SURF * W + col] === AIR) continue; const h = 2.4 + hash(wx, 3) * 3.4, sw = Math.sin(f * 0.03 + wx * 0.4) * 0.9; for (const q of [-1, 0.6]) { g.moveTo(x + q, gy + 1); g.quadraticCurveTo(x + q, gy - h * 0.6, x + q * 2.2 + sw, gy - h); } } stroke(g, c, w); }
    // 村のもぐらと、連れ帰った仲間
    for (const v of [{ home: 8.5, range: 40, sp: 0.011, hat: '#ec5a40', cl: '#f0c860', ph: 0 }, { home: 19, range: 70, sp: 0.008, hat: '#4a90dc', cl: '#e87a5a', ph: 2 }, { home: 31, range: 45, sp: 0.013, hat: '#6cb84c', cl: '#6a8ae0', ph: 4 }]) { const x = v.home * T + Math.sin(f * v.sp + v.ph) * v.range - ox; if (x > -12 && x < VW + 12) drawFolk(g, x, gy, Math.cos(f * v.sp + v.ph) >= 0 ? 1 : -1, v.hat, f, { walk: true, cloth: v.cl, lamp: false, s: 1.05 }); }
    if (s.lost) { let k = 0; for (const m of s.lost) if (m.state === 'home') { drawFolk(g, (16 + k * 1.2) * T - ox, gy, 1, '#ffd23c', f + k * 13, { wave: true, cloth: '#5a8ad8' }); k++; } }
    if (lit > 0) { // 夜は全体を暗く、窓とちょうちんに灯
      g.fillStyle = `rgba(10,16,58,${night * 0.5})`; g.fillRect(0, 0, VW, gy + 3); if (dusk > 0) { g.fillStyle = `rgba(255,110,50,${dusk * 0.13})`; g.fillRect(0, 0, VW, gy + 2); }
      add(() => { for (const b of BUILD) { const w = (b.c1 - b.c0 + 1) * T, x = b.c0 * T - ox; if (x < -100 || x > VW + 40) continue; glow(g, x + w - 12, gy - 16, 32, '#ffc060', 0.75 * lit); rr(g, x + w - 16.7, gy - 19.7, 9, 7, 0.3); g.fillStyle = `rgba(255,206,110,${0.75 * lit})`; g.fill(); glow(g, x + w / 2, gy - 6, 22, '#ff9a40', 0.5 * lit); } });
      for (const b of BUILD) { const w = (b.c1 - b.c0 + 1) * T, x = b.c0 * T - ox + w / 2 + 14, y = gy - 22 + Math.sin(f * 0.04 + b.c0) * 0.8; if (x < -20 || x > VW + 20) continue; add(() => glow(g, x, y, 22, '#ff8a3c', 0.8 * lit)); oval(g, x, y, 3, 3.9); body(g, '#ff6a3c', y - 4, y + 4, { hi: 0.7, lo: 0.1, lw: 0.6 }); }
    }
    if (rk > 0) { // 雨の筋・はね・水たまり
      g.beginPath(); for (let i = 0; i < Math.round(150 * rk); i++) { const x = (hash(i, 31) * 520 + f * 1.2 - ox * 0.9) % 520 - 20, y = ((hash(i, 32) * gy * 1.4 + f * 7.5) % (gy + 10)) - 10; g.moveTo(x, y); g.lineTo(x - 2.4, y + 10); } stroke(g, `rgba(214,230,255,${0.5 * rk})`, 0.6);
      for (let i = 0; i < 7; i++) { const x = (i * 211 + 40) % (W * T) - ox, w = 13 + (i * 7 % 6); oval(g, x, gy + 1, w, 1.9); g.fillStyle = `rgba(170,206,240,${0.75 * rk})`; g.fill(); }
      for (let i = 0; i < Math.round(34 * rk); i++) { const k = (f * 0.06 + hash(i, 33)) % 1, x = (hash(i, 34) * 520 + Math.floor(f * 0.06 + hash(i, 33)) * 137) % 500 - 10; oval(g, x, gy, k * 4, k * 1.3); g.strokeStyle = `rgba(230,242,255,${(1 - k) * rk * 0.8})`; g.lineWidth = 0.5; g.stroke(); }
    }
  }
  // 掘った穴の飾り: 1=木の根（浅い天井） 2=光るきのこ（深い床） 3=水晶（とても深い天井）
  function decoAt(s, c, r) {
    const d = r - SURF; if (d < 2 || r >= H - 1) return 0;
    const up = s.g[(r - 1) * W + c], dn = s.g[(r + 1) * W + c], solid = v => v !== AIR && v !== LAVA && v !== CORE;
    const h = hash(c * 3 + 1, r * 5 + 2);
    if (solid(up) && d < 40 && h < 0.3) return 1;
    if (solid(dn) && d >= 80 && h < 0.28) return 2;
    if (solid(up) && d >= 140 && h > 0.8) return 3;
    return 0;
  }
  function drawCore(s, ox, oy) {
    const cc = s.coreAt.c, cr = s.coreAt.r, x = (cc + 0.5) * T - ox, y = (cr - 1) * T - oy; if (x < -90 || x > VW + 90 || y < -90 || y > VH + 90) return;
    const won = s.over === 'win'; if (!won && s.g[cr * W + cc] !== CORE) return; const f = won ? Math.floor(performance.now() / 16) : s.f;
    g.save(); g.translate(x, y); if (won) { g.rotate(Math.sin(f * 0.12) * 0.28); add(() => { for (let i = 0; i < 4; i++) { const k = ((f * 0.012 + i / 4) % 1); oval(g, 0, 16, 20 + k * 150); g.strokeStyle = `rgba(255,222,130,${(1 - k) * 0.8})`; g.lineWidth = 3 * (1 - k); g.stroke(); } }); } drawBell(g, f, won ? 1 : 0.5 + 0.5 * Math.sin(f * 0.05)); g.restore();
  }
  const WDIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function drawMole(s, p, ox, oy) {
    const x = snap(p.x - ox), y = snap(p.y - oy) - 1, f = s.f, d = p.drill; let down = false, face = p.face; if (d) { down = d.r * T > d.y0; const q = Math.sign(d.c * T + 8 - d.x0); if (!down && q) face = q; }
    if (p.zen > 0) { const k = p.zen < 90 && (f >> 3) & 1 ? 0.35 : 0.9; add(() => { glow(g, x, y, 34, '#ff9a30', k); for (let i = 0; i < 6; i++) { const a = f * 0.09 + i * 1.047; glow(g, x + Math.cos(a) * 14, y + Math.sin(a) * 11, 8, '#ffd860', k); } }); }
    if (p.ground || d) shadow(g, x, y + 7, 13, 2.8, 0.6);
    g.save(); g.translate(x, y); drawRig(g, { f, lv: s.lv || {}, down, face, thrust: p.thrust, digging: !!d, moving: Math.abs(p.vx) > 0.2 || !!d, cargo: p.cargo || [], hurt: p.hurt > 0 && (f & 2) }); g.restore();
  }
  function title(t) { begin(); drawTitle(g, t); }

  return { draw, push, title, cam, clear: () => { if (fxq) fxq.length = 0; parts.length = 0; floats.length = 0; dive = null; soil.clear(); } };
}
void DIRT; void GAS; void WALL; void mk; void lite; void darkC; void gem; void drawOre; void drawTreasure;
