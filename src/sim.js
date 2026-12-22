// sim.js — 世界の生成と、掘る・飛ぶ・売るの中身（60Hz 固定・DOM 非依存）
import { LAMP_T, T, W, H, SURF, K, AIR, DIRT, ROCK, ORE, GAS, LAVA, CORE, WALL, TREASURE, ORES, TREASURES, UPS, ITEMS, BUILD, FUEL_PRICE, REPAIR_PRICE, CORE_DRILL, depthM, DAY_F, METEOR_PH, PUP_T, PUP_R, PUP_SP, PUP_DIG, PUP_CD } from './data.js';
export { K };

function rnd(s) { let t = (s.seed += 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function fx(s, t, o = {}) { o.t = t; s.fx.push(o); }
function snd(s, n) { s.fx.push({ t: 'snd', n }); }

// ---------- 世界 ----------
function genWorld(s) {
  const g = new Uint8Array(W * H), sub = new Uint8Array(W * H);
  const set = (c, r, v, k = 0) => { g[r * W + c] = v; sub[r * W + c] = k; };
  for (let r = SURF; r < H; r++) for (let c = 0; c < W; c++) {
    const d = r - SURF;
    if (c === 0 || c === W - 1 || r === H - 1) { set(c, r, WALL); continue; }
    let v = DIRT, k = 0;
    const x = rnd(s);
    const rockP = Math.min(0.2, 0.015 + d * 0.0011), gasP = d >= 40 ? Math.min(0.03, 0.01 + (d - 40) * 0.0002) : 0, lavaP = d >= 110 ? Math.min(0.05, 0.015 + (d - 110) * 0.0005) : 0;
    const oreP = 0.11 + Math.min(0.04, d * 0.0003);
    if (d < 2) v = DIRT;
    else if (x < rockP) v = ROCK;
    else if (x < rockP + gasP) v = GAS;
    else if (x < rockP + gasP + lavaP) v = LAVA;
    else if (x < rockP + gasP + lavaP + oreP) {
      v = ORE;
      const avail = ORES.map((o, i) => [o, i]).filter(([o]) => o.depth <= d);
      // 深い鉱石ほど出やすく、浅い鉱石も少しは残る
      let pickI = avail.length - 1;
      const y = rnd(s);
      if (y < 0.45) pickI = avail.length - 1; else if (y < 0.75) pickI = Math.max(0, avail.length - 2); else if (y < 0.9) pickI = Math.max(0, avail.length - 3); else pickI = Math.floor(rnd(s) * avail.length);
      k = avail[pickI][1];
    } else if (d > 20 && x < rockP + gasP + lavaP + oreP + 0.0025) { v = TREASURE; k = Math.min(2, Math.floor(rnd(s) * (1 + d / 70))); }
    set(c, r, v, k);
  }
  // 岩は固まりに（となりの岩を少し広げる）
  for (let r = SURF + 4; r < H - 8; r++) for (let c = 1; c < W - 1; c++) if (g[r * W + c] === ROCK && rnd(s) < 0.35) { const nc = c + (rnd(s) < 0.5 ? 1 : -1); if (g[r * W + nc] === DIRT) set(nc, r, ROCK); }
  // マグマは横に流れる
  for (let r = SURF + 110; r < H - 8; r++) for (let c = 1; c < W - 2; c++) if (g[r * W + c] === LAVA && rnd(s) < 0.4 && g[r * W + c + 1] === DIRT) set(c + 1, r, LAVA);
  // 地下の洞窟: 壁に深い鉱石、床のまん中に宝
  const caves = [];
  for (let band = 30; band < H - SURF - 30; band += 26) {
    const d = band + Math.floor(rnd(s) * 14), r0 = SURF + d, w = 5 + Math.floor(rnd(s) * 4), h = 3;
    const c0 = 3 + Math.floor(rnd(s) * (W - w - 6));
    const avail = ORES.map((o, i) => i).filter(i => ORES[i].depth <= d), best = avail[avail.length - 1];
    for (let r = r0 - 1; r <= r0 + h; r++) for (let c = c0 - 1; c <= c0 + w; c++) {
      if (c <= 0 || c >= W - 1) continue;
      const inside = r >= r0 && r < r0 + h && c >= c0 && c < c0 + w;
      if (inside) set(c, r, AIR);
      else if (r === r0 + h) set(c, r, rnd(s) < 0.5 ? ROCK : ORE, best);
      else if (rnd(s) < 0.55) set(c, r, ORE, rnd(s) < 0.6 ? best : avail[Math.max(0, avail.length - 2)]);
    }
    // 床の宝（床の上のマス）
    const tc = c0 + Math.floor(w / 2);
    set(tc, r0 + h - 1, TREASURE, Math.min(2, Math.floor(d / 90)));
    caves.push({ c0, r0, w, h, found: false });
  }
  s.caves = caves;
  s.mobs = spawnMobs(s);
  s.worms = spawnWorms(s);
  // 迷子の仲間: 3つの深さの小部屋（横3・縦2）。床は岩
  const NAMES = ['ポチ', 'モグ吉', 'ツチ子'];
  s.lost = [0.2, 0.45, 0.72].map((k, i) => {
    const r = SURF + Math.floor((H - SURF - 12) * k) + Math.floor(rnd(s) * 6), c = 4 + Math.floor(rnd(s) * (W - 10));
    for (let rr = r - 1; rr <= r; rr++) for (let cc = c - 1; cc <= c + 1; cc++) set(cc, rr, AIR);
    for (let cc = c - 1; cc <= c + 1; cc++) set(cc, r + 1, ROCK);
    return { c, r, name: NAMES[i], state: 'wait' };
  });
  s.depot = depotAt(s.seed); carveDepot(s.depot, set);
  s.spring = springAt(s.seed); carveSpring(s.spring, set);
  // 底: 眠り鐘のまわり
  const cr = H - 5, cc = Math.floor(W / 2);
  // 眠り鐘の間: 岩の床の上の小部屋
  for (let r = cr - 3; r <= cr; r++) for (let c = cc - 4; c <= cc + 4; c++) set(c, r, AIR);
  for (let c = cc - 5; c <= cc + 5; c++) set(c, cr + 1, ROCK);
  for (let r = cr - 1; r <= cr; r++) for (let c = cc - 1; c <= cc + 1; c++) set(c, r, CORE);
  s.coreAt = { c: cc, r: cr };
  // 晶洞: 深さ25m より下の岩のうち GEODE_P が中に結晶を抱えている（sub=1。ハッシュで決める。rnd は使わない）
  for (let r = SURF + 25; r < cr - 4; r++) for (let c = 1; c < W - 1; c++) if (g[r * W + c] === ROCK && geodeHash(s.seed, c, r) < GEODE_P) sub[r * W + c] = 1;
  // 油だまり: 深さ12m より下の土の OIL_P が油を含む（sub=OIL_K）。となりの土にも広がって2〜3マスの溜まりに。ハッシュで決める
  for (let r = SURF + 12; r < cr - 4; r++) for (let c = 1; c < W - 1; c++) if (g[r * W + c] === DIRT && sub[r * W + c] === 0 && geodeHash(s.seed + 7, c, r) < OIL_P) {
    sub[r * W + c] = OIL_K;
    for (const [dc, dr] of [[1, 0], [0, 1], [-1, 0]]) if (g[(r + dr) * W + c + dc] === DIRT && geodeHash(s.seed + 11, c + dc, r + dr) < 0.55) sub[(r + dr) * W + c + dc] = OIL_K;
  }
  s.g = g; s.sub = sub;
}
export const GEODE_P = 0.06;
export const OIL_P = 0.006, OIL_K = 7, OIL_FUEL = 0.6; // 油だまり: 掘ると燃料 +OIL_FUEL L（満タンまで）
function geodeHash(seed, c, r) { return (Math.imul((c * 2654435761) ^ (r * 40503) ^ (seed * 97), 2246822519) >>> 0) / 4294967296; }
// 晶洞の宝石の値: 深さ m で 150 + m×4（40m で 310、150m で 750）
export const geodeValue = depth => Math.round(150 + depth * 4);
// 地下の休み処: 深さの58%あたりの横7・縦3の小部屋（場所は種から決める。rnd は使わない）
export const DEPOT_MUL = 2, DEPOT_SELL = 0.7;
export function depotAt(seed) { const h = Math.imul((seed >>> 0) ^ 0x9e3779b9, 2654435761) >>> 0; return { c0: 3 + h % (W - 13), r: SURF + Math.floor((H - SURF - 12) * 0.58) + (h >>> 8) % 5 }; }
export function carveDepot(d, set) {
  for (let r = d.r - 2; r <= d.r; r++) for (let c = d.c0; c <= d.c0 + 6; c++) set(c, r, AIR);
  for (let c = d.c0 - 1; c <= d.c0 + 7; c++) set(c, d.r + 1, ROCK);
}
// 地下の温泉: 深さの32%あたりの横5・縦3の小部屋。下の段にお湯がたまっていて、つかると装甲が直る
export function springAt(seed) { const h = Math.imul((seed >>> 0) ^ 0x5bd1e995, 2246822519) >>> 0; return { c0: 3 + h % (W - 11), r: SURF + Math.floor((H - SURF - 12) * 0.32) + (h >>> 9) % 4 }; }
export function carveSpring(d, set) {
  for (let r = d.r - 2; r <= d.r; r++) for (let c = d.c0; c <= d.c0 + 4; c++) set(c, r, AIR);
  for (let c = d.c0 - 1; c <= d.c0 + 5; c++) set(c, d.r + 1, ROCK);
  for (let r = d.r - 1; r <= d.r; r++) { set(d.c0 - 1, r, ROCK); set(d.c0 + 5, r, ROCK); }
}
export const SPRING_HEAL = 0.045;
export const tileAt = (s, c, r) => (c < 0 || c >= W || r >= H) ? WALL : r < 0 ? AIR : s.g[r * W + c];
const solid = v => v !== AIR;
const drillable = v => v === DIRT || v === ORE || v === GAS || v === LAVA || v === TREASURE || v === CORE;

export function newGame(seed = 1) {
  const s = { book: {}, seed: seed >>> 0 || 1, f: 0, fx: [], over: null, msg: null, money: 0, earned: 0, rescues: 0, maxDepth: 0, lv: { drill: 0, hull: 0, tank: 0, cargo: 0, engine: 0, rad: 0 }, items: { repair: 0, fuel: 0, dyn: 0, tele: 0, map: 0, lamp: 0, pup: 0 }, prevIn: 0, sold: 0, mile: 0 };
  genWorld(s);
  s.p = { x: 20 * T + 8, y: (SURF - 1) * T + 10, w: 12, h: 12, vx: 0, vy: 0, ground: false, face: 1, drill: null, hull: UPS.hull.val[0], fuel: UPS.tank.val[0], cargo: [], hurt: 0, thrust: false, combo: 0, comboT: 0 };
  return s;
}
export const VEIN_P = 0.05;
export const BOOK_SIZE = ORES.length + TREASURES.length, BOOK_BONUS = 3000;
export const maxHull = s => UPS.hull.val[s.lv.hull];
export const maxFuel = s => UPS.tank.val[s.lv.tank];
export const maxCargo = s => UPS.cargo.val[s.lv.cargo];
export const crewMul = s => 1 + 0.05 * (s.crewHome || 0);
// 今日の高値: 日のめぐりごとに、行ったことのある深さで採れる鉱石から1種が 1.5倍で売れる（日の番号と種のハッシュで決める。rnd は使わない）
export const HOT_MUL = 1.5;
export const dayNo = s => Math.floor((s.f + DAY_F * 0.15) / DAY_F);
export function updateHot(s) {
  const d = dayNo(s);
  if (s.hot && s.hot.day === d) return false;
  const reach = ORES.map((o, i) => i).filter(i => ORES[i].depth <= Math.max(15, s.maxDepth));
  const h = Math.imul(((d + 1) * 0x85ebca6b) ^ ((s.seed >>> 0) * 31), 2654435761) >>> 0;
  s.hot = { day: d, i: reach[h % reach.length] };
  return true;
}
export const ORE_GAP = 150, ORE_STEP = 0.04, ORE_MAX = 6;
export const itemValue = (s, o) => o.kind === 'ore' && s.hot && o.i === s.hot.i ? Math.round(o.value * HOT_MUL) : o.value;
export const cargoValue = s => Math.round(s.p.cargo.reduce((a, o) => a + itemValue(s, o), 0) * crewMul(s));
export function playerRow(s) { return Math.floor(s.p.y / T); }
export function hardness(row) { const d = Math.max(0, row - SURF); return 16 + d * 0.22; }

// ---------- 毎フレーム ----------
export function step(s, inp) {
  s.fx = [];
  const P = inp & ~s.prevIn; s.prevIn = inp;
  if (s.over) return;
  // 温泉: お湯の段（いちばん下の行）にいると装甲が少しずつ直る
  if (s.spring) {
    const d = s.spring, pc = Math.floor(s.p.x / T), pr = Math.floor((s.p.y + 4) / T);
    s.p.soak = pc >= d.c0 && pc <= d.c0 + 4 && pr === d.r;
    if (s.p.soak) {
      if (!s.springSeen) { s.springSeen = true; msg(s, '温泉だ！ つかっていると装甲が少しずつ直る'); snd(s, 'rare'); }
      if (s.p.hull < maxHull(s)) { s.p.hull = Math.min(maxHull(s), s.p.hull + SPRING_HEAL); if (s.f % 40 === 0) fx(s, 'soak', { x: s.p.x, y: s.p.y }); }
    }
  }
  // 迷子の仲間: 近づくと乗せる、地上に出ると家へ
  if (s.lost && s.f % 6 === 0) {
    for (const m of s.lost) {
      if (m.state === 'wait' && Math.abs(s.p.x - (m.c * T + 8)) < 22 && Math.abs(s.p.y - (m.r * T + 8)) < 22) { m.state = 'ride'; fx(s, 'crewFound', { name: m.name, x: m.c * T + 8, y: m.r * T }); snd(s, 'rare'); }
    }
    if (Math.floor(s.p.y / T) < SURF) for (const m of s.lost) if (m.state === 'ride') {
      m.state = 'home'; s.crewHome = (s.crewHome || 0) + 1; const pay = 300 + depthM(m.r) * 3; s.money += pay; s.earned += pay;
      fx(s, 'crewHome', { name: m.name, pay, n: s.crewHome }); snd(s, 'mile');
    }
  }
  // 洞窟を見つけた
  if (s.caves && s.f % 10 === 0) { const pc = Math.floor(s.p.x / T), pr = Math.floor(s.p.y / T); for (const cv of s.caves) if (!cv.found && pc >= cv.c0 - 1 && pc <= cv.c0 + cv.w && pr >= cv.r0 - 1 && pr <= cv.r0 + cv.h) { cv.found = true; s.money += 50 + (cv.r0 - SURF) * 2; s.earned += 50 + (cv.r0 - SURF) * 2; fx(s, 'cave', { x: (cv.c0 + cv.w / 2) * T, y: (cv.r0 + 1) * T, bonus: 50 + (cv.r0 - SURF) * 2 }); snd(s, 'rare'); } }
  s.f++;
  const p = s.p;
  if (p.hurt > 0) p.hurt--;
  if (!p.drill && p.comboT > 0 && --p.comboT <= 0) p.combo = 0;
  if (p.zen > 0 && --p.zen === 0) fx(s, 'zenEnd', {});
  const eng = UPS.engine.val[s.lv.engine];
  // 道具
  if (P & K.I1) useItem(s, 'repair');
  if (P & K.I2) useItem(s, 'fuel');
  if (P & K.I3) useItem(s, 'dyn');
  if (P & K.I4) useItem(s, 'tele');
  if (P & K.I5) useItem(s, 'map');
  if (P & K.I6) useItem(s, 'lamp');
  if (s.lampT > 0 && --s.lampT === 0) msg(s, '鉱石ランプが消えた');
  if (P & K.I7) useItem(s, 'pup');
  if (s.pupT > 0) pupStep(s);
  if (updateHot(s) && s.hot.day > 0) { msg(s, `夜が明けた。今日の高値は「${ORES[s.hot.i].name}」（売値 ${HOT_MUL}倍）`); fx(s, 'hot', { i: s.hot.i }); }
  if (s.mark && s.g[s.mark.r * W + s.mark.c] !== TREASURE) s.mark = null;
  if (s.quakeT > 0) s.quakeT--;
  else if (s.f % QUAKE_F === QUAKE_F / 2 && playerRow(s) > SURF + 8 && !s.over) startQuake(s);
  // 流れ星: 夜ごとにひとつ、浅い所に「流れ星のかけら」が落ちる（場所は夜の番号のハッシュ。rnd は使わない）
  if ((s.f + DAY_F * 0.15) % DAY_F === Math.floor(DAY_F * METEOR_PH)) {
    const n = Math.floor((s.f + DAY_F * 0.15) / DAY_F), h = Math.imul(n * 0x9e3779b1 ^ ((s.depot ? s.depot.c0 : 7) * 7919 + (s.coreAt ? s.coreAt.r : 0)), 2654435761) >>> 0;
    const c = 2 + h % (W - 4), r = SURF + 4 + (h >>> 10) % 22, v = s.g[r * W + c];
    const pr = playerRow(s), pc = Math.floor(s.p.x / T);
    if (v !== CORE && v !== WALL && v !== TREASURE && !(Math.abs(pc - c) <= 1 && Math.abs(pr - r) <= 1)) {
      s.g[r * W + c] = TREASURE; s.sub[r * W + c] = 3; s.meteors = (s.meteors || 0) + 1;
      if (!s.mark) s.mark = { c, r };
      fx(s, 'meteor', { c, r }); snd(s, 'rare'); msg(s, `流れ星が落ちた！ 深さ ${depthM(r)}m あたりに光るかけら`);
    }
  }
  updateFuses(s);
  updateMobs(s);
  updateWorms(s);
  updateFalls(s);
  if (p.drill) { updateDrill(s); return; }
  // 動く
  const mx = ((inp & K.R) ? 1 : 0) - ((inp & K.L) ? 1 : 0);
  if (mx) p.face = mx;
  const acc = p.ground ? 0.32 : 0.2, maxV = 2.1 * eng;
  p.vx += mx * acc;
  if (!mx) p.vx *= p.ground ? 0.7 : 0.95;
  p.vx = Math.max(-maxV, Math.min(maxV, p.vx));
  p.thrust = !!(inp & K.U) && p.fuel > 0;
  if (p.thrust) { p.vy -= 0.42 * eng; p.fuel -= 0.0035; }
  p.vy += 0.24;
  p.vy = Math.max(-2.6 * eng, Math.min(6, p.vy));
  p.fuel -= 0.0008; // 何もしなくても少しずつ減る
  // 横
  p.x += p.vx;
  if (collide(s, p, 'x')) p.vx = 0;
  // 縦
  const vyBefore = p.vy;
  p.y += p.vy;
  const wasGround = p.ground;
  p.ground = false;
  if (collide(s, p, 'y')) {
    if (vyBefore > 0) {
      p.ground = true;
      if (vyBefore > 5) { const dmg = Math.round((vyBefore - 5) * 10); hurt(s, dmg, '落ちた衝撃'); }
      else if (!wasGround && vyBefore > 1.5) { snd(s, 'land'); fx(s, 'land', { x: p.x, y: p.y + p.h / 2 }); }
    }
    p.vy = 0;
  }
  if (p.y < 6) { p.y = 6; p.vy = 0; }
  // 掘りはじめ
  if (p.ground) {
    const c = Math.floor(p.x / T), r = Math.floor((p.y + p.h / 2 + 1) / T);
    if ((inp & K.D) && !mx) {
      const v = tileAt(s, c, r), dx = c * T + 8 - p.x;
      if (drillable(v)) {
        if (Math.abs(dx) < 2.5) startDrill(s, c, r);
        else { p.x += Math.sign(dx) * Math.min(Math.abs(dx), 1.5); p.vx = 0; } // マスの真ん中へ寄せてから掘る
      } else if (v === ROCK && (P & K.D)) { msg(s, '岩はかたくて掘れない（ダイナマイトなら壊せる）'); snd(s, 'clank'); }
    } else if (mx) sideDrill(s, mx);
  } else if (mx && p.thrust && Math.abs(p.vy) < 0.9) sideDrill(s, mx, true); // 浮きながら横も掘れる（しばらく押しつけたとき）
  if (!mx || p.ground) p.push = null;
  p.fuel = Math.max(0, p.fuel);
  if (p.fuel <= 0 && !p.ground) { /* 落ちるだけ */ }
  if (p.fuel <= 0 && playerRow(s) >= SURF) rescue(s, '燃料が切れた');
  trackDive(s);
  s.maxDepth = Math.max(s.maxDepth, depthM(playerRow(s)));
  // 深さの節目（50m ごと）で村からごほうび
  const m = Math.floor(s.maxDepth / 50);
  if (m > s.mile) { s.mile = m; const bonus = m * 60; s.money += bonus; fx(s, 'mile', { m: m * 50, bonus }); snd(s, 'mile'); }
}

function collide(s, p, axis) {
  const x0 = Math.floor((p.x - p.w / 2) / T), x1 = Math.floor((p.x + p.w / 2 - 0.01) / T);
  const y0 = Math.floor((p.y - p.h / 2) / T), y1 = Math.floor((p.y + p.h / 2 - 0.01) / T);
  let hit = false;
  for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) {
    if (!solid(tileAt(s, c, r))) continue;
    hit = true;
    if (axis === 'x') {
      if (p.vx > 0) p.x = c * T - p.w / 2; else if (p.vx < 0) p.x = (c + 1) * T + p.w / 2;
      else { const cx = c * T + 8; p.x += p.x < cx ? -0.5 : 0.5; }
    } else {
      if (p.vy > 0) p.y = r * T - p.h / 2; else if (p.vy < 0) p.y = (r + 1) * T + p.h / 2;
    }
    return hit;
  }
  return hit;
}

function sideDrill(s, mx, hover = false) {
  const p = s.p, c = Math.floor(p.x / T);
  const cr = Math.floor(p.y / T), nc = Math.floor((p.x + mx * (p.w / 2 + 2)) / T);
  // 横のマスに体がきちんと収まる高さのときだけ
  if (Math.abs(p.y - (cr * T + 8)) > 5) { p.push = null; return; }
  const v = tileAt(s, nc, cr);
  if (nc === c || !drillable(v) || Math.abs(p.vx) >= 0.6) { p.push = null; return; }
  if (hover) {
    const key = nc + ',' + cr;
    if (!p.push || p.push.key !== key) p.push = { key, n: 0 };
    if (++p.push.n < 12) return;
    p.push = null;
  }
  startDrill(s, nc, cr);
}
function startDrill(s, c, r) {
  const v = tileAt(s, c, r), p = s.p;
  if (v === CORE && s.lv.drill < CORE_DRILL) { msg(s, `眠り鐘はかたい。ドリルを Lv${CORE_DRILL + 1} 以上にしよう`); snd(s, 'clank'); return; }
  const dur = Math.max(p.zen > 0 && v !== CORE ? 3 : 5, Math.round(hardness(r) * (v === CORE ? 4 : 1) / UPS.drill.val[s.lv.drill] / (1 + 0.08 * p.combo) * (p.zen > 0 && v !== CORE ? ZEN_K : 1)));
  p.drill = { c, r, t: 0, dur, x0: p.x, y0: p.y, x1: c * T + 8, y1: r * T + T - p.h / 2 - 0.01 };
  p.vx = p.vy = 0;
  snd(s, 'drill');
}
function updateDrill(s) {
  const p = s.p, d = p.drill;
  d.t++;
  if (!(p.zen > 0)) p.fuel = Math.max(0, p.fuel - 0.004);
  const k = Math.min(1, d.t / d.dur);
  p.x = d.x0 + (d.x1 - d.x0) * k; p.y = d.y0 + (d.y1 - d.y0) * k;
  if (d.t % 6 === 0) fx(s, 'dust', { c: d.c, r: d.r, x: p.x, y: p.y });
  if (d.t % 18 === 0) snd(s, 'drill');
  if (d.t >= d.dur) {
    p.drill = null;
    p.x = d.x1; p.y = d.r * T + 8 + (T / 2 - p.h / 2) - 0.01 - (T / 2 - p.h / 2);
    p.y = d.r * T + T - p.h / 2 - 0.01;
    p.ground = true;
    p.combo = Math.min(6, p.combo + 1); p.comboT = 26;
    const v0 = tileAt(s, d.c, d.r), horiz = d.c !== Math.floor(d.x0 / T);
    breakTile(s, d.c, d.r);
    zenAfter(s, d.c, d.r, v0, horiz);
  }
}
// ドリル全開: 土か鉱石を ZEN_MAX マス掘るとたまり、ZEN_T のあいだ 掘る時間 ×ZEN_K・掘っても燃料が減らない・掘った向きと直角のとなり2マス（土と鉱石だけ）もいっしょに掘る
export const ZEN_MAX = 45, ZEN_T = 60 * 6, ZEN_K = 0.35;
function zenAfter(s, c, r, v0, horiz) {
  const p = s.p;
  if (p.zen > 0) {
    for (const [dc, dr] of horiz ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]]) {
      const nc = c + dc, nr = r + dr, v = tileAt(s, nc, nr);
      if (nr < SURF || nc <= 0 || nc >= W - 1 || (v !== DIRT && v !== ORE)) continue;
      s.zenDug = (s.zenDug || 0) + 1; breakTile(s, nc, nr);
    }
    return;
  }
  if (v0 !== DIRT && v0 !== ORE) return;
  p.heat = (p.heat || 0) + 1;
  if (p.heat >= ZEN_MAX) { p.heat = 0; p.zen = ZEN_T; s.zens = (s.zens || 0) + 1; fx(s, 'zen', { x: p.x, y: p.y }); snd(s, 'zen'); }
}
// 落石: 下を掘られた岩は、ときどき（ハッシュで約半分）ぐらぐらしてから落ちる。落ちた岩は地面で砕ける（穴をふさがない）
export const FALL_SHAKE = 50, FALL_P = 0.5;
function loosen(s, c, r, force = false) {
  if (r <= SURF + 2 || tileAt(s, c, r) !== ROCK || tileAt(s, c, r + 1) !== AIR || s.sub[r * W + c] === 1) return false; // 晶洞は落ちない
  if (s.depot && r === s.depot.r + 1 && c >= s.depot.c0 - 1 && c <= s.depot.c0 + 7) return false; // 休み処の床は落ちない
  if ((s.falls || []).some(q => q.c === c && q.r === r)) return false;
  const h = Math.imul((c * 73856093) ^ (r * 19349663) ^ (s.seed | 0), 2654435761) >>> 0;
  if (!force && h / 4294967296 >= FALL_P) return false;
  (s.falls || (s.falls = [])).push({ c, r, t: 0, y: r * T, vy: 0, fall: false });
  snd(s, 'creak'); fx(s, 'loose', { c, r });
  return true;
}
// 地震: QUAKE_F ごとに（地下にいれば）QUAKE_T フレーム揺れる。近くの岩が最大3つぐらつき、むき出しの土が最大3つ深い鉱石に変わる
export const QUAKE_F = 60 * 150, QUAKE_T = 150;
function startQuake(s) {
  const pc = Math.floor(s.p.x / T), pr = playerRow(s);
  s.quakeT = QUAKE_T; s.quakes = (s.quakes || 0) + 1;
  snd(s, 'rumble'); fx(s, 'quake', {}); msg(s, '地震だ！ 岩が落ちてくるかも。揺れで鉱石が顔を出した');
  const cells = [];
  for (let r = Math.max(SURF + 3, pr - 8); r <= Math.min(H - 3, pr + 5); r++) for (let c = Math.max(1, pc - 11); c <= Math.min(W - 2, pc + 11); c++) cells.push([c, r]);
  const key = ([c, r]) => Math.imul((c * 2246822519) ^ (r * 3266489917) ^ (s.quakes * 668265263) ^ (s.seed | 0), 374761393) >>> 0;
  cells.sort((a, b) => key(a) - key(b));
  let rocks = 0; const ores = [];
  for (const [c, r] of cells) {
    if (rocks < 3 && loosen(s, c, r, true)) rocks++;
    if (ores.length < 3 && s.g[r * W + c] === DIRT && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => tileAt(s, c + dc, r + dr) === AIR)) {
      const d = r - SURF, avail = ORES.map((o, i) => [o, i]).filter(([o]) => o.depth <= d);
      if (avail.length) { s.g[r * W + c] = ORE; s.sub[r * W + c] = avail[avail.length - 1][1]; ores.push([c, r]); }
    }
    if (rocks >= 3 && ores.length >= 3) break;
  }
  if (ores.length) fx(s, 'quakeOre', { tiles: ores, col: ORES[s.sub[ores[0][1] * W + ores[0][0]]].color });
}
function updateFalls(s) {
  if (!s.falls || !s.falls.length) return;
  const p = s.p;
  for (let i = s.falls.length - 1; i >= 0; i--) {
    const q = s.falls[i];
    if (!q.fall) {
      if (++q.t < FALL_SHAKE) { if (q.t % 10 === 0) fx(s, 'grit', { x: q.c * T + 8, y: q.r * T + T }); continue; }
      if (s.g[q.r * W + q.c] !== ROCK) { s.falls.splice(i, 1); continue; } // ダイナマイトで消えた
      s.g[q.r * W + q.c] = AIR; q.fall = true; snd(s, 'rumble');
      loosen(s, q.c, q.r - 1); // 上の岩もつられて
      continue;
    }
    q.vy = Math.min(6, q.vy + 0.28); q.y += q.vy;
    const x = q.c * T;
    // もぐら号に当たる
    if (!s.over && Math.abs(p.x - (x + 8)) < (p.w / 2 + 6) && Math.abs(p.y - (q.y + 8)) < (p.h / 2 + 6)) {
      hurt(s, Math.round(6 + Math.max(0, playerRow(s) - SURF) * 0.08), '落石');
      s.rockHits = (s.rockHits || 0) + 1;
      fx(s, 'rockBreak', { x: x + 8, y: q.y + 8, hit: true }); snd(s, 'boom');
      s.falls.splice(i, 1); continue;
    }
    // 下の地面で砕ける
    const below = tileAt(s, q.c, Math.floor((q.y + T) / T));
    if (below !== AIR || q.y > H * T) {
      q.y = Math.floor((q.y + T) / T) * T - T;
      fx(s, 'rockBreak', { x: x + 8, y: q.y + 8 }); snd(s, 'thud');
      s.falls.splice(i, 1);
    }
  }
}

