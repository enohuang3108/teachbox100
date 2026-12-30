import { createPacker } from "../pack.mjs";

export function packShapes(shapes, extra = {}) {
  const packer = createPacker({ flat: true, compress: true }), items = [];
  let tris = 0;
  for (const s of shapes) {
    const { position, normal, color, uv } = s.g.attributes, idx = s.g.index;
    const geo = packer.encodeGeo({ pos: position.array, nor: normal.array, idx: idx ? Array.from(idx.array) : null, col: color?.itemSize === 3 ? color.array : null, uv: s.uv ? uv.array : null, smooth: s.smooth });
    for (const k of ["min", "max"]) geo[k] = geo[k].map((v) => Math.round(v * 1e6) / 1e6);
    items.push({ t: "d", m: 0, cast: false, receive: false, geo, h: s.h, end: packer.offset }); tris += geo.i / 3;
  }
  return { ...packer.finish({ version: 1, mats: [], items, ...extra }), items, tris };
}
