import { describe, expect, it } from "vitest";
import { createBatch, fits, isPlain, pieces, ROW, writeRow } from "./batch";
import { identity } from "./math";
import type { Draw, Geo, ToonMat } from "./renderer";

const mat = (more: Partial<ToonMat> = {}): ToonMat => ({ k: "toon", top: [1, 0, 0], left: [0, 1, 0], right: [0, 0, 1], brick: 0, ao: 0, aoBase: 0, crack: 0, shade: 1, tint: 0, pane: [0, 0, 0], hole: [0, 0, 0], depth: 0, ...more });
/** 一個三角形；mark 讓頂點看得出是誰的 */
const geo = (mark: number): Geo => ({ v: 3, i: 3, min: [0, 0, 0], max: [1, 1, 1], big: false, pos: 0, nor: 0, idx: 0, arrays: { pos: new Uint16Array(9).fill(mark), nor: new Int8Array(6), idx: new Uint16Array([0, 1, 2]) } });
const draw = (mark: number, more: object = {}) => ({ geo: geo(mark), mat: mat(), model: identity(), cast: true, receive: true, ...more }) as Draw;
const nobody = new WeakSet<Draw>();

/** 記下送給顯示卡的東西 */
function card() {
  const log = { index: [] as Uint32Array[], drawn: [] as number[], rows: [] as [number, number][], vertices: new Uint8Array(0) };
  const known = { ARRAY_BUFFER: 1, ELEMENT_ARRAY_BUFFER: 2 };
  const gl = new Proxy({
    ...known,
    createBuffer: () => ({}), createVertexArray: () => ({}), createTexture: () => ({}),
    bufferData(target: number, data: ArrayBuffer | Uint32Array) { if (target === 2) log.index.push(data as Uint32Array); else log.vertices = new Uint8Array((data as ArrayBuffer).slice(0)); },
    bufferSubData(_t: number, at: number, data: Uint8Array) { log.vertices.set(data, at); },
    texSubImage2D(...a: number[]) { log.rows.push([a[3], a[5]]); },
    drawElements(_m: number, count: number) { log.drawn.push(count); },
  } as Record<string, unknown>, { get: (t, k: string) => t[k] ?? (/^[A-Z_0-9]+$/.test(k) ? 0 : () => {}) }) as unknown as WebGL2RenderingContext;
  const batch = createBatch(gl, (g) => ({ pos: g.arrays!.pos, nor: g.arrays!.nor, idx: g.arrays!.idx, col: null }));
  /** 畫出來的三角形各是誰的、用第幾列 */
  const seen = () => { const u = new Uint16Array(log.vertices.buffer), last = log.index.at(-1)!; return [...last].filter((_, i) => i % 3 === 0).map((v) => [u[v * 8], u[v * 8 + 3]]); };
  return { batch, log, seen, frame(list: Draw[]) { batch.sync(list); batch.draw("主", list, null); } };
}

