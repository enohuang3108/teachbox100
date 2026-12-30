// 同一個形狀、同一種材質、各自會動的物件（24 個格子底座、瀑布的反光、直的鐵軌）合成一次重複擺放：
// 動畫照舊改每個節點，畫之前把看得到的節點矩陣抄進同一批。陰影要不要重畫由用的單元決定（lazyShadow）。
import { identity } from "./math";
import type { Draw, Geo } from "./renderer";

const same = (a?: ArrayLike<number> | null, b?: ArrayLike<number> | null) => {
  if (!a || !b) return !a && !b;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};
/** 場景檔裡同一個形狀各存一份：內容一樣就算同形 */
function sameGeo(a: Geo, b: Geo) {
  if (a === b) return true;
  const p = a.arrays, q = b.arrays;
  return !!p && !!q && a.version === undefined && b.version === undefined && !a.flat === !b.flat
    && same(a.min, b.min) && same(a.max, b.max) && same(p.idx, q.idx) && same(p.pos, q.pos) && same(p.nor, q.nor) && same(p.col, q.col) && same(p.uv, q.uv);
}

/** 回傳取代 draws 的清單，與每格畫之前要呼叫的 sync；湊不到兩個的原樣留著。toon 只在渲染器沒開 batch 時才湊（開了會整批一起畫，湊了反而進不去） */
export function poolDraws(draws: Draw[], { toon = true } = {}) {
  const groups: Draw[][] = [], out: Draw[] = [];
  for (const d of draws) {
    if (!((toon && d.mat.k === "toon") || d.mat.k === "basic") || (d.mat.k === "basic" && d.mat.map) || d.instances || d.range) { out.push(d); continue; }
    const g = groups.find(([x]) => x.mat === d.mat && x.cast === d.cast && x.receive === d.receive && x.castBoth === d.castBoth && x.order === d.order && sameGeo(x.geo, d.geo));
    if (g) g.push(d); else groups.push([d]);
  }
  const pools: { members: Draw[]; draw: Draw }[] = [];
  for (const members of groups) {
    if (members.length < 2) { out.push(members[0]); continue; }
    const { geo, mat, cast, receive, castBoth, order } = members[0];
    const draw: Draw = { geo, mat, cast, receive, castBoth, order, model: identity(), lazyShadow: true, instances: { count: 0, matrices: new Float32Array(members.length * 16), colors: null } };
    pools.push({ members, draw });
    out.push(draw);
  }
  function sync() {
    for (const { members, draw } of pools) {
      const many = draw.instances!, m = many.matrices;
      let n = 0, changed = false;
      for (const d of members) {
        if (d.visible === false) continue;
        const from = d.model, at = n++ * 16;
        for (let k = 0; k < 16; k++) if (m[at + k] !== from[k]) { m[at + k] = from[k]; changed = true; }
      }
      if (n !== many.count) { many.count = n; changed = true; }
      if (changed) draw.dirty = true;
    }
  }
  sync();
  return { draws: out, sync };
}
