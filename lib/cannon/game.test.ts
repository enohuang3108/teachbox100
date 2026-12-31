import { describe, expect, it } from "vitest";
import type { Question } from "@/lib/questions/types";
import {
  answerQuestion,
  canStart,
  createGame,
  DURABILITY_OPTIONS,
  endGame,
  heartsOf,
  nearestDurability,
  markReady,
  tickCasting,
  tickCooldown,
  tickCountdown,
  type GameState,
  type Side,
} from "./game";

const bank: Question[] = Array.from({ length: 20 }, (_, index) => ({
  id: `q${index + 1}`,
  type: "choice",
  text: `第 ${index + 1} 題`,
  options: ["甲", "乙"],
  answer: "甲",
  difficulty: "easy",
}));

const start = (durability = 6, questions = bank) => {
  let state = createGame(questions, "hard", { durability }, () => 0.37);
  state = markReady(markReady(state, "red"), "blue");
  return tickCountdown(tickCountdown(tickCountdown(state)));
};

/** 作答後把冷卻跑完，換到下一題 */
const answer = (state: GameState, side: Side, correct: boolean) => {
  let next = answerQuestion(state, side, correct ? "甲" : "乙");
  while (next.phase === "quiz" && next.lanes[side].cooldown > 0) {
    next = tickCooldown(next, side);
  }
  return next;
};

