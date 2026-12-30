import { describe, expect, it } from "vitest";
import { identity, invert, lookAt, multiply, ortho, transform, type V3 } from "./math";
import { shadowRect, type Draw } from "./renderer";

const SIZE = 1024;
const light = multiply(identity(), ortho(identity(), -20, 20, 20, -20, 1, 100), invert(identity(), lookAt(identity(), [30, 40, 20], [0, 0, 0])));
const at = ([x, y, z]: V3, scale = 1, c: V3 = [0, 0, 0], r = 2) => {
  const model = identity();
  model[0] = model[5] = model[10] = scale; model[12] = x; model[13] = y; model[14] = z;
  return { model, bounds: { c, r } } as unknown as Draw;
};

describe("會飄的東西在陰影圖上佔哪一塊", () => {
  it("整顆包圍球都在裡面，而且沒有大到整張", () => {
    const spot: V3 = [4, 6, -3], scale = 1.5, r = 2 * scale, [x0, y0, x1, y1] = shadowRect(light, [at(spot, scale)], SIZE);
    for (let i = 0; i < 400; i++) {
      const a = i * 2.4, h = 1 - (2 * i) / 399, k = Math.sqrt(1 - h * h);
      const [px, py] = transform(light, [spot[0] + r * k * Math.cos(a), spot[1] + r * h, spot[2] + r * k * Math.sin(a)]);
      const [u, v] = [((px + 1) / 2) * SIZE, ((py + 1) / 2) * SIZE];
      expect(u >= x0 && u <= x1 && v >= y0 && v <= y1).toBe(true);
    }
    expect((x1 - x0) * (y1 - y0)).toBeLessThan(SIZE * SIZE * 0.1);
  });
  it("好幾個就取合起來的範圍，不會超出陰影圖", () => {
    const [a, b] = [at([0, 0, 0]), at([10, 0, 0])], [ra, rb, both] = [[a], [b], [a, b]].map((d) => shadowRect(light, d, SIZE));
    expect(both).toEqual([Math.min(ra[0], rb[0]), Math.min(ra[1], rb[1]), Math.max(ra[2], rb[2]), Math.max(ra[3], rb[3])]);
    const [x0, y0, x1, y1] = shadowRect(light, [at([0, 0, 0], 100)], SIZE);
    expect([x0, y0, x1, y1]).toEqual([0, 0, SIZE, SIZE]);
  });
  it("沒有包圍球就當成整張；都沒有東西就是空的", () => {
    expect(shadowRect(light, [{ model: identity() } as unknown as Draw], SIZE)).toEqual([0, 0, SIZE, SIZE]);
    const [x0, , x1] = shadowRect(light, [], SIZE);
    expect(x1 <= x0).toBe(true);
  });
});