// ガスの誘爆: 爆ぜたガスはまわり1マスの土と鉱石をくずし、GAS_REACH マス以内のガスに GAS_FUSE フレームおくれで燃え移る
export const GAS_REACH = 2, GAS_FUSE = 11, GAS_CHAIN_DMG = 5;
function blastable(s, c, r) { // 村の地面・端・底と、地下の休み処の床はこわさない
  if (r <= SURF || c <= 0 || c >= W - 1 || r >= H - 1) return false;
  const d = s.depot;
  return !(d && r >= d.r && r <= d.r + 1 && c >= d.c0 && c <= d.c0 + 6);
}
function gasBlast(s, c, r, n) {
  const p = s.p;
  for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) {
    if (!blastable(s, x, y)) continue;
    const v = tileAt(s, x, y);
    if (v === DIRT || ((v === ORE || v === TREASURE) && p.cargo.length < maxCargo(s))) breakTile(s, x, y); // 荷台がいっぱいなら鉱石は残る
  }
  if (!s.fuses) s.fuses = [];
  for (let y = r - GAS_REACH; y <= r + GAS_REACH; y++) for (let x = c - GAS_REACH; x <= c + GAS_REACH; x++)
    if (tileAt(s, x, y) === GAS && !s.fuses.some(q => q.c === x && q.r === y)) { s.fuses.push({ c: x, r: y, t: GAS_FUSE, n: n + 1 }); fx(s, 'gasLit', { c: x, r: y }); }
}
function updateFuses(s) {
  if (!s.fuses || !s.fuses.length) return;
  const now = [];
  s.fuses = s.fuses.filter(q => { if (--q.t > 0) return true; now.push(q); return false; });
  for (const q of now) {
    if (tileAt(s, q.c, q.r) !== GAS) continue; // もう掘られた
    s.g[q.r * W + q.c] = AIR; loosen(s, q.c, q.r - 1);
    const x = q.c * T + 8, y = q.r * T + 8;
    s.bestGas = Math.max(s.bestGas || 0, q.n);
    fx(s, 'break', { c: q.c, r: q.r, v: GAS, k: 0 }); fx(s, 'boom', { x, y }); fx(s, 'gasChain', { x, y, n: q.n }); snd(s, 'boom');
    if (Math.hypot(s.p.x - x, s.p.y - y) < T * 1.6) hurt(s, GAS_CHAIN_DMG, 'ガスの誘爆');
    gasBlast(s, q.c, q.r, q.n);
  }
}
function breakTile(s, c, r) {
  const i = r * W + c, v = s.g[i], k = s.sub[i];
  if (s.dive) s.dive.dug++;
  s.g[i] = AIR;
  loosen(s, c, r - 1);
  fx(s, 'break', { c, r, v, k });
  const p = s.p;
  if (v === DIRT && k === OIL_K) { const add = Math.min(OIL_FUEL, maxFuel(s) - p.fuel); s.sub[i] = 0; if (add > 0.01) p.fuel += add; s.oilGot = (s.oilGot || 0) + 1; fx(s, 'oil', { x: c * T + 8, y: r * T + 8, add: Math.round(Math.max(0, add) * 10) / 10 }); snd(s, 'fuelup'); }
  if (v === ORE || v === TREASURE) {
    const item = v === ORE ? { kind: 'ore', i: k, name: ORES[k].name, value: ORES[k].value } : { kind: 'treasure', name: TREASURES[k].name, value: TREASURES[k].value };
    const key = (v === ORE ? 'o' : 't') + k;
    if (p.cargo.length < maxCargo(s) && !s.book[key]) {
      s.book[key] = 1; item.value *= 2; item.first = true;
      const n = Object.keys(s.book).length;
      fx(s, 'first', { x: c * T + 8, y: r * T, name: item.name, n, all: BOOK_SIZE });
      if (n === BOOK_SIZE) { s.money += BOOK_BONUS; s.earned += BOOK_BONUS; fx(s, 'bookDone', { bonus: BOOK_BONUS }); snd(s, 'mile'); }
    }
    if (v === ORE && p.cargo.length < maxCargo(s)) { // 連掘: ORE_GAP フレームのうちに続けて鉱石を掘ると、1つごとに +ORE_STEP（最大 ORE_MAX 段）
      s.oreChain = s.f - (s.oreChainF ?? -1e9) <= ORE_GAP ? (s.oreChain || 0) + 1 : 1; s.oreChainF = s.f; s.bestOreChain = Math.max(s.bestOreChain || 0, s.oreChain);
      const k2 = Math.min(s.oreChain - 1, ORE_MAX);
      if (k2 > 0) { item.value = Math.round(item.value * (1 + ORE_STEP * k2)); if (s.oreChain >= 3) fx(s, 'oreChain', { x: c * T + 8, y: r * T - 10, n: s.oreChain, pct: Math.round(ORE_STEP * k2 * 100) }); }
    }
    if (p.cargo.length < maxCargo(s)) { p.cargo.push(item); snd(s, v === ORE ? 'ore' : 'treasure'); fx(s, 'got', { x: c * T + 8, y: r * T, name: item.name, value: item.value, treasure: v === TREASURE }); if (v === TREASURE || k >= 4) { snd(s, 'rare'); fx(s, 'rare', { x: c * T + 8, y: r * T + 8, col: v === ORE ? ORES[k].color : '#ffe080' }); } }
    else { msg(s, `荷台がいっぱいで ${item.name} を積めなかった`); snd(s, 'no'); }
    if (v === ORE && rnd(s) < VEIN_P) { // 鉱脈
      const tiles = [];
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        if (Math.abs(dr) + Math.abs(dc) > 2 || (!dr && !dc)) continue;
        const cc = c + dc, rr = r + dr; if (cc < 0 || cc >= W || rr <= SURF || rr >= H) continue;
        const j = rr * W + cc; if (s.g[j] === DIRT && rnd(s) < 0.65) { s.g[j] = ORE; s.sub[j] = k; tiles.push([cc, rr]); }
      }
      if (tiles.length >= 2) { fx(s, 'vein', { x: c * T + 8, y: r * T + 8, tiles, col: ORES[k].color, name: ORES[k].name, n: tiles.length }); snd(s, 'rare'); }
    }
  } else if (v === GAS) {
    hurt(s, 12 + Math.round((r - SURF) * 0.12), 'ガスの爆発'); fx(s, 'boom', { x: c * T + 8, y: r * T + 8 }); snd(s, 'boom'); gasBlast(s, c, r, 1);
  } else if (v === LAVA) {
    const dmg = Math.round((30 + (r - SURF) * 0.15) * (1 - UPS.rad.val[s.lv.rad]));
    hurt(s, dmg, 'マグマの熱'); fx(s, 'lava', { x: c * T + 8, y: r * T + 8 }); snd(s, 'sizzle');
  } else if (v === CORE) {
    // まわりの鐘のマスもまとめて掘り出す
    for (let y = s.coreAt.r - 1; y <= s.coreAt.r; y++) for (let x = s.coreAt.c - 1; x <= s.coreAt.c + 1; x++) s.g[y * W + x] = AIR;
    s.over = 'win'; snd(s, 'win'); fx(s, 'win', {});
  }
}

