import { describe, expect, it } from "vitest";
import { COLS, MAX_STAGES, RULES, placeableCells, railable, railsLeft, stepMs, tap, type Cell, type Game } from "./game";
import { JOB_SECONDS, age, canClaim, createTeamGame, packGame, unpackGame, type Job, type Snapshot } from "./team";

const question = { id: "q", type: "boolean" as const, text: "", answer: "是" };
const job = (id: number, uid: string, left = JOB_SECONDS): Job => ({ id, uid, question, left });
const wire = (part: ReturnType<typeof packGame>): Snapshot =>
  JSON.parse(JSON.stringify({ ...part, scene: "play", countdown: 0, hold: 0, stepMs: 1, paused: false, ended: false, jobs: [], zhuyin: false }));

describe("全線通車多人", () => {
  it("別人正在做的格子不能再接，自己手上有題目也不能接第二格", () => {
    const jobs = [job(3, "a")];
    expect(canClaim(jobs, "b", 3)).toBe(false);
    expect(canClaim(jobs, "a", 4)).toBe(false);
    expect(canClaim(jobs, "b", 4)).toBe(true);
  });

  it("沒答的到時間就放開，其他人的不受影響", () => {
    let jobs = [job(1, "a", 1), job(2, "b")];
    const { jobs: next, expired } = age(jobs);
    jobs = next;
    expect(expired.map((j) => j.uid)).toEqual(["a"]);
    expect(jobs).toEqual([job(2, "b", JOB_SECONDS - 1)]);
  });

  it("樹給木材、石頭給石頭；鋪一段兩種各花一份，缺哪種就說哪種", () => {
    let game = createTeamGame({ seed: 5, stage: 1, avoid: null });
    const { start } = RULES.team;
    for (const kind of ["tree", "rock"] as const) game = tap(game, game.obstacles.find((o) => o.kind === kind && railable("team", o.cell))!.cell).game;
    expect([game.wood, game.stone]).toEqual([start.wood + 1, start.stone + 1]);
    const next: Cell = { x: game.path.at(-1)!.x + 1, y: game.path.at(-1)!.y };
    const open = { ...game, obstacles: [], water: [] };
    const laid = tap(open, next);
    expect([laid.event, laid.game.wood, laid.game.stone]).toEqual(["rail", start.wood, start.stone]);
    expect(tap({ ...open, stone: 0 }, next).event).toBe("noStone");
    expect(tap({ ...open, wood: 0 }, next).event).toBe("noWood");
  });

  it("每張地圖大螢幕看得到的範圍內，樹和石頭都夠鋪到終點還有剩", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const game = createTeamGame({ seed, stage: 1 + (seed % MAX_STAGES), avoid: null });
      const need = railsLeft(game)!;
      for (const kind of ["tree", "rock"] as const)
        expect(game.obstacles.filter((o) => o.kind === kind && railable("team", o.cell)).length).toBeGreaterThan(need * 1.2);
    }
  });

  it("地圖上每一棵樹、每一格石頭都能清，外圍的也能；鐵軌只鋪在大螢幕看得到的範圍", () => {
    const game = createTeamGame({ seed: 9, stage: 1, avoid: null });
    expect(game.obstacles.some((o) => o.cell.x > COLS)).toBe(true);
    for (const o of game.obstacles) expect(tap(game, o.cell).event).toBe("clear");
    const edge: Game = { ...game, obstacles: [], water: [], path: [...game.path, { x: 5, y: 0 }] };
    expect(placeableCells(edge)).not.toContainEqual({ x: 5, y: -1 });
  });

  it("平板收到局面後排出跟老師一樣的一局；同一張地圖的 goal 一直是同一個物件", () => {
    let game = createTeamGame({ seed: 77, stage: 4, avoid: "winter" });
    const first = unpackGame(wire(packGame(game)))!;
    expect(first).toEqual(game);
    game = tap(game, game.obstacles.find((o) => railable("team", o.cell))!.cell).game;
    const later = unpackGame(wire(packGame(game)))!;
    expect(later).toEqual(game);
    expect(later.goal).toBe(first.goal);
    // 每次都送完整一份，要小到 40 台都送得動
    expect(JSON.stringify(packGame({ ...game, obstacles: [] })).length).toBeLessThan(3000);
  });

  it("人越多火車越快，有上下限", () => {
    const speeds = [1, 2, 5, 10, 40].map((n) => stepMs("team", n));
    expect(speeds).toEqual([...speeds].sort((a, b) => b - a));
    expect(speeds.at(-1)).toBe(3000);
    expect(speeds[0]).toBeLessThanOrEqual(30_000);
  });
});
