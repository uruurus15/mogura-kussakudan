// main.js — 画面・操作・ループ・店・保存
import { villageLv, VILLAGE_MSG, TREASURES, T, W, H, SURF, VW, VH, K, UPS, UP_KEYS, ITEMS, ITEM_KEYS, BUILD, FUEL_PRICE, REPAIR_PRICE, CORE_DRILL, ORES, depthM, AIR, ROCK } from './data.js';
import { ACH, loadAch, saveAch, checkAch } from './ach.js';
import { ZEN_MAX, spawnMobs, spawnWorms, newQuest, questHave, deliverQuest, itemValue, updateHot, HOT_MUL, depotSell, depotAt, carveDepot, springAt, carveSpring, DEPOT_MUL, DEPOT_SELL, BOOK_SIZE, BOOK_BONUS, newGame, step, maxHull, maxFuel, maxCargo, cargoValue, buildingHere, refuel, sellAll, repair, buyUp, buyItem, playerRow, summary } from './sim.js';
import { icon, oreIcon, treasureIcon } from './icons.js';
import { metalTex } from './plate.js';
import { createRenderer } from './render.js';
import { readInput, onKey, clearInput } from './input.js';
import * as audio from './audio.js';
import { VERSION } from './version.js';

const $ = id => document.getElementById(id);
const wrap = $('wrap'), canvas = $('game');
const R = createRenderer(canvas);
const SAVE_KEY = 'mogura.save';

let s = null, mode = 'title', acc = 0, lastT = 0, shownAt = 0, shopOpen = null, lowWarned = false, lastSave = 0;

// ---------- 画面の大きさ ----------
function fit() {
  const sc = Math.min(window.innerWidth / VW, window.innerHeight / VH);
  const k = sc >= 2 ? Math.floor(sc * 4) / 4 : sc;
  wrap.style.width = Math.floor(VW * k) + 'px'; wrap.style.height = Math.floor(VH * k) + 'px';
  wrap.style.setProperty('--k', k);
}
window.addEventListener('resize', fit); fit();

// ---------- 保存 ----------
function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 4096) s += String.fromCharCode.apply(null, u8.subarray(i, i + 4096)); return btoa(s); }
function unb64(str) { const b = atob(str), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function writeSave() {
  if (!s || s.over) return;
  try {
    const o = { v: 1, seed: s.seed, f: s.f, money: s.money, earned: s.earned, rescues: s.rescues, maxDepth: s.maxDepth, sold: s.sold, lv: s.lv, items: s.items, coreAt: s.coreAt, depot: s.depot, spring: s.spring, springSeen: !!s.springSeen, book: s.book, caves: s.caves, quest: s.quest, quests: s.quests || 0, mark: s.mark || null, lost: s.lost, crewHome: s.crewHome || 0, g: b64(s.g), sub: b64(s.sub), p: { x: s.p.x, y: s.p.y, face: s.p.face, hull: s.p.hull, fuel: s.p.fuel, cargo: s.p.cargo } };
    localStorage.setItem(SAVE_KEY, JSON.stringify(o));
  } catch (e) { /* 無視 */ }
}
function readSave() { try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return o && o.v === 1 ? o : null; } catch (e) { return null; } }
function loadGame(o) {
  const g = newGame(1);
  Object.assign(g, { seed: o.seed, f: o.f, money: o.money, earned: o.earned, rescues: o.rescues, maxDepth: o.maxDepth, sold: o.sold || 0, lv: o.lv, items: Object.assign({ repair: 0, fuel: 0, dyn: 0, tele: 0, map: 0, lamp: 0, pup: 0 }, o.items), coreAt: o.coreAt, book: o.book || {}, caves: o.caves || [], quest: o.quest || null, quests: o.quests || 0, mark: o.mark || null, crewHome: o.crewHome || 0 });
  g.items = Object.assign({ repair: 0, fuel: 0, dyn: 0, tele: 0, map: 0 }, g.items);
  const fresh = g.lost; g.g = unb64(o.g); g.sub = unb64(o.sub);
  if (o.lost) g.lost = o.lost;
  else { // 迷子の仲間より前のセーブ: 新しい盤と同じ場所に小部屋を掘っておく
    g.lost = fresh;
    for (const m of fresh) {
      for (let rr = m.r - 1; rr <= m.r; rr++) for (let cc = m.c - 1; cc <= m.c + 1; cc++) { g.g[rr * W + cc] = AIR; g.sub[rr * W + cc] = 0; }
      for (let cc = m.c - 1; cc <= m.c + 1; cc++) { g.g[(m.r + 1) * W + cc] = ROCK; g.sub[(m.r + 1) * W + cc] = 0; }
    }
  }
  if (o.depot) g.depot = o.depot;
  else { // 休み処より前のセーブ: そのセーブの種から場所を決めて掘っておく
    g.depot = depotAt(o.seed);
    carveDepot(g.depot, (c, r, v) => { if (c >= 0 && c < W && r >= 0 && r < H) { g.g[r * W + c] = v; g.sub[r * W + c] = 0; } });
  }
  if (o.spring) { g.spring = o.spring; g.springSeen = !!o.springSeen; }
  else { // 温泉より前のセーブ: そのセーブの種から場所を決めて掘っておく
    g.spring = springAt(o.seed);
    carveSpring(g.spring, (c, r, v) => { if (c >= 0 && c < W && r >= 0 && r < H) { g.g[r * W + c] = v; g.sub[r * W + c] = 0; } });
  }
  Object.assign(g.p, o.p, { vx: 0, vy: 0, drill: null, hurt: 0, combo: 0, comboT: 0, zen: 0 });
  g.mile = Math.floor((o.maxDepth || 0) / 50);
  g.mobs = spawnMobs(g);
  g.worms = spawnWorms(g);
  return g;
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 無視 */ } }