// 大ミミズ: 深さの WORM_AT のあたりに1匹ずつ。土だけを食べて進み（食べた所は穴になる）、岩や鉱石では曲がる。頭にぶつかると少し痛い。
// ドリルの先で頭をつつくと驚いて引き返す。場所と曲がり方は seed と時刻のハッシュ（rnd は使わない）。セーブはせず読み込むたびに出直す
export const WORM_AT = [0.22, 0.45, 0.7], WORM_SP = 0.55, WORM_SEG = 9, WORM_NEAR = 380;
const wh = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const WDIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export function spawnWorms(s) {
  const out = [], top = SURF + 10, bot = H - 30;
  WORM_AT.forEach((k, i) => {
    const r = Math.round(top + (bot - top) * k), c = 3 + Math.floor(wh(s.seed, i, 7) * (W - 6));
    const x = c * T + 8, y = r * T + 8;
    out.push({ id: i, c, r, x, y, dir: Math.floor(wh(s.seed, i, 11) * 4), segs: Array.from({ length: WORM_SEG }, () => ({ x, y })), t: 0, cd: 0, depth: r - SURF });
  });
  return out;
}
const wormOk = (s, c, r) => c >= 1 && c < W - 1 && r >= SURF + 6 && r < H - 6 && (s.g[r * W + c] === DIRT || s.g[r * W + c] === AIR);
function updateWorms(s) {
  const p = s.p;
  for (const w of s.worms || []) {
    if (Math.hypot(p.x - w.x, p.y - w.y) > WORM_NEAR) continue;
    w.t++; if (w.cd > 0) w.cd--;
    const tx = w.c * T + 8, ty = w.r * T + 8, dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
    if (d > WORM_SP) { w.x += dx / d * WORM_SP; w.y += dy / d * WORM_SP; }
    else {
      w.x = tx; w.y = ty;
      // 次のマス: まっすぐを好み、ときどき曲がる。土か空きだけ。来た向きには戻らない（行き止まりなら戻る）
      const back = w.dir ^ 1, h = wh(s.seed + w.id, w.t, s.f);
      let order = h < 0.7 ? [w.dir] : [];
      const turns = [0, 1, 2, 3].filter(k => k !== back && k !== w.dir); if (wh(w.t, w.id, 3) < 0.5) turns.reverse();
      order = order.concat(turns, [w.dir, back]);
      for (const k of order) { const nc = w.c + WDIR[k][0], nr = w.r + WDIR[k][1]; if (wormOk(s, nc, nr)) { w.dir = k; w.c = nc; w.r = nr; break; } }
      const i = w.r * W + w.c;
      if (s.g[i] === DIRT) { s.g[i] = AIR; s.wormEat = (s.wormEat || 0) + 1; fx(s, 'wormEat', { x: w.c * T + 8, y: w.r * T + 8 }); }
    }
    // 体はひとつ前の節を追う
    let prev = w; for (const g of w.segs) { const ex = prev.x - g.x, ey = prev.y - g.y, dd = Math.hypot(ex, ey); if (dd > 5) { g.x += ex / dd * (dd - 5); g.y += ey / dd * (dd - 5); } prev = g; }
    // ドリルの先で頭をつつくと引き返す / 頭にぶつかると痛い
    let ax = p.x + p.face * 9, ay = p.y;
    if (p.drill) { const dd = p.drill; const ddx = Math.sign(dd.c * T + 8 - dd.x0) || 0, ddy = dd.r * T > dd.y0 ? 1 : 0; if (ddy) { ax = p.x; ay = p.y + 10; } else if (ddx) ax = p.x + ddx * 9; }
    if (w.cd === 0 && Math.hypot(ax - w.x, ay - w.y) < 10 && p.drill) { w.cd = 120; w.dir ^= 1; const nc = w.c + WDIR[w.dir][0], nr = w.r + WDIR[w.dir][1]; if (wormOk(s, nc, nr)) { w.c = nc; w.r = nr; } s.wormPoke = (s.wormPoke || 0) + 1; fx(s, 'wormPoke', { x: w.x, y: w.y }); snd(s, 'creak'); }
    else if (w.cd === 0 && Math.hypot(p.x - w.x, p.y - w.y) < 11 && p.hurt === 0) { hurt(s, 5 + Math.round(w.depth / 50), '大ミミズ'); w.cd = 120; }
  }
}

