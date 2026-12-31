import { describe, expect, it } from "vitest";
import { MAX_ANIMALS } from "./herd";
import { BEASTS, DEMO, HILLS, ROCKS, SPECIES, STREAM, TREES, arrivals, createMeadow, trackOf, type Pose } from "./meadow";

const FPS = 60;
const play = { count: 0, alert: false, scares: 0, demo: false };
/** 身體用前後兩個圓代表 */
const circles = (p: Pose, i: number) => {
  const { size } = BEASTS[i], { half, r } = SPECIES[p.kind].body;
  return [-1, 1].map((s) => ({ x: p.x + Math.cos(p.turn) * half * size * s, z: p.z - Math.sin(p.turn) * half * size * s, r: r * size }));
};
/** 兩隻離多遠；羊在橋上、鴨在橋下不算 */
function away(a: Pose, i: number, b: Pose, j: number) {
  if (Math.abs(a.y - b.y) > 1.2) return 9;
  const u = SPECIES[a.kind].body, v = SPECIES[b.kind].body;
  const r = u.r * BEASTS[i].size + v.r * BEASTS[j].size;
  const ax = Math.cos(a.turn) * u.half * BEASTS[i].size, az = -Math.sin(a.turn) * u.half * BEASTS[i].size;
  const bx = Math.cos(b.turn) * v.half * BEASTS[j].size, bz = -Math.sin(b.turn) * v.half * BEASTS[j].size;
  let min = Infinity;
  for (let m = -1; m <= 1; m += 2) for (let n = -1; n <= 1; n += 2) {
    const x = a.x - b.x + m * ax - n * bx, z = a.z - b.z + m * az - n * bz;
    min = Math.min(min, x * x + z * z);
  }
  return Math.sqrt(min) - r;
}
const toBox = (x: number, z: number, b: { x: number; z: number; w: number; d: number }) =>
  Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.z - z, 0, z - b.z - b.d));

/** 離樹、石頭、台地、溪的邊還有多遠；負的就是穿過去 */
function clearance(p: Pose, i: number) {
  if (SPECIES[p.kind].swims) return STREAM.width / 2 - Math.max(...circles(p, i).map((c) => Math.abs(c.x - STREAM.x) + c.r));
  const bank = p.y > 0.05 ? Infinity : Math.min(...circles(p, i).map((c) => Math.abs(c.x - STREAM.x) - STREAM.width / 2 - c.r * 0.5));
  return Math.min(bank, ...circles(p, i).flatMap((c) => [
    ...TREES.map(([x, z, s]) => Math.hypot(c.x - x, c.z - z) - s * 0.2 - c.r),
    ...ROCKS.map(([x, z, s]) => Math.hypot(c.x - x, c.z - z) - s * 0.9 - c.r),
    ...HILLS.map((h) => toBox(c.x, c.z, h) - c.r * 0.9),
  ]));
}

/** 跑一段，每一格交給 look */
function run(meadow: ReturnType<typeof createMeadow>, seconds: number, look: (poses: Pose[], t: number) => void = () => {}) {
  for (let f = 0; f < seconds * FPS; f++) {
    meadow.step(1 / FPS);
    look(meadow.poses(), f / FPS);
  }
}
/** 固定的亂數，紅了才重現得出來 */
const diceOf = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const start = (dice = diceOf(1)) => {
  const meadow = createMeadow({ dice });
  meadow.change({ count: 0, alert: false, scares: 0, demo: false });
  run(meadow, 15);
  return meadow;
};
const seen = (meadow: ReturnType<typeof createMeadow>) => meadow.poses().filter((p) => p.visible).length;

