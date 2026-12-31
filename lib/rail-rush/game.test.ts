import { describe, expect, it } from "vitest";
import { BRIDGE, BRIDGE_STAGE, COLS, MARGIN_X, MARGIN_Y, ROWS, RULES, SPEEDS, STAGE_OPTIONS, SUPPLY, arrive, boardOf, costOf, createGame, goalTrack, isWater, key, nearestStages, obstacleAt, onBoard, passed, placeableCells, railsLeft, stepMs, tap, tick, undo, type Cell, type Game, goalEntry, bring } from "./game";

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const { start: START, gain: GAIN } = RULES.solo;
const LAST = STAGE_OPTIONS.at(-1)!;
/** 沒有樹石、地形、補給車與中途站，材料用不完 */
const bare = (game: Game): Game => ({ ...game, obstacles: [], walls: [], supply: null, midway: null, wood: 99, stone: 99 });
/** 一路往右、需要時上下修正地鋪到終點 */
function layToGoal(game: Game): Game {
  while (!game.connected) {
    const end = game.path.at(-1)!;
    const next = end.y !== game.goal.y ? { x: end.x, y: end.y + Math.sign(game.goal.y - end.y) } : { x: end.x + 1, y: end.y };
    game = tap(game, next).game;
  }
  return game;
}
const right = ({ x, y }: Cell, by = 1) => ({ x: x + by, y });