// ---------- 画面の切り替え ----------
const screens = ['title', 'howto', 'pause', 'result', 'shop', 'ach'];
// 実績
const achHave = loadAch();
let achQ = [], achBusy = false;
function achieve(evs) {
  const got = checkAch(achHave, s, evs);
  if (!got.length) return;
  saveAch(achHave);
  achQ.push(...got); if (!achBusy) popAch();
}
function popAch() {
  const a = achQ.shift(); if (!a) { achBusy = false; return; }
  achBusy = true;
  const el = $('achpop'); el.innerHTML = `<small>実績</small><b>${a.name}</b><i>${a.desc}</i>`;
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  audio.play('mile');
  setTimeout(popAch, 2600);
}
function buildAch() {
  const box = $('ach-list'); box.innerHTML = '';
  for (const a of ACH) {
    const d = document.createElement('div'); d.className = 'achrow' + (achHave[a.id] ? ' got' : '');
    d.innerHTML = `<b>${achHave[a.id] ? '★' : '☆'} ${a.name}</b><span>${a.desc}</span>`;
    box.appendChild(d);
  }
  $('ach-count').textContent = `${ACH.filter(a => achHave[a.id]).length} / ${ACH.length}`;
}
function show(name) {
  if (name !== mode) shownAt = performance.now();
  mode = name;
  for (const n of screens) $('scr-' + n).classList.toggle('on', n === name);
  $('ui').classList.toggle('on', name === 'play' || name === 'pause' || name === 'shop');
  const first = document.querySelector('#scr-' + name + ' button:not([disabled])');
  if (first) first.focus({ preventScroll: true });
  clearInput();
}
function guard() { return performance.now() - shownAt < 420; }
function click(id, fn) { $(id).addEventListener('click', () => { if (guard()) return; audio.unlock(); audio.play('click'); fn(); }); }

click('b-new', () => { if (readSave() && !confirm('いまの記録を消して、はじめから掘りますか？')) return; startNew(); });
click('b-cont', () => { const o = readSave(); if (o) { s = loadGame(o); R.clear(); show('play'); R.draw(s, { snap: true }); } });
click('b-howto', () => show('howto'));
click('b-ach', () => { buildAch(); show('ach'); });
click('b-ach-back', () => show('title'));
click('b-how-back', () => show('title'));
click('b-resume', () => show('play'));
click('b-quit', () => { writeSave(); titleScreen(); });
click('b-pause', () => { if (mode === 'play') show('pause'); });
click('b-res-title', () => { s = null; titleScreen(); });
click('b-shop-close', () => closeShop());
for (const id of ['b-sound', 'b-sound2']) click(id, () => { audio.setOn(!audio.isOn()); soundLabel(); });
function soundLabel() { for (const id of ['b-sound', 'b-sound2']) $(id).textContent = '音：' + (audio.isOn() ? 'あり' : 'なし'); }
soundLabel();
$('ver').textContent = 'v' + VERSION;

