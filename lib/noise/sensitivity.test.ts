import { describe, expect, it } from "vitest";
import { DEFAULT_LIMIT } from "./meter";
import { LAST, levelOnRuler, limitAt, sensitivityOf, wordAt } from "./sensitivity";

describe("敏感度", () => {
  it("越往右門檻越高，每一格都對得回自己", () => {
    for (let at = 0; at <= LAST; at++) {
      expect(sensitivityOf(limitAt(at))).toBe(at);
      if (at) expect(limitAt(at)).toBeGreaterThan(limitAt(at - 1));
    }
    expect([limitAt(0), limitAt(LAST)]).toEqual([20, 95]);
  });

  it("兩端是非常不敏感與非常敏感，預設是普通", () => {
    expect(wordAt(0)).toBe("非常敏感");
    expect(wordAt(LAST)).toBe("非常不敏感");
    expect(wordAt(sensitivityOf(DEFAULT_LIMIT))).toBe("普通");
    expect(sensitivityOf(67)).toBe(sensitivityOf(65));
  });

  it("音量畫在刻度上：等於門檻時剛好對到那一格，安靜是空的、破表是滿的", () => {
    for (let at = 0; at <= LAST; at++) expect(levelOnRuler(limitAt(at))).toEqual({ ruler: at / LAST, pad: 1 });
    expect(levelOnRuler(0)).toEqual({ ruler: 0, pad: 0 });
    expect(levelOnRuler(100)).toEqual({ ruler: 1, pad: 2 });
  });
});
