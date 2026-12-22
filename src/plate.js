// plate.js — 画面の部品に使う鉄板・真鍮・木箱の模様（data URL にして CSS から使う）
import { mk, noise, h2, clamp01, mix, rgb } from './art.js';
export function metalTex(w, h, tone, { seed = 1, rivet = 0, stripe = false } = {}) {
  const m = mk(w, h, 1), im = m.g.createImageData(w, h), D = im.data, n = noise(256, 5, seed, 5), c = tone.map(rgb);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const br = n[((y * 5 + 13) % 256) * 256 + ((x >> 4) + y * 31) % 256], bl = n[(y % 256) * 256 + (x % 256)], ed = Math.min(x, y, w - 1 - x, h - 1 - y); let k = 0.62 - y / h * 0.3 + (br - 0.5) * 0.24 + (bl - 0.5) * 0.4 + (h2(x, y, seed) - 0.5) * 0.04; if (ed < 2) k += y < 2 || x < 2 ? 0.3 : -0.3;
    if (rivet) { const gx = Math.min(x, w - 1 - x) - rivet * 1.8, gy = Math.min(y, h - 1 - y) - rivet * 1.8, d = Math.hypot(gx, gy); if (d < rivet) { const sx = x < w / 2 ? gx : -gx, sy = y < h / 2 ? gy : -gy; k = 0.72 - (sx + sy) / rivet * 0.34; } else if (d < rivet * 1.5) k -= 0.22; }
    k = clamp01(k); let q = k < 0.5 ? mix(c[0], c[1], k * 2) : mix(c[1], c[2], k * 2 - 1); if (stripe && y > h - 9) q = ((x + y) % 24 < 12) ? mix([240, 180, 40], q, 0.25) : mix([26, 20, 22], q, 0.2); const o = (y * w + x) * 4; D[o] = q[0]; D[o + 1] = q[1]; D[o + 2] = q[2]; D[o + 3] = 255;
  }
  m.g.putImageData(im, 0, 0); return m.c.toDataURL();
}
