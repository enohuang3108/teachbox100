import { describe, expect, it } from "vitest";
import { defineCodec, RS, US } from "@/lib/share/codec";
import { questShare, type QuestSetup } from "./share";
import { startRun } from "./game";
import { migrateProgress, migrateQuest } from "./store";

const rawShare = defineCodec<string>((text) => text, (text) => text);

const setup: QuestSetup = {
  cap: "normal",
  monsters: 6,
  hearts: 5,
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
  it("來回編碼保留題庫、關卡數與心數", async () => {
    expect(await questShare.decode(await questShare.encode(setup))).toEqual(setup);
  });

  it("內建題庫不塞進連結", async () => {
    const builtIn = { ...setup, bank: null, title: undefined };
    const decoded = await questShare.decode(await questShare.encode(builtIn));
    expect(decoded).toEqual({ ...builtIn, title: undefined });
  });

  it("關卡數或心數不在選項裡就拒收", async () => {
    const head = (monsters: string, hearts: string) => ["2", "n", monsters, hearts, "d"].join(US);
    expect(await questShare.decode(await rawShare.encode(head("5", "3")))).toMatchObject({ monsters: 6 });
    expect(await questShare.decode(await rawShare.encode(head("4", "3")))).toBeNull();
    expect(await questShare.decode(await rawShare.encode(head("5", "9")))).toBeNull();
    expect(await questShare.decode(await rawShare.encode(head("5", "3") + RS + "x"))).toBeNull();
  });

  it("兩隊版的舊連結照樣收：拿掉模式與隊名，8 隻怪、1 顆心換成最接近的選項", async () => {
    const old = ["1", "h", "c", "8", "1", "紅隊", "藍隊", "d"].join(US);
    expect(await questShare.decode(await rawShare.encode(old))).toEqual({ cap: "hard", monsters: 6, hearts: 3, bank: null });
  });
});

describe("打怪闖關的本機設定", () => {
  it("舊長路線加上木橋關，已開打的對手和血量不變", () => {
    const setup = { monsters: 5, hearts: 3, bankId: null, cap: "hard" };
    expect(migrateQuest(setup, 1)).toMatchObject({ monsters: 6 });
    expect(migrateProgress({ setup, run: null })).toMatchObject({ setup: { monsters: 6 }, run: null });
    for (const [stage, after] of [[0, 0], [1, 2], [5, 6]]) {
      const run = { ...startRun(setup), stage, hp: 1 };
      expect(migrateProgress({ setup, run }).run).toEqual({ ...run, monsters: 6, stage: after });
    }
  });

  it("兩隊版存的設定換成單人版", () => {
    expect(migrateQuest({ bankId: "b", cap: "easy", mode: "coop", names: ["a", "b"], monsters: 8, hearts: 2, sound: false }, 0)).toEqual({
      bankId: "b",
      cap: "easy",
      monsters: 6,
      hearts: 3,
      sound: false,
    });
  });
});
