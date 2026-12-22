import { describe, expect, it } from "vitest";
import { createToon } from "@/components/cannon/toon";
import { buildLadder } from "./game";
import { plateShape, trailShape, tubeShape } from "./shapes";
import { createTable, type Table, type TableView } from "./table";
import { TUBE } from "./tubes";

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const viewOf = (n: number, more: Partial<TableView> = {}): TableView => ({ ladder: buildLadder(n, seeded(11 + n)), labels: Array(n).fill(null), loaded: n, started: [], done: [], focus: null, ...more });
/** 一格 16 毫秒往前演，到停下來（或演滿 seconds）；回傳停下來的時間與到底的人 */
function run(table: Table, view: TableView, from: number, { still = false, seconds = 60, each = (_: number) => {} } = {}) {
  const landed: number[] = [];
  for (let now = from; now < from + seconds * 1000; now += 16) {
    const shown = table.play(view, 1.4, now, still);
    landed.push(...shown.landed); each(now);
    if (!shown.busy) return { now, landed };
  }
  return { now: Infinity, landed };
}

describe("彈珠台演出", () => {
  it("沒有東西動就回報停下來，一直停著", () => {
    const table = createTable(), { now } = run(table, viewOf(5), 0);
    expect(now).toBeLessThan(5000);
    for (let i = 1; i < 20; i++) expect(table.play(viewOf(5), 1.4, now + i * 16, false).busy).toBe(false);
  });

  it.each([2, 8, 20])("%i 人一起發射：每個人都滾到底才回報一次，不會按了就到", (n) => {
    const table = createTable(), ready = run(table, viewOf(n), 0).now, first: number[] = [];
    const { landed, now } = run(table, viewOf(n, { started: Array.from({ length: n }, (_, i) => i) }), ready + 16, { each: (t) => { if (!first.length && table.trails.some((o) => o.count > 0)) first.push(t); } });
    expect([...landed].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
    expect(now - ready).toBeGreaterThan(2500);
    expect(first[0]).toBeGreaterThan(ready + 400); // 先拉彈簧、從發射管上去，才開始往下
  });

  it("減少動態：按下去就到底，木牌直接寫好", () => {
    const table = createTable(), base = viewOf(4), labels = ["甲", null, null, null];
    table.play(base, 1.4, 0, true);
    expect(table.play({ ...base, started: [2], labels }, 1.4, 16, true).landed).toEqual([2]);
    expect(table.sign(0)).toEqual({ text: "甲", angle: 0 });
  });

  it("木牌揭曉時翻一圈，翻到側面才換字", () => {
    const table = createTable(), base = viewOf(3), at = run(table, base, 0).now + 16, open = { ...base, labels: ["澆 花", null, null] };
    table.play(open, 1.4, at, false);
    expect(table.sign(0).text).toBe("？");
    table.play(open, 1.4, at + 200, false);
    expect(table.sign(0).text).toBe("？");
    expect(table.sign(0).angle).toBeGreaterThan(1.2);
    table.play(open, 1.4, at + 220, false);
    expect(table.sign(0).text).toBe("澆花");
    expect(table.sign(0).angle).toBeLessThan(-1.2);
    table.play(open, 1.4, at + 420, false);
    expect(table.sign(0).angle).toBeCloseTo(0);
    expect(table.sign(1)).toEqual({ text: "？", angle: 0 });
  });

  it("手拉的彈簧：跟著手，放開後照力道發射", () => {
    const table = createTable(), base = viewOf(3), at = run(table, base, 0).now + 16;
    table.pull(0.6, at); table.play(base, 1.4, at, false);
    expect(table.plunge).toBe(0.6);
    const rest = table.balls[0].y;
    table.pull(0, at + 16);
    table.play({ ...base, started: [0] }, 1.4, at + 20, false);
    table.play({ ...base, started: [0] }, 1.4, at + 40, false);
    expect(table.balls[0].y).toBeGreaterThan(rest + 0.3); // 馬上就上去了，機器不再自己拉一次
  });

  it("換一張格子才重蓋；人多時縮小、鏡頭只框一部分，7 人以下看整台", () => {
    const table = createTable(), few = viewOf(7), many = viewOf(20);
    run(table, few, 0);
    expect(table.builds).toBe(1);
    expect(table.frame!.h).toBeGreaterThanOrEqual(table.layout.box.h * table.layout.k * 0.99);
    run(table, many, 20_000);
    expect(table.builds).toBe(2);
    expect(table.layout.k).toBeLessThan(0.5);
    expect(table.frame!.h).toBeLessThan(table.layout.box.h * table.layout.k * 0.8);
    expect(table.trails).toHaveLength(20);
  });

  it("設定頁：最多擺 7 條，一輪示範完再重來；不給時間就排好不動", () => {
    const table = createTable();
    table.demo(20);
    expect(table.balls).toHaveLength(7);
    expect(table.balls.every((b) => b.scale > 0)).toBe(true);
    const before = table.builds;
    let moving = 0;
    for (let now = 100; now < 60_000; now += 16) if (table.demo(3, now)) moving++;
    expect(table.builds).toBeGreaterThan(before + 2);
    expect(moving).toBeLessThan((60_000 - 100) / 16 - 100); // 停著看結果時不用重畫
  });
});

describe("彈珠台的形狀", () => {
  it.each([[12, 9, 0.9, 1], [1.68, 0.94, 0.1, 0.1]])("板子跟 three.js 版的 slab 一樣：%d × %d", (w, h, thick, r) => {
    const mine = plateShape(w, h, thick, r), theirs = createToon().slab(w, h, thick, r).rotateX(Math.PI / 2).attributes.position.array as Float32Array;
    const corners = (p: ArrayLike<number>) => [...new Set(Array.from({ length: p.length / 3 }, (_, i) => [0, 1, 2].map((a) => (Math.round(p[i * 3 + a] * 1e3) / 1e3 + 0).toFixed(3)).join()))].sort();
    // 有號體積：大小一樣、而且每個面都朝外
    const volume = (p: ArrayLike<number>) => { let sum = 0; for (let i = 0; i < p.length; i += 9) sum += (p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6])) / 6; return sum; };
    expect(corners(mine)).toEqual(corners(theirs));
    expect(volume(mine)).toBeCloseTo(volume(theirs), 3);
    expect(volume(mine)).toBeGreaterThan(0);
  });

  it("管子的每個頂點離中線一個半徑，索引都在範圍裡；走過的路一段 6 個索引", () => {
    const line: [number, number][] = Array.from({ length: 30 }, (_, i) => [Math.sin(i * 0.1), -i * 0.08]), { pos, nor, idx } = tubeShape([line], TUBE);
    for (let i = 0; i < pos.length; i += 3) {
      const [x, y] = line[Math.floor(i / 3 / 18)];
      expect(Math.hypot(pos[i] - x, pos[i + 1] - y, pos[i + 2])).toBeCloseTo(TUBE, 4);
      expect(Math.hypot(nor[i], nor[i + 1], nor[i + 2])).toBeCloseTo(1, 4);
    }
    expect(Math.max(...idx)).toBe(pos.length / 3 - 1);
    expect(trailShape(line, TUBE).idx).toHaveLength(29 * 6);
  });
});