function titleScreen() {
  const o = readSave();
  $('b-cont').disabled = !o;
  $('title-info').textContent = o ? `つづき: 所持金 $${o.money}・いちばん深く ${o.maxDepth}m` : '';
  show('title');
}
function startNew() {
  clearSave();
  s = newGame((Date.now() & 0xffffff) | 1);
  R.clear(); show('play'); R.draw(s, { snap: true });
  toast('ドリルで地面を掘って鉱石を集めよう。売ったお金でもぐら号を強くしよう', 5000);
}

// ---------- 店 ----------
function openShop(b) {
  shopOpen = b.id;
  $('shop-title').textContent = b.name;
  renderShop();
  show('shop');
  audio.play('click');
}
function closeShop() { shopOpen = null; writeSave(); show('play'); }
function btn(label, fn, disabled = false, cls = '') {
  const e = document.createElement('button'); e.innerHTML = label; e.disabled = disabled; if (cls) e.className = cls;
  e.addEventListener('click', () => { if (guard()) return; audio.unlock(); fn(); flushSounds(); renderShop(); });
  return e;
}
function row(html, button, ic = '') { const d = document.createElement('div'); d.className = 'srow'; if (ic) d.innerHTML = ic; const t = document.createElement('div'); t.className = 'stx'; t.innerHTML = html; d.appendChild(t); if (button) d.appendChild(button); return d; }
const goodsIcon = name => { const i = ORES.findIndex(o => o.name === name), t = TREASURES.findIndex(o => o.name === name); return i >= 0 ? oreIcon(i) : t >= 0 ? treasureIcon(t) : ''; };
function bookHtml() {
  const cell = (key, name, col) => s.book[key] ? `<span class="bk on" style="--c:${col}">${goodsIcon(name)}${name}</span>` : '<span class="bk">？？？</span>';
  const n = Object.keys(s.book).length;
  return `<b>図鑑</b> ${n} / ${BOOK_SIZE}　<span class="dim">はじめて掘ったものは売値2倍。全部そろうと $${BOOK_BONUS}</span><br>` +
    ORES.map((o, i) => cell('o' + i, o.name, o.color)).join('') + TREASURES.map((t, i) => cell('t' + i, t.name, '#ffe080')).join('');
}
function renderShop() {
  const box = $('shop-body'); box.innerHTML = '';
  const focusIdx = [...document.querySelectorAll('#shop-body button')].indexOf(document.activeElement);
  const p = s.p;
  if (shopOpen === 'fuel') {
    const need = maxFuel(s) - p.fuel, full = Math.ceil(need * FUEL_PRICE);
    box.appendChild(row(`燃料 <b>${p.fuel.toFixed(1)}</b> / ${maxFuel(s)}L　<span class="dim">1L $${FUEL_PRICE}</span>`, null, icon('tank')));
    box.appendChild(row('満タンにする', btn(need < 0.05 ? '満タンです' : `$${full}`, () => refuel(s), need < 0.05 || (s.money < 1 && p.fuel >= maxFuel(s) * 0.5)), icon('fuel')));
    if (s.money < full && need >= 0.05) box.appendChild(row('<span class="dim">お金が足りない分は入れられるだけ入れます。すっからかんのときは、村の人が半分まで分けてくれます</span>', null));
  } else if (shopOpen === 'sell') {
    if (!s.quest) newQuest(s);
    { const q = s.quest, have = questHave(s), o = ORES[q.i];
      box.appendChild(row(`<b>村の頼みごと</b>　<span class="dim">${q.who}より</span><br><span style="color:${o.color}">${o.name}</span> を ${q.n}個ほしい（荷台に ${have}個）<br><span class="dim">ふつうに売ると $${o.value * q.n}</span>`,
        btn(have >= q.n ? `わたす $${q.reward}` : `$${q.reward}`, () => { const v = deliverQuest(s); if (v) toast(`${q.who}に${o.name}をわたした。お礼 $${v}`, 2200); }, have < q.n, 'go'), oreIcon(q.i))); }
    const groups = {};
    updateHot(s);
    if (s.hot) box.appendChild(row(`<span class="hot">今日の高値</span> ${ORES[s.hot.i].name}　<span class="dim">ふだんの ${HOT_MUL}倍（$${ORES[s.hot.i].value} → $${Math.round(ORES[s.hot.i].value * HOT_MUL)}）。夜が明けると変わる</span>`, null, oreIcon(s.hot.i)));
    for (const o of p.cargo) { groups[o.name] = groups[o.name] || { n: 0, v: 0, hot: false }; groups[o.name].n++; groups[o.name].v += itemValue(s, o); if (itemValue(s, o) !== o.value) groups[o.name].hot = true; }
    const names = Object.keys(groups);
    if (!names.length) box.appendChild(row('<span class="dim">荷台は空っぽです。地面を掘って鉱石を集めてこよう</span>', null));
    for (const n of names) box.appendChild(row(`${n} ×${groups[n].n}${groups[n].hot ? ' <span class="hot">高値</span>' : ''}`, Object.assign(document.createElement('span'), { className: 'price', textContent: `$${groups[n].v}` }), goodsIcon(n)));
    if (names.length) box.appendChild(row(`合計`, btn(`全部売る $${cargoValue(s)}`, () => { const v = sellAll(s); toast(`$${v} で売れた`, 1800); }, false, 'go')));
    box.appendChild(row(`<span class="dim">鉱石の買い取り値: ${ORES.map(o => `${o.name} $${o.value}`).join('・')}</span>`, null));
    box.appendChild(row(bookHtml(), null));
  } else if (shopOpen === 'shop') {
    const need = maxHull(s) - p.hull;
    box.appendChild(row(`装甲 <b>${Math.round(p.hull)}</b> / ${maxHull(s)}　<span class="dim">修理 1あたり $${REPAIR_PRICE}</span>`, btn(need <= 0 ? '修理いらず' : `修理 $${need * REPAIR_PRICE}`, () => repair(s), need <= 0), icon('repair')));
    for (const id of UP_KEYS) {
      const u = UPS[id], lv = s.lv[id], next = u.costs[lv + 1];
      const now = u.unit(u.val[lv]), nx = next !== undefined ? u.unit(u.val[lv + 1]) : '';
      const pips = '<span class="pip on">■</span>'.repeat(lv + 1) + '<span class="pip">■</span>'.repeat(5 - lv);
      const extra = id === 'drill' && lv < CORE_DRILL ? `<br><span class="dim">Lv${CORE_DRILL + 1} で、底の眠り鐘を掘れる</span>` : '';
      box.appendChild(row(`<b>${u.name}</b> ${pips}<br><span class="dim">${u.desc}: ${now}${nx ? ' → ' + nx : '（最大）'}</span>${extra}`,
        btn(next === undefined ? '最大' : `$${next}`, () => { if (buyUp(s, id)) toast(`${u.name}を強くした`, 1500); }, next === undefined || s.money < next, 'up'), icon(id)));
    }
  } else if (shopOpen === 'depot') {
    const needF = maxFuel(s) - p.fuel, fullF = Math.ceil(needF * FUEL_PRICE * DEPOT_MUL), needH = maxHull(s) - p.hull;
    box.appendChild(row('<span class="dim">地の底で店を開いているもぐらのおやじ。「ここまで運ぶのは骨でね、値は村の倍だよ」</span>', null, icon('mole')));
    box.appendChild(row(`燃料 <b>${p.fuel.toFixed(1)}</b> / ${maxFuel(s)}L　<span class="dim">1L $${FUEL_PRICE * DEPOT_MUL}</span>`, btn(needF < 0.05 ? '満タンです' : `満タン $${fullF}`, () => refuel(s, DEPOT_MUL), needF < 0.05 || s.money < FUEL_PRICE * DEPOT_MUL), icon('fuel')));
    box.appendChild(row(`装甲 <b>${Math.round(p.hull)}</b> / ${maxHull(s)}　<span class="dim">修理 1あたり $${REPAIR_PRICE * DEPOT_MUL}</span>`, btn(needH <= 0 ? '修理いらず' : `修理 $${needH * REPAIR_PRICE * DEPOT_MUL}`, () => repair(s, DEPOT_MUL), needH <= 0 || s.money < REPAIR_PRICE * DEPOT_MUL), icon('repair')));
    const v = Math.round(cargoValue(s) * DEPOT_SELL);
    box.appendChild(row(`荷台の鉱石 ${p.cargo.length}個　<span class="dim">ここでは村の ${Math.round(DEPOT_SELL * 100)}% で引き取り（村なら $${cargoValue(s)}）</span>`, btn(p.cargo.length ? `全部売る $${v}` : '空っぽ', () => { const w = depotSell(s); if (w) toast(`$${w} で引き取ってもらった`, 1800); }, !p.cargo.length, 'go'), icon('cargo')));
  } else if (shopOpen === 'items') {
    ITEM_KEYS.forEach((id, i) => {
      const it = ITEMS[id];
      box.appendChild(row(`<b>${it.name}</b>　<span class="dim">持っている ${s.items[id]}・キー ${i + 1}</span><br><span class="dim">${it.desc}</span>`, btn(`$${it.price}`, () => buyItem(s, id), s.money < it.price), icon(id)));
    });
  }
  $('shop-money').textContent = `所持金 $${s.money}`;
  hud();
  const bs = document.querySelectorAll('#shop-body button:not([disabled]), #b-shop-close');
  if (bs.length) (bs[Math.max(0, Math.min(bs.length - 1, focusIdx))] || bs[0]).focus({ preventScroll: true });
}
function flushSounds() { for (const e of s.fx) if (e.t === 'snd') audio.play(e.n); s.fx = []; }