// 洞窟コウモリ: 洞窟ごとに 1〜2 匹（深い洞窟ほど多い）。セーブはせず、読み込むたびに洞窟から出直す
export function spawnMobs(s) {
  const out = [];
  (s.caves || []).forEach((cv, i) => {
    const n = cv.r0 - SURF > 90 ? 2 : 1;
    for (let k = 0; k < n; k++) { const x = (cv.c0 + 1 + k * (cv.w - 3)) * T + 8, y = cv.r0 * T + 6; out.push({ x, y, hx: x, hy: y, vx: 0, vy: 0, t: i * 37 + k * 11, cd: 0, dead: false, depth: cv.r0 - SURF }); }
  });
  return out;
}
function updateMobs(s) {
  const p = s.p;
  for (const m of s.mobs || []) {
    if (m.dead) continue;
    const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
    if (d > 320) continue;
    m.t++; if (m.cd > 0) m.cd--;
    if (d < 96 && m.cd === 0) { m.vx += dx / d * 0.06; m.vy += dy / d * 0.06; }
    else { m.vx += (m.hx + Math.sin(m.t * 0.03) * 18 - m.x) * 0.004; m.vy += (m.hy + Math.sin(m.t * 0.07) * 6 - m.y) * 0.004; }
    const sp = Math.hypot(m.vx, m.vy), max = 1.25 + Math.min(0.6, m.depth / 300);
    if (sp > max) { m.vx *= max / sp; m.vy *= max / sp; }
    m.vx *= 0.985; m.vy *= 0.985;
    // 土の中には入れない
    const nx = m.x + m.vx, ny = m.y + m.vy;
    if (s.g[Math.floor(m.y / T) * W + Math.floor(nx / T)] !== AIR) m.vx *= -0.6; else m.x = nx;
    if (s.g[Math.floor(ny / T) * W + Math.floor(m.x / T)] !== AIR) m.vy *= -0.6; else m.y = ny;
    // ドリルの先で払う / 体当たりされる
    let tx = p.x + p.face * 9, ty = p.y;
    if (p.drill) { const dd = p.drill; const ddx = Math.sign(dd.c * T + 8 - dd.x0) || 0, ddy = dd.r * T > dd.y0 ? 1 : 0; if (ddy) { tx = p.x; ty = p.y + 10; } else if (ddx) tx = p.x + ddx * 9; }
    if (Math.hypot(tx - m.x, ty - m.y) < 9) {
      m.dead = true; const pay = 25 + Math.round(m.depth * 0.6); s.money += pay; s.earned += pay; s.batKills = (s.batKills || 0) + 1;
      fx(s, 'batDie', { x: m.x, y: m.y, pay }); snd(s, 'clank');
    } else if (d < 9 && m.cd === 0 && p.hurt === 0) {
      hurt(s, 4 + Math.round(m.depth / 60), '洞窟コウモリ'); m.cd = 90; m.vx = -dx / d * 2; m.vy = -dy / d * 2;
    }
  }
}
function hurt(s, dmg, why) {
  const p = s.p;
  if (dmg <= 0) return;
  p.hull -= dmg; p.hurt = 20;
  fx(s, 'hurt', { dmg, why, x: p.x, y: p.y }); snd(s, 'hurt');
  if (p.hull <= 0) rescue(s, `${why}で装甲がこわれた`);
}
function msg(s, text) { fx(s, 'msg', { text }); }

