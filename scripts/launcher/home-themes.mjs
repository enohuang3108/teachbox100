// 首頁六套配色的顏色表：形狀只存一份（第一套的），每一套只多一串顏色。讀法在 components/home-lite/palette.ts。
// shots 是每一套配色各蓋一次抓下來的場景，物件的順序都一樣，照順序把材質與顏色對起來。

const srgb = (v) => Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255);
const two = (v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0");
/** 線性的 rgb 換成六位色碼（不帶 #） */
const hexOf = (c, at = 0) => two(srgb(c[at])) + two(srgb(c[at + 1])) + two(srgb(c[at + 2]));
/** 一種材質有哪幾個顏色：順序要跟 palette.ts 的 coloursOf 一樣 */
const coloursOf = (m) => [m.top, m.left, m.right, m.color, m.checker].filter(Boolean);

/** 哪些地方用到第幾號材質（照固定的順序） */
function matRefs(raw) {
  const out = [], tree = (t) => { if (t.mesh) out.push(t.mesh.m); t.children.forEach(tree); };
  raw.statics.forEach((s) => out.push(s.m)); raw.staticInst.forEach((s) => out.push(s.m)); raw.nodes.forEach((n) => tree(n.tree));
  raw.folk.sets.forEach((s) => out.push(s.m)); out.push(...raw.toys.gacha.lids.flat(), raw.toys.gacha.paper, raw.flock.m);
  return out;
}
/** 城堡戰格式（field.mjs）的 */
function fieldRefs(raw) {
  const out = [], tree = (n) => { if (n.m !== undefined) out.push(n.m); n.children.forEach(tree); };
  raw.teams.forEach((t) => { tree(t.castle); tree(t.cannon); }); out.push(...Object.values(raw.prefabs.mats));
  return out;
}
/** 每一份各自的顏色（扭蛋、小人的衣服、方塊）：線性的 rgb 一個接一個。分開三張表：同一個黃在第一套相同、在別套可能不同 */
const tintsOf = {
  items(raw) { const out = [], tree = (t) => { if (t.mesh?.colors) out.push(...t.mesh.colors); t.children.forEach(tree); }; raw.nodes.forEach((n) => tree(n.tree)); return out; },
  folk: (raw) => raw.folk.sets.flatMap((s) => s.colors),
  flock: (raw) => [...raw.flock.blocks, ...raw.flock.drifts].flatMap((b) => b.color),
};

/** 每一套的第 i 種材質對到第一套的第幾種 */
function matTable(themes, lists, refs) {
  const base = refs[0], count = lists[0].length;
  return Object.fromEntries(themes.map((theme, t) => {
    if (refs[t].length !== base.length) throw new Error(`${theme}：用到材質的地方有 ${refs[t].length} 個，${themes[0]} 有 ${base.length} 個，場景不一樣`);
    const to = Array(count);
    base.forEach((id, i) => { if (to[id] !== undefined && to[id] !== refs[t][i]) throw new Error(`${theme}：第 ${id} 種材質對到兩種顏色`); to[id] = refs[t][i]; });
    return [theme, lists[0].map((m, id) => {
      const other = to[id] === undefined ? m : lists[t][to[id]];
      if (coloursOf(m).length !== coloursOf(other).length) throw new Error(`${theme}：第 ${id} 種材質的種類不一樣`);
      return coloursOf(other).map((c) => hexOf(c)).join("");
    }).join("")];
  }));
}
/** 第一套的顏色 → 每一套的顏色 */
function tintTable(themes, lists) {
  const maps = themes.map(() => new Map());
  for (let i = 0; i < lists[0].length; i += 3) {
    const from = hexOf(lists[0], i);
    themes.forEach((theme, t) => {
      const to = hexOf(lists[t], i), had = maps[t].get(from);
      if (had !== undefined && had !== to) throw new Error(`${theme}：${from} 對到兩種顏色（${had}、${to}）`);
      maps[t].set(from, to);
    });
  }
  return Object.fromEntries(themes.map((theme, t) => [theme, [...maps[t].values()].join("")]));
}

export function homeThemes(themes, raws) {
  for (const raw of raws) if (raw.geos.length !== raws[0].geos.length) throw new Error("每一套配色的形狀要一樣多");
  return {
    base: themes[0],
    mats: matTable(themes, raws.map((r) => r.mats), raws.map(matRefs)),
    tints: Object.fromEntries(Object.entries(tintsOf).map(([group, of]) => [group, tintTable(themes, raws.map(of))])),
    shadow: Object.fromEntries(themes.map((theme, t) => [theme, raws[t].shadowColor])),
  };
}
/** 城堡、砲台與逃跑的人偶（頂點色） */
export const fieldThemes = (themes, fields, runners) => ({
  base: themes[0],
  mats: matTable(themes, fields.map((f) => f.mats), fields.map(fieldRefs)),
  tints: { runner: tintTable(themes, runners.map((list) => list.flatMap((g) => g.col))) },
});
