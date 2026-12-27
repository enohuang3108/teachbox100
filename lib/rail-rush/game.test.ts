import { describe, expect, it } from "vitest";
import {
  COLS, MARGIN_X, MARGIN_Y, MAX_STAGES, ROWS, RULES, arrive, railsLeft, createGame, obstacleAt, placeableCells, tap, tick, type Game,
} from "./game";

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const START_WOOD = RULES.hard.start.wood;
const clearAll = (game: Game): Game => ({ ...game, obstacles: [], water: [] });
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

  it("每張地圖都有水擋著：一定要繞路，但一定到得了；水不能清、不能鋪", () => {
    for (const level of ["easy", "team"] as const)
      for (let seed = 1; seed <= 150; seed++) {
        const stage = 1 + (seed % MAX_STAGES);
        const game = createGame(level, seeded(seed), stage);
        const detour = railsLeft(game)! - railsLeft({ ...game, water: [] })!;
        expect(game.water.length).toBeGreaterThan(0);
        expect(detour).toBeGreaterThanOrEqual(stage === 1 ? 2 : 4);
        expect(detour).toBeLessThanOrEqual(12);
        expect(game.water.some((c) => obstacleAt(game, c))).toBe(false);
        expect(tap(game, game.water[0]).event).toBeNull();
      }
    const game = createGame("easy", seeded(1));
    const beside = { x: game.water[0].x - 1, y: game.water[0].y };
    const next = { ...game, obstacles: [], path: [...game.path, beside] };
    expect(placeableCells(next)).not.toContainEqual(game.water[0]);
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

  it("鐵軌只能接在盡頭旁，不能收回；困難花木材、沒了放不下", () => {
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