// 燃料切れ・故障: 地上へ運ばれるが、積み荷はなくなり、運び賃を取られる
function rescue(s, why) {
  s.dive = null;
  const p = s.p;
  const fee = Math.min(s.money, 100 + depthM(playerRow(s)) * 3);
  s.money -= fee; s.rescues++;
  const lost = p.cargo.length;
  p.cargo = []; p.hull = Math.max(1, Math.round(maxHull(s) * 0.3)); p.fuel = maxFuel(s) * 0.6;
  p.x = 20 * T + 8; p.y = (SURF - 1) * T + 10; p.vx = p.vy = 0; p.drill = null;
  fx(s, 'rescue', { why, fee, lost }); snd(s, 'rescue');
}

// 子分もぐら: PUP_T のあいだ主人公について回り、PUP_R マス以内の空きに面した鉱石へ飛んでいって掘り、荷台に入れる
function pupTarget(s) {
  const p = s.p, pc = Math.floor(p.x / T), pr = Math.floor(p.y / T); let best = null, bd = 1e9;
  for (let r = Math.max(SURF + 1, pr - PUP_R); r <= Math.min(H - 2, pr + PUP_R); r++) for (let c = Math.max(1, pc - PUP_R); c <= Math.min(W - 2, pc + PUP_R); c++) {
    if (s.g[r * W + c] !== ORE) continue;
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => s.g[(r + dy) * W + c + dx] === AIR)) continue;
    const d = Math.abs(c - pc) + Math.abs(r - pr); if (d < bd) { bd = d; best = { c, r }; }
  }
  return best;
}
function pupStep(s) {
  const p = s.p, q = s.pup; if (!q) { s.pupT = 0; return; }
  q.t++;
  if (--s.pupT === 0) { s.pup = null; msg(s, '子分もぐらが帰っていった'); fx(s, 'pupOut', { x: q.x, y: q.y }); return; }
  const go = (tx, ty, sp) => { const dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy); if (d <= sp) { q.x = tx; q.y = ty; return true; } q.x += dx / d * sp; q.y += dy / d * sp; return false; };
  if (q.st === 'follow') {
    const tx = p.x - (p.face || 1) * 14, ty = p.y - 12; q.x += (tx - q.x) * 0.12; q.y += (ty - q.y) * 0.12;
    if (q.cd > 0) q.cd--;
    else if (p.cargo.length < maxCargo(s)) { const tg = pupTarget(s); if (tg) { q.st = 'go'; q.c = tg.c; q.r = tg.r; } else q.cd = 15; }
  } else if (q.st === 'go') {
    if (s.g[q.r * W + q.c] !== ORE) { q.st = 'back'; return; }
    if (go(q.c * T + 8, q.r * T + 8, PUP_SP)) { q.st = 'dig'; q.dt = PUP_DIG; }
  } else if (q.st === 'dig') {
    if (s.g[q.r * W + q.c] !== ORE) { q.st = 'back'; return; }
    if (q.dt % 6 === 0) { fx(s, 'pupDig', { x: q.x, y: q.y }); if (q.dt === PUP_DIG) snd(s, 'thud'); }
    if (--q.dt <= 0) { const k = s.sub[q.r * W + q.c]; if (p.cargo.length < maxCargo(s)) { breakTile(s, q.c, q.r); q.carry = k; s.pupOre = (s.pupOre || 0) + 1; } q.st = 'back'; }
  } else if (q.st === 'back') {
    if (go(p.x - (p.face || 1) * 10, p.y - 10, PUP_SP * 1.3)) { if (q.carry != null) fx(s, 'pupGive', { x: p.x, y: p.y - 8, k: q.carry }); q.carry = null; q.st = 'follow'; q.cd = PUP_CD; }
  }
}

