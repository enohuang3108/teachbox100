// 錢在場景裡移動：從現在的地方拋到目標，落地時停在那裡。z 是離檯面的高度。

/**
 * @param {boolean} still 使用者關掉動態效果：直接到位
 */
export function createFlights(still) {
  const going = new Map();
  return {
    /**
     * @param {import("three").Object3D} o
     * @param {{ x: number, y: number, z?: number, s?: number }} goal
     * @param {number} ms 0 是直接到位
     * @param {{ delay?: number, lift?: number, spin?: number, done?: () => void }} [options] lift 拋多高、spin 邊飛邊翻幾圈
     */
    to(o, { x, y, z = 0, s = o.scale.x }, ms, { delay = 0, lift = 0, spin = 0, done } = {}) {
      going.delete(o);
      if (still || !ms) { o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.x = 0; done?.(); return; }
      const { x: x0, y: y0, z: z0 } = o.position;
      going.set(o, { x0, y0, z0, s0: o.scale.x, x, y, z, s, k: -delay / ms, ms, lift, spin, done });
      if (spin) o.rotation.x = spin * Math.PI * 2;
    },
    stop(o) { going.delete(o); },
    /** 回傳這一格有沒有東西動過；剛好落定的那一格也算，引擎才會把最後的位置畫出來 */
    tick(dt) {
      const moved = going.size > 0;
      for (const [o, f] of [...going]) {
        f.k = Math.min(1, f.k + (dt * 1000) / f.ms);
        const k = Math.max(0, f.k), mix = (a, b) => a + (b - a) * k;
        o.position.set(mix(f.x0, f.x), mix(f.y0, f.y), mix(f.z0, f.z) + f.lift * 4 * k * (1 - k));
        o.scale.setScalar(mix(f.s0, f.s)); o.rotation.x = f.spin * Math.PI * 2 * (1 - k);
        if (f.k >= 1) { going.delete(o); f.done?.(); }
      }
      return moved;
    },
  };
}
