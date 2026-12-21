// 検証用ボット（マス目で考える）: 縦穴を下り、目標の深さで横穴を掘り、燃料・荷台・装甲を見て空洞をたどって帰る
import { T, W, H, SURF, K, AIR, DIRT, ROCK, ORE, GAS, LAVA, CORE, WALL, TREASURE, UPS, CORE_DRILL } from '../src/data.js';
import { tileAt, maxCargo, maxFuel, maxHull, sellAll, refuel, repair, buyUp, buyItem } from '../src/sim.js';

const PRIO = ['drill', 'tank', 'cargo', 'drill', 'hull', 'tank', 'engine', 'cargo', 'drill', 'rad', 'hull', 'tank', 'cargo', 'drill', 'engine', 'rad', 'hull', 'tank', 'cargo', 'drill', 'engine', 'rad', 'hull', 'tank', 'cargo', 'engine', 'rad', 'hull', 'engine', 'rad'];
const SHAFTS = [38, 1];
const BX = { fuel: 4.5, sell: 12.5, shop: 26, items: 34.5 };

const hazardDmg = (s, v, r) => v === GAS ? 12 + (r - SURF) * 0.12 : v === LAVA ? (30 + (r - SURF) * 0.15) * (1 - UPS.rad.val[s.lv.rad]) : 0;
const digOk = (s, v, r) => (v === DIRT || v === ORE || v === TREASURE || v === GAS || v === LAVA || (v === CORE && s.lv.drill >= CORE_DRILL)) && s.p.hull > hazardDmg(s, v, r) + 8;
const isLoot = v => v === ORE || v === TREASURE || v === CORE;