// ---------- キー ----------
onKey(code => {
  audio.unlock();
  // メニューでは Enter / Space で選んでいるボタンを押す（遊んでいる間は Space が噴射なので既定の動きを止めている）
  if (mode !== 'play' && (code === 'Enter' || code === 'Space' || code === 'PadA')) {
    const a = document.activeElement;
    if (a && a.tagName === 'BUTTON' && !a.disabled) { a.click(); return; }
  }
  if (code === 'PadB') code = mode === 'play' ? '' : 'Escape';
  if (mode !== 'play' && (code === 'PadUp' || code === 'PadDown' || ((code === 'ArrowUp' || code === 'ArrowDown') && mode !== 'shop'))) {
    const bs = [...document.querySelectorAll('.scr.on button:not([disabled])')];
    const k = bs.indexOf(document.activeElement), d = (code === 'PadDown' || code === 'ArrowDown') ? 1 : -1;
    const n = bs[(k + d + bs.length) % bs.length]; if (n) n.focus({ preventScroll: true });
    return;
  }
  if (mode === 'play') {
    if (code === 'Escape' || code === 'KeyP') show('pause');
    else if (code === 'KeyE' || code === 'Enter') { const b = buildingHere(s); if (b) openShop(b); }
  } else if (mode === 'pause') { if (code === 'Escape' || code === 'KeyP') show('play'); }
  else if (mode === 'shop') {
    if (code === 'Escape' || code === 'KeyE') closeShop();
    else if (code === 'ArrowDown' || code === 'ArrowUp' || code === 'KeyS' || code === 'KeyW') {
      const bs = [...document.querySelectorAll('#scr-shop button:not([disabled])')];
      const i = bs.indexOf(document.activeElement), d = (code === 'ArrowDown' || code === 'KeyS') ? 1 : -1;
      const n = bs[(i + d + bs.length) % bs.length]; if (n) n.focus({ preventScroll: true });
    }
  } else if (mode === 'howto' && code === 'Escape') show('title');
  else if (mode === 'result' && code === 'Escape') { s = null; titleScreen(); }
});

