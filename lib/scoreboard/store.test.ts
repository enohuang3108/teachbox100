import { beforeEach, describe, expect, it } from "vitest";
import { useScoreboardStore } from "./store";

const store = () => useScoreboardStore.getState();
const scores = () => store().teams.map((t) => t.score);

describe("計分板復原", () => {
  beforeEach(() => {
    store().setMode("groups");
    store().setTeamCount(4);
    store().resetScores();
  });

  it("一次退一步，加分扣分都退得回來", () => {
    store().addScore(0, 5);
    store().addScore(1, 1);
    store().addScore(0, -2);
    store().undo();
    expect(scores()).toEqual([5, 1, 0, 0]);
    store().undo();
    store().undo();
    store().undo(); // 沒得退就不動
    expect(scores()).toEqual([0, 0, 0, 0]);
  });

  it("歸零之後不會把舊的分數退回來", () => {
    store().addScore(0, 5);
    store().resetScores();
    store().undo();
    expect(scores()).toEqual([0, 0, 0, 0]);
  });

  it("少掉的那一組不再復原，留著的照樣可以", () => {
    store().addScore(0, 1);
    store().addScore(3, 1);
    store().setTeamCount(2);
    store().undo();
    expect(scores()).toEqual([0, 0]);
  });
});

describe("兩隊 PK", () => {
  const duel = () => store().duel.map((t) => t.score);
  beforeEach(() => {
    store().setMode("duel");
    store().resetScores();
  });

  it("記分牌只翻得出 0 到 99，復原退回實際加到的分", () => {
    store().addScore(0, -1);
    expect(duel()).toEqual([0, 0]);
    expect(store().history).toEqual([]);
    for (let i = 0; i < 10; i++) store().addScore(0, 10);
    expect(duel()).toEqual([99, 0]);
    store().undo();
    expect(duel()).toEqual([90, 0]);
  });

  it("跟多組分開記分，歸零只歸現在這邊", () => {
    store().addScore(1, 5);
    store().setMode("groups");
    store().addScore(0, 2);
    store().resetScores();
    expect(duel()).toEqual([0, 5]);
    store().addScore(0, 3);
    store().setMode("duel");
    store().undo(); // 換過模式就不能再復原另一邊的
    expect(scores()[0]).toBe(3);
    expect(duel()).toEqual([0, 5]);
  });

  it("連線搶答有人加入時，隊伍的分數與復原不受影響", () => {
    store().addScore(1, 5);
    store().setNames(["小明"]);
    store().undo();
    expect(duel()).toEqual([0, 0]);
  });
});