export function makeBot() {
  let final = false, nav = null, mode = 'surface', sub = 'sell', upIdx = 0, shaftI = 0, tRow = SURF + 10, dir = -1;
  const done = new Set();
  return function bot(s) {
    const p = s.p;
    if (p.drill) return 0;
    const c = Math.floor(p.x / T), r = Math.floor(p.y / T);
    const shaft = SHAFTS[shaftI];

    // ---------- 地上 ----------
    if (mode === 'surface') {
      if (r >= SURF) { mode = 'dive'; nav = null; }
      else {
        const goto = col => {
          const dx = col * T - p.x;
          if (Math.abs(dx) <= 3) return 0;
          let i = dx > 0 ? K.R : K.L;
          if (!p.ground && p.vy > 0.3) i |= K.U;
          return i;
        };
        if (sub === 'sell') { const i = goto(BX.sell); if (i) return i; sellAll(s); sub = 'shop'; return 0; }
        if (sub === 'shop') {
          const i = goto(BX.shop); if (i) return i;
          repair(s);
          for (let n = 0; n < 4; n++) {
            while (upIdx < PRIO.length && s.lv[PRIO[upIdx]] >= 5) upIdx++;
            if (upIdx >= PRIO.length) break;
            const id = PRIO[upIdx], cost = UPS[id].costs[s.lv[id] + 1];
            if (s.money - cost >= 60 + maxFuel(s) * 3) { buyUp(s, id); upIdx++; } else break;
          }
          sub = 'items'; return 0;
        }
        if (sub === 'items') {
          const i = goto(BX.items); if (i) return i;
          if (s.lv.drill >= 2 && s.items.dyn < 2 && s.money > 1500) buyItem(s, 'dyn');
          if (s.lv.drill >= CORE_DRILL && maxFuel(s) >= 50) while (s.items.dyn < 6 && s.money > 600) buyItem(s, 'dyn');
          if (s.lv.drill >= CORE_DRILL && maxFuel(s) >= 50 && !s.items.repair && s.money > 500) buyItem(s, 'repair');
          sub = 'fuel'; return 0;
        }
        if (sub === 'fuel') { const i = goto(BX.fuel); if (i) return i; refuel(s); sub = 'plan'; return 0; }
        if (sub === 'plan') {
          shaftI = (shaftI + 1) % SHAFTS.length;
          dir = SHAFTS[shaftI] > 20 ? -1 : 1;
          // 燃料で届く深さ（往復の上りと掘る分を見込む）
          const maxT = Math.min(H - 6 - SURF, Math.floor(maxFuel(s) * 3.2 + s.lv.drill * 6));
          let row = SURF + maxT;
          while (row > SURF + 3 && done.has(SHAFTS[shaftI] + ':' + row)) row -= 3;
          if (row <= SURF + 3) row = SURF + maxT;
          tRow = row;
          final = s.lv.drill >= CORE_DRILL && maxFuel(s) >= 50;
          if (final) tRow = s.coreAt.r;
          sub = 'go';
        }
        if (sub === 'go') { const i = goto(SHAFTS[shaftI] + 0.5); if (i) return i; mode = 'dive'; return K.D; }
        return 0;
      }
    }

    // ---------- 帰るかどうか ----------
    if (mode === 'dive') {
      const needFuel = (r - SURF) * 0.05 + Math.abs(c - shaft) * 0.012 + 1.2;
      if (p.fuel < needFuel || p.cargo.length >= maxCargo(s) || p.hull < maxHull(s) * 0.3) mode = 'home';
    }
    if (mode === 'home') {
      if (r < SURF) { mode = 'surface'; sub = 'sell'; return 0; }
      const nx = bfsAir(s, c, r, (cc, rr) => rr < SURF);
      if (!nx) { if (s.items.tele) return K.I4; if (s.items.dyn) return K.I3; return K.U; }
      return moveTo(s, c, r, nx[0], nx[1]);
    }

    // ---------- 掘り進む ----------
    // 決めた行き先があれば、そこまで空洞をたどる
    if (nav) {
      if (nav[0] === c && nav[1] === r) nav = null;
      else { const nx = bfsAir(s, c, r, (cc, rr) => cc === nav[0] && rr === nav[1], 4000); if (nx) return moveTo(s, c, r, nx[0], nx[1]); nav = null; }
    }
    if (final && p.hull < 40 && s.items.repair) return K.I1;
    // 眠り鐘
    if (tileAt(s, c, r + 1) === CORE && s.lv.drill >= CORE_DRILL) return moveTo(s, c, r, c, r + 1);
    // となりの鉱石（空中では横だけ、地面では下も）
    for (const dc of [dir, -dir]) { const v = tileAt(s, c + dc, r); if (isLoot(v) && (v !== CORE || s.lv.drill >= CORE_DRILL)) return moveTo(s, c, r, c + dc, r); }
    if (p.ground && isLoot(tileAt(s, c, r + 1)) && (tileAt(s, c, r + 1) !== CORE || s.lv.drill >= CORE_DRILL)) return moveTo(s, c, r, c, r + 1);
    if (r < tRow) {
      const below = tileAt(s, c, r + 1);
      if (below === AIR || digOk(s, below, r + 1)) return moveTo(s, c, r, c, r + 1);
      // 空洞をたどって、下を掘れる場所へ
      const g = bfsGoal(s, c, r, (cc, rr) => rr >= r && digOk(s, tileAt(s, cc, rr + 1), rr + 1), 300);
      if (g) { nav = g; const nx = bfsAir(s, c, r, (cc, rr) => cc === g[0] && rr === g[1], 800); if (nx) return moveTo(s, c, r, nx[0], nx[1]); }
      if (s.items.dyn && p.ground) return K.I3;
      tRow = r; // これ以上下りられないので、ここで横穴
    }
    // 最後: 鐘の間より下に落ちたら、鐘の高さまで空洞をもどる
    if (final && r > s.coreAt.r) {
      const g = bfsGoal(s, c, r, (cc, rr) => rr === s.coreAt.r, 4000);
      if (g) { nav = g; dir = g[0] < s.coreAt.c ? 1 : -1; const nx = bfsAir(s, c, r, (cc, rr) => cc === g[0] && rr === g[1], 4000); if (nx) return moveTo(s, c, r, nx[0], nx[1]); }
    }
    // 最後: 鐘の真上へ寄って掘り下げる
    if (final && r >= s.coreAt.r - 3) {
      if (Math.abs(c - s.coreAt.c) <= 1) { const v = tileAt(s, c, r + 1); if (v === AIR || digOk(s, v, r + 1)) return moveTo(s, c, r, c, r + 1); }
      dir = c < s.coreAt.c ? 1 : -1;
      // 鐘への横道が岩でふさがっていたらダイナマイト（下へ逃げて戻る、の行ったり来たりを防ぐ）
      if (tileAt(s, c + dir, r) === ROCK && s.items.dyn && (p.ground || r === s.coreAt.r)) return K.I3;
    }
    // 横穴
    const side = tileAt(s, c + dir, r);
    if (side === AIR || digOk(s, side, r)) return moveTo(s, c, r, c + dir, r);
    if (side === WALL) { done.add(shaft + ':' + tRow); mode = 'home'; return 0; }
    const below = tileAt(s, c, r + 1);
    if (below === AIR || digOk(s, below, r + 1)) return moveTo(s, c, r, c, r + 1);
    if (s.items.dyn && p.ground) return K.I3;
    done.add(shaft + ':' + tRow); mode = 'home'; return 0;
  };
}