// ---------- 表示 ----------
let toastT = 0;
function toast(text, ms = 2600) { const m = $('msg'); m.textContent = text; m.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => m.classList.remove('on'), ms); }
function bar(el, v, max, warn) { el.style.width = Math.max(0, Math.min(100, v / max * 100)) + '%'; el.classList.toggle('warn', v / max < warn); }
let dispMoney = null;
function hud() {
  const p = s.p;
  $('depth').textContent = depthM(playerRow(s)) + 'm';
  if (dispMoney === null || Math.abs(s.money - dispMoney) > 99999) dispMoney = s.money;
  if (dispMoney !== s.money) dispMoney += Math.sign(s.money - dispMoney) * Math.max(1, Math.ceil(Math.abs(s.money - dispMoney) * 0.12));
  $('money').textContent = '$' + dispMoney; $('money').classList.toggle('up', dispMoney < s.money);
  $('combo').textContent = (p.zen > 0 ? `全開！ ${Math.ceil(p.zen / 60)}秒　` : (p.heat || 0) >= ZEN_MAX * 0.6 ? `全開まで ${ZEN_MAX - p.heat}　` : '') + (p.combo >= 2 ? `勢い ×${(1 + 0.08 * p.combo).toFixed(2)}` : '');
  bar($('fuel-bar'), p.fuel, maxFuel(s), 0.25); $('fuel-n').textContent = p.fuel.toFixed(1);
  bar($('hull-bar'), p.hull, maxHull(s), 0.3); $('hull-n').textContent = Math.max(0, Math.round(p.hull));
  $('cargo').textContent = `${p.cargo.length}/${maxCargo(s)}`;
  $('cargo').classList.toggle('full', p.cargo.length >= maxCargo(s));
  $('items').innerHTML = ITEM_KEYS.map((id, i) => s.items[id] ? `<span title="${ITEMS[id].name}">${i + 1}:${ITEMS[id].name.slice(0, 2)}×${s.items[id]}</span>` : '').join('') + (s.lampT > 0 ? `<span class="lampon">ランプ ${Math.ceil(s.lampT / 60)}秒</span>` : '') + (s.pupT > 0 ? `<span class="lampon">子分 ${Math.ceil(s.pupT / 60)}秒</span>` : '') + (s.hot ? `<span class="hot" title="今日の高値（売値 ${HOT_MUL}倍）">高値 ${ORES[s.hot.i].name}</span>` : '');
  const b = mode === 'play' ? buildingHere(s) : null;
  const hint = $('hint');
  if (b) { hint.textContent = `E / Enter で「${b.name}」に入る`; hint.classList.add('on'); } else hint.classList.remove('on');
}