// ---------- 道具・店 ----------
export function useItem(s, id) {
  const p = s.p;
  if (!s.items[id]) { msg(s, `${ITEMS[id].name}を持っていない`); snd(s, 'no'); return false; }
  if (p.drill && id !== 'tele' && id !== 'map' && id !== 'lamp' && id !== 'pup') return false;
  if (id === 'pup') { if (s.pupT > 0) { msg(s, '子分もぐらはもう来ている'); snd(s, 'no'); return false; } s.items.pup--; s.pupT = PUP_T; s.pup = { x: p.x - 14, y: p.y - 12, st: 'follow', cd: 20, t: 0 }; s.pups = (s.pups || 0) + 1; msg(s, '子分もぐらが来た！（40秒）'); snd(s, 'pup'); fx(s, 'pupIn', { x: p.x, y: p.y }); return true; }
  if (id === 'lamp') { s.items.lamp--; s.lampT = LAMP_T; msg(s, '鉱石ランプをともした（30秒）'); snd(s, 'rare'); fx(s, 'lamp', { x: p.x, y: p.y }); return true; }
  if (id === 'map') {
    const pc = Math.floor(p.x / T), pr = Math.max(SURF, Math.floor(p.y / T));
    let best = null, bd = 1e9;
    for (let r = SURF; r < H; r++) for (let c = 0; c < W; c++) if (s.g[r * W + c] === TREASURE) { const d = Math.abs(c - pc) + Math.abs(r - pr) * 0.8 + (r < pr ? 30 : 0); if (d < bd) { bd = d; best = { c, r }; } }
    if (!best) { msg(s, 'もう宝は残っていないようだ'); snd(s, 'no'); return false; }
    s.items.map--; s.mark = best; msg(s, `地図に印: 深さ ${depthM(best.r)}m あたり`); snd(s, 'rare'); fx(s, 'mark', { x: best.c * T + 8, y: best.r * T + 8 });
    return true;
  }
  s.items[id]--;
  if (id === 'repair') { p.hull = Math.min(maxHull(s), p.hull + 40); snd(s, 'repair'); }
  else if (id === 'fuel') { p.fuel = Math.min(maxFuel(s), p.fuel + 8); snd(s, 'fuelup'); }
  else if (id === 'dyn') {
    const c0 = Math.floor(p.x / T), r0 = Math.floor(p.y / T);
    for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
      if (r < SURF || c <= 0 || c >= W - 1 || r >= H - 1) continue;
      const v = tileAt(s, c, r);
      if (v === CORE || v === AIR || v === WALL) continue;
      if (v === ORE || v === TREASURE) { breakTile(s, c, r); continue; }
      if (v === GAS) { (s.fuses || (s.fuses = [])).push({ c, r, t: GAS_FUSE, n: 1 }); fx(s, 'gasLit', { c, r }); continue; } // 火がついて、少しおくれて爆ぜる
      if (v === ROCK && s.sub[r * W + c] === 1) { // 晶洞: 割ると宝石
        s.sub[r * W + c] = 0; const item = { kind: 'gem', name: '晶洞の宝石', value: geodeValue(r - SURF) };
        if (p.cargo.length < maxCargo(s)) { p.cargo.push(item); s.geodes = (s.geodes || 0) + 1; snd(s, 'treasure'); fx(s, 'got', { x: c * T + 8, y: r * T, name: item.name, value: item.value, treasure: true }); fx(s, 'geode', { c, r }); }
        else { msg(s, '荷台がいっぱいで 晶洞の宝石 を積めなかった'); snd(s, 'no'); }
      }
      s.g[r * W + c] = AIR; fx(s, 'break', { c, r, v, k: 0 });
    }
    hurt(s, 5, 'ダイナマイト'); fx(s, 'boom', { x: p.x, y: p.y, big: true }); snd(s, 'boom');
  } else if (id === 'tele') { p.drill = null; p.x = 20 * T + 8; p.y = (SURF - 1) * T + 10; p.vx = p.vy = 0; snd(s, 'tele'); fx(s, 'tele', {}); }
  return true;
}
export function buildingHere(s) {
  const p = s.p;
  const dp = depotHere(s); if (dp) return dp;
  if (playerRow(s) !== SURF - 1 || !p.ground) return null;
  const c = Math.floor(p.x / T);
  return BUILD.find(b => c >= b.c0 && c <= b.c1) || null;
}
function depotHere(s) {
  const d = s.depot, p = s.p; if (!d || !p.ground || playerRow(s) !== d.r) return null;
  const c = Math.floor(p.x / T);
  return c >= d.c0 && c <= d.c0 + 6 ? { id: 'depot', name: '地下の休み処' } : null;
}
export function depotSell(s) {
  const v = Math.round(cargoValue(s) * DEPOT_SELL);
  if (!v) return 0;
  s.money += v; s.earned += v; s.sold += s.p.cargo.length; fx(s, 'sold', { v, n: s.p.cargo.length, depot: true }); s.p.cargo = [];
  s.depotUsed = (s.depotUsed || 0) + 1; snd(s, 'sell');
  return v;
}
export function refuel(s, mul = 1) {
  const need = maxFuel(s) - s.p.fuel;
  if (need < 0.05) return 0;
  const FUEL_PRICE = BASE_FUEL * mul;
  const can = Math.min(need, s.money / FUEL_PRICE);
  if (mul === 1 && can < 3 && s.p.fuel < maxFuel(s) * 0.5) { s.p.fuel = maxFuel(s) * 0.5; fx(s, 'msg', { text: '村の人が燃料を少し分けてくれた' }); snd(s, 'fuelup'); return 0; }
  if (can <= 0) { snd(s, 'no'); return 0; }
  const cost = Math.ceil(can * FUEL_PRICE);
  s.money -= cost; s.p.fuel += can; snd(s, 'fuelup');
  return cost;
}
// 頼みごと: いちばん深く行った深さで手に入る鉱石から
const ASKERS = ['鍛冶屋のおやじ', 'お寺の和尚', '細工師のおばあ', '村長', '旅の商人', '神社の巫女'];
export function newQuest(s) {
  const d = Math.max(0, s.maxDepth) + 10;
  const avail = ORES.map((o, i) => i).filter(i => ORES[i].depth <= d);
  const i = avail[Math.max(0, avail.length - 1 - Math.floor(rnd(s) * Math.min(2, avail.length)))];
  const n = 3 + Math.floor(rnd(s) * 4);
  s.quest = { i, n, reward: Math.round(ORES[i].value * n * 1.8 + 60), who: ASKERS[Math.floor(rnd(s) * ASKERS.length)] };
  return s.quest;
}
export function questHave(s) { return s.quest ? s.p.cargo.filter(o => o.kind === 'ore' && o.i === s.quest.i).length : 0; }
export function deliverQuest(s) {
  const q = s.quest; if (!q || questHave(s) < q.n) { snd(s, 'no'); return 0; }
  let left = q.n; s.p.cargo = s.p.cargo.filter(o => { if (left > 0 && o.kind === 'ore' && o.i === q.i) { left--; return false; } return true; });
  s.money += q.reward; s.earned += q.reward; s.quests = (s.quests || 0) + 1;
  fx(s, 'quest', { reward: q.reward, who: q.who }); snd(s, 'mile');
  newQuest(s);
  return q.reward;
}
export function sellAll(s) {
  const v = cargoValue(s);
  if (!v) return 0;
  s.money += v; s.earned += v; s.sold += s.p.cargo.length; fx(s, 'sold', { v, n: s.p.cargo.length }); s.p.cargo = [];
  snd(s, 'sell');
  return v;
}
export function repair(s, mul = 1) {
  const REPAIR_PRICE = BASE_REPAIR * mul;
  const need = maxHull(s) - s.p.hull;
  if (need <= 0) return 0;
  const can = Math.min(need, Math.floor(s.money / REPAIR_PRICE));
  if (can <= 0) { snd(s, 'no'); return 0; }
  s.money -= can * REPAIR_PRICE; s.p.hull += can; snd(s, 'repair');
  return can * REPAIR_PRICE;
}
const BASE_FUEL = FUEL_PRICE, BASE_REPAIR = REPAIR_PRICE;
export function buyUp(s, id) {
  const lv = s.lv[id], c = UPS[id].costs[lv + 1];
  if (c === undefined || s.money < c) { snd(s, 'no'); return false; }
  s.money -= c; s.lv[id]++;
  if (id === 'hull') s.p.hull = maxHull(s);
  if (id === 'tank') s.p.fuel = maxFuel(s);
  snd(s, 'upgrade');
  return true;
}
export function buyItem(s, id) {
  const c = ITEMS[id].price;
  if (s.money < c) { snd(s, 'no'); return false; }
  s.money -= c; s.items[id]++; snd(s, 'buy');
  return true;
}
// ひと潜りの記録: 地上から2マスより下に潜って、地上へ戻ったら（DIVE_MIN m 以上潜っていれば）記録を出す。助けられたときは出さない
export const DIVE_MIN = 10;
function trackDive(s) {
  const row = playerRow(s), m = depthM(row);
  if (!s.dive && row > SURF + 1) s.dive = { f0: s.f, deep: m, dug: 0, best0: s.maxDepth };
  if (!s.dive) return;
  s.dive.deep = Math.max(s.dive.deep, m);
  if (row < SURF) {
    const d = s.dive; s.dive = null; s.dives = (s.dives || 0) + 1;
    if (d.deep >= DIVE_MIN) fx(s, 'dive', { deep: d.deep, dug: d.dug, n: s.p.cargo.length, v: cargoValue(s), sec: Math.round((s.f - d.f0) / 60), best: d.deep > d.best0 && d.best0 >= DIVE_MIN });
  }
}
export function summary(s) { return { time: s.f / 60, earned: s.earned, rescues: s.rescues, maxDepth: s.maxDepth, lv: { ...s.lv } }; }