// となりのマスへ行く（空洞なら移動、ふさがっていれば掘る）。軸をまぜない
function moveTo(s, c, r, tc, tr) {
  const p = s.p, cx = c * T + 8, cy = r * T + 8;
  const nudge = () => (Math.abs(p.x - cx) > 1.2 && Math.abs(p.vx) < 0.5) ? (p.x < cx ? K.R : K.L) : 0;
  const hold = () => { // 行の真ん中で浮く
    if (p.ground) return 0;
    if (p.y > cy + 1) return p.vy > -1 ? K.U : 0;
    return p.vy > 0.6 ? K.U : 0;
  };
  const tv = tileAt(s, tc, tr);
  if (tr > r) { // 下
    if (tv === AIR) return nudge() | (p.vy > 4.2 ? K.U : 0);
    if (!p.ground) return nudge();
    const n = nudge(); if (n) return n;
    return K.D;
  }
  if (tr < r) { // 上
    let i = K.U;
    if (p.vy < -2) i = 0;
    return i | nudge();
  }
  // 横
  const d = tc > c ? K.R : K.L;
  if (!p.ground && Math.abs(p.y - cy) > 3) return hold();
  if (tv !== AIR && Math.abs(p.vx) > 0.5) return hold(); // 止まってから掘る
  return d | hold();
}

function bfsAir(s, c0, r0, goal, lim = 6000) {
  const key = (c, r) => r * W + c;
  const prev = new Map(); prev.set(key(c0, r0), -1);
  const q = [[c0, r0]];
  let g = null;
  for (let qi = 0; qi < q.length && qi < lim; qi++) {
    const [c, r] = q[qi];
    if (goal(c, r)) { g = [c, r]; break; }
    for (const [dc, dr] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
      const nc = c + dc, nr = r + dr, k = key(nc, nr);
      if (prev.has(k) || tileAt(s, nc, nr) !== AIR) continue;
      prev.set(k, key(c, r)); q.push([nc, nr]);
    }
  }
  if (!g || (g[0] === c0 && g[1] === r0)) return null;
  let k = key(g[0], g[1]);
  while (prev.get(k) !== key(c0, r0)) k = prev.get(k);
  return [k % W, Math.floor(k / W)];
}

function bfsGoal(s, c0, r0, goal, lim) {
  const seen = new Set([r0 * W + c0]); const q = [[c0, r0]];
  for (let qi = 0; qi < q.length && qi < lim; qi++) {
    const [c, r] = q[qi];
    if (qi && goal(c, r)) return [c, r];
    for (const [dc, dr] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
      const nc = c + dc, nr = r + dr, k = nr * W + nc;
      if (seen.has(k) || tileAt(s, nc, nr) !== AIR) continue;
      seen.add(k); q.push([nc, nr]);
    }
  }
  return null;
}
