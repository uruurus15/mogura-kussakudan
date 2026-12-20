// ach.js — 実績。localStorage の mogura.ach に { id: 取った時刻 } を残す（はじめからでも消えない）
const KEY = 'mogura.ach';
export const ACH = [
  { id: 'd50', name: 'はじめの一掘り', desc: '50m まで掘る', test: s => s.maxDepth >= 50 },
  { id: 'd150', name: '地の底へ', desc: '150m まで掘る', test: s => s.maxDepth >= 150 },
  { id: 'd300', name: 'マグマの近く', desc: '300m まで掘る', test: s => s.maxDepth >= 300 },
  { id: 'cave', name: '洞窟探検家', desc: '地下の洞窟を見つける', ev: 'cave' },
  { id: 'vein', name: '鉱脈当て', desc: '鉱石の鉱脈を掘り当てる', ev: 'vein' },
  { id: 'crew1', name: 'おかえり', desc: '迷子の仲間を村へ連れて帰る', test: s => (s.crewHome || 0) >= 1 },
  { id: 'crew3', name: 'みんなそろった', desc: '迷子の仲間を 3 匹とも連れて帰る', test: s => (s.crewHome || 0) >= 3 },
  { id: 'quest5', name: '村の頼れるもぐら', desc: '村の頼みごとを 5 回はたす', test: s => (s.quests || 0) >= 5 },
  { id: 'earn10k', name: '小金持ち', desc: '合わせて $10,000 かせぐ', test: s => (s.earned || 0) >= 10000 },
  { id: 'earn100k', name: '鉱山王', desc: '合わせて $100,000 かせぐ', test: s => (s.earned || 0) >= 100000 },
  { id: 'upmax', name: '一点豪華', desc: 'どれかの強化を最後まで上げる', test: s => Object.values(s.lv || {}).some(v => v >= 5) },
  { id: 'book', name: '鉱石博士', desc: '図鑑をすべて埋める', ev: 'bookDone' },
  { id: 'rescue', name: 'ひっぱり上げて', desc: '村の人に引き上げてもらう', ev: 'rescue' },
  { id: 'win', name: '眠り鐘', desc: '眠り鐘を掘り当てる', ev: 'win' },
];
export function loadAch() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
export function saveAch(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* 無視 */ } }
// s: いまのゲーム、evs: このフレームの fx の種類。新しく取れた実績を返す
export function checkAch(have, s, evs) {
  const got = [];
  for (const a of ACH) {
    if (have[a.id]) continue;
    if ((a.test && a.test(s)) || (a.ev && evs.has(a.ev))) { have[a.id] = Date.now(); got.push(a); }
  }
  return got;
}
