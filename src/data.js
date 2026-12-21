// data.js — 数値・世界の定数
export const T = 16, W = 40, H = 200, SURF = 5; // SURF: 地面の一番上の行
export const VW = 480, VH = 270;
export const K = { L: 1, R: 2, U: 4, D: 8, USE: 16, I1: 32, I2: 64, I3: 128, I4: 256, I5: 512, I6: 1024, I7: 2048 };

// マスの種類
export const AIR = 0, DIRT = 1, ROCK = 2, ORE = 3, GAS = 4, LAVA = 5, CORE = 6, WALL = 7, TREASURE = 8;

export const ORES = [
  { id: 'copper', name: '銅', value: 20, depth: 0, color: '#d8844a', w: 1 },
  { id: 'iron', name: '鉄', value: 40, depth: 15, color: '#b8a8a0', w: 1 },
  { id: 'silver', name: '銀', value: 65, depth: 35, color: '#e8eef8', w: 1 },
  { id: 'gold', name: '金', value: 130, depth: 60, color: '#ffd040', w: 1 },
  { id: 'jade', name: '翡翠', value: 240, depth: 90, color: '#50d890', w: 1 },
  { id: 'ruby', name: '紅玉', value: 420, depth: 125, color: '#ff4060', w: 1 },
  { id: 'star', name: '星石', value: 800, depth: 160, color: '#b0a0ff', w: 1 },
];
export const TREASURES = [
  { name: 'アンモナイトの化石', value: 600 },
  { name: '古い銭の壺', value: 900 },
  { name: 'なぞの土偶', value: 1500 },
  { name: '流れ星のかけら', value: 1200, meteor: true }, // 夜に空から落ちてくる（ふつうには埋まっていない）
];
export const DAY_F = 60 * 240; // 昼と夜のひとめぐり
export const METEOR_PH = 0.76; // 夜のこのあたりで流れ星が落ちる

// 強化: 各段のねだんと効き目
export const UPS = {
  drill:  { name: 'ドリル', desc: '掘る速さ', costs: [0, 250, 800, 2200, 5500, 12000], val: [1, 1.45, 2, 2.8, 3.8, 5], unit: v => `×${v}` },
  hull:   { name: '装甲', desc: 'たえられる衝撃', costs: [0, 300, 900, 2400, 6000, 13000], val: [30, 50, 80, 120, 170, 240], unit: v => `${v}` },
  tank:   { name: '燃料タンク', desc: '積める燃料', costs: [0, 200, 700, 2000, 5000, 11000], val: [10, 16, 25, 36, 50, 70], unit: v => `${v}L` },
  cargo:  { name: '荷台', desc: '積める鉱石の数', costs: [0, 250, 750, 2000, 5000, 11000], val: [7, 12, 18, 26, 36, 50], unit: v => `${v}個` },
  engine: { name: 'エンジン', desc: '飛ぶ力と速さ', costs: [0, 300, 1000, 2600, 6500, 14000], val: [1, 1.15, 1.32, 1.5, 1.7, 1.95], unit: v => `×${v}` },
  rad:    { name: '冷却器', desc: 'マグマと熱の痛みを減らす', costs: [0, 400, 1200, 3000, 7000, 15000], val: [0, 0.25, 0.45, 0.6, 0.75, 0.88], unit: v => `-${Math.round(v * 100)}%` },
};
export const UP_KEYS = ['drill', 'hull', 'tank', 'cargo', 'engine', 'rad'];

export const ITEMS = {
  repair: { name: '修理キット', desc: '装甲を 40 なおす', price: 350, key: '1' },
  fuel:   { name: '燃料缶', desc: '燃料を 8L 足す', price: 280, key: '2' },
  dyn:    { name: 'ダイナマイト', desc: 'まわり3×3を吹き飛ばす（岩も）', price: 500, key: '3' },
  tele:   { name: '帰り札', desc: '一瞬で地上へもどる', price: 1100, key: '4' },
  lamp:   { name: '鉱石ランプ', desc: '30秒のあいだ明かりが広がり、まわりの鉱石が光って見える', price: 400, key: '6' },
  pup:    { name: '子分もぐら', desc: '40秒のあいだ、近くの鉱石を掘って荷台に運んでくれる（荷台に空きがあるあいだ）', price: 650, key: '7' },
  map:    { name: '宝の地図', desc: 'いまの深さから近い、まだ掘っていない宝の場所に印がつく', price: 450, key: '5' },
};
export const ITEM_KEYS = ['repair', 'fuel', 'dyn', 'tele', 'map', 'lamp', 'pup'];
export const PUP_T = 60 * 40, PUP_R = 4, PUP_SP = 2.2, PUP_DIG = 26, PUP_CD = 40;
export const LAMP_T = 60 * 30;

// 地上の建物（列の範囲）
export const BUILD = [
  { id: 'fuel', name: '燃料スタンド', c0: 3, c1: 6 },
  { id: 'sell', name: '鉱石の買い取り', c0: 11, c1: 14 },
  { id: 'shop', name: '工房（強化と修理）', c0: 24, c1: 28 },
  { id: 'items', name: '道具屋', c0: 33, c1: 36 },
];
// 村の育ち: 稼いだ合計で村がにぎやかになる
export const VILLAGE = [1500, 8000, 30000, 80000];
export const VILLAGE_MSG = ['村に花壇と柵ができた', '村に木が植わり、ベンチが置かれた', '村に新しい家が建った', '広場にもぐら号の像が建ち、旗が飾られた'];
export const villageLv = earned => VILLAGE.filter(v => earned >= v).length;
export const FUEL_PRICE = 3, REPAIR_PRICE = 4;
export const CORE_DRILL = 3; // 眠り鐘を掘るのに要るドリルの段（0 始まり）

export const depthM = row => Math.max(0, (row - SURF) * 2);
