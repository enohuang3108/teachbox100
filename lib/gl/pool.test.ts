import { describe, expect, it, vi } from "vitest";
import { identity } from "./math";
import type { BasicMat, Draw, Geo, LambertMat } from "./renderer";
import { poolDraws } from "./pool";

const geo = (x = 0): Geo => ({ v: 3, i: 3, min: [0, 0, 0], max: [1, 1, 1], big: false, pos: 0, nor: 0, idx: 0, arrays: { pos: new Uint16Array([x, 0, 0, 1, 0, 0, 0, 1, 0]), nor: null, idx: new Uint16Array([0, 1, 2]) } });
const red: BasicMat = { k: "basic", color: [1, 0, 0] }, blue: BasicMat = { k: "basic", color: [0, 0, 1] };
const at = (x: number, mat = red, shape = geo(), cast = true): Draw => { const model = identity(); model[12] = x; return { geo: shape, mat, model, cast, receive: true }; };

describe("同形物件合成一次繪製", () => {
  it("同形同材質合成一批，其餘原樣留著", () => {
    const other = at(3, blue), shape = at(4, red, geo(9)), flat = at(5, red, geo(), false);
    const { draws } = poolDraws([at(1), at(2), other, shape, flat]);
    expect(draws).toHaveLength(4);
    expect(draws).toEqual(expect.arrayContaining([other, shape, flat]));
    expect(draws.find((d) => d.instances)?.instances?.count).toBe(2);
  });
  it("節點動了、藏起來都跟著；沒動就不重新上傳", () => {
    const a = at(1), b = at(2), { draws, sync } = poolDraws([a, b]), pool = draws[0];
    pool.dirty = false; sync();
    expect(pool.dirty).toBe(false);
    b.model[12] = 7; sync();
    expect(pool.dirty).toBe(true);
    expect(pool.instances!.matrices[16 + 12]).toBe(7);
    a.visible = false; sync();
    expect(pool.instances!.count).toBe(1);
    expect(pool.instances!.matrices[12]).toBe(7);
  });
  it("各貼一張圖的格子放成一疊；翻面、藏起來時圖與顏色跟著那一片走，圖不一樣大的不合", () => {
    class Bitmap { constructor(public width: number, public height: number) {} }
    vi.stubGlobal("ImageBitmap", Bitmap);
    const tile = (x: number, size = 256): Draw => ({ ...at(x, undefined, geo(), false), mat: { k: "lambert", color: [x / 10, 0, 0], map: new Bitmap(size, size) as unknown as ImageBitmap } });
    const tiles = [tile(1), tile(2), tile(3)], big = tile(4, 512), { draws, sync } = poolDraws([...tiles, big]);
    expect(draws).toHaveLength(2);
    expect(draws).toContain(big);
    const pool = draws.find((d) => d.instances)!, { images, of } = (pool.mat as LambertMat).layers!;
    expect(images).toEqual(tiles.map((d) => (d.mat as LambertMat).map));
    tiles[0].visible = false; sync();
    expect([...of].slice(0, 2)).toEqual([1, 2]);
    expect(pool.instances!.count).toBe(2);
    expect(pool.instances!.colors![0]).toBeCloseTo(0.2);
    vi.unstubAllGlobals();
  });
});
