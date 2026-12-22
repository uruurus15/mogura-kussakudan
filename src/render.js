// render.js — 地層・もぐら号・光・粒の描画（480×270 の内部解像度）
import { maxFuel, maxHull, playerRow, FALL_SHAKE } from './sim.js';
import { villageLv, T, W, H, SURF, VW, VH, AIR, DIRT, ROCK, ORE, GAS, LAVA, CORE, WALL, TREASURE, ORES, BUILD, depthM } from './data.js';

const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// 深さで変わる土の色
const BANDS = [
  [0, [138, 96, 58]], [30, [124, 80, 52]], [60, [112, 70, 58]], [95, [96, 62, 70]], [130, [80, 56, 78]], [165, [64, 46, 70]], [200, [50, 38, 56]],
];
function dirtRGB(row) {
  const d = row - SURF;
  for (let i = 0; i < BANDS.length - 1; i++) {
    const [d0, c0] = BANDS[i], [d1, c1] = BANDS[i + 1];
    if (d <= d1) { const k = Math.max(0, (d - d0) / (d1 - d0)); return c0.map((v, j) => Math.round(v + (c1[j] - v) * k)); }
  }
  return BANDS[BANDS.length - 1][1];
}
const rgb = (a, m = 1, add = 0) => `rgb(${Math.min(255, Math.max(0, a[0] * m + add)) | 0},${Math.min(255, Math.max(0, a[1] * m + add)) | 0},${Math.min(255, Math.max(0, a[2] * m + add)) | 0})`;

