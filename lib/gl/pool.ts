// 同一個形狀、同一種材質、各自會動的物件（24 個格子底座、瀑布的反光、直的鐵軌）合成一次重複擺放：
// 各貼一張圖的（大富翁的格子）也行：圖放成一疊。動畫照舊改每個節點，畫之前把看得到的節點矩陣抄進同一批。陰影要不要重畫由用的單元決定（lazyShadow）。
import { identity } from "./math";
import { MOST_LAYERS, type Draw, type Geo, type LambertMat } from "./renderer";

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

/** 一張圖一片的 Lambert（棋盤的格子）：圖一樣大、其他設定都是預設，就能放成一疊 */
const tileMap = ({ mat: m }: Draw) => (m.k === "lambert" && !m.transparent && !m.double && !m.checker && !m.layers && (m.opacity ?? 1) === 1 && m.map instanceof ImageBitmap ? m.map : null);
/** 同一疊：形狀一樣、圖一樣大；每片自己的顏色放進重複擺放的顏色 */
function stackTiles(draws: Draw[]) {
  const groups: Draw[][] = [], rest: Draw[] = [];
  for (const d of draws) {
    const map = !d.instances && !d.range && !d.cast ? tileMap(d) : null;
    if (!map) { rest.push(d); continue; }
    const g = groups.find((g) => { const [x] = g, m = tileMap(x)!; return g.length < MOST_LAYERS && m.width === map.width && m.height === map.height && x.receive === d.receive && x.order === d.order && sameGeo(x.geo, d.geo); });
    if (g) g.push(d); else groups.push([d]);
  }
  const stacks = groups.filter((g) => g.length > 1).map((members) => {
    const { geo, receive, order } = members[0], images = members.map((d) => tileMap(d)!);
    const mat: LambertMat = { k: "lambert", color: [1, 1, 1], layers: { images, of: new Int32Array(members.length) } };
    return { members, draw: { geo, mat, cast: false, receive, order, model: identity(), lazyShadow: true, instances: { count: 0, matrices: new Float32Array(members.length * 16), colors: new Float32Array(members.length * 3) } } satisfies Draw };
  });
  return { stacks, rest: [...rest, ...groups.filter((g) => g.length === 1).flat()] };
}

/** 回傳取代 draws 的清單，與每格畫之前要呼叫的 sync；湊不到兩個的原樣留著。toon 只在渲染器沒開 batch 時才湊（開了會整批一起畫，湊了反而進不去） */
export function poolDraws(draws: Draw[], { toon = true } = {}) {
  const { stacks, rest } = stackTiles(draws), groups: Draw[][] = [], out: Draw[] = stacks.map((s) => s.draw);
  for (const d of rest) {
    if (!((toon && d.mat.k === "toon") || d.mat.k === "basic") || (d.mat.k === "basic" && d.mat.map) || d.instances || d.range) { out.push(d); continue; }
    const g = groups.find(([x]) => x.mat === d.mat && x.cast === d.cast && x.receive === d.receive && x.castBoth === d.castBoth && x.order === d.order && sameGeo(x.geo, d.geo));
    if (g) g.push(d); else groups.push([d]);
  }
  const pools: { members: Draw[]; draw: Draw }[] = [...stacks];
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
      const { colors } = many, of = draw.mat.k === "lambert" ? draw.mat.layers!.of : null;
      for (const [i, d] of members.entries()) {
        if (d.visible === false) continue;
        if (of) of[n] = i;
        if (colors) for (let k = 0; k < 3; k++) { const c = (d.mat as LambertMat).color[k]; if (colors[n * 3 + k] !== Math.fround(c)) { colors[n * 3 + k] = c; changed = true; } }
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
