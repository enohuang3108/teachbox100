import { describe, expect, it } from "vitest";
import type { Question } from "@/lib/questions/types";
import { answer, chooseWeapon, CORE, next, poolsOf, rest, retry, SHIELD, startRun, weaponsOf, type Run, type Weapon } from "./game";

const q = (id: string, difficulty: Question["difficulty"], type: Question["type"] = "choice"): Question => ({
  id,
  type,
  text: id,
  options: type === "choice" ? ["對", "錯"] : undefined,
  answer: type === "boolean" ? "是" : "對",
  difficulty,
});
const bank = [q("e", "easy"), q("n", undefined), q("h", "hard"), q("s", "hard", "short")];
const pools = poolsOf(bank, "hard");

/** 選招式、作答、按下一步 */
function hit(run: Run, weapon: Weapon, right = true) {
  const asked = chooseWeapon(run, weapon, pools, () => 0);
  return answer(asked, right ? asked.question!.answer : "錯");
}

describe("打怪闖關（單人）", () => {
  it("一般與困難各兩招，同難度共用題堆，簡答題不出", () => {
    expect(pools.light.map((x) => x.id).sort()).toEqual(["e", "n"]);
    expect(pools.heavy.map((x) => x.id)).toEqual(["h"]);
    expect(weaponsOf(pools)).toEqual(["light", "ice", "heavy", "thunder"]);
    expect(weaponsOf(poolsOf(bank, "normal"))).toEqual(["light", "ice"]);
    const first = hit(startRun({ monsters: 3, hearts: 3 }), "ice");
    const second = hit(next(first), "light");
    expect(second.question?.id).not.toBe(first.question?.id);
    expect(second.hp).toBe(0);
  });

  it("困難招式要再答兩題，一般要一題，換怪與答錯都照算，不能多按或休息跳過", () => {
    let run = next(hit(startRun({ monsters: 3, hearts: 3 }), "thunder"));
    expect(run.stage).toBe(1);
    expect(chooseWeapon(run, "thunder", pools)).toBe(run);
    expect(rest(run, pools)).toBe(run);
    run = next(hit(run, "ice", false));
    expect(chooseWeapon(run, "ice", pools)).toBe(run);
    expect(chooseWeapon(run, "thunder", pools)).toBe(run);
    run = next(hit(run, "light"));
    expect(chooseWeapon(run, "ice", pools).question).toBeTruthy();
    expect(chooseWeapon(run, "thunder", pools).question).toBeTruthy();
  });

  it("純困難題庫兩招都冷卻時才能休息一回合，不消耗題目或心", () => {
    const hard = poolsOf([q("only", "hard")], "hard");
    let run = next(hit(startRun({ monsters: 3, hearts: 3 }), "heavy"));
    expect(rest(run, hard)).toBe(run);
    run = next(hit(run, "thunder"));
    const ready = rest(run, hard);
    expect(ready).toMatchObject({ hp: run.hp, life: run.life, decks: run.decks });
    expect(chooseWeapon(ready, "heavy", hard).question?.id).toBe("only");
    expect(chooseWeapon(ready, "thunder", hard)).toBe(ready);
  });

  it("答對照招式扣血，火隕石兩滴；打倒小怪按下一步才走到下一隻", () => {
    let run = hit(startRun({ monsters: 3, hearts: 3 }), "light");
    expect(run.hp).toBe(1);
    run = next(run);
    run = hit(run, "heavy");
    expect(run.feedback).toMatchObject({ correct: true, damage: 1 });
    expect(run.hp).toBe(0);
    expect(run.stage).toBe(0);
    expect(chooseWeapon(run, "light", pools).question).toBe(run.question);
    run = next(run);
    expect(run).toMatchObject({ stage: 1, hp: 2, question: null, feedback: null });
  });

  it("答錯扣一顆心，心扣光就輸；從這一隻重新挑戰時心補滿、這隻回滿血", () => {
    let run = next(hit(startRun({ monsters: 3, hearts: 3 }), "light"));
    run = next(hit(run, "ice", false));
    expect(run.life).toBe(2);
    run = next(hit(run, "light", false));
    run = hit(run, "ice", false);
    expect(run.result).toBe("lose");
    expect(next(run)).toBe(run);
    run = retry(run);
    expect(chooseWeapon(run, "ice", pools).question).toBeTruthy();
    expect(run).toMatchObject({ result: null, life: 3, hp: 2, stage: 0, question: null });
  });

  it("走到 Boss 前的寶箱補一顆心；Boss 先破護盾再打核心，核心打光才過關", () => {
    let run = startRun({ monsters: 1, hearts: 3 });
    run = next(hit(run, "light", false));
    run = next(hit(run, "heavy"));
    expect(run).toMatchObject({ stage: 1, shield: true, hp: SHIELD, life: 3 });
    run = next(hit(run, "thunder"));
    run = next(hit(run, "light"));
    expect(run).toMatchObject({ shield: false, hp: CORE, result: null });
    run = next(hit(run, "heavy"));
    run = hit(run, "ice");
    expect(run.result).toBe("win");
  });

  it("題目整疊出完才重洗，題庫只有一題也打得完", () => {
    const one = poolsOf([q("only", "easy")], "hard");
    let run = startRun({ monsters: 3, hearts: 3 });
    for (let i = 0; i < 4; i++) run = next(answer(chooseWeapon(run, i % 2 ? "light" : "ice", one), "對"));
    expect(run.stage).toBe(2);
  });
});