describe("全線通車", () => {
  it("每張地圖都在格子內、障礙不疊，場地裡的樹石不靠補給車就夠鋪到終點", () => {
    for (const mode of ["solo", "team"] as const)
      for (let seed = 1; seed <= 60; seed++) {
        const stage = 1 + (seed % LAST), game = createGame(mode, seeded(seed), stage);
        const cells = game.obstacles.map((o) => o.cell);
        expect(new Set(cells.map(key)).size).toBe(cells.length);
        expect(cells.every((c) => c.x >= -MARGIN_X && c.x < COLS + MARGIN_X && c.y >= -MARGIN_Y && c.y < ROWS + MARGIN_Y)).toBe(true);
        const count = (kind: "tree" | "rock") => game.obstacles.filter((o) => o.kind === kind && onBoard(stage, o.cell)).length * RULES[mode].gain;
        expect(count("tree")).toBeGreaterThan(railsLeft(game)! * 1.2);
        if (stage > 1) expect(count("rock")).toBeGreaterThan(railsLeft(game)! * 1.2);
        expect(placeableCells(game).length).toBeGreaterThan(0);
      }
  });

  it("前三關場地比較小，車站與地形都擺在場地裡", () => {
    expect([1, 2, 3, 4, 10].map((stage) => { const { cols, rows } = boardOf(stage); return [cols, rows]; })).toEqual([[12, 7], [14, 8], [16, 9], [18, 9], [18, 9]]);
    for (let stage = 1; stage <= 4; stage++)
      for (let seed = 1; seed <= 20; seed++) {
        const { goal } = createGame("solo", seeded(seed), stage);
        for (const c of [goal, right(goal), { x: goal.x, y: goal.y - 1 }]) expect(onBoard(stage, c)).toBe(true);
      }
  });

  it("第 1 關只用木頭；第 2 關起一段各花一份，樹給木頭、石頭給石頭，一次只拆一格", () => {
    for (const stage of [1, 2]) {
      const game = createGame("solo", seeded(3), stage);
      const stone = stage === 1 ? 0 : START;
      expect([game.wood, game.stone]).toEqual([START, stone]);
      const rock = tap(game, game.obstacles.find((o) => o.kind === "rock")!.cell);
      expect(rock.event).toBe("clear");
      expect(rock.game.obstacles).toHaveLength(game.obstacles.length - 1); // 連在一起的另外幾格還在
      expect([rock.game.wood, rock.game.stone]).toEqual([START, stage === 1 ? 0 : START + GAIN]);
      const tree = game.obstacles.find((o) => o.kind === "tree")!;
      expect(obstacleAt(tap(game, tree.cell).game, tree.cell)).toBeUndefined();
      expect(tap(game, tree.cell).game.wood).toBe(START + GAIN);
      const open = { ...bare(game), wood: START, stone };
      const laid = tap(open, right(open.path.at(-1)!)).game;
      expect([laid.wood, laid.stone]).toEqual([START - 1, stage === 1 ? 0 : START - 1]);
      expect(tap({ ...open, wood: 0 }, right(open.path.at(-1)!)).event).toBe("noWood");
      expect(tap({ ...open, stone: 0 }, right(open.path.at(-1)!)).event).toBe(stage === 1 ? "rail" : "noStone");
    }
  });

  it("終點站左邊兩格是空的，而且一定有路走到：從左邊直直開進站", () => {
    for (const mode of ["solo", "team"] as const)
      for (let seed = 1; seed <= 100; seed++) {
        const stage = 1 + (seed % LAST), game = createGame(mode, seeded(seed), stage), [entry, before] = goalEntry(game.goal);
        const stuff = new Set([...game.walls.flatMap((w) => w.cells), ...game.obstacles.map((o) => o.cell), ...(game.supply ? [game.supply] : [])].map(key));
        expect([entry, before].some((c) => stuff.has(key(c)))).toBe(false);
        // railsLeft 算的就是到左邊那格
        expect(railsLeft(game)).not.toBeNull();
        const there = { ...game, path: [...game.path, ...(game.midway ? [game.midway] : []), before], wood: 9, stone: 9 };
        expect(tap(there, entry).game.connected).toBe(true);
      }
  });

  it("碰到終點站前哪一格都接上：左邊來往右開，右邊來就反方向開進站", () => {
    const base = bare(createGame("solo", seeded(5), 1)), { x, y } = base.goal, [left, far] = goalTrack(base.goal);
    const reach = (before: Cell, last: Cell) => tap({ ...base, path: [...base.path, before] }, last).game;
    for (const game of [reach({ x: x - 2, y }, { x: x - 1, y }), reach({ x, y: y + 2 }, { x, y: y + 1 })]) {
      expect(game.connected).toBe(true);
      expect(game.path.slice(-2)).toEqual([left, far]);
    }
    for (const game of [reach({ x: x + 3, y }, { x: x + 2, y }), reach({ x: x + 1, y: y + 2 }, { x: x + 1, y: y + 1 })]) {
      expect(game.connected).toBe(true);
      expect(game.path.slice(-2)).toEqual([far, left]);
    }
  });

  it("上一關剩的材料加到下一關；第 1 關用不到石頭", () => {
    expect(bring(createGame("solo", seeded(1), 2), { wood: 5, stone: 7 })).toMatchObject({ wood: START + 5, stone: START + 7 });
    expect(bring(createGame("solo", seeded(1), 1), { wood: 5, stone: 7 })).toMatchObject({ wood: START + 5, stone: 0 });
  });

  it("每張地圖都有水、高山、房子擋著：一定要繞路，但一定到得了；樹石不會種在上面", () => {
    for (const mode of ["solo", "team"] as const)
      for (let seed = 1; seed <= 150; seed++) {
        const stage = 1 + (seed % LAST), game = createGame(mode, seeded(seed), stage);
        const detour = railsLeft(game)! - railsLeft({ ...game, walls: [], supply: null, midway: null })!;
        expect(new Set(game.walls.map((w) => w.kind)).size).toBe(3);
        const fixed = game.walls.flatMap((w) => w.cells);
        expect(new Set(fixed.map(key)).size).toBe(fixed.length);
        expect(detour).toBeGreaterThanOrEqual(stage < 3 ? 2 : 4);
        expect(detour).toBeLessThanOrEqual(12);
        const planted = new Set(game.obstacles.map((o) => key(o.cell)));
        expect(fixed.some((c) => planted.has(key(c)))).toBe(false);
        for (const { cells: [c] } of game.walls) expect(tap(game, c).event).toBeNull();
      }
  });

  it("補給車在第 3 關、中途站在第 5 關、第 6 關起至少一種", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 100; seed++) {
      const stage = 1 + (seed % LAST), { supply, midway } = createGame("solo", seeded(seed), stage);
      if (stage <= 5) expect([!!supply, !!midway]).toEqual([stage === 3, stage === 5]);
      else {
        expect(supply || midway).toBeTruthy();
        seen.add(`${!!supply},${!!midway}`);
      }
    }
    expect(seen.size).toBe(3);
  });

  it("鐵軌鋪到補給車旁邊拿到材料，一關一次，拆掉再鋪不會再給；車子那格不能鋪", () => {
    const base = createGame("solo", seeded(1), 3);
    const end = base.path.at(-1)!, supply = right(end, 2);
    const game = { ...bare(base), supply, wood: 1, stone: 1 };
    const got = tap(game, right(end)).game;
    expect([got.wood, got.stone, got.supplied]).toEqual([SUPPLY, SUPPLY, true]);
    expect(placeableCells(got)).not.toContainEqual(supply);
    const again = tap(undo(got, right(end)), right(end)).game;
    expect([again.wood, again.stone]).toEqual([SUPPLY - 1, SUPPLY - 1]);
  });

  it("第 4 關起水面能蓋橋，花 5 倍材料、不夠就擋下；山和房子還是不行", () => {
    for (const stage of [BRIDGE_STAGE - 1, BRIDGE_STAGE]) {
      const base = createGame("solo", seeded(1), stage), spot = right(base.path.at(-1)!);
      const game: Game = { ...bare(base), walls: [{ kind: "water", cells: [spot] }], wood: BRIDGE, stone: BRIDGE };
      expect(tap(game, spot).event).toBe(stage < BRIDGE_STAGE ? null : "rail");
      if (stage < BRIDGE_STAGE) continue;
      const laid = tap(game, spot).game;
      expect([laid.wood, laid.stone]).toEqual([0, 0]);
      expect(costOf(game, spot)).toEqual({ wood: BRIDGE, stone: BRIDGE });
      expect(tap({ ...game, stone: BRIDGE - 1 }, spot).event).toBe("noStone");
      expect(placeableCells(laid)).not.toContainEqual(spot);
      expect(undo(laid, spot).wood).toBe(0);
      for (const kind of ["peak", "house"] as const) expect(tap({ ...game, walls: [{ kind, cells: [spot] }] }, spot).event).toBeNull();
    }
  });

  it("教架橋那關：繞過去比蓋一格橋至少多鋪 6 格", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const game = createGame("solo", seeded(seed), BRIDGE_STAGE);
      const over = game.walls.flatMap((w) => (w.kind === "water" ? w.cells : [])).filter((c) => onBoard(BRIDGE_STAGE, c)).map((c) =>
        railsLeft({ ...game, walls: game.walls.map((w) => ({ ...w, cells: w.cells.filter((one) => one !== c) })) }) ?? 99);
      expect(isWater(game, game.goal)).toBe(false);
      expect(railsLeft(game)! - Math.min(...over)).toBeGreaterThanOrEqual(BRIDGE + 1);
    }
  });

  it("沒經過中途站，鋪到終點旁也接不上；經過了才接，拆掉又變回沒經過", () => {
    const base = createGame("solo", seeded(1), 5);
    const beside = { x: base.goal.x - 1, y: base.goal.y };
    const game: Game = { ...bare(base), midway: { x: 8, y: 7 }, path: [...base.path, { x: beside.x, y: beside.y + 1 }] };
    expect(tap(game, beside).event).toBe("rail");
    expect(tap(game, beside).game.connected).toBe(false);
    const stop = goalTrack(game.midway!)[1];
    const via: Game = { ...game, path: [...base.path, stop, { x: beside.x, y: beside.y + 1 }] };
    expect(tap(via, beside).game.connected).toBe(true);
    const at: Game = { ...game, path: [...base.path, stop] };
    expect([passed(at), passed(undo(at, stop))]).toEqual([true, false]);
  });

  it("接著開的那一關換一套配色，第 1 關固定夏天", () => {
    expect(createGame("solo", seeded(5)).theme).toBe("summer");
    for (let seed = 1; seed <= 30; seed++) expect(createGame("solo", seeded(seed), 2, "winter").theme).not.toBe("winter");
  });

  it("車速只看設定與人數：困難比較快，人越多越快、有上限；一直失敗時慢一級", () => {
    expect(SPEEDS.map((s) => stepMs("solo", s))).toEqual([9000, 6000, 4500]);
    expect(SPEEDS.map((s) => stepMs("solo", s, 1, true))).toEqual([12_000, 9000, 6000]);
    for (const speed of SPEEDS) {
      const crew = [1, 4, 10, 40].map((n) => stepMs("team", speed, n));
      expect(crew).toEqual([...crew].sort((a, b) => b - a));
      expect(stepMs("team", speed, 40, true)).toBeGreaterThan(crew[3]);
    }
    expect(SPEEDS.map((s) => stepMs("team", s, 40))).toEqual([2500, 1500, 1200]);
  });

  it("舊的關數換成下一個較大的選項", () => {
    expect([1, 2, 4, 6, 8, 10, 99].map(nearestStages)).toEqual([1, 3, 5, 7, 10, 10, 10]);
  });

  it("鋪錯可以從盡頭一段一段拆，材料不退；火車開到的、出發站前的、接上車站的都拆不掉", () => {
    const start = bare(createGame("solo", seeded(1)));
    const a = right(start.path.at(-1)!), b = right(a);
    const laid = tap(tap(start, a).game, b).game;
    expect(undo(laid, a)).toBe(laid); // 中間的不行
    const one = undo(laid, b);
    expect(one.path).toEqual([...start.path, a]);
    expect(one.wood).toBe(laid.wood);
    const none = undo(one, a);
    expect(none.path).toEqual(start.path);
    expect(undo(none, start.path.at(-1)!)).toBe(none);
    expect(tap(none, a).event).toBe("rail");
    expect(undo({ ...one, head: one.path.length - 1 }, a).path).toEqual(one.path);
    expect(undo({ ...one, connected: true }, a).path).toEqual(one.path);
  });

  it("鐵軌只能接在盡頭旁，不能疊在鋪過的上面", () => {
    const game = bare(createGame("solo", seeded(1)));
    const end = game.path.at(-1)!;
    expect(tap(game, right(end, 3)).event).toBeNull();
    expect(tap(game, end).event).toBeNull();
  });

  it("接到終點旁自動連上，火車開到站獲勝", () => {
    let game = layToGoal(bare(createGame("solo", seeded(7))));
    expect(game.path.at(-1)).toEqual(right(game.goal));
    expect(arrive(createGame("solo")).status).toBe("playing"); // 還沒接上不能直接進站
    const express = arrive(game);
    while (game.status === "playing") game = tick(game);
    expect(express).toEqual(game); // 一口氣進站跟一格一格開的結果一樣
    expect(game.status).toBe("won");
  });

  it("開到盡頭沒鐵軌就失敗，之後點了沒反應", () => {
    let game = createGame("solo", seeded(2));
    while (game.status === "playing") game = tick(game);
    expect(game.status).toBe("lost");
    expect(tap(game, game.obstacles[0].cell).event).toBeNull();
  });
});