describe("城堡戰規則", () => {
  it("只出選擇與是非題，不足六題不能開始", () => {
    const short: Question = { id: "s", type: "short", text: "簡答", answer: "甲" };
    expect(canStart([...bank.slice(0, 5), short], "hard")).toBe(false);
    expect(canStart(bank.slice(0, 6), "hard")).toBe(true);
    expect(start(6, [...bank, short]).lanes.red.queue.some((q) => q.type === "short")).toBe(false);
  });

  it("兩隊各有完整題庫，同一時間題目不同", () => {
    let state = start();
    expect(state.lanes.red.queue).toHaveLength(20);
    expect(state.lanes.blue.queue).toHaveLength(20);
    for (let i = 0; i < 10; i++) {
      expect(state.lanes.red.current?.id).not.toBe(state.lanes.blue.current?.id);
      state = answer(answer(state, "red", true), "blue", i % 2 === 0);
    }
  });

  it("兩隊都按準備才倒數，倒數完才出題", () => {
    let state = createGame(bank, "hard", { durability: 6 }, () => 0.37);
    state = markReady(state, "red");
    expect(state.phase).toBe("ready");
    state = markReady(state, "blue");
    expect(state.phase).toBe("countdown");
    expect(answerQuestion(state, "red", "甲")).toBe(state);
  });

  it("答對發射一發，對方耐久扣 1", () => {
    let state = start();
    state = answer(state, "red", true);
    expect(state.durability).toEqual({ red: 6, blue: 5 });
    expect(state.shots).toEqual([{ id: 0, from: "red", damage: 1, strong: false, final: false }]);
  });

  it("連對第三發是強化彈扣 2，之後重新計算", () => {
    let state = start(8);
    for (let i = 0; i < 6; i++) {
      state = answer(state, "red", true);
      while (state.casting) state = tickCasting(state);
    }
    expect(state.shots.map((s) => s.damage)).toEqual([1, 1, 2, 1, 1, 2]);
    expect(state.durability.blue).toBe(0);
  });

  it("強化彈照事先抽好的樣子打出，打完再抽下一發", () => {
    let state = start(8);
    expect(state.lanes.red.power).toBe("meteor");
    for (let i = 0; i < 2; i++) state = answer(state, "red", true);
    state = answerQuestion(state, "red", "甲", () => 0.9);
    expect(state.shots.at(-1)).toMatchObject({ strong: true, damage: 2, power: "meteor" });
    expect(state.lanes.red.power).toBe("lightning");
    expect(state.shots[0]).not.toHaveProperty("power");
  });

  it("強化彈演出時兩隊都不能作答，演完才恢復", () => {
    let state = start(8);
    for (let i = 0; i < 3; i++) state = answer(state, "red", true);
    expect(state.casting).toEqual({ side: "red", seconds: 7 });
    expect(answerQuestion(state, "blue", "甲")).toBe(state);
    expect(answerQuestion(state, "red", "甲")).toBe(state);
    for (let i = 0; i < 7; i++) state = tickCasting(state);
    expect(state.casting).toBeNull();
    expect(answerQuestion(state, "blue", "甲").durability.red).toBe(7);
  });

  it("答錯歸零連對、冷卻 3 秒才換題，不扣耐久", () => {
    let state = start();
    state = answer(state, "red", true);
    state = answer(state, "red", true);
    const wrongId = state.lanes.red.current?.id;
    state = answerQuestion(state, "red", "乙");
    expect(state.lanes.red.cooldown).toBe(3);
    expect(state.durability.red).toBe(6);
    state = tickCooldown(tickCooldown(state, "red"), "red");
    expect(state.lanes.red.current?.id).toBe(wrongId);
    state = tickCooldown(state, "red");
    expect(state.lanes.red.current?.id).not.toBe(wrongId);
    state = answer(state, "red", true);
    expect(state.shots.at(-1)?.damage).toBe(1);
  });

  it("一隊答錯冷卻時，另一隊照常作答", () => {
    let state = start();
    state = answerQuestion(state, "red", "乙");
    state = answer(state, "blue", true);
    expect(state.durability.red).toBe(5);
    expect(state.lanes.red.cooldown).toBe(3);
  });

  it("城堡打光，發射那隊獲勝，最後一發標記為崩塌", () => {
    let state = start(4);
    state = answer(state, "blue", true);
    state = answer(state, "blue", true);
    expect(state.phase).toBe("quiz");
    state = answer(state, "blue", true);
    expect(state.durability.red).toBe(0);
    expect(state.result).toBe("blue");
    expect(state.shots.at(-1)?.final).toBe(true);
    expect(answerQuestion(state, "red", "甲")).toBe(state);
  });

  it("強化彈超過剩下的耐久時只扣到 0", () => {
    let state = start(5);
    state = answer(state, "red", true);
    state = answer(state, "red", true);
    state = answer(state, "red", false);
    state = answer(state, "red", true);
    state = answer(state, "red", true);
    expect(state.durability.blue).toBe(1);
    state = answer(state, "red", true);
    expect(state.durability.blue).toBe(0);
    expect(state.shots.at(-1)).toMatchObject({ damage: 1, strong: true, final: true });
    expect(state.result).toBe("red");
  });

  it("兩隊題目都用完比剩下的耐久，一樣多是和局", () => {
    const play = (red2: boolean, blue2: boolean) => {
      let state = start(6, bank.slice(0, 2));
      state = answer(state, "red", true);
      state = answer(state, "blue", true);
      state = answer(state, "red", red2);
      return answer(state, "blue", blue2).result;
    };
    expect(play(true, false)).toBe("red");
    expect(play(false, true)).toBe("blue");
    expect(play(false, false)).toBe("draw");
  });

  it("老師手動結束，比剩下的耐久", () => {
    let state = start();
    state = answer(state, "blue", true);
    expect(endGame(state).result).toBe("blue");
    expect(endGame(start()).result).toBe("draw");
  });
});

describe("耐久選項", () => {
  it("每個選項都排成 4 或 5 顆愛心、每顆切 1／2／4 份，扣一點就少一樣大的一塊", () => {
    for (const durability of DURABILITY_OPTIONS) {
      const { hearts, per } = heartsOf(durability);
      expect([4, 5]).toContain(hearts);
      expect([1, 2, 4]).toContain(per);
      expect(hearts * per).toBe(durability);
    }
  });

  it("舊版存的耐久對到最接近的選項", () => {
    expect(nearestDurability(6)).toBe(5);
    expect(nearestDurability(9)).toBe(10);
    expect(nearestDurability(13)).toBe(16);
    expect(nearestDurability(19)).toBe(20);
    expect(nearestDurability(undefined)).toBe(10);
  });
});
