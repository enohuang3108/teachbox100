import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ivyGeo } from "@/components/cannon-lite/ivy";

// 照 components/cannon/engine.js 的 ivyGeo 用 three.js 長一株，跟自己引擎長的比：頂點數、外框、法線要一樣
function threeIvy(seed: number, h: number, w: number, lean = 0, fork = 0) {
  const parts: THREE.BufferGeometry[] = [];
  let s = seed * 7919;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r();
  const bend = 0.05 + r() * 0.07, phase = r() * 6.28, waves = 2.2 + r() * 1.8;
  const stem = (k: number) => lean * k + bend * (Math.sin(k * waves + phase) - Math.sin(phase));
  function grow(x0: number, y0: number, tall: number, side: number, leaves: number) {
    const at = (k: number) => [x0 + (side ? side * k * w * 1.1 : stem(k)), y0 + k * tall];
    for (let i = 0; i < 5; i++) {
      const [x1, y1] = at(i / 5), [x2, y2] = at((i + 1) / 5);
      parts.push(new THREE.BoxGeometry(0.04, Math.hypot(x2 - x1, y2 - y1) + 0.03, 0.03).rotateZ(Math.atan2(x1 - x2, y2 - y1)).translate((x1 + x2) / 2, (y1 + y2) / 2, 0));
    }
    for (let i = 0; i < leaves; i++) {
      const k = side ? (i + r()) / leaves : ((i + r()) / leaves) ** 1.35, [x, y] = at(k), spread = side ? 0.12 : w * (1 - k * 0.65);
      parts.push(new THREE.IcosahedronGeometry((0.09 + r() * 0.1) * (1 - k * 0.3), 0).rotateZ(r() * 3).scale(1, 0.9, 0.55).translate(x + (r() - 0.5) * 2 * spread, y + 0.04, 0.02));
    }
  }
  grow(0, 0, h, 0, Math.round(7 + h * w * 26));
  if (fork) grow(stem(fork), h * fork, h * 0.3, lean > 0 ? -1 : 1, 5);
  const pos: number[] = [], nor: number[] = [];
  for (const g0 of parts) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  return { pos, nor };
}

describe("藤蔓在自己的引擎裡長得跟 three.js 一樣", () => {
  for (const params of [[1, 1.25, 0.32, 0.12], [2, 2.6, 0.26, -0.2, 0.45], [4, 1.1, 0.34, 0.1]]) {
    it(`seed ${params[0]}`, () => {
      const mine = ivyGeo(params), ref = threeIvy(...(params as [number, number, number, number?, number?]));
      expect(mine.v).toBe(ref.pos.length / 3);
      const box = (p: ArrayLike<number>) => [0, 1, 2].flatMap((a) => { const v = Array.from(p).filter((_, i) => i % 3 === a); return [Math.min(...v), Math.max(...v)]; });
      box(ref.pos).forEach((v, i) => expect(i % 2 ? mine.max[i >> 1] : mine.min[i >> 1]).toBeCloseTo(v, 4));
      // 同一組三角形（順序可以不同）：每個 three.js 的頂點都找得到位置差 2mm 內、法線幾乎同方向的那一個
      const q = mine.arrays!.pos, n = mine.arrays!.nor!;
      const oct = (x: number, y: number) => {
        const v = [x / 127, y / 127, 1 - Math.abs(x / 127) - Math.abs(y / 127)];
        if (v[2] < 0) [v[0], v[1]] = [(1 - Math.abs(v[1])) * Math.sign(v[0] || 1), (1 - Math.abs(v[0])) * Math.sign(v[1] || 1)];
        const l = Math.hypot(...v); return v.map((c) => c / l);
      };
      const ours = Array.from({ length: mine.v }, (_, i) => ({ p: [0, 1, 2].map((k) => mine.min[k] + (q[i * 3 + k] / 65535) * (mine.max[k] - mine.min[k])), n: oct(n[i * 2], n[i * 2 + 1]) }));
      for (let i = 0; i < mine.v; i++) {
        const p = ref.pos.slice(i * 3, i * 3 + 3), nn = ref.nor.slice(i * 3, i * 3 + 3);
        const found = ours.some((o) => Math.hypot(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]) < 2e-3 && o.n[0] * nn[0] + o.n[1] * nn[1] + o.n[2] * nn[2] > 0.99);
        expect(found, `three.js 第 ${i} 個頂點`).toBe(true);
      }
    });
  }
});