describe("草地上的動物", () => {
  it("示範固定，開始只預取下一隻，晚到的從起點走，後面的不用等", () => {
    const asked = new Set<string>(), loaded = new Set<string>();
    const m = createMeadow({ dice: () => 0, ready: (kind) => { asked.add(kind); return loaded.has(kind); } });
    expect(asked).toEqual(new Set(DEMO.map((i) => BEASTS[i].kind)));
    expect(seen(m)).toBe(0);
    asked.clear();
    m.change(play);
    expect([...asked]).toEqual(["sheep"]);
    loaded.add("duck");
    m.change({ ...play, count: 2 });
    run(m, 4);
    expect(m.poses()[1].visible).toBe(true);
    expect(m.poses()[0].visible).toBe(false);
    loaded.add("sheep");
    m.refresh();
    m.step(1 / FPS);
    const p = m.poses()[0];
    expect(p.visible).toBe(true);
    expect(p.x).toBeCloseTo(BEASTS[0].road[0][0]);
    expect(p.z).toBeCloseTo(BEASTS[0].road[0][1]);
  });

  it("減少動態也等模型，嚇跑後到的不能冒出來", () => {
    let loaded = false;
    const m = createMeadow({ still: true, ready: () => loaded });
    m.change({ ...play, count: 2 });
    expect(seen(m)).toBe(0);
    loaded = true;
    m.refresh();
    expect(seen(m)).toBe(2);
    m.change({ ...play, scares: 1 });
    m.refresh();
    expect(seen(m)).toBe(0);
  });

  it("設定頁有幾隻示範，開始之後走光", () => {
    const meadow = createMeadow();
    expect(seen(meadow)).toBe(DEMO.length);
    meadow.change({ count: 0, alert: false, scares: 0, demo: false });
    run(meadow, 12);
    expect(seen(meadow), meadow.modes().join()).toBe(0);
  });

  it.each([0, 0.99, ...Array.from({ length: 12 }, (_, i) => 1009 * (i + 1))])("一隻一隻來，走到位置停下來；一路上不撞樹、石頭、台地，也不掉進溪裡，彼此不重疊（順序 %i）", (seed) => {
    const meadow = start(seed < 1 ? () => seed : diceOf(seed)), worst = { wall: [9, -1, 0, 0], each: [9, -1, -1, 0] };
    let t0 = 0;
    for (let count = 1; count <= BEASTS.length; count++) {
      meadow.change({ count, alert: false, scares: 0, demo: false });
      run(meadow, 7 + count, (poses, t) => poses.forEach((p, i) => {
        if (!p.visible) return;
        const wall = clearance(p, i);
        if (wall < worst.wall[0]) worst.wall = [wall, i, p.x, p.z];
        poses.forEach((q, j) => {
          if (j <= i || !q.visible) return;
          const d = away(p, i, q, j);
          if (d < worst.each[0]) worst.each = [d, i, j, t0 + t];
        });
      }));
      t0 += 7 + count;
    }
    run(meadow, 60, (poses, t) => poses.forEach((p, i) => poses.forEach((q, j) => {
      if (j <= i) return;
      const d = away(p, i, q, j);
      if (d < worst.each[0]) worst.each = [d, i, j, t0 + t];
    })));
    if (seed < 1) expect(meadow.poses().map((p) => p.kind)).toEqual(BEASTS.map((b) => seed && b.alternate ? b.alternate : b.kind));
    expect(seen(meadow)).toBe(BEASTS.length);
    expect(new Set(meadow.modes())).toEqual(new Set(["stay"]));
    expect(worst.wall[0], `最近的一次 ${worst.wall}`).toBeGreaterThan(0);
    expect(worst.each[0], `最近的一次 ${worst.each}`).toBeGreaterThan(0);
  });

  it("太吵先抬頭停住，安靜下來就留著", () => {
    const meadow = start();
    meadow.change({ count: 5, alert: false, scares: 0, demo: false });
    run(meadow, 40);
    meadow.change({ count: 5, alert: true, scares: 0, demo: false });
    run(meadow, 0.5);
    const before = meadow.poses().map((p) => [p.x, p.z]);
    expect(meadow.poses().filter((p) => p.visible).every((p) => p.up > 0.9 && p.graze < 0.05)).toBe(true);
    run(meadow, 1);
    expect(meadow.poses().map((p) => [p.x, p.z])).toEqual(before);
    meadow.change({ count: 5, alert: false, scares: 0, demo: false });
    run(meadow, 5);
    expect(seen(meadow)).toBe(5);
  });

  it.each([0, 0.99])("嚇到就沿原路跑光，路上不撞東西；安靜之後再回來 %s", (roll) => {
    const meadow = start(() => roll);
    meadow.change({ count: 12, alert: false, scares: 0, demo: false });
    run(meadow, 90);
    expect(seen(meadow)).toBe(12);
    meadow.change({ count: 0, alert: false, scares: 1, demo: false });
    let worst = [9, -1, 0, 0], last = 0, bump = [9, -1, -1, 0];
    run(meadow, 6, (poses, t) => poses.forEach((p, i) => {
      if (!p.visible) return;
      last = t;
      poses.forEach((q, j) => {
        const d = j > i && q.visible ? away(p, i, q, j) : 9;
        if (d < bump[0]) bump = [d, i, j, t];
      });
      const wall = clearance(p, i);
      if (wall < worst[0]) worst = [wall, i, p.x, p.z];
    }));
    expect(seen(meadow)).toBe(0);
    expect(last).toBeLessThan(5);
    expect(worst[0], `最近的一次 ${worst}`).toBeGreaterThan(-0.15);
    // 擠在一起跑可以，不能疊成一隻
    expect(bump[0], `最近的一次 ${bump}`).toBeGreaterThan(-0.4);
    meadow.change({ count: 1, alert: false, scares: 1, demo: false });
    run(meadow, 14);
    expect(seen(meadow)).toBe(1);
  });

  it("十三種動物，每種一兩隻，熊只有一隻", () => {
    const kinds = BEASTS.flatMap((b) => b.alternate ? [b.kind, b.alternate] : [b.kind]);
    expect(new Set(kinds)).toEqual(new Set(Object.keys(SPECIES)));
    expect(new Set(kinds).size).toBe(13);
    for (const kind of kinds) expect(kinds.filter((k) => k === kind).length).toBeLessThanOrEqual(2);
    expect(kinds.filter((k) => k === "bear")).toHaveLength(1);
    expect(BEASTS).toHaveLength(MAX_ANIMALS);
  });

  it("來的順序隨機：每一隻剛好一次、熊最後，第一隻不固定", () => {
    const dice = diceOf(5), orders = Array.from({ length: 200 }, () => arrivals(dice));
    for (const order of orders) {
      expect([...order].sort((a, b) => a - b)).toEqual(BEASTS.map((_, i) => i));
      expect(BEASTS[order[order.length - 1]].kind).toBe("bear");
    }
    expect(new Set(orders.map((o) => BEASTS[o[0]].kind)).size).toBeGreaterThanOrEqual(5);
  });

  it("嚇跑之後重抽，下一輪的順序不一樣", () => {
    const meadow = start(), rounds: string[] = [];
    for (let scares = 0; scares < 4; scares++) {
      const came: number[] = [];
      for (let count = 1; count <= 5; count++) {
        meadow.change({ count, alert: false, scares, demo: false });
        run(meadow, 3);
        meadow.poses().forEach((p, i) => p.visible && !came.includes(i) && came.push(i));
      }
      rounds.push(came.join());
      meadow.change({ count: 0, alert: false, scares: scares + 1, demo: false });
      run(meadow, 8);
    }
    expect(new Set(rounds).size).toBeGreaterThan(1);
  });

  it("一按開始就安靜：示範的還在走回去，第一隻不管是誰都不會撞上", () => {
    const met: string[] = [], seen = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const dice = diceOf(seed * 7919), meadow = createMeadow({ dice });
      meadow.change({ count: 0, alert: false, scares: 0, demo: false });
      run(meadow, 6);
      meadow.change({ count: 1, alert: false, scares: 0, demo: false });
      let worst = 9, pair = "";
      run(meadow, 8, (poses) => {
        const modes = meadow.modes(), coming = modes.map((m) => m === "enter");
        coming.forEach((yes, i) => yes && seen.add(i));
        poses.forEach((p, i) => poses.forEach((q, j) => {
          if (j === i || !coming[i] || !p.visible || !q.visible) return;
          const d = away(p, i, q, j);
          if (d < worst) [worst, pair] = [d, `${i}/${j}`];
        }));
      });
      if (worst <= 0) met.push(`${pair} ${worst.toFixed(2)}`);
    }
    expect([...new Set(met)]).toEqual([]);
    expect(seen.size).toBeGreaterThan(4);
  });

  it.each([0, 0.99])("逃跑時兔子和青蛙連跳、鴨子和水獺不離開溪、熊最慢 %s", (roll) => {
    const meadow = start(() => roll), far = BEASTS.map(() => 0), was: (Pose | null)[] = BEASTS.map(() => null), hops = BEASTS.map(() => 0), high = BEASTS.map(() => 0);
    const land = BEASTS.map(() => true);
    meadow.change({ count: 12, alert: false, scares: 0, demo: false });
    run(meadow, 90);
    meadow.change({ count: 0, alert: false, scares: 1, demo: false });
    run(meadow, 6, (poses) => poses.forEach((p, i) => {
      const w = was[i];
      if (p.visible && w) far[i] = Math.max(far[i], Math.hypot(p.x - w.x, p.z - w.z) * FPS);
      high[i] = Math.max(high[i], p.lift);
      const down = p.legs.every((leg) => leg.down);
      if (p.visible && down && !land[i]) hops[i]++;
      land[i] = down;
      if (p.visible && SPECIES[p.kind].swims) expect(Math.abs(p.x - STREAM.x)).toBeLessThan(STREAM.width / 2);
      was[i] = p.visible ? { ...p } : null;
    }));
    const bear = BEASTS.findIndex((b) => b.kind === "bear"), rabbit = BEASTS.findIndex((b) => b.kind === "rabbit");
    expect(Math.min(...far)).toBe(far[bear]);
    expect(hops[rabbit]).toBeGreaterThanOrEqual(4);
    expect(high[rabbit]).toBeGreaterThan(1);
  });

  it.each(BEASTS.flatMap(({ kind, alternate }, i) => [
    [kind, i, 0] as const, ...(alternate ? [[alternate, i, 0.99] as const] : []),
  ]).filter(([kind]) => !SPECIES[kind].swims))(
    "%s 在第 %i 條路走路與奔跑時，踩在地上的腳不會滑",
    (kind, index, roll) => {
      const { hip, legX, step, scale, run: gallop } = SPECIES[kind], k = scale * BEASTS[index].size, meadow = createMeadow({ only: index, dice: () => roll });
      meadow.change({ count: 0, alert: false, scares: 0, demo: false });
      run(meadow, 15);
      const slip = { walk: 0, run: 0 }, held = new Map<number, [number, number]>();
      let last: [number, number] | null = null;
      const feet = (gait: "walk" | "run", least: number) => (poses: Pose[]) => {
        const p = poses[index], speed = last ? Math.hypot(p.x - last[0], p.z - last[1]) * FPS : 0;
        last = [p.x, p.z];
        p.legs.forEach((leg, n) => {
          if (!p.visible || speed < least || !leg.down) return void held.delete(n);
          // 樞軸跟著身體俯仰，腳踝在腿的另一頭
          const c = Math.cos(p.pitch), s = Math.sin(p.pitch);
          const along = ((n < 2 ? legX : -legX) * c - hip * s + Math.sin(leg.angle + p.pitch) * leg.length) * k;
          const x = p.x + Math.cos(p.turn) * along, z = p.z - Math.sin(p.turn) * along, was = held.get(n);
          if (!was) return void held.set(n, [x, z]);
          slip[gait] = Math.max(slip[gait], Math.hypot(x - was[0], z - was[1]));
        });
      };
      meadow.change({ count: 12, alert: false, scares: 0, demo: false });
      run(meadow, 30, feet("walk", 1));
      expect(meadow.modes()[index]).toBe("stay");
      expect(meadow.poses()[index].kind).toBe(kind);
      meadow.change({ count: 0, alert: false, scares: 1, demo: false });
      held.clear();
      run(meadow, 4, feet("run", gallop.speed * 0.4));
      // 整隻羊長 3.4：滑 0.31 以內看不出來。轉彎時腳本來就會跟著身體轉一點
      expect(slip.walk).toBeLessThan(Math.max(0.31, step * k * 0.5));
      expect(slip.run).toBeLessThan(Math.max(0.31, gallop.step * k * 0.7));
    },
  );

  it("減少動態：直接出現、直接消失，不走路", () => {
    const meadow = createMeadow({ still: true });
    meadow.change({ count: 3, alert: false, scares: 0, demo: false });
    expect(seen(meadow)).toBe(3);
    meadow.change({ count: 0, alert: false, scares: 1, demo: false });
    expect(seen(meadow)).toBe(0);
  });

  it("路是連續的，走到底就是最後一點", () => {
    for (const { road } of BEASTS) {
      const track = trackOf(road), end = track.at(track.length), [x, z] = road[road.length - 1];
      expect(Math.hypot(end.x - x, end.z - z)).toBeLessThan(0.01);
    }
  });
});
