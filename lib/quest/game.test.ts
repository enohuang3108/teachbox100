import { describe, expect, it } from "vitest";
import type { Question } from "@/lib/questions/types";
import {
  answerQuestion,
  createGame,
  markReady,
  minQuestions,
  monsterHp,
  questionsNeeded,
  tickCooldown,
  tickCountdown,
  type GameState,
  type Rules,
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

const start = (rules: Rules, questions = bank) => {
  let state = createGame(questions, "hard", rules, () => 0.37);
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

const versus: Rules = { mode: "versus", monsters: 3, hearts: 3 };
const coop: Rules = { mode: "coop", monsters: 3, hearts: 3 };

describe("打怪闖關規則", () => {
  it("怪物血量照出場順序從 1 滴升到 3 滴", () => {
    expect([0, 1, 2].map((i) => monsterHp(i, 3))).toEqual([1, 2, 3]);
    expect([0, 1, 2, 3, 4].map((i) => monsterHp(i, 5))).toEqual([1, 1, 2, 2, 3]);
    expect(questionsNeeded(3)).toBe(6);
    expect(minQuestions({ monsters: 5, hearts: 3 })).toBe(11);
  });

  it("比賽：兩隊各有完整題庫，開局題目不同", () => {
    const state = start(versus);
    expect(state.lanes.red.queue).toHaveLength(20);
    expect(state.lanes.blue.queue).toHaveLength(20);
    expect(state.lanes.red.current?.id).not.toBe(state.lanes.blue.current?.id);
  });

  it("合作：題目拆成兩份不重複", () => {
    const state = start(coop);
    const red = state.lanes.red.queue.map((q) => q.id);
    const blue = state.lanes.blue.queue.map((q) => q.id);
    expect(red.length + blue.length).toBe(20);
    expect(red.filter((id) => blue.includes(id))).toEqual([]);
  });

  it("答對扣怪物一滴血，血扣光換下一隻", () => {
    let state = start(versus);
    state = answer(state, "red", true);
    expect(state.foes.red).toEqual({ index: 1, hp: 2 });
    state = answer(state, "red", true);
    expect(state.foes.red).toEqual({ index: 1, hp: 1 });
    expect(state.foes.blue).toEqual({ index: 0, hp: 1 });
  });

  it("答錯扣一顆心並冷卻 3 秒才換題", () => {
    let state = start(versus);
    const first = state.lanes.red.current?.id;
    state = answerQuestion(state, "red", "乙");
    expect(state.hearts.red).toBe(2);
    expect(state.lanes.red.cooldown).toBe(3);
    state = tickCooldown(tickCooldown(state, "red"), "red");
    expect(state.lanes.red.current?.id).toBe(first);
    state = tickCooldown(state, "red");
    expect(state.lanes.red.current?.id).not.toBe(first);
  });

  it("比賽：先打倒全部怪物的隊伍獲勝", () => {
    let state = start(versus);
    for (let i = 0; i < 6; i++) state = answer(state, "blue", true);
    expect(state.phase).toBe("over");
    expect(state.result).toBe("blue");
  });

  it("比賽：一隊心扣光，另一隊獲勝", () => {
    let state = start(versus);
    state = answer(state, "red", true);
    for (let i = 0; i < 3; i++) state = answer(state, "red", false);
    expect(state.phase).toBe("over");
    expect(state.result).toBe("blue");
  });

  it("比賽：題目都用完時比打倒數，再比剩下的心，都一樣算平手", () => {
    // 只有兩題時，下一題正是對方手上那題，要輪流答才會換到
    const play = (red2: boolean, blue2: boolean) => {
      let state = start({ mode: "versus", monsters: 3, hearts: 5 }, bank.slice(0, 2));
      state = answer(state, "red", true);
      state = answer(state, "blue", true);
      state = answer(state, "red", red2);
      return answer(state, "blue", blue2).result;
    };
    expect(play(true, false)).toBe("red");
    expect(play(false, true)).toBe("blue");
    expect(play(false, false)).toBe("draw");
  });

  it("合作：兩隊打同一隻怪物，打倒全部就過關", () => {
    let state = start(coop);
    state = answer(state, "red", true);
    expect(state.foes.red).toEqual({ index: 1, hp: 2 });
    expect(state.foes.blue).toEqual(state.foes.red);
    state = answer(state, "blue", true);
    state = answer(state, "red", true);
    state = answer(state, "blue", true);
    state = answer(state, "red", true);
    expect(state.phase).toBe("quiz");
    state = answer(state, "blue", true);
    expect(state.result).toBe("win");
  });

  it("合作：兩隊共用心，扣光就闖關失敗", () => {
    let state = start({ mode: "coop", monsters: 3, hearts: 2 });
    state = answer(state, "red", false);
    expect(state.hearts.blue).toBe(1);
    state = answer(state, "blue", false);
    expect(state.result).toBe("lose");
  });

  it("合作：題目用完還沒打完就闖關失敗", () => {
    let state = start(coop, bank.slice(0, 2));
    state = answer(state, "red", true);
    expect(state.phase).toBe("quiz");
    state = answer(state, "blue", true);
    expect(state.result).toBe("lose");
  });

  it("結束後不能再作答", () => {
    let state = start(versus);
    for (let i = 0; i < 6; i++) state = answer(state, "blue", true);
    expect(answerQuestion(state, "red", "甲")).toBe(state);
  });
});