export function createRenderer(canvas) {
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  const cam = { x: 0, y: 0, shake: 0 };
  const parts = [], floats = [], rings = []; let flash = 0, dive = null;
  // 光の穴（暗さのマスク）
  const dark = document.createElement('canvas'); dark.width = VW; dark.height = VH;
  const dg = dark.getContext('2d');
  // マスの絵をあらかじめ作っておく（深さ帯 × 種類 × 揺らぎ）
  const tileCache = new Map();
  function tileImg(v, row, k, var4) {
    const band = Math.floor((row - SURF) / 6);
    const key = v + ':' + band + ':' + k + ':' + var4;
    let im = tileCache.get(key);
    if (im) return im;
    im = document.createElement('canvas'); im.width = T; im.height = T;
    const c = im.getContext('2d');
    const base = dirtRGB(band * 6 + SURF + 3);
    const rnd = (i) => hash(var4 * 31 + i, band * 7 + v * 13 + k);
    if (v === DIRT || v === ORE || v === GAS || v === TREASURE) {
      c.fillStyle = rgb(base); c.fillRect(0, 0, T, T);
      for (let i = 0; i < 10; i++) { c.fillStyle = rgb(base, rnd(i) < 0.5 ? 0.86 : 1.12); c.fillRect(Math.floor(rnd(i + 20) * 15), Math.floor(rnd(i + 40) * 15), 1 + (rnd(i + 60) < 0.3 ? 1 : 0), 1); }
      c.fillStyle = rgb(base, 0.8); c.fillRect(0, 15, T, 1);
      if (v === GAS) { c.fillStyle = 'rgba(150,200,110,0.22)'; c.fillRect(0, 0, T, T); for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(190,230,150,0.45)'; c.fillRect(3 + Math.floor(rnd(i + 80) * 9), 3 + Math.floor(rnd(i + 90) * 9), 2, 2); } }
      if (v === DIRT && k === 7) { // 油だまり: 黒くつややかな溜まりに虹色の照り
        c.fillStyle = 'rgba(20,14,10,0.85)'; c.beginPath(); c.ellipse(8, 9, 6 + rnd(130) * 1.5, 4.5, rnd(131) - 0.5, 0, 7); c.fill();
        c.fillStyle = 'rgba(10,6,4,0.9)'; c.beginPath(); c.arc(4 + rnd(132) * 3, 5 + rnd(133) * 2, 2, 0, 7); c.fill();
        c.fillStyle = 'rgba(120,90,200,0.45)'; c.fillRect(5, 7, 4, 1); c.fillStyle = 'rgba(80,190,170,0.45)'; c.fillRect(7, 8, 4, 1); c.fillStyle = 'rgba(230,180,90,0.4)'; c.fillRect(9, 9, 3, 1);
        c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(6, 6, 2, 1);
      }
      if (v === ORE) {
        const o = ORES[k];
        const col = o.color;
        const n = 3 + (k > 3 ? 1 : 0);
        for (let i = 0; i < n; i++) {
          const x = 2 + Math.floor(rnd(i + 100) * 10), y = 2 + Math.floor(rnd(i + 110) * 10), s = 2 + (rnd(i + 120) < 0.5 ? 1 : 0);
          c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + 1, y + 1, s, s);
          c.fillStyle = col; c.fillRect(x, y, s, s);
          c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(x, y, 1, 1);
        }
      }
      if (v === TREASURE && k === 3) { // 流れ星のかけら: 青白く光る星形の石
        c.fillStyle = 'rgba(160,210,255,0.35)'; c.beginPath(); c.arc(8, 8, 7, 0, 7); c.fill();
        c.fillStyle = '#e8f4ff'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 2.4 : 6; c.lineTo(8 + Math.cos(a) * rr, 8 + Math.sin(a) * rr); } c.closePath(); c.fill();
        c.fillStyle = '#8ac8ff'; c.fillRect(7, 7, 2, 2);
      } else if (v === TREASURE) {
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(4, 5, 9, 8);
        c.fillStyle = '#c8a050'; c.fillRect(3, 4, 9, 8);
        c.fillStyle = '#8a6020'; c.fillRect(3, 7, 9, 1); c.fillRect(7, 4, 1, 8);
        c.fillStyle = '#fff0b0'; c.fillRect(4, 5, 2, 1);
      }
    } else if (v === ROCK) {
      const g0 = [112, 110, 118].map((x, j) => x * 0.7 + base[j] * 0.3);
      c.fillStyle = rgb(g0, 0.75); c.fillRect(0, 0, T, T);
      c.fillStyle = rgb(g0); c.fillRect(1, 1, 14, 13);
      c.fillStyle = rgb(g0, 1.25); c.fillRect(2, 2, 8, 2); c.fillRect(2, 2, 2, 6);
      c.fillStyle = rgb(g0, 0.65);
      const cx = 4 + Math.floor(rnd(1) * 7);
      c.fillRect(cx, 6, 1, 4); c.fillRect(cx + 1, 9, 3, 1); c.fillRect(cx - 2, 5, 2, 1);
    } else if (v === WALL) {
      c.fillStyle = '#1a1620'; c.fillRect(0, 0, T, T);
      c.fillStyle = '#26202e'; c.fillRect(2, 2, 5, 4); c.fillRect(9, 8, 5, 5);
    }
    tileCache.set(key, im);
    return im;
  }

  function addPart(x, y, n, col, sp = 1.5, life = 30, grav = 0.08) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = Math.random() * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.4, life, max: life, col, grav }); }
  }

  function events(s) {
    for (const e of s.fx) {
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
    events(s);
    const p = s.p;
    // カメラ
    const tx = Math.max(0, Math.min(W * T - VW, p.x - VW / 2));
    const ty = Math.max(-40, Math.min(H * T - VH, p.y - VH * 0.45));
    if (opts.snap) { cam.x = tx; cam.y = ty; } else { cam.x += (tx - cam.x) * 0.2; cam.y += (ty - cam.y) * 0.2; }
    let sx = 0, sy = 0;
    if (cam.shake > 0) { sx = (Math.random() - 0.5) * cam.shake; sy = (Math.random() - 0.5) * cam.shake; cam.shake *= 0.85; if (cam.shake < 0.3) cam.shake = 0; }
    const ox = Math.round(cam.x + sx), oy = Math.round(cam.y + sy);
    // 空
    const sc = skyCols(s);
    const sky = g.createLinearGradient(0, -oy - 40, 0, SURF * T - oy);
    sky.addColorStop(0, sc[0]); sky.addColorStop(1, sc[1]);
    g.fillStyle = sky; g.fillRect(0, 0, VW, VH);
    if (SURF * T - oy > 0) drawSurface(s, ox, oy);
    drawMeteor(s, ox, oy);
    // 地中の背景（掘った穴）
    const r0 = Math.max(0, Math.floor(oy / T)), r1 = Math.min(H - 1, Math.floor((oy + VH) / T));
    const c0 = Math.max(0, Math.floor(ox / T)), c1 = Math.min(W - 1, Math.floor((ox + VW) / T));
    const f = s.f;
    for (let r = Math.max(r0, SURF); r <= r1; r++) {
      const base = dirtRGB(r);
      for (let c = c0; c <= c1; c++) {
        const v = s.g[r * W + c], x = c * T - ox, y = r * T - oy;
        if (v === AIR) { g.fillStyle = rgb(base, 0.32); g.fillRect(x, y, T, T); if (hash(c, r) < 0.2) { g.fillStyle = rgb(base, 0.4); g.fillRect(x + 4, y + 6, 3, 2); } const dk = decoAt(s, c, r); if (dk) drawDeco(dk, x, y, c, r, f); continue; }
        if (v === LAVA) {
          const ph = Math.sin(f * 0.08 + c * 1.3 + r * 0.7);
          g.fillStyle = '#c03010'; g.fillRect(x, y, T, T);
          g.fillStyle = ph > 0 ? '#ff7020' : '#f05018'; g.fillRect(x + 1, y + 1, 14, 14);
          g.fillStyle = '#ffd060'; g.fillRect(x + 3 + Math.round(ph * 2), y + 4, 3, 2); g.fillRect(x + 9, y + 9 - Math.round(ph * 2), 2, 2);
          continue;
        }
        if (v === CORE) continue;
        g.drawImage(tileImg(v, r, s.sub[r * W + c], Math.floor(hash(c, r) * 4)), x, y);
        if (v === DIRT && r - SURF > 25 && hash(c * 7 + 3, r * 11 + 1) < 0.018) { // 土の中の化石
          const h2 = hash(c + 9, r + 4);
          if (h2 < 0.5) { g.strokeStyle = 'rgba(230,215,180,0.55)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 14; i++) { const a = i * 0.55, rr = 1 + i * 0.32; const px = x + 8 + Math.cos(a) * rr, py = y + 8 + Math.sin(a) * rr; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }
          else { g.fillStyle = 'rgba(235,225,200,0.55)'; g.fillRect(x + 3, y + 7, 10, 2); g.fillRect(x + 2, y + 6, 2, 4); g.fillRect(x + 12, y + 6, 2, 4); }
        }
        if (v === ROCK && s.sub[r * W + c] === 1) { // 晶洞: 岩の割れ目からのぞく紫と水色の結晶、ときどきまたたく
          g.fillStyle = 'rgba(30,20,40,0.55)'; g.fillRect(x + 4, y + 5, 8, 7);
          g.fillStyle = '#b080f0'; g.fillRect(x + 5, y + 7, 2, 4); g.fillRect(x + 9, y + 6, 2, 5);
          g.fillStyle = '#70e0f0'; g.fillRect(x + 7, y + 8, 2, 3);
          g.fillStyle = '#e8d8ff'; g.fillRect(x + 5, y + 7, 1, 1); g.fillRect(x + 9, y + 6, 1, 1);
          const ph = (f + Math.floor(hash(c, r) * 200)) % 100; if (ph < 8) { g.fillStyle = 'rgba(255,255,255,' + (1 - Math.abs(ph - 4) / 4).toFixed(2) + ')'; g.fillRect(x + 8, y + 3, 1, 5); g.fillRect(x + 6, y + 5, 5, 1); }
        }
        if ((v === ORE && s.sub[r * W + c] >= 2) || v === TREASURE) { const ph = (f + Math.floor(hash(r, c) * 240)) % 120; if (ph < 10) { const k = ph < 5 ? ph : 10 - ph, sx2 = x + 3 + Math.floor(hash(c + 1, r) * 10), sy2 = y + 3 + Math.floor(hash(c, r + 1) * 10); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(sx2 - k, sy2, k * 2 + 1, 1); g.fillRect(sx2, sy2 - k, 1, k * 2 + 1); } }
      }
    }
    drawCore(s, ox, oy);
    // もぐら号
    // 地下の温泉（岩風呂、お湯、湯気）
    if (s.spring) {
      const d = s.spring, x0 = d.c0 * T - ox, yb = (d.r + 1) * T - oy;
      if (x0 > -100 && x0 < VW + 20 && yb > -20 && yb < VH + 60) {
        const wy = yb - 11 + Math.sin(s.f * 0.05) * 0.8;
        const gr = g.createLinearGradient(0, wy, 0, yb); gr.addColorStop(0, 'rgba(120,200,220,0.75)'); gr.addColorStop(1, 'rgba(60,130,170,0.85)');
        g.fillStyle = gr; g.fillRect(x0, wy, 80, yb - wy);
        g.fillStyle = 'rgba(230,250,255,0.6)'; for (let i = 0; i < 5; i++) { const xx = x0 + 6 + ((i * 17 + s.f * 0.3) % 70); g.fillRect(Math.round(xx), Math.round(wy), 6, 1); }
        g.fillStyle = '#6a6a72'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x0 - 2 + i * 16.8, yb + 1, 6, 3.5, 0, 0, 7); g.fill(); }
        g.fillStyle = '#84848c'; for (let i = 0; i < 6; i++) g.fillRect(x0 - 5 + i * 16.8, yb - 1, 5, 1);
        if (s.f % 6 === 0) parts.push({ x: d.c0 * T + 6 + Math.random() * 68, y: (d.r + 1) * T - 11, vx: (Math.random() - 0.5) * 0.2, vy: -0.35 - Math.random() * 0.25, life: 70, max: 70, col: 'rgba(240,250,255,0.35)', grav: -0.002 });
        g.fillStyle = '#e8dcc0'; g.fillRect(x0 + 62, yb - 44, 14, 16); g.fillStyle = '#c83a2a'; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.fillText('♨', x0 + 69, yb - 32); g.textAlign = 'left';
      }
    }
    // 地下の休み処
    if (s.depot) {
      const d = s.depot, x0 = d.c0 * T - ox, yb = (d.r + 1) * T - oy;
      if (x0 > -130 && x0 < VW + 10 && yb > -10 && yb < VH + 60) {
        g.fillStyle = '#4a3424'; g.fillRect(x0 + 2, yb - 46, 108, 46);
        g.fillStyle = '#5a4030'; for (let i = 0; i < 6; i++) g.fillRect(x0 + 2, yb - 44 + i * 8, 108, 6);
        g.fillStyle = '#2a1c12'; for (const bx of [x0 + 4, x0 + 54, x0 + 104]) g.fillRect(bx, yb - 46, 4, 46);
        g.fillStyle = '#3a2a1c'; g.fillRect(x0, yb - 48, 112, 3);
        // 台と棚
        g.fillStyle = '#7a5a3a'; g.fillRect(x0 + 62, yb - 14, 40, 14); g.fillStyle = '#9a7650'; g.fillRect(x0 + 60, yb - 16, 44, 3);
        g.fillStyle = '#6a4a2e'; g.fillRect(x0 + 66, yb - 38, 32, 2); g.fillRect(x0 + 66, yb - 28, 32, 2);
        const jar = ['#d84a2a', '#3a8ad8', '#e8c040', '#58b868'];
        for (let i = 0; i < 4; i++) { g.fillStyle = jar[i]; g.fillRect(x0 + 68 + i * 8, yb - 44, 5, 6); g.fillRect(x0 + 69 + i * 8, yb - 34, 4, 6); }
        // 燃料のたる
        g.fillStyle = '#8a5a2a'; g.fillRect(x0 + 12, yb - 16, 12, 16); g.fillRect(x0 + 26, yb - 14, 11, 14);
        g.fillStyle = '#5a3a1a'; g.fillRect(x0 + 12, yb - 12, 12, 2); g.fillRect(x0 + 12, yb - 5, 12, 2); g.fillRect(x0 + 26, yb - 10, 11, 2);
        // おやじ（台の後ろのもぐら）
        const bob = Math.sin(s.f * 0.06) > 0.7 ? 1 : 0;
        g.fillStyle = '#6a5040'; g.beginPath(); g.ellipse(x0 + 82, yb - 20 + bob, 7, 6, 0, 0, 7); g.fill();
        g.fillStyle = '#f0a8a0'; g.fillRect(x0 + 80, yb - 19 + bob, 4, 2);
        g.fillStyle = '#1a1010'; g.fillRect(x0 + 78, yb - 23 + bob, 1, 1); g.fillRect(x0 + 85, yb - 23 + bob, 1, 1);
        g.fillStyle = '#e8d0a0'; g.fillRect(x0 + 75, yb - 27 + bob, 14, 2); // 鉢巻
        // 看板とちょうちん
        g.fillStyle = '#e8dcc0'; g.fillRect(x0 + 40, yb - 42, 14, 16); g.fillStyle = '#3a2a1a'; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.fillText('休', x0 + 47, yb - 30);
        const sw = Math.sin(s.f * 0.04) * 1.5;
        g.fillStyle = '#e8603a'; g.beginPath(); g.ellipse(x0 + 8 + sw, yb - 34, 4, 5.5, 0, 0, 7); g.fill(); g.fillStyle = '#ffd090'; g.fillRect(x0 + 5 + sw, yb - 35, 6, 1);
      }
    }
    // 迷子の仲間（待っている）
    if (s.lost) for (const m of s.lost) if (m.state === 'wait') {
      const mx = m.c * T + 8 - ox, my = m.r * T + 10 - oy;
      if (mx < -20 || mx > VW + 20 || my < -20 || my > VH + 20) continue;
      drawBuddy(mx, my, s.f, true);
    }
    // 洞窟コウモリ
    for (const m of s.mobs || []) {
      if (m.dead) continue;
      const x = Math.round(m.x - ox), y = Math.round(m.y - oy);
      if (x < -12 || x > VW + 12 || y < -12 || y > VH + 12) continue;
      const fl = ((m.t >> 3) & 1), angry = m.cd === 0 && Math.hypot(p.x - m.x, p.y - m.y) < 96;
      g.fillStyle = '#8a6aa8';
      g.fillRect(x - 2, y - 2, 4, 4);
      g.fillStyle = '#6a4a88';
      if (fl) { g.fillRect(x - 6, y - 3, 4, 2); g.fillRect(x + 2, y - 3, 4, 2); g.fillRect(x - 7, y - 1, 2, 1); g.fillRect(x + 5, y - 1, 2, 1); }
      else { g.fillRect(x - 6, y, 4, 2); g.fillRect(x + 2, y, 4, 2); g.fillRect(x - 7, y + 2, 2, 1); g.fillRect(x + 5, y + 2, 2, 1); }
      g.fillRect(x - 2, y - 3, 1, 1); g.fillRect(x + 1, y - 3, 1, 1);
      g.fillStyle = angry ? '#ff5040' : '#ffd070'; g.fillRect(x - 1, y - 1, 1, 1); g.fillRect(x + 1, y - 1, 1, 1);
    }
    // 大ミミズ: 桃色の節がつながった体。頭は少し大きく、口のまわりが暗い
    for (const w of s.worms || []) {
      const hx = w.x - ox, hy = w.y - oy; if (hx < -80 || hx > VW + 80 || hy < -80 || hy > VH + 80) continue;
      for (let i = w.segs.length - 1; i >= 0; i--) { const q = w.segs[i], x = Math.round(q.x - ox), y = Math.round(q.y - oy), rr = 4.2 - i * 0.22; g.fillStyle = i % 2 ? '#c87a80' : '#d88a90'; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); if (i === 2) { g.fillStyle = '#e8a8a8'; g.beginPath(); g.arc(x, y, rr + 0.6, 0, 7); g.fill(); } }
      const x = Math.round(hx), y = Math.round(hy), poke = w.cd > 90;
      g.fillStyle = '#e09098'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
      const fdx = WDIRS[w.dir][0], fdy = WDIRS[w.dir][1];
      g.fillStyle = '#5a2a30'; g.beginPath(); g.arc(x + fdx * 3, y + fdy * 3, poke ? 1.2 : 2, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.fillRect(x + fdx * 1 - fdy * 2 - 0.5, y + fdy * 1 - fdx * 2 - 1.5, 1, 1);
      if (poke) { g.fillStyle = '#ffe0a0'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.fillText('!', x, y - 7); }
    }
    // 地震のあいだは画面が小さく揺れつづけ、天井から砂がこぼれる
    if (s.quakeT > 0) { cam.shake = Math.max(cam.shake || 0, s.quakeT > 100 ? 4 : 2); if (s.f % 4 === 0) addPart(p.x + (Math.random() - 0.5) * VW * 0.8, p.y - VH * 0.45 + Math.random() * VH * 0.5, 1, '#8a8478', 0.3, 40, 0.1); }
    // 落石: ぐらつく岩（小さく揺れ、ひびが光る）と落ちてくる岩
    for (const q of s.falls || []) {
      const x = q.c * T - ox, y = (q.fall ? q.y : q.r * T) - oy;
      if (x < -T || x > VW || y < -T || y > VH) continue;
      const jx = q.fall ? 0 : Math.round(Math.sin(q.t * 1.7) * (1 + q.t / FALL_SHAKE));
      g.fillStyle = '#100c0a'; if (!q.fall) g.fillRect(Math.round(x), Math.round(y), T, T);
      g.fillStyle = '#5e5c64'; g.fillRect(Math.round(x + jx), Math.round(y), T, T);
      g.fillStyle = '#7a7882'; g.fillRect(Math.round(x + jx) + 1, Math.round(y) + 1, 14, 12);
      g.fillStyle = '#9a98a2'; g.fillRect(Math.round(x + jx) + 2, Math.round(y) + 2, 7, 2); g.fillRect(Math.round(x + jx) + 2, Math.round(y) + 2, 2, 5);
      g.fillStyle = q.fall ? '#4a4850' : (q.t >> 3) % 2 ? '#ff9060' : '#4a4850'; // ひび（落ちる前は赤く点滅）
      g.fillRect(Math.round(x + jx) + 8, Math.round(y) + 4, 1, 5); g.fillRect(Math.round(x + jx) + 9, Math.round(y) + 8, 3, 1);
      if (!q.fall) { g.fillStyle = 'rgba(255,140,90,0.85)'; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; if ((q.t >> 3) % 2) g.fillText('!', Math.round(x + 8), Math.round(y) - 2); }
    }
    if (!opts.noMole) drawMole(s, p, ox, oy);
    // 子分もぐら: 小さなヘルメットのもぐら。掘るときは前足を動かし、運ぶときは頭の上に鉱石
    if (s.pup) {
      const q = s.pup, x = Math.round(q.x - ox), y = Math.round(q.y - oy + (q.st === 'follow' ? Math.sin(q.t * 0.15) * 1.5 : 0)), dig = q.st === 'dig' && (q.t >> 2) % 2;
      const fade = s.pupT < 120 ? ((s.pupT >> 3) % 2 ? 0.45 : 1) : 1; g.globalAlpha = fade;
      g.fillStyle = '#6a4a32'; g.beginPath(); g.ellipse(x, y, 5, 4, 0, 0, 7); g.fill();
      g.fillStyle = '#8a6448'; g.fillRect(x - 3, y - 1, 6, 3);
      g.fillStyle = '#ff9ab0'; g.fillRect(x + (q.x < p.x ? 4 : -5), y, 2, 2);
      g.fillStyle = '#ffd040'; g.fillRect(x - 4, y - 5, 8, 2); g.fillRect(x - 3, y - 6, 6, 1);
      g.fillStyle = '#fff8c0'; g.fillRect(x - 1, y - 6, 2, 1);
      g.fillStyle = '#e8d8c8'; g.fillRect(x - 5 + (dig ? 1 : 0), y + 3, 2, 1); g.fillRect(x + 3 - (dig ? 1 : 0), y + 3, 2, 1);
      g.fillStyle = '#000'; g.fillRect(x - 2, y - 2, 1, 1); g.fillRect(x + 1, y - 2, 1, 1);
      if (q.carry != null) { const col = ORES[q.carry] ? ORES[q.carry].color : '#ffe080'; g.fillStyle = col; g.fillRect(x - 2, y - 11, 4, 4); g.fillStyle = '#fff'; g.fillRect(x - 1, y - 11, 1, 1); }
      g.globalAlpha = 1;
    }
    // 弱ったもぐら号: 燃料が少ないと黒いけむりをぽすぽす、装甲が少ないと火花
    if (!opts.noMole && !s.over && playerRow(s) >= SURF) {
      const fr = p.fuel / maxFuel(s), hr = p.hull / maxHull(s);
      if (fr < 0.2 && s.f % (fr < 0.1 ? 7 : 13) === 0) parts.push({ x: p.x - p.face * 6, y: p.y - 6, vx: -p.face * 0.3 + (Math.random() - 0.5) * 0.2, vy: -0.5 - Math.random() * 0.3, life: 40, max: 40, col: 'rgba(40,36,36,0.8)', grav: -0.004 });
      if (hr < 0.25 && s.f % 9 === 0) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; parts.push({ x: p.x + (Math.random() - 0.5) * 10, y: p.y - 2, vx: Math.cos(a) * 1.2, vy: Math.sin(a) * 1.2 - 0.6, life: 14, max: 14, col: i ? '#ffd040' : '#ffffff', grav: 0.12 }); }
    }
    if (s.lost) { let k = 0; for (const m of s.lost) if (m.state === 'ride') { drawBuddy(Math.round(p.x - ox) - 4 + k * 6, Math.round(p.y - oy) - 12, s.f, false); k++; } }
    // 粒
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]; q.x += q.vx; q.y += q.vy; q.vy += q.grav; q.vx *= 0.97; q.life--;
      if (q.life <= 0) { parts.splice(i, 1); continue; }
      g.globalAlpha = Math.min(1, q.life / q.max * 1.5); g.fillStyle = q.col; g.fillRect(Math.round(q.x - ox), Math.round(q.y - oy), 2, 2);
    }
    g.globalAlpha = 1;
    for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; q.r += 2.2; q.life--; if (q.life <= 0) { rings.splice(i, 1); continue; } g.globalAlpha = q.life / 24; g.strokeStyle = q.col; g.lineWidth = 2; g.beginPath(); g.arc(q.x - ox, q.y - oy, q.r, 0, 7); g.stroke(); }
    g.globalAlpha = 1; g.lineWidth = 1;
    if (p.thrust && (f & 3) === 0) parts.push({ x: p.x + (Math.random() - 0.5) * 4, y: p.y + 10, vx: (Math.random() - 0.5) * 0.6, vy: 0.8, life: 26, max: 26, col: 'rgba(180,170,160,0.6)', grav: -0.03 });
    if (parts.length > 500) parts.splice(0, parts.length - 500);
    // 暗さ（深いほど暗く、まわりだけ明るい）
    const depthT = Math.max(0, p.y / T - SURF);
    const darkA = Math.min(0.9, depthT * 0.012);
    if (darkA > 0.02) {
      dg.globalCompositeOperation = 'source-over';
      dg.clearRect(0, 0, VW, VH);
      dg.fillStyle = `rgba(6,4,10,${darkA})`; dg.fillRect(0, 0, VW, VH);
      dg.globalCompositeOperation = 'destination-out';
      const lx = p.x - ox, ly = p.y - oy, rad = 92 + (opts.light || 0) + (s.lampT > 0 ? 70 * Math.min(1, s.lampT / 60) : 0);
      const gr = dg.createRadialGradient(lx, ly, 10, lx, ly, rad);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      dg.fillStyle = gr; dg.fillRect(0, 0, VW, VH);
      if (s.spring) { const d = s.spring, x = d.c0 * T + 40 - ox, y = d.r * T - oy; if (x > -100 && x < VW + 100 && y > -100 && y < VH + 100) { const g3 = dg.createRadialGradient(x, y, 6, x, y, 60); g3.addColorStop(0, 'rgba(0,0,0,0.8)'); g3.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = g3; dg.fillRect(x - 60, y - 60, 120, 120); } }
      if (s.depot) { const d = s.depot, x = d.c0 * T + 56 - ox, y = d.r * T - 6 - oy; if (x > -100 && x < VW + 100 && y > -100 && y < VH + 100) { const g3 = dg.createRadialGradient(x, y, 6, x, y, 78); g3.addColorStop(0, 'rgba(0,0,0,0.95)'); g3.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = g3; dg.fillRect(x - 78, y - 78, 156, 156); } }
      // マグマは自分で光る（光るきのこ・水晶も）
      for (let r = Math.max(r0, SURF); r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const v = s.g[r * W + c];
        if (v === AIR) { const dk = decoAt(s, c, r); if (dk === 2 || dk === 3) { const x = c * T + 8 - ox, y = r * T + (dk === 2 ? 13 : 3) - oy, rr = 16 + Math.sin(s.f * 0.05 + c) * 2; const g2 = dg.createRadialGradient(x, y, 1, x, y, rr); g2.addColorStop(0, 'rgba(0,0,0,0.7)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = g2; dg.fillRect(x - rr, y - rr, rr * 2, rr * 2); } continue; }
        const rareOre = (v === ORE && (s.sub[r * W + c] >= 4 || s.lampT > 0)) || (v === TREASURE && s.sub[r * W + c] === 3);
        if (v !== LAVA && v !== CORE && !rareOre) continue;
        const x = c * T + 8 - ox, y = r * T + 8 - oy, rr = v === CORE ? 40 : rareOre ? 12 : 22;
        const g2 = dg.createRadialGradient(x, y, 2, x, y, rr);
        g2.addColorStop(0, 'rgba(0,0,0,0.85)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
        dg.fillStyle = g2; dg.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
      g.drawImage(dark, 0, 0);
    }
    // 浮かぶ文字
    g.font = '8px "BIZ UDPGothic", "Meiryo", sans-serif'; g.textAlign = 'center';
    for (let i = floats.length - 1; i >= 0; i--) {
      const t = floats[i]; t.life--; t.y -= 0.35;
      if (t.life <= 0) { floats.splice(i, 1); continue; }
      g.globalAlpha = Math.min(1, t.life / 20);
      g.font = (t.big ? 'bold 11px' : '8px') + ' "BIZ UDPGothic", "Meiryo", sans-serif';
      g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillText(t.text, Math.round(t.x - ox) + 1, Math.round(t.y - oy) + 1);
      g.fillStyle = t.col; g.fillText(t.text, Math.round(t.x - ox), Math.round(t.y - oy));
    }
    g.globalAlpha = 1;
    // 燃料が少ないときは、もぐら号の上に「地上まで ○m」と上向きの矢印
    if (!opts.noMole && !s.over && playerRow(s) > SURF + 1 && p.fuel / maxFuel(s) < 0.25) {
      const x = Math.round(p.x - ox), y = Math.round(p.y - oy) - 22 + Math.sin(s.f * 0.15) * 1.5, m = depthM(playerRow(s));
      const blink = p.fuel / maxFuel(s) < 0.1 && (s.f >> 4) % 2;
      g.font = 'bold 8px "BIZ UDPGothic", "Meiryo", sans-serif'; g.textAlign = 'center';
      const txt = `↑ 地上まで ${m}m`, w = g.measureText(txt).width + 8;
      g.fillStyle = 'rgba(20,10,8,0.7)'; g.fillRect(x - w / 2, y - 8, w, 11);
      g.fillStyle = blink ? '#ffffff' : '#ff8060'; g.fillText(txt, x, y);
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
      const L = dive.life, a = Math.min(1, (300 - L) / 12, L / 30), sl = Math.max(0, 1 - (300 - L) / 12) * -16;
      if (L <= 0) dive = null;
      else {
        const w = 184, h = dive.best ? 58 : 48, x = Math.round((VW - w) / 2), y = Math.round(32 + sl);
        g.globalAlpha = a;
        g.fillStyle = 'rgba(28,20,14,0.86)'; g.fillRect(x, y, w, h);
        g.strokeStyle = dive.best ? '#ffd060' : '#a07a48'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        g.textAlign = 'center'; g.fillStyle = '#ffe8b0'; g.font = 'bold 9px "BIZ UDPGothic", "Meiryo", sans-serif';
        g.fillText('ひと潜りの記録', x + w / 2, y + 12);
        g.font = '8px "BIZ UDPGothic", "Meiryo", sans-serif'; g.textAlign = 'left';
        const rows = [['潜った深さ', dive.deep + 'm'], ['掘ったマス', dive.dug + ''], ['荷台', dive.n + '個 $' + dive.v], ['時間', Math.floor(dive.sec / 60) + '分' + String(dive.sec % 60).padStart(2, '0') + '秒']];
        rows.forEach((r, i) => { const cx = x + 8 + (i % 2) * 90, cy = y + 25 + Math.floor(i / 2) * 11; g.fillStyle = '#b89a70'; g.fillText(r[0], cx, cy); g.fillStyle = '#fff4d8'; g.textAlign = 'right'; g.fillText(r[1], cx + 78, cy); g.textAlign = 'left'; });
        if (dive.best) { g.textAlign = 'center'; g.fillStyle = (s.f >> 3) & 1 ? '#ffe070' : '#ffb040'; g.font = 'bold 9px "BIZ UDPGothic", "Meiryo", sans-serif'; g.fillText('★ いちばん深くまで潜った！', x + w / 2, y + 52); }
        g.globalAlpha = 1;
      }
    }
    if (flash > 0) { g.fillStyle = `rgba(255,250,220,${flash / 40})`; g.fillRect(0, 0, VW, VH); flash--; }
    // 傷ついたとき画面のふちを赤く
    if (p.hurt > 0) { g.fillStyle = `rgba(255,40,40,${p.hurt / 20 * 0.25})`; g.fillRect(0, 0, VW, 3); g.fillRect(0, VH - 3, VW, 3); g.fillRect(0, 0, 3, VH); g.fillRect(VW - 3, 0, 3, VH); }
  }

  // 昼と夜: 4分でひとめぐり。0=朝 0.25=昼 0.5=夕 0.75=夜
  const DAY_F = 60 * 240;
  function dayPhase(s) { return ((s.f + DAY_F * 0.15) % DAY_F) / DAY_F; }
  function nightness(s) { const d = dayPhase(s); return d < 0.55 ? 0 : d < 0.65 ? (d - 0.55) / 0.1 : d < 0.92 ? 1 : 1 - (d - 0.92) / 0.08; }
  function duskness(s) { const d = dayPhase(s); const a = Math.max(0, 1 - Math.abs(d - 0.58) / 0.07), b = Math.max(0, 1 - Math.abs(d - 0.96) / 0.05); return Math.max(a, b * 0.7); }
  const mix = (a, b, k) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const ch = sh => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };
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
    const gy = SURF * T - oy, tx = m.tx - ox, k = Math.min(1, m.t / 45);
    const sx = tx + m.x0 * 260, sy = gy - 170, x = sx + (tx - sx) * k, y = sy + (gy - sy) * k;
    if (m.t <= 45) {
      const gr = g.createLinearGradient(sx + (tx - sx) * Math.max(0, k - 0.35), sy + (gy - sy) * Math.max(0, k - 0.35), x, y);
      gr.addColorStop(0, 'rgba(200,230,255,0)'); gr.addColorStop(1, 'rgba(240,250,255,0.95)');
      g.strokeStyle = gr; g.lineWidth = 2.5; g.beginPath(); g.moveTo(sx + (tx - sx) * Math.max(0, k - 0.35), sy + (gy - sy) * Math.max(0, k - 0.35)); g.lineTo(x, y); g.stroke(); g.lineWidth = 1;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill();
    } else if (m.t <= 80) { // 落ちた所が光る
      const a = 1 - (m.t - 45) / 35, gr = g.createRadialGradient(tx, gy, 2, tx, gy, 40 * (1 - a) + 10);
      gr.addColorStop(0, `rgba(220,240,255,${a})`); gr.addColorStop(1, 'rgba(220,240,255,0)'); g.fillStyle = gr; g.fillRect(tx - 60, gy - 60, 120, 120);
      if (m.t === 46) for (let i = 0; i < 16; i++) parts.push({ x: m.tx, y: SURF * T, vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2, life: 30, max: 30, col: i % 2 ? '#e8f4ff' : '#8ac8ff', grav: 0.1 });
    } else meteorAnim = null;
  }
  function drawSurface(s, ox, oy) {
    const gy = SURF * T - oy;
    const night = nightness(s), dusk = duskness(s), ph = dayPhase(s);
    // 星
    if (night > 0) for (let i = 0; i < 40; i++) { const x = (hash(i, 7) * 520 - ox * 0.03) % 480, y = gy - 30 - hash(i, 8) * 140; if (y < -2) continue; const tw = 0.5 + 0.5 * Math.sin(s.f * 0.05 + i); g.fillStyle = `rgba(255,255,230,${night * (0.4 + 0.5 * tw)})`; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
    // 太陽と月（空をまたいで動く）
    const sunK = ph < 0.6 ? ph / 0.6 : -1, moonK = ph >= 0.55 ? (ph - 0.55) / 0.45 : -1;
    if (sunK >= 0) { const x = 40 + sunK * 400 - ox * 0.05, y = gy - 40 - Math.sin(sunK * Math.PI) * 50; g.fillStyle = dusk > 0.3 ? 'rgba(255,200,140,0.95)' : 'rgba(255,250,220,0.9)'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.fillStyle = 'rgba(255,240,200,0.25)'; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill(); }
    if (moonK >= 0) { const x = 40 + moonK * 400 - ox * 0.05, y = gy - 40 - Math.sin(moonK * Math.PI) * 55; g.fillStyle = `rgba(240,240,220,${Math.min(1, night + 0.2)})`; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = skyCols(s)[0]; g.beginPath(); g.arc(x + 4, y - 2, 8, 0, 7); g.fill(); }
    const tt = performance.now() / 1000;
    for (let i = 0; i < 6; i++) { const cx = ((i * 157 + tt * (4 + i)) % 700) - 100 - ox * 0.15, cy = gy - 50 - (i * 23 % 40); g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(cx, cy, 22, 6, 0, 0, 7); g.ellipse(cx + 12, cy - 4, 12, 6, 0, 0, 7); g.ellipse(cx - 10, cy - 2, 10, 5, 0, 0, 7); g.fill(); }
    // 雨雲と虹
    const rk = rainK(s), bow = rainbowK(s);
    if (rk > 0) {
      g.fillStyle = `rgba(70,78,90,${rk * 0.35})`; g.fillRect(0, 0, VW, gy);
      for (let i = 0; i < 9; i++) { const cx = ((i * 97 + tt * 3) % 640) - 80 - ox * 0.12, cy = gy - 110 - (i * 31 % 30); g.fillStyle = `rgba(96,104,116,${rk * 0.8})`; g.beginPath(); g.ellipse(cx, cy, 60, 16, 0, 0, 7); g.ellipse(cx + 34, cy + 6, 40, 13, 0, 0, 7); g.fill(); }
    }
    if (bow > 0) {
      const bx = 300 - ox * 0.08, by = gy + 10, cols = ['#ff6060', '#ffa040', '#ffe060', '#60d070', '#50a0ff', '#7060d0', '#b060d0'];
      g.lineWidth = 3;
      for (let i = 0; i < cols.length; i++) { g.strokeStyle = cols[i]; g.globalAlpha = bow * 0.32; g.beginPath(); g.arc(bx, by, 150 - i * 3, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
      g.globalAlpha = 1; g.lineWidth = 1;
    }
    // 遠くの山
    g.fillStyle = '#9cc0c8';
    for (let i = 0; i < 8; i++) { const x = i * 110 - (ox * 0.3) % 110 - 20, h = 26 + (i * 37 % 20); g.beginPath(); g.moveTo(x, gy); g.lineTo(x + 60, gy - h); g.lineTo(x + 120, gy); g.fill(); }
    g.fillStyle = '#86b07a';
    for (let i = 0; i < 12; i++) { const x = i * 70 - (ox * 0.6) % 70 - 20; g.beginPath(); g.ellipse(x + 35, gy, 40, 12 + (i * 13 % 7), 0, Math.PI, 0); g.fill(); }
    const vl = villageLv(s.earned || 0);
    // 木（後ろ）
    if (vl >= 2) for (const c of [1, 9.5, 21.5, 31, 38.5]) drawTree(c * T - ox, gy, c, s);
    // 新しい家（少し奥に）
    if (vl >= 3) drawHouse(18 * T - ox, gy);
    // 草の帯
    g.fillStyle = '#5a9a40'; g.fillRect(-ox, gy - 2, W * T, 3);
    // 建物
    for (const b of BUILD) drawBuilding(b, b.c0 * T - ox, gy, b.c1 - b.c0 + 1, s);
    // 工房の煙突のけむり
    { const bx = 27.2 * T - ox, by = gy - 40; for (let i = 0; i < 5; i++) { const k = ((s.f * 0.6 + i * 24) % 120) / 120; g.fillStyle = `rgba(220,220,225,${0.45 * (1 - k)})`; g.beginPath(); g.arc(bx + Math.sin(k * 6 + i) * 3 + k * 10, by - k * 40, 2 + k * 5, 0, 7); g.fill(); } }
    // 鳥（昼だけ）
    if (nightness(s) < 0.5) for (let i = 0; i < 3; i++) { const x = ((s.f * (0.35 + i * 0.07) + i * 170) % 620) - 70 - ox * 0.1, y = gy - 70 - i * 14 + Math.sin(s.f * 0.03 + i) * 4, fl = Math.sin(s.f * 0.25 + i * 2) * 2; g.strokeStyle = 'rgba(40,40,50,0.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 3, y - fl); g.lineTo(x, y); g.lineTo(x + 3, y - fl); g.stroke(); }
    // 花壇と柵
    if (vl >= 1) {
      for (const [c0, c1] of [[7.2, 10.6], [29.2, 32.6]]) {
        const x0 = c0 * T - ox, x1 = c1 * T - ox;
        g.fillStyle = '#7a5a3a'; for (let x = x0; x <= x1; x += 7) g.fillRect(Math.round(x), gy - 7, 2, 7); g.fillRect(Math.round(x0), gy - 6, Math.round(x1 - x0) + 2, 1); g.fillRect(Math.round(x0), gy - 3, Math.round(x1 - x0) + 2, 1);
        const cols = ['#e05050', '#f0c040', '#e070c0', '#ffffff', '#f08a30'];
        for (let i = 0; i < 9; i++) { const x = x0 + 3 + i * (x1 - x0 - 6) / 8, h = 2 + ((i * 5) % 3); g.fillStyle = '#4a8a30'; g.fillRect(Math.round(x), gy - h - 1, 1, h + 1); g.fillStyle = cols[(i + Math.round(c0)) % cols.length]; g.fillRect(Math.round(x) - 1, gy - h - 3, 3, 2); }
      }
    }
    // ベンチ
    if (vl >= 2) { const x = 16 * T - ox; g.fillStyle = '#8a5a30'; g.fillRect(x, gy - 6, 16, 2); g.fillRect(x, gy - 10, 16, 2); g.fillStyle = '#5a3a20'; g.fillRect(x + 1, gy - 6, 2, 6); g.fillRect(x + 13, gy - 6, 2, 6); }
    // もぐら号の像と旗
    if (vl >= 4) {
      const x = 22.5 * T - ox;
      g.fillStyle = '#a8a8a0'; g.fillRect(x - 9, gy - 8, 18, 8); g.fillStyle = '#c8c8c0'; g.fillRect(x - 9, gy - 8, 18, 2);
      g.fillStyle = '#d8a838'; g.fillRect(x - 7, gy - 20, 12, 10); g.fillStyle = '#f0c858'; g.fillRect(x - 7, gy - 20, 12, 2);
      g.fillStyle = '#b8b8c0'; g.beginPath(); g.moveTo(x + 5, gy - 18); g.lineTo(x + 11, gy - 15); g.lineTo(x + 5, gy - 12); g.fill();
      g.fillStyle = '#d8a838'; g.fillRect(x - 3, gy - 24, 5, 4);
      const sh = 0.5 + 0.5 * Math.sin(s.f * 0.05); g.fillStyle = `rgba(255,250,200,${0.5 * sh})`; g.fillRect(x - 6, gy - 19, 2, 2);
      // 旗（買い取り所と工房のあいだ・工房と道具屋のあいだ）
      for (const [a, b] of [[14.5, 24.2], [28.8, 33.2]]) {
        const xa = a * T - ox, xb = b * T - ox, ya = gy - 34;
        g.strokeStyle = 'rgba(80,60,40,0.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(xa, ya); g.quadraticCurveTo((xa + xb) / 2, ya + 12, xb, ya); g.stroke();
        const n = Math.max(3, Math.round((xb - xa) / 12));
        for (let i = 1; i < n; i++) { const k = i / n, x = xa + (xb - xa) * k, y = ya + 12 * 2 * k * (1 - k) * 2 * 0.5 + 1, sw = Math.sin(s.f * 0.08 + i) * 1; g.fillStyle = ['#e05050', '#f0c040', '#4a90d0', '#5ab050'][i % 4]; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.lineTo(x + sw, y + 6); g.fill(); }
      }
    }
    // 村の人と、連れ帰った仲間
    drawVillagers(s, ox, gy);
    // 夜は全体を暗く、窓とちょうちんに灯
    if (night > 0 || dusk > 0) {
      g.fillStyle = `rgba(12,20,50,${night * 0.45})`; g.fillRect(0, 0, VW, gy + 2);
      if (dusk > 0) { g.fillStyle = `rgba(240,120,60,${dusk * 0.12})`; g.fillRect(0, 0, VW, gy + 2); }
      const lit = Math.max(night, dusk * 0.6);
      for (const b of BUILD) {
        const x = b.c0 * T - ox, w = (b.c1 - b.c0 + 1) * T;
        const wx = x + w - 14, wy = gy - 26;
        const gl = g.createRadialGradient(wx + 4, wy + 4, 1, wx + 4, wy + 4, 22); gl.addColorStop(0, `rgba(255,200,110,${0.45 * lit})`); gl.addColorStop(1, 'rgba(255,200,110,0)');
        g.fillStyle = gl; g.fillRect(wx - 18, wy - 18, 44, 44);
        g.fillStyle = `rgba(255,220,140,${0.9 * lit})`; g.fillRect(wx, wy, 8, 7); g.fillStyle = `rgba(120,80,40,${lit})`; g.fillRect(wx + 3, wy, 1, 7); g.fillRect(wx, wy + 3, 8, 1);
        // 入口のちょうちん
        const lx = x + w / 2 + 10, ly = gy - 20 + Math.sin(s.f * 0.04 + b.c0) * 0.8;
        const lg = g.createRadialGradient(lx, ly, 1, lx, ly, 16); lg.addColorStop(0, `rgba(255,150,70,${0.5 * lit})`); lg.addColorStop(1, 'rgba(255,150,70,0)');
        g.fillStyle = lg; g.fillRect(lx - 16, ly - 16, 32, 32);
        g.fillStyle = `rgba(230,80,50,${0.4 + 0.6 * lit})`; g.fillRect(lx - 2, ly - 3, 4, 5);
      }
    }
    // 雨の筋と地面のはね
    const rk2 = rainK(s);
    if (rk2 > 0) {
      g.strokeStyle = `rgba(200,215,235,${0.45 * rk2})`; g.lineWidth = 1; g.beginPath();
      const n = Math.round(110 * rk2);
      for (let i = 0; i < n; i++) { const x = (hash(i, 31) * 520 + s.f * 1.2 - ox * 0.9) % 520 - 20, y = ((hash(i, 32) * gy * 1.4 + s.f * 7.5) % (gy + 10)) - 10; g.moveTo(x, y); g.lineTo(x - 2, y + 8); }
      g.stroke();
      g.fillStyle = `rgba(210,225,240,${0.55 * rk2})`;
      for (let i = 0; i < Math.round(26 * rk2); i++) { const k = (s.f * 0.08 + hash(i, 33)) % 1, x = (hash(i, 34) * 520 + Math.floor(s.f * 0.08 + hash(i, 33)) * 137) % 500 - 10; if (k < 0.3) { g.fillRect(Math.round(x - k * 8), Math.round(gy - 3 - k * 6), 1, 1); g.fillRect(Math.round(x + k * 8), Math.round(gy - 3 - k * 6), 1, 1); } }
      // 水たまり
      g.fillStyle = `rgba(150,180,210,${0.35 * rk2})`;
      for (let i = 0; i < 7; i++) { const x = (i * 211 + 40) % (W * T) - ox; g.beginPath(); g.ellipse(x, gy + 1, 10 + (i * 7 % 6), 1.6, 0, 0, 7); g.fill(); }
    }
  }
  function drawTree(x, gy, c, s) {
    x = Math.round(x); const sw = Math.sin(s.f * 0.02 + c) * 1;
    g.fillStyle = '#6a4a2a'; g.fillRect(x - 2, gy - 16, 4, 16);
    g.fillStyle = '#3f7a34'; g.beginPath(); g.arc(x + sw, gy - 22, 10, 0, 7); g.arc(x - 6 + sw, gy - 17, 7, 0, 7); g.arc(x + 6 + sw, gy - 17, 7, 0, 7); g.fill();
    g.fillStyle = '#5a9a44'; g.beginPath(); g.arc(x - 3 + sw, gy - 25, 5, 0, 7); g.fill();
  }
  function drawHouse(x, gy) {
    x = Math.round(x); const y = gy - 22;
    g.fillStyle = '#d8c8a8'; g.fillRect(x, y, 30, 22);
    g.fillStyle = '#a04a3a'; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 15, y - 12); g.lineTo(x + 34, y); g.fill();
    g.fillStyle = '#6a4a2a'; g.fillRect(x + 4, y + 9, 7, 13);
    g.fillStyle = '#8ac0e0'; g.fillRect(x + 17, y + 6, 8, 7); g.fillStyle = '#6a4a2a'; g.fillRect(x + 20, y + 6, 1, 7); g.fillRect(x + 17, y + 9, 8, 1);
    g.fillStyle = '#7a3a2a'; g.fillRect(x + 23, y - 9, 4, 6);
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
  function drawDeco(k, x, y, c, r, f) {
    const h = hash(c + 5, r + 7);
    if (k === 1) { const sw = Math.sin(f * 0.02 + c) * 0.6; g.fillStyle = 'rgba(110,80,50,0.85)'; g.fillRect(x + 4 + Math.round(h * 6), y, 1, 6 + Math.round(h * 5)); g.fillRect(x + 4 + Math.round(h * 6) + Math.round(sw), y + 5, 1, 4); g.fillRect(x + 10 - Math.round(h * 3), y, 1, 4); }
    else if (k === 2) { const n = 1 + Math.floor(h * 3), pulse = 0.6 + 0.4 * Math.sin(f * 0.05 + c); for (let i = 0; i < n; i++) { const mx = x + 3 + i * 4 + Math.round(h * 2), hh = 3 + ((i + c) % 3); g.fillStyle = '#c8e8d0'; g.fillRect(mx + 1, y + 16 - hh, 1, hh); g.fillStyle = `rgba(120,255,200,${pulse})`; g.fillRect(mx, y + 15 - hh, 3, 2); g.fillStyle = `rgba(220,255,240,${pulse})`; g.fillRect(mx + 1, y + 15 - hh, 1, 1); } }
    else if (k === 3) { const pulse = 0.65 + 0.35 * Math.sin(f * 0.04 + r); g.fillStyle = `rgba(180,140,255,${pulse})`; g.beginPath(); g.moveTo(x + 4, y); g.lineTo(x + 6, y + 8); g.lineTo(x + 8, y); g.fill(); g.beginPath(); g.moveTo(x + 8, y); g.lineTo(x + 10, y + 6); g.lineTo(x + 12, y); g.fill(); g.fillStyle = `rgba(240,220,255,${pulse})`; g.fillRect(x + 5, y + 1, 1, 3); }
  }
  function drawVillagers(s, ox, gy) {
    const t = s.f;
    const walkers = [
      { home: 8.5, range: 40, sp: 0.011, hat: '#c84030', ph: 0 },
      { home: 19, range: 70, sp: 0.008, hat: '#3a70b0', ph: 2 },
      { home: 31, range: 45, sp: 0.013, hat: '#5a9a40', ph: 4 },
    ];
    for (const v of walkers) {
      const k = Math.sin(t * v.sp + v.ph), x = Math.round(v.home * T + k * v.range - ox), y = gy - 2;
      if (x < -10 || x > VW + 10) continue;
      const dir = Math.cos(t * v.sp + v.ph) >= 0 ? 1 : -1, step = (t >> 3) & 1;
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x - 3, y, 7, 1);
      g.fillStyle = '#7a5a48'; g.fillRect(x - 3, y - 7, 6, 6);
      g.fillStyle = '#5a4030'; g.fillRect(x - 2 + step, y - 1, 2, 1); g.fillRect(x + 1 - step, y - 1, 2, 1);
      g.fillStyle = '#ffb0a0'; g.fillRect(x + (dir > 0 ? 2 : -3), y - 5, 1, 1);
      g.fillStyle = '#000'; g.fillRect(x + (dir > 0 ? 1 : -2), y - 6, 1, 1);
      g.fillStyle = v.hat; g.fillRect(x - 3, y - 9, 6, 2); g.fillRect(x - 4, y - 8, 8, 1);
    }
    // 連れ帰った仲間: 買い取り所の前で手をふる
    if (s.lost) { let k = 0; for (const m of s.lost) if (m.state === 'home') { const x = Math.round((16 + k * 1.2) * T - ox), y = gy - 3; drawBuddy(x, y, t + k * 13, false); const up = ((t + k * 9) >> 4) & 1; g.fillStyle = '#6a4a3a'; g.fillRect(x + 3, y - 4 - up * 2, 2, 2); k++; } }
  }

  function drawBuilding(b, x, gy, wTiles, s) {
    const w = wTiles * T, h = 34;
    const col = { fuel: ['#d05040', '#f0e0c0'], sell: ['#4070a0', '#f0e8d0'], shop: ['#806040', '#e8d8b8'], items: ['#609050', '#f0e8d0'] }[b.id];
    // 柱と壁
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x + 3, gy - h + 3, w - 4, h - 3);
    g.fillStyle = col[1]; g.fillRect(x + 2, gy - h + 8, w - 4, h - 8);
    // 屋根
    g.fillStyle = col[0];
    g.beginPath(); g.moveTo(x - 2, gy - h + 10); g.lineTo(x + w / 2, gy - h - 4); g.lineTo(x + w + 2, gy - h + 10); g.fill();
    // 入口
    g.fillStyle = '#3a2a20'; g.fillRect(x + w / 2 - 7, gy - 16, 14, 16);
    g.fillStyle = '#6a5040'; g.fillRect(x + w / 2 - 7, gy - 16, 14, 2);
    // 看板の絵
    const ix = x + 8, iy = gy - h + 13;
    g.fillStyle = '#fff8e8'; g.fillRect(ix - 2, iy - 2, 12, 12);
    if (b.id === 'fuel') { g.fillStyle = '#d04030'; g.fillRect(ix + 1, iy, 6, 8); g.fillStyle = '#ffd040'; g.fillRect(ix + 2, iy + 2, 4, 3); }
    else if (b.id === 'sell') { g.fillStyle = '#e0a020'; g.beginPath(); g.arc(ix + 4, iy + 4, 4, 0, 7); g.fill(); g.fillStyle = '#fff0a0'; g.fillRect(ix + 3, iy + 2, 2, 4); }
    else if (b.id === 'shop') { g.fillStyle = '#707080'; g.fillRect(ix, iy + 3, 8, 2); g.fillRect(ix + 5, iy, 3, 8); }
    else { g.fillStyle = '#c04030'; g.fillRect(ix + 1, iy + 2, 6, 6); g.fillStyle = '#f0e0a0'; g.fillRect(ix + 3, iy, 2, 3); }
    // 名前
    g.font = '7px "BIZ UDPGothic", "Meiryo", sans-serif'; g.textAlign = 'center';
    const nm = b.name.replace(/（.*）/, '');
    g.fillStyle = 'rgba(255,250,235,0.85)'; const tw = g.measureText(nm).width; g.fillRect(x + w / 2 - tw / 2 - 2, gy - h - 15, tw + 4, 9);
    g.fillStyle = '#3a2a20'; g.fillText(nm, x + w / 2, gy - h - 8);
  }

  function drawCore(s, ox, oy) {
    const cc = s.coreAt.c, cr = s.coreAt.r;
    const x = (cc - 1) * T - ox, y = (cr - 1) * T - oy;
    if (x < -60 || x > VW + 60 || y < -60 || y > VH + 60) return;
    const won = s.over === 'win';
    if (!won && s.g[cr * W + cc] !== CORE) return;
    const f = won ? Math.floor(performance.now() / 16) : s.f, glow = won ? 1 : 0.5 + 0.5 * Math.sin(f * 0.05);
    g.save();
    if (won) { g.translate(x + 24, y); g.rotate(Math.sin(f * 0.12) * 0.25); g.translate(-x - 24, -y); }
    // 鐘の形
    g.fillStyle = `rgba(255,220,120,${0.15 + glow * 0.15})`; g.beginPath(); g.ellipse(x + 24, y + 18, 34, 26, 0, 0, 7); g.fill();
    g.fillStyle = '#7a5a20'; g.fillRect(x + 20, y - 2, 8, 4);
    g.fillStyle = '#c89838';
    g.beginPath(); g.moveTo(x + 14, y + 4); g.quadraticCurveTo(x + 24, y - 4, x + 34, y + 4); g.lineTo(x + 40, y + 28); g.lineTo(x + 8, y + 28); g.closePath(); g.fill();
    g.fillStyle = '#e8c060'; g.fillRect(x + 16, y + 6, 4, 18);
    g.fillStyle = '#a07828'; g.fillRect(x + 6, y + 27, 36, 4);
    g.fillStyle = '#7a5a20'; g.fillRect(x + 12, y + 16, 24, 2);
    g.restore();
  }

  function drawBuddy(x, y, f, waving) {
    g.fillStyle = '#6a4a3a'; g.fillRect(x - 3, y - 4, 6, 6);
    g.fillStyle = '#ffb0a0'; g.fillRect(x - 1, y - 2, 2, 1);
    g.fillStyle = '#000'; g.fillRect(x - 2, y - 3, 1, 1); g.fillRect(x + 1, y - 3, 1, 1);
    g.fillStyle = '#e8c030'; g.fillRect(x - 3, y - 6, 6, 2); g.fillStyle = '#fff6b0'; g.fillRect(x - 1, y - 7, 2, 1);
    if (waving) {
      const up = (f >> 4) & 1; g.fillStyle = '#6a4a3a'; g.fillRect(x + 3, y - 4 - up * 2, 2, 2);
      g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(x - 3, y - 17, 7, 8); g.fillStyle = '#e04030'; g.fillRect(x, y - 16, 1, 4); g.fillRect(x, y - 11, 1, 1);
      const gl = g.createRadialGradient(x, y - 2, 1, x, y - 2, 18); gl.addColorStop(0, 'rgba(255,230,150,0.3)'); gl.addColorStop(1, 'rgba(255,230,150,0)'); g.fillStyle = gl; g.fillRect(x - 18, y - 20, 36, 36);
    }
  }
  const WDIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function drawMole(s, p, ox, oy) {
    const x = Math.round(p.x - ox), y = Math.round(p.y - oy), f = s.f;
    if (p.zen > 0) { // 全開: まわりが橙に燃えるように光る（終わりぎわは点滅）
      const blink = p.zen < 90 && (f >> 3) & 1, k = blink ? 0.12 : 0.32 + 0.06 * Math.sin(f * 0.4);
      const gl = g.createRadialGradient(x, y, 2, x, y, 22); gl.addColorStop(0, 'rgba(255,170,60,' + k.toFixed(3) + ')'); gl.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = gl; g.fillRect(x - 22, y - 22, 44, 44);
    }
    const face = p.face;
    const d = p.drill;
    let dx = face, dy = 0;
    if (d) { dx = Math.sign(d.c * T + 8 - d.x0) || 0; dy = d.r * T > d.y0 ? 1 : 0; if (dy) dx = 0; }
    const shakeX = d ? ((f >> 1) & 1) : 0;
    const bx = x + shakeX;
    const lv = s.lv || {}, back = -face;
    // 噴射（エンジンが強いほど長く青い）
    if (p.thrust) {
      const fl = 3 + ((f >> 1) & 3) + Math.floor((lv.engine || 0) / 2), hot = (lv.engine || 0) >= 4;
      g.fillStyle = hot ? '#a0e0ff' : '#ffd060'; g.fillRect(bx - 2, y + 6, 4, fl);
      g.fillStyle = hot ? '#4080ff' : '#ff7020'; g.fillRect(bx - 1, y + 6 + fl, 2, 2);
    }
    // 燃料タンク（背中の筒、強化で大きく）
    { const tl = lv.tank || 0, th = 4 + Math.min(4, tl), tx = bx + back * 7 - (back < 0 ? 3 : 0);
      g.fillStyle = '#8a8a98'; g.fillRect(tx, y - th + 3, 3, th); g.fillStyle = tl >= 3 ? '#d04040' : '#c8c8d8'; g.fillRect(tx, y - th + 3, 3, 1); }
    // 荷台の箱（積んだ数だけ、最大4つ）
    { const n = Math.min(4, Math.ceil((p.cargo || []).length / 3)); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#a07040' : '#b88050'; g.fillRect(bx + back * 2 - 2 + (i % 2) * back * 3, y - 8 - Math.floor(i / 2) * 3, 3, 3); } }
    // 本体
    const hl = lv.hull || 0, body = ['#e8a030', '#e8a030', '#e09028', '#d88020', '#c87018', '#b86010'][hl];
    g.fillStyle = p.hurt > 0 && (f & 2) ? '#ffffff' : body;
    g.fillRect(bx - 6, y - 4, 12, 8);
    g.fillStyle = '#c07818'; g.fillRect(bx - 6, y + 2, 12, 2);
    // 装甲の板と鋲
    if (hl >= 2) { g.fillStyle = hl >= 4 ? '#5a6070' : '#8a8a98'; g.fillRect(bx - 6, y - 1, 12, 1); }
    if (hl >= 1) { g.fillStyle = '#fff0c0'; for (let i = 0; i < Math.min(4, hl); i++) g.fillRect(bx - 5 + i * 3, y + 1, 1, 1); }
    // 冷却器のひれ
    if ((lv.rad || 0) >= 1) { g.fillStyle = '#70b0d8'; for (let i = 0; i < Math.min(3, lv.rad); i++) g.fillRect(bx + back * 6 - (back < 0 ? 1 : 0), y - 3 + i * 2, 1, 1); }
    // 窓ともぐら
    g.fillStyle = '#a8d8f0'; g.fillRect(bx - 3 + face, y - 7, 6, 4);
    g.fillStyle = '#6a4a3a'; g.fillRect(bx - 1 + face, y - 6, 3, 3);
    g.fillStyle = '#ffb0a0'; g.fillRect(bx + face + (face > 0 ? 1 : -1), y - 5, 1, 1);
    g.fillStyle = '#e8a030'; g.fillRect(bx - 4 + face, y - 8, 8, 1);
    // キャタピラ
    g.fillStyle = '#3a3440'; g.fillRect(bx - 7, y + 4, 14, 3);
    g.fillStyle = '#6a6470';
    for (let i = 0; i < 4; i++) g.fillRect(bx - 6 + i * 4 + ((f >> 2) & 1) * (Math.abs(p.vx) > 0.2 ? 1 : 0), y + 5, 2, 1);
    // ドリル
    const spin = (f >> 1) & 1, dl = lv.drill || 0;
    g.fillStyle = dl >= 4 ? '#90f0ff' : dl >= 2 ? '#f0c840' : '#b8b8c8';
    if (dy > 0) { g.fillRect(bx - 3, y + 7, 6, 2); g.fillRect(bx - 2, y + 9, 4, 2); g.fillRect(bx - 1, y + 11, 2, 2); g.fillStyle = '#787888'; g.fillRect(bx - 2 + spin, y + 8, 1, 3); }
    else { const sx = dx >= 0 ? 1 : -1; const ex = bx + sx * 6; g.fillRect(ex + (sx > 0 ? 0 : -2), y - 3, 2, 6); g.fillRect(ex + (sx > 0 ? 2 : -4), y - 2, 2, 4); g.fillRect(ex + (sx > 0 ? 4 : -5), y - 1, 1, 2); g.fillStyle = '#787888'; g.fillRect(ex + (sx > 0 ? 1 : -2), y - 2 + spin * 2, 2, 1); }
  }

  return { draw, cam, clear: () => { parts.length = 0; floats.length = 0; dive = null; } };
}
