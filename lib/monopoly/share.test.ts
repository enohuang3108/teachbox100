import { describe, expect, it } from "vitest";
import { decodeSetup, encodeSetup, type SharedSetup } from "./share";
import { clean, defineCodec, RS, US } from "@/lib/share/codec";
import { DEFAULT_SETTINGS } from "./types";

const players = [
  {
    name: "小明",
    color: "#f43f5e",
    character: "cat",
    difficulty: "hard" as const,
  },
  { name: "小華", color: "#3b82f6", character: "dog" },
];

describe("分享連結", () => {
  it("設定、玩家、三種題型來回編碼不變", async () => {
    const setup: SharedSetup = {
      settings: {
        ...DEFAULT_SETTINGS,
        endCondition: { type: "laps", count: 3 },
        bonuses: { land: 500, house: 300 },
      },
      players,
      questions: [
        {
          id: "q0",
          type: "choice",
          text: "3 × 4？",
          options: ["7", "12"],
          answer: "12",
          explanation: "3 組 4 個",
          difficulty: "easy",
        },
        { id: "q1", type: "boolean", text: "8 × 7 = 54。", answer: "否" },
        {
          id: "q2",
          type: "short",
          text: "7 × 9？",
          answer: "63 顆",
          difficulty: "normal",
        },
      ],
    };
    expect(await decodeSetup("#" + (await encodeSetup(setup)))).toEqual(setup);
  });

  it("預設題庫只帶設定，舊 persist 沒有的欄位維持 undefined", async () => {
    const setup: SharedSetup = {
      settings: {
        playerCount: 2,
        startingMoney: 8000,
        diceCount: 1,
        passStartBonus: 1500,
        passStartQuizBonus: 2500,
        endCondition: { type: "moneyGoal", amount: 20000 },
      },
      players,
      questions: null,
    };
    expect(await decodeSetup("#" + (await encodeSetup(setup)))).toEqual(setup);
  });

  it("壞掉的連結回 null", async () => {
    expect(await decodeSetup("#setup=%%%")).toBeNull();
    expect(await decodeSetup("#setup=AAAA")).toBeNull();
    expect(await decodeSetup("#other")).toBeNull();
  });
});

describe("分享連結的加分設定", () => {
  it("加分項目跟著連結走，沒開的項目維持沒開", async () => {
    const setup: SharedSetup = {
      settings: {
        ...DEFAULT_SETTINGS,
        endCondition: { type: "time", minutes: 20 },
        bonuses: { land: 500, house: 300, mostCorrect: 2000, mostFate: 1000 },
      },
      players,
      questions: null,
    };
    expect(await decodeSetup("#" + (await encodeSetup(setup)))).toEqual(setup);
  });

  it("舊連結照樣打得開：自己填的金額換成固定的，最後存活者換成預設時間", async () => {
    const link = (end: string[]) => {
      const head = ["1", "2", "50000", "2", "0", "1", "9000", "", ...end, "2", "d"].join(US);
      const rows = players.map((p) => [clean(p.name), p.color, p.character, ""].join(US));
      return defineCodec(() => [head, ...rows].join(RS), () => null).encode(null);
    };
    const open = async (...end: string[]) => (await decodeSetup("#" + (await link(end))))?.settings;
    expect(await open("l", "")).toMatchObject({
      startingMoney: 8000,
      passStartBonus: 1500,
      passStartQuizBonus: 2500,
      endCondition: DEFAULT_SETTINGS.endCondition,
    });
    expect((await open("m", "50000"))?.endCondition).toEqual({ type: "moneyGoal", amount: 20000 });
    expect(await open("t", "10")).toMatchObject({ endCondition: { type: "time", minutes: 20 }, bonuses: { land: 500, house: 300 } });
    expect((await open("p", "20"))?.endCondition).toEqual({ type: "laps", count: 5 });
  });
});
