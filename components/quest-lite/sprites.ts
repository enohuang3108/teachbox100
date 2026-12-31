// 永遠正對鏡頭的光暈（three.js 的 Sprite）、碎片用的形狀與顏色。
import { identity, type M4, type V3 } from "@/lib/gl/math";
import { Node } from "@/lib/gl/node";
import type { BasicMat, Draw, Geo } from "@/lib/gl/renderer";

/** 網頁色碼換成線性顏色 */
export const linear = (hex: string): V3 => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as V3;

/** 執行時才做的平面形狀，共用頂點，三角形照給的順序 */
export function shapeOf(pos: number[], index: number[]): Geo {
  const min: V3 = [Infinity, Infinity, Infinity], max: V3 = [-Infinity, -Infinity, -Infinity];
  pos.forEach((x, k) => { min[k % 3] = Math.min(min[k % 3], x); max[k % 3] = Math.max(max[k % 3], x); });
  const out = Uint16Array.from(pos, (x, k) => Math.round(((x - min[k % 3]) / (max[k % 3] - min[k % 3] || 1)) * 65535));
  return { v: pos.length / 3, i: index.length, min, max, big: false, flat: true, pos: 0, nor: -1, idx: 0, arrays: { pos: out, nor: null, idx: Uint16Array.from(index) } };
}

/** 中間亮、往外淡掉的圓，隕石、核心、命中閃光共用（three.js 版的 glowTex） */
const glowImage = (() => {
  let image: OffscreenCanvas | null = null;
  return () => {
    if (image) return image;
    image = new OffscreenCanvas(128, 128);
    const g = image.getContext("2d")!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.35, "rgba(255,255,255,0.75)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return image;
  };
})();
const card = shapeOf([-0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 0], [0, 2, 1, 2, 3, 1]);

export const glowMat = (color: string, opacity = 1, more: Partial<BasicMat> = {}): BasicMat =>
  ({ k: "basic", color: linear(color), opacity, transparent: true, double: true, map: glowImage(), ...more });

interface Stage { spawn(node: Node, parent: Float32Array): Draw[]; despawn(node: Node, draws: Draw[]): void }
export type Sprites = ReturnType<typeof createSprites>;
/** anchor 決定位置、大小與看不看得到；face() 每格把方形轉向鏡頭 */
export function createSprites(stage: () => Stage) {
  const all = new Map<Node, { plane: Node; draw: Draw; draws: Draw[]; order: number }>();
  const none = identity();
  const shown = (n: Node | null): boolean => !n || (n.visible && shown(n.parent));
  return {
    add(anchor: Node, mat: BasicMat, order = 0) {
      const plane = new Node(), draw: Draw = { geo: card, mat, model: plane.matrixWorld, cast: false, receive: false, order };
      plane.draws.push(draw);
      plane.updateWorld();
      all.set(anchor, { plane, draw, order, draws: stage().spawn(plane, none) });
    },
    remove(anchor: Node) {
      const s = all.get(anchor);
      if (s) { stage().despawn(s.plane, s.draws); all.delete(anchor); }
    },
    /** anchor 的世界矩陣都更新好了再呼叫；cam 是鏡頭的世界矩陣（沒有縮放） */
    face(cam: M4) {
      for (const [anchor, { plane, draw, order }] of all) {
        draw.visible = shown(anchor);
        const a = anchor.matrixWorld, m = plane.matrixWorld, sx = Math.hypot(a[0], a[1], a[2]), sy = Math.hypot(a[4], a[5], a[6]);
        m.set([cam[0] * sx, cam[1] * sx, cam[2] * sx, 0, cam[4] * sy, cam[5] * sy, cam[6] * sy, 0, cam[8], cam[9], cam[10], 0, a[12], a[13], a[14], 1]);
        // 幾團光疊在一起時照 three.js 排：比沿視線的深度，不是比離鏡頭的距離
        draw.order = order + (cam[8] * a[12] + cam[9] * a[13] + cam[10] * a[14]) * 1e-4;
      }
    },
  };
}
