import { describe, expect, it } from "vitest";
import {
  COLS, MARGIN_X, MARGIN_Y, MAX_STAGES, ROWS, RULES, arrive, railsLeft, createGame, key, obstacleAt, placeableCells, tap, tick, undo, type Game,
} from "./game";

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const START_WOOD = RULES.hard.start.wood;
const clearAll = (game: Game): Game => ({ ...game, obstacles: [], walls: [] });
/** 一路往右、需要時上下修正地鋪到終點 */
function layToGoal(game: Game): Game {
  while (!game.connected) {
    const end = game.path.at(-1)!;
    const next = end.y !== game.goal.y ? { x: end.x, y: end.y + Math.sign(game.goal.y - end.y) } : { x: end.x + 1, y: end.y };
    game = tap(game, next).game;
  }
  return game;
}

describe("鋪軌大作戰", () => {
  it("每張地圖都在格子內、障礙不疊、樹夠困難模式用", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const game = createGame("hard", seeded(seed), 1 + (seed % MAX_STAGES));
      const cells = game.obstacles.map((o) => o.cell);
      expect(new Set(cells.map((c) => `${c.x},${c.y}`)).size).toBe(cells.length);
      expect(cells.every((c) => c.x >= -MARGIN_X && c.x < COLS + MARGIN_X && c.y >= -MARGIN_Y && c.y < ROWS + MARGIN_Y)).toBe(true);
      const shortest = game.goal.x - game.path.at(-1)!.x + Math.abs(game.goal.y - game.path.at(-1)!.y);
      expect(game.obstacles.filter((o) => o.kind === "tree").length).toBeGreaterThanOrEqual(shortest * 2);
      expect(placeableCells(game).length).toBeGreaterThan(0);
    }
  });

  it("點一下只拆一格石頭，困難模式只有樹給木材", () => {
    const game = createGame("hard", seeded(3));
    const rock = game.obstacles.find((o) => o.kind === "rock")!;
    const tree = game.obstacles.find((o) => o.kind === "tree")!;
    const a = tap(game, rock.cell);
    expect(a.event).toBe("clear");
    expect(obstacleAt(a.game, rock.cell)).toBeUndefined();
    expect(a.game.obstacles).toHaveLength(game.obstacles.length - 1); // 連在一起的另外幾格還在
    expect(a.game.wood).toBe(START_WOOD);
    expect(tap(a.game, tree.cell).game.wood).toBe(START_WOOD + RULES.hard.tree);
  });

  it("每張地圖都有水、高山、房子擋著：一定要繞路，但一定到得了；都不能清、不能鋪", () => {
    for (const level of ["easy", "team"] as const)
      for (let seed = 1; seed <= 150; seed++) {
        const stage = 1 + (seed % MAX_STAGES);
        const game = createGame(level, seeded(seed), stage);
        const detour = railsLeft(game)! - railsLeft({ ...game, walls: [] })!;
        expect(new Set(game.walls.map((w) => w.kind)).size).toBe(3);
        const fixed = game.walls.flatMap((w) => w.cells);
        expect(new Set(fixed.map(key)).size).toBe(fixed.length);
        expect(detour).toBeGreaterThanOrEqual(stage === 1 ? 2 : 4);
        expect(detour).toBeLessThanOrEqual(12);
        const planted = new Set(game.obstacles.map((o) => key(o.cell)));
        expect(fixed.some((c) => planted.has(key(c)))).toBe(false);
        for (const { cells: [c] } of game.walls) expect(tap(game, c).event).toBeNull();
      }
    const game = createGame("easy", seeded(1));
    // 盡頭旁邊就是地形：那一格放不了
    for (const { cells: [c] } of game.walls) {
      const next = { ...game, obstacles: [], path: [...game.path, { x: c.x - 1, y: c.y }] };
      expect(placeableCells(next)).not.toContainEqual(c);
    }
  });

  it("越後面的關樹石越多，接著開的那一關換一套配色", () => {
    const first = createGame("easy", seeded(5));
    expect([first.stage, first.theme]).toEqual([1, "summer"]);
    for (let seed = 1; seed <= 30; seed++) {
      const second = createGame("easy", seeded(seed), 2, "winter");
      const last = createGame("easy", seeded(seed), MAX_STAGES, second.theme);
      expect(second.theme).not.toBe("winter");
      expect(last.theme).not.toBe(second.theme);
      for (const kind of ["tree", "rock"] as const) {
        const count = (game: Game) => game.obstacles.filter((o) => o.kind === kind).length;
        expect(count(last)).toBeGreaterThan(kind === "tree" ? count(second) : 40);
      }
    }
  });

  it("鋪錯可以從盡頭一段一段拆，材料不退；火車開到的、出發站前的、接上車站的都拆不掉", () => {
    const start = clearAll(createGame("hard", seeded(1)));
    const [a, b] = [{ x: 4, y: 4 }, { x: 5, y: 4 }];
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

  it("鐵軌只能接在盡頭旁；困難花木材、沒了放不下", () => {
    let game = clearAll(createGame("hard", seeded(1)));
    const end = game.path.at(-1)!;
    expect(tap(game, { x: end.x + 3, y: end.y }).event).toBeNull();
    for (let i = 1; i <= START_WOOD; i++) game = tap(game, { x: end.x + i, y: end.y }).game;
    expect(game.wood).toBe(0);
    expect(tap(game, { x: end.x + START_WOOD + 1, y: end.y }).event).toBe("noWood");
    expect(tap(game, game.path.at(-1)!).game.path).toHaveLength(game.path.length);
  });

  it("接到終點旁自動連上，火車開到站獲勝", () => {
    let game = layToGoal(clearAll(createGame("easy", seeded(7))));
    expect(game.path.at(-1)).toEqual({ x: COLS - 1, y: game.goal.y });
    expect(arrive(createGame("easy")).status).toBe("playing"); // 還沒接上不能直接進站
    const express = arrive(game);
    while (game.status === "playing") game = tick(game);
    expect(express).toEqual(game); // 一口氣進站跟一格一格開的結果一樣
    expect(game.status).toBe("won");
    expect(game.head).toBe(game.path.length - 1);
  });

  it("開到盡頭沒鐵軌就失敗，之後點了沒反應", () => {
    let game = createGame("easy", seeded(2));
    while (game.status === "playing") game = tick(game);
    expect(game.status).toBe("lost");
    expect(tap(game, game.obstacles[0].cell).event).toBeNull();
  });
});
