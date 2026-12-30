// 陰影圖哪些可以留著用：每次要更新時比對每個投影子的東西跟上次一不一樣，動過的算 movers，其他存成底圖（renderer.ts）。
// 自己比、不靠單元標記：會動的東西漏標一個，它的影子就停在舊的地方，畫面上很難發現。
import type { Draw } from "./renderer";

interface Seen { model: Float32Array; geo: Draw["geo"]; version?: number; mat: Draw["mat"]; start?: number; count?: number; amount?: number; still: number }

/** 連續這麼多次更新都沒動，下次重存底圖時就收進去 */
const REST = 60;

export function createShadowBake() {
  const seen = new Map<Draw, Seen>();
  let moving = new Set<Draw>(), baked = new Set<Draw>();
  let stale = false;
  /** 這一格開始前就動了的重複擺放：矩陣是單元直接改的，看不出來，由 renderer 說 */
  const touched = new Set<Draw>();
  const same = (s: Seen, d: Draw) =>
    s.geo === d.geo && s.version === d.geo.version && s.mat === d.mat && s.start === d.range?.start && s.count === d.range?.count && s.amount === d.instances?.count && !touched.has(d) && s.model.every((v, i) => v === d.model[i]);
  const note = (d: Draw): Seen => ({ model: Float32Array.from(d.model), geo: d.geo, version: d.geo.version, mat: d.mat, start: d.range?.start, count: d.range?.count, amount: d.instances?.count, still: 0 });
  return {
    touch(d: Draw) { touched.add(d); },
    /** 底圖作廢（光源、大小換了）。誰在動還記得：忘了的話會動的先被存進去，下一次又要重存 */
    reset() { stale = true; },
    /**
     * casters 是這次要投影子的。movers 每次都要畫；rebake：底圖要重存（statics 是它的內容）。
     * 動過的先一直算會動的，底圖因為別的原因要重存時，才把停很久的收回去：走走停停的東西不會讓底圖一直重存
     */
    sort(casters: Draw[]) {
      const now = new Set(casters), changed = new Set<Draw>();
      for (const d of casters) {
        const s = seen.get(d);
        if (s && same(s, d)) { s.still++; continue; }
        if (s) changed.add(d);
        seen.set(d, note(d));
      }
      for (const d of seen.keys()) if (!now.has(d)) seen.delete(d);
      touched.clear();
      for (const d of moving) if (!now.has(d)) moving.delete(d);
      const rebake = stale || [...baked].some((d) => !now.has(d) || changed.has(d)) || casters.some((d) => !baked.has(d) && !moving.has(d));
      stale = false;
      if (rebake) {
        // 還在動的、這次動的留在外面，其他的都存進去
        moving = new Set(casters.filter((d) => changed.has(d) || (moving.has(d) && seen.get(d)!.still < REST)));
        baked = new Set(casters.filter((d) => !moving.has(d)));
      }
      return { rebake, statics: rebake ? casters.filter((d) => baked.has(d)) : [], movers: casters.filter((d) => moving.has(d)) };
    },
  };
}