let villageSeen = null;
function handleFx() {
  R.push(s.fx);
  if (s.fx.length || s.f % 30 === 0) achieve(new Set(s.fx.map(e => e.t)));
  { const vl = villageLv(s.earned || 0); if (villageSeen === null || villageSeen.s !== s) villageSeen = { s, vl }; else if (vl > villageSeen.vl) { villageSeen.vl = vl; toast(`🏡 ${VILLAGE_MSG[vl - 1]}（稼いだ合計 $${(s.earned || 0).toLocaleString()}）`, 3200); } }
  for (const e of s.fx) {
    if (e.t === 'snd') audio.play(e.n);
    else if (e.t === 'msg') toast(e.text);
    else if (e.t === 'rescue') toast(`${e.why}… 村の人に引き上げてもらった（運び賃 $${e.fee}${e.lost ? `・積み荷 ${e.lost} 個をなくした` : ''}）`, 5000);
    else if (e.t === 'batDie') { if (!s.batTold) { s.batTold = true; toast(`洞窟コウモリをドリルで払った！ 村で薬の材料に売れる $${e.pay}`, 2400); } }
    else if (e.t === 'tele') toast('帰り札で地上へもどった', 2000);
    else if (e.t === 'crewFound') toast(`迷子の仲間「${e.name}」を見つけた！ 地上まで連れて帰ろう`, 2600);
    else if (e.t === 'crewHome') toast(`${e.name}が村に帰った！ お礼 $${e.pay}。仲間 ${e.n}匹で売り値 +${e.n * 5}%`, 3000);
    else if (e.t === 'quest') toast(`頼みごとをはたした！ ${e.who}からお礼 $${e.reward}`, 2400);
    else if (e.t === 'cave') toast(`地下の洞窟を見つけた！ 探検のごほうび $${e.bonus}。壁の鉱石と床の宝をいただこう`, 3000);
    else if (e.t === 'vein') toast(`${e.name}の鉱脈を掘り当てた！ まわりが${e.name}だらけ`, 2200);
    else if (e.t === 'first') toast(`図鑑に新しく「${e.name}」（${e.n}/${e.all}）　はじめての1つは売値2倍`, 2600);
    else if (e.t === 'bookDone') toast(`図鑑がそろった！ 村の博物館から $${e.bonus}`, 3600);
    else if (e.t === 'mile') toast(`深さ ${e.m}m にとどいた！ 村からごほうび $${e.bonus}`, 3200);
  }
  // 燃料が少ない知らせ
  const fr = s.p.fuel / maxFuel(s);
  if (fr < 0.2 && playerRow(s) >= SURF && !lowWarned) { lowWarned = true; audio.play('low'); toast('燃料が少ない！ そろそろ地上へ', 3000); }
  if (fr > 0.3) lowWarned = false;
}

