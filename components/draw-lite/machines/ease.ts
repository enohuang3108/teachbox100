// 動作曲線，跟 components/home/islands/models.js 同一組
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (k: number) => ((k = clamp(k)), k * k * (3 - 2 * k));
export const outBack = (k: number) => { k = clamp(k); return 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; };
export const bounce = (k: number) => { k = clamp(k); const a = 7.5625, d = 2.75; return k < 1 / d ? a * k * k : k < 2 / d ? a * (k -= 1.5 / d) * k + 0.75 : k < 2.5 / d ? a * (k -= 2.25 / d) * k + 0.9375 : a * (k -= 2.625 / d) * k + 0.984375; };
