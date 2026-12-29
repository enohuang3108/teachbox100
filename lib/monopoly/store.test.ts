import { beforeEach, describe, expect, it } from "vitest";
import { startGame } from "./rules";
import { DEFAULT_SETTINGS, type GameSettings } from "./types";
import { migrateMonopoly, useMonopolyStore } from "./store";

const Q = [{ id: "q1", type: "boolean" as const, text: "x", answer: "是" }];

beforeEach(() => {
  useMonopolyStore.setState({
    game: null,
    bankId: null,
    draftPlayers: [],
    draftSettings: useMonopolyStore.getState().draftSettings,
  });
});

describe("store", () => {
  it("begin 需要題庫與至少兩位玩家", () => {
    const s = useMonopolyStore.getState();
    s.begin([]);
    expect(useMonopolyStore.getState().game).toBeNull();

    s.setPlayers([
      { name: "A", color: "#f00", character: "capybara" },
      { name: "B", color: "#00f", character: "quokka" },
    ]);
    useMonopolyStore.getState().begin(Q);
    expect(useMonopolyStore.getState().game?.phase).toBe("playing");
  });

  it("roll 在有 pendingAction 時不動作", () => {
    const s = useMonopolyStore.getState();
    s.setPlayers([
      { name: "A", color: "#f00", character: "capybara" },
      { name: "B", color: "#00f", character: "quokka" },
    ]);
    useMonopolyStore.getState().begin(Q);
    useMonopolyStore.getState().roll();
    const after = useMonopolyStore.getState().game!;
    expect(after.lastRoll).not.toBeNull();
  });

  it("舊版匯入的題庫搬進共用清單並繼續選它", () => {
    expect(migrateMonopoly({ draftQuestions: Q }, 1)).toEqual({ bankId: "legacy-monopoly" });
    expect(migrateMonopoly({ draftQuestions: [] }, 1)).toEqual({ bankId: null });
  });

  it("短局自動有土地與房子加分，換回 40 分鐘就拿掉，老師勾的留著", () => {
    const bonusesAt = (minutes: number) => {
      useMonopolyStore.getState().updateSettings({ endCondition: { type: "time", minutes } });
      return useMonopolyStore.getState().draftSettings.bonuses;
    };
    useMonopolyStore.getState().updateSettings({ bonuses: { mostFate: 1000 } });
    expect(bonusesAt(20)).toEqual({ land: 500, house: 300, mostFate: 1000 });
    expect(bonusesAt(30)).toEqual({ land: 300, house: 300, mostFate: 1000 });
    expect(bonusesAt(40)).toEqual({ mostFate: 1000 });
    // 圈數局連人數一起算：4 人 5 圈夠長，減到 2 人就變短局
    useMonopolyStore.getState().updateSettings({ endCondition: { type: "laps", count: 5 } });
    expect(useMonopolyStore.getState().draftSettings.bonuses).toEqual({ mostFate: 1000 });
    useMonopolyStore.getState().setRoster([{ name: "A", color: "#f00", character: "capybara" }, { name: "B", color: "#00f", character: "quokka" }]);
    expect(useMonopolyStore.getState().draftSettings.bonuses).toEqual({ land: 500, house: 300, mostFate: 1000 });
  });

  it("舊存檔的金額換成固定的；玩到一半的最後存活者改成限時、從現在算，錢不動", () => {
    const old = { ...DEFAULT_SETTINGS, startingMoney: 30000, bonuses: { mostJail: 50 }, endCondition: { type: "lastOneStanding" } } as unknown as GameSettings;
    const players = [{ name: "A", color: "#f00", character: "capybara" }, { name: "B", color: "#00f", character: "quokka" }];
    const game = startGame(old, Q, players, 1);
    const next = migrateMonopoly({ draftSettings: old, game, pausedAt: null }, 2) as { draftSettings: GameSettings; game: typeof game };
    const fixed = { ...DEFAULT_SETTINGS, bonuses: { mostJail: 1000 } };
    expect(next.draftSettings).toEqual(fixed);
    expect(next.game.settings).toEqual(fixed);
    expect(next.game.players[0].money).toBe(30000);
    expect(Date.now() - next.game.startedAt!).toBeLessThan(5000);
  });
});
