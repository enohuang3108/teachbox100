import { describe, expect, it } from "vitest";
import { defineCodec, RS, US } from "@/lib/share/codec";
import { cannonShare, type CannonSetup } from "./share";

const rawShare = defineCodec<string>((text) => text, (text) => text);

const setup: CannonSetup = {
  cap: "normal",
  durability: 8,
  names: ["獅子隊", "老鷹隊"],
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

describe("城堡戰分享設定", () => {
  it("來回編碼保留題庫、難度、耐久與隊名", async () => {
    expect(await cannonShare.decode(await cannonShare.encode(setup))).toEqual(setup);
  });

  it("內建題庫不塞進連結", async () => {
    const builtIn = { ...setup, bank: null, title: undefined };
    const decoded = await cannonShare.decode(await cannonShare.encode(builtIn));
    expect(decoded).toEqual({ ...builtIn, title: undefined });
  });

  it("耐久不是設定選項或格式不對就拒收", async () => {
    const head = (durability: string) => ["1", "n", durability, "紅隊", "藍隊", "d"].join(US);
    expect(await cannonShare.decode(await rawShare.encode(head("10")))).not.toBeNull();
    expect(await cannonShare.decode(await rawShare.encode(head("20")))).not.toBeNull();
    expect(await cannonShare.decode(await rawShare.encode(head("6")))).toBeNull();
    expect(await cannonShare.decode(await rawShare.encode(head("21")))).toBeNull();
    expect(await cannonShare.decode(await rawShare.encode(head("10") + RS + "x"))).toBeNull();
  });
});