describe("很多物件一次畫完", () => {
  it("照順序畫；成員沒變就不重排索引，只送變了的那幾列", () => {
    const { log, seen, frame } = card(), all = [draw(10), draw(20), draw(30)];
    frame(all);
    expect(seen()).toEqual([[10, 0], [20, 1], [30, 2]]);
    log.rows.length = 0;
    frame(all);
    expect(log.index).toHaveLength(1);
    expect(log.rows).toEqual([]);
    all[1].model[12] = 5;
    frame(all);
    expect(log.rows).toEqual([[1, 1]]);
    expect(log.drawn).toEqual([9, 9, 9]);
  });
  it("東西出現、消失、換位、換形狀都跟上", () => {
    const { seen, frame } = card(), [a, b, c] = [draw(10), draw(20), draw(30)];
    frame([a, b]); frame([c, a]);
    expect(seen().map(([mark]) => mark)).toEqual([30, 10]);
    a.geo = geo(77);
    frame([c, a]);
    expect(seen().map(([mark]) => mark)).toEqual([30, 77]);
  });
  it("一直換新的東西（碎石）不會越堆越多", () => {
    const { log, frame, seen } = card(), keep = draw(5);
    for (let i = 0; i < 6000; i++) frame([keep, draw(100 + (i % 50))]);
    expect(log.vertices.length / 16).toBeLessThan(20_000);
    expect(seen()[0][0]).toBe(5);
  });
  it("重複擺放的每一份各佔一列", () => {
    const { seen, frame } = card(), matrices = new Float32Array(32);
    matrices.set(identity()); matrices.set(identity(), 16); matrices[28] = 9;
    const herd = draw(40, { instances: { count: 2, matrices, colors: null } });
    frame([herd, draw(50)]);
    expect(seen()).toEqual([[40, 0], [40, 1], [50, 2]]);
    const row = new Float32Array(ROW * 4);
    writeRow(row, 0, herd, 1);
    expect([row[12], row[13 * 4 + 3]]).toEqual([9, 0]); // 整組沒有另外擺：直接放這一份的矩陣
    herd.model[12] = 5;
    writeRow(row, 0, herd, 1);
    expect([row[12], row[56 + 12], row[13 * 4 + 3]]).toEqual([5, 9, 1]);
  });
  it("一群各自會動的（crowd）：第一份沒動，後面的動了、換顏色都跟上", () => {
    const { log, frame } = card(), matrices = new Float32Array([...identity(), ...identity(), ...identity()]), colors = new Float32Array(9).fill(1);
    const herd = draw(40, { crowd: "alike", instances: { count: 3, matrices, colors } });
    expect(fits(herd, new WeakSet([herd]))).toBe(true);
    frame([herd]); log.rows.length = 0;
    frame([herd]);
    expect(log.rows).toEqual([]);
    matrices[32 + 12] = 4; frame([herd]);
    expect(log.rows).toEqual([[2, 1]]);
    colors[3] = 0.5; frame([herd]);
    expect(log.rows.at(-1)).toEqual([1, 1]);
    herd.model[12] = 3; frame([herd]);
    expect(log.rows.at(-1)).toEqual([0, 3]);
  });
  it("藏起來、再出現：索引不重排，那幾列寫成 0 再寫回去", () => {
    const { log, frame } = card(), all = [draw(10), draw(20), draw(30)];
    frame(all); log.rows.length = 0;
    all[1].visible = false; frame(all); frame(all);
    expect(log.rows).toEqual([[1, 1]]);
    all[1].visible = true; frame(all);
    expect(log.rows).toEqual([[1, 1], [1, 1]]);
    expect(log.index).toHaveLength(1);
  });
  it("鏡頭外的大段落跳過，小空隙接起來，段數有上限；看得到的一個都不能少", () => {
    const big = 10_000;
    expect(pieces([big, big, big], [true, true, true])).toEqual([[0, 3 * big]]);
    expect(pieces([big, big, big], [true, false, true])).toEqual([[0, big], [2 * big, big]]);
    expect(pieces([big, 30, big], [true, false, true])).toEqual([[0, 2 * big + 30]]);
    expect(pieces([big, big], [false, false])).toEqual([]);
    const sizes = Array.from({ length: 40 }, (_, i) => 7000 + i * 30), shown = sizes.map((_, i) => i % 2 === 0), runs = pieces(sizes, shown);
    expect(runs.length).toBeLessThanOrEqual(5);
    let at = 0;
    sizes.forEach((n, i) => { if (shown[i]) expect(runs.some(([from, count]) => from <= at && from + count >= at + n)).toBe(true); at += n; });
  });
  it("會變形、只畫一段、動過的重複擺放、別的材質不收", () => {
    expect(fits(draw(1), nobody)).toBe(true);
    expect(fits(draw(1, { range: { start: 0, count: 3 } }), nobody)).toBe(false);
    expect(fits(draw(1, { geo: { ...geo(1), version: 0 } }), nobody)).toBe(false);
    expect(fits(draw(1, { mat: { k: "basic", color: [1, 1, 1] } }), nobody)).toBe(false);
    const herd = draw(1, { instances: { count: 2, matrices: new Float32Array(32), colors: null } });
    expect(fits(herd, nobody)).toBe(true);
    expect(fits(herd, new WeakSet([herd]))).toBe(false);
  });
  it("有磚紋、窗格、裂痕、格紋、裂痕色的不能走精簡的 shader", () => {
    expect(isPlain(draw(1))).toBe(true);
    for (const more of [{ brick: 1 }, { pane: [0.2, 0.3, 0.1] as [number, number, number] }, { crack: 0.5 }, { checker: [1, 1, 1, 2] as [number, number, number, number] }]) expect(isPlain(draw(1, { mat: mat(more) }))).toBe(false);
    expect(isPlain(draw(1, { geo: { ...geo(1), colored: true } }))).toBe(false);
    expect(isPlain(draw(1, { geo: { ...geo(1), colored: true }, mat: mat({ tint: 1 }) }))).toBe(true);
  });
});