function finish() {
  clearSave();
  const sm = summary(s);
  const min = Math.floor(sm.time / 60), sec = Math.floor(sm.time % 60);
  $('res-body').innerHTML = `<h2>眠り鐘を掘り当てた！</h2><p class="lead">地の底で鳴った鐘の音が、村まで届いた。</p>
    <table class="keys"><tr><th>かかった時間</th><td>${min}分${String(sec).padStart(2, '0')}秒</td></tr>
    <tr><th>売り上げ</th><td>$${sm.earned}</td></tr><tr><th>引き上げてもらった回数</th><td>${sm.rescues}</td></tr>
    <tr><th>連れ帰った仲間</th><td>${s.crewHome || 0} / 3</td></tr>
    <tr><th>はたした頼みごと</th><td>${s.quests || 0}</td></tr>
    <tr><th>図鑑</th><td>${Object.keys(s.book).length} / ${BOOK_SIZE}</td></tr>
    <tr><th>強化</th><td>${UP_KEYS.map(k => `${UPS[k].name} Lv${s.lv[k] + 1}`).join('・')}</td></tr></table>`;
  setTimeout(() => show('result'), 2200);
}

// ---------- ループ ----------
function frame(t) {
  const dt = Math.min(100, t - (lastT || t)); lastT = t;
  if (mode === 'play' && s) {
    acc += dt;
    const inp = readInput();
    let n = 0;
    while (acc >= 1000 / 60 && n < 5) {
      acc -= 1000 / 60; n++;
      step(s, inp);
      handleFx();
      if (s.over) { R.draw(s); finish(); mode = 'won'; break; }
    }
    if (t - lastSave > 30000) { lastSave = t; writeSave(); }
    // 描画は進んだフレームだけ（粒の動きを描画の中で進めているので、120Hz などの画面で速くならないように）
    if (n > 0) R.draw(s);
    hud();
  } else if (s && (mode === 'pause' || mode === 'shop' || mode === 'won' || mode === 'result')) { acc = 0; readInput(); R.draw(s); }
  else { acc = 0; readInput(); drawTitleBg(t); }
  requestAnimationFrame(frame);
}
function drawTitleBg(t) { R.title(t / 16); }
// 画面の部品の材質
for (const [k, w, h, tone, o] of [['--iron', 512, 256, ['#17151c', '#3a3742', '#6a6674'], { seed: 3 }], ['--bar', 512, 42, ['#1c1720', '#443c44', '#7c7078'], { seed: 6 }], ['--brass', 320, 60, ['#6a3c10', '#c88a2c', '#ffe08a'], { seed: 8, rivet: 5 }], ['--panel', 640, 400, ['#1d1412', '#4c3426', '#7e5a3c'], { seed: 12, rivet: 7 }], ['--steel', 320, 60, ['#1e1c26', '#56505e', '#968e9c'], { seed: 9, rivet: 4 }]]) document.documentElement.style.setProperty(k, `url(${metalTex(w, h, tone, o)})`);
window.addEventListener('beforeunload', () => { if (mode === 'play' || mode === 'pause' || mode === 'shop') writeSave(); });

// デバッグ用（ブラウザでの確かめに使う）
window.__mg = {
  get s() { return s; }, set s(v) { s = v; }, step, show, openShop, closeShop, writeSave, readSave, startNew, version: VERSION,
  ff(n, inp = 0) { for (let i = 0; i < n && !s.over; i++) { step(s, inp); handleFx(); } R.draw(s, { snap: true }); hud(); },
};

titleScreen();
requestAnimationFrame(frame);
