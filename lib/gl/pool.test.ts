import { describe, expect, it } from "vitest";
import { identity } from "./math";
import type { BasicMat, Draw, Geo } from "./renderer";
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
});
