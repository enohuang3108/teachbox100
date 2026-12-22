import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { morphGeo, parseGlb } from "./glb";
import { octEncode } from "./quantize";

const file = readFileSync("public/3d_model/ichiban-crayon.glb");
const parts = parseGlb(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);

describe("讀 glb 的形狀", () => {
  it("一番賞的票：五塊，封條兩塊各有 20 個變形", () => {
    expect(parts.map((p) => [p.material.name.split(" ")[0], p.pos.length / 3, p.targets.length])).toEqual([["Ink", 7560, 0], ["Blue", 7488, 0], ["Yellow", 3210, 20], ["Ink", 642, 20], ["Paper", 3852, 0]]);
    expect(parts[0].material).toMatchObject({ roughness: expect.closeTo(0.88), specular: expect.closeTo(0.06) });
    expect(parts[4].at[1]).toBeCloseTo(-0.032);
  });

  it("兩個變形各一半，頂點就在兩個的中間", () => {
    const part = parts[2], { geo, blend } = morphGeo(part), w = Array(20).fill(0); w[8] = w[9] = 0.5;
    const at = (i: number) => geo.min[i % 3] + (geo.arrays!.pos[i] / 65535) * (geo.max[i % 3] - geo.min[i % 3]);
    expect(at(1000)).toBeCloseTo(part.pos[1000], 3);
    const before = geo.version!; blend(w);
    expect(geo.version).toBe(before + 1);
    for (let i = 0; i < part.pos.length; i += 97) expect(at(i)).toBeCloseTo(part.pos[i] + (part.targets[8][i] + part.targets[9][i]) / 2, 3);
  });

  it("法線編碼：六個軸都對", () => {
    expect([...octEncode([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, -1])]).toEqual([127, 0, 0, 127, 0, 0, 127, 127]);
  });
});
