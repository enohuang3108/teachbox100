import { describe, expect, it } from "vitest";
import { defineCodec, RS, US } from "@/lib/share/codec";
import { questShare, type QuestSetup } from "./share";

const rawShare = defineCodec<string>((text) => text, (text) => text);

const setup: QuestSetup = {
  cap: "normal",
  mode: "coop",
  monsters: 8,
  hearts: 5,
  names: ["勇者隊", "騎士隊"],
  title: "自然科",
  bank: [
    {
      id: "q0",
      type: "choice",
      text: "哪一個是水果？",
      options: ["蘋果", "鉛筆"],
      answer: "蘋果",
      difficulty: "easy",
      explanation: "蘋果是水果。",
    },
  ],
};

describe("打怪闖關分享設定", () => {
  it("來回編碼保留題庫、模式、怪物數、心數與隊名", async () => {
    expect(await questShare.decode(await questShare.encode(setup))).toEqual(setup);
  });

  it("內建題庫不塞進連結", async () => {
    const builtIn = { ...setup, bank: null, title: undefined };
    const decoded = await questShare.decode(await questShare.encode(builtIn));
    expect(decoded).toEqual({ ...builtIn, title: undefined });
  });

  it("怪物數或心數不在選項裡就拒收", async () => {
    const head = (monsters: string, hearts: string) =>
      ["1", "n", "v", monsters, hearts, "紅隊", "藍隊", "d"].join(US);
    expect(await questShare.decode(await rawShare.encode(head("5", "3")))).not.toBeNull();
    expect(await questShare.decode(await rawShare.encode(head("4", "3")))).toBeNull();
    expect(await questShare.decode(await rawShare.encode(head("5", "9")))).toBeNull();
    expect(await questShare.decode(await rawShare.encode(head("5", "3") + RS + "x"))).toBeNull();
  });
});
