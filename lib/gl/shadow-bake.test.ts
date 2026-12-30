import { describe, expect, it } from "vitest";
import { identity } from "./math";
import type { Draw } from "./renderer";
import { createShadowBake } from "./shadow-bake";

const draw = (more: object = {}) => ({ geo: {}, mat: {}, model: identity(), cast: true, receive: false, ...more }) as unknown as Draw;
const nudge = (d: Draw) => { d.model[12] += 1; };

describe("陰影圖哪些可以留著用", () => {
  it("沒動的只存一次；會動的每次都補畫，它一開始動時底圖要重存（把它拿掉）", () => {
    const bake = createShadowBake(), still = draw(), train = draw(), all = [still, train];
    expect(bake.sort(all)).toEqual({ rebake: true, statics: all, movers: [] });
    nudge(train);
    expect(bake.sort(all)).toEqual({ rebake: true, statics: [still], movers: [train] });
    nudge(train);
    expect(bake.sort(all)).toEqual({ rebake: false, statics: [], movers: [train] });
    // 停一下也還是補畫，底圖不用重存
    expect(bake.sort(all)).toEqual({ rebake: false, statics: [], movers: [train] });
  });
  it("東西出現、消失、換形狀、換重複擺放的矩陣，都不會留著舊影子", () => {
    const bake = createShadowBake(), a = draw(), b = draw(), herd = draw({ instances: { count: 2 } });
    bake.sort([a]);
    expect(bake.sort([a, b]).rebake).toBe(true);
    expect(bake.sort([a, b]).rebake).toBe(false);
    expect(bake.sort([b])).toMatchObject({ rebake: true, statics: [b] });
    (b as { geo: object }).geo = {};
    expect(bake.sort([b])).toMatchObject({ rebake: true, movers: [b] });
    bake.sort([b, herd]);
    bake.touch(herd);
    expect(bake.sort([b, herd]).movers).toContain(herd);
    herd.instances!.count = 1;
    expect(bake.sort([b, herd]).movers).toContain(herd);
  });
  it("會動的消失不用重存底圖；停很久的，下次重存時收進去", () => {
    const bake = createShadowBake(), a = draw(), b = draw(), c = draw();
    bake.sort([a, b, c]); nudge(b); nudge(c); bake.sort([a, b, c]);
    expect(bake.sort([a, b])).toEqual({ rebake: false, statics: [], movers: [b] });
    for (let i = 0; i < 80; i++) expect(bake.sort([a, b]).rebake).toBe(false);
    expect(bake.sort([a, b, draw()])).toMatchObject({ rebake: true, movers: [] });
  });
  it("光源或大小換了，全部重來", () => {
    const bake = createShadowBake(), a = draw();
    bake.sort([a]); bake.reset();
    expect(bake.sort([a])).toMatchObject({ rebake: true, statics: [a] });
  });
  it("光換了還記得誰在動：不會先存進底圖、下一次又重存", () => {
    const bake = createShadowBake(), still = draw(), train = draw(), all = [still, train];
    bake.sort(all); nudge(train); bake.sort(all);
    bake.reset(); nudge(train);
    expect(bake.sort(all)).toEqual({ rebake: true, statics: [still], movers: [train] });
    nudge(train);
    expect(bake.sort(all).rebake).toBe(false);
  });
});
