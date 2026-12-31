import { describe, expect, it } from "vitest";
import { STARTER_DECK } from "@/lib/memory/game";
import { defaultIchibanPrizes } from "@/lib/ichiban/prizes";
import { DEFAULT_SETTINGS } from "@/lib/monopoly/types";
import { defineCodec, RS, SHARE_MAX_HASH, US } from "./codec";
import { lessonDraft, isReadable, openLesson } from "@/lib/lessons/setup";
import { decodeFor, encodeFor, withQuestions, type SetupOf, type ShareConfig, type ShareUnit } from "./units";

const samples: { [K in ShareUnit]: SetupOf<K> } = {
  monopoly: {
    settings: DEFAULT_SETTINGS,
    players: [{ name: "小明", color: "#f43f5e", character: "cat" }],
    questions: null,
  },
  "rail-rush": {
    mode: "team",
    speed: "hard",
    stages: 5,
    cap: "normal",
    title: "社會第二課",
    ordered: true,
    bank: [{ id: "q0", type: "boolean", text: "台北是台灣的首都", answer: "是", difficulty: "easy" }],
  },
  wheel: { text: "小明\n小華\n\n阿美", removeOnPick: true },
  timer: {
    mode: "exam",
    seconds: 600,
    warnMin: 5,
    date: "2026-10-02",
    slots: [
      { id: "s0", subject: "國文", start: "08:10", end: "09:00" },
      { id: "s1", subject: "午休", start: "12:00", end: "13:00", rest: true },
    ],
  },
  gacha: { text: "蘋果\n香蕉", putBack: false },
  ladder: {
    names: "小明\n小華\n小美",
    mode: "groups",
    results: "掃地\n擦黑板",
    groupCount: 3,
    hideResults: false,
  },
  dice: { count: 3, mode: "text", faces: ["跳三下", "拍手", "唱歌", "", "轉圈", "再擲"] },
  ichiban: { prizes: defaultIchibanPrizes() },
  memory: {
    preview: true,
    deck: STARTER_DECK.map((g, i) => ({ ...g, id: `shared-${i}` })).concat({
      id: `shared-${STARTER_DECK.length}`,
      faces: ["data:image/webp;base64,AAAA", ""],
      sameFace: true,
    }),
  },
  multiplication: { tables: [2, 7, 9], count: 30 },
  "clock-current-time": { period: "pm", showMinuteHint: false, answerMethod: "keypad" },
  scoreboard: {
    mode: "groups",
    names: ["第 1 組", "小明"],
    step: 5,
  },
  "quiz-territory": {
    cap: "normal",
    names: ["藍隊", "紅隊"],
    countdown: 5,
    size: "large",
    bank: [
      {
        id: "q0",
        type: "choice",
        text: "台灣最高的山是哪一座？",
        options: ["玉山", "雪山"],
        answer: "玉山",
        difficulty: "easy",
      },
      { id: "q1", type: "boolean", text: "蝙蝠是鳥類。", answer: "否" },
    ],
  },
  "quiz-morris": {
    cap: "normal",
    names: ["紅隊", "藍隊"],
    bank: [
      {
        id: "q0",
        type: "choice",
        text: "哪一個是水果？",
        options: ["蘋果", "鉛筆"],
        answer: "蘋果",
        difficulty: "easy",
      },
      { id: "q1", type: "boolean", text: "鯨魚是魚類。", answer: "否" },
    ],
  },
  "quiz-quest": {
    cap: "hard",
    monsters: 6,
    hearts: 3,
    title: "自然科",
    bank: [
      {
        id: "q0",
        type: "choice",
        text: "哪一種動物會冬眠？",
        options: ["熊", "老鷹"],
        answer: "熊",
        difficulty: "normal",
        explanation: "熊在冬天會進入冬眠。",
      },
      { id: "q1", type: "boolean", text: "水在零度會結冰。", answer: "是" },
    ],
  },
  "quiz-cannon": {
    cap: "normal",
    durability: 5,
    names: ["獅子隊", "老鷹隊"],
    title: "自然科",
    bank: [{ id: "q0", type: "boolean", text: "水在零度會結冰。", answer: "是" }],
  },
  "ultimate-password": {
    cap: "easy",
    low: 1,
    high: 144,
    minutes: 5,
    bank: [
      {
        id: "q0",
        type: "choice",
        text: "一打雞蛋有幾顆？",
        options: ["6", "12"],
        answer: "12",
        difficulty: "easy",
      },
    ],
  },
};

describe.each(Object.keys(samples) as ShareUnit[])("%s 分享連結", (unit) => {
  it("來回編碼不變", async () => {
    const hash = await encodeFor(unit, samples[unit] as never);
    expect(await decodeFor(unit, "#" + hash)).toEqual(samples[unit]);
  });

  it("存成課程伺服器收得下，打開設定一樣，只少了題目", async () => {
    const draft = await lessonDraft({ unit, setup: samples[unit], bankId: null } as ShareConfig, "一堂課");
    expect(await isReadable(draft!)).toBe(true);
    const opened = await openLesson(unit, { ...draft!, v: 1, id: "g", updatedAt: 1 }, []);
    expect(opened!.setup).toEqual(withQuestions(samples[unit], null));
  });

  it("壞掉或別的格式回 null", async () => {
    expect(await decodeFor(unit, "#setup=%%%")).toBeNull();
    expect(await decodeFor(unit, "#other")).toBeNull();
  });
});

it("各單元不會解別的單元的連結當成自己的", async () => {
  const hash = await encodeFor("scoreboard", samples.scoreboard);
  expect(await decodeFor("multiplication", hash)).toBeNull();
  expect(await decodeFor("wheel", hash)).toBeNull();
});

it("計分板兩隊 PK 的連結帶著模式", async () => {
  const setup = { mode: "duel" as const, names: ["獅子隊", "老鷹隊"], step: 2 };
  expect(await decodeFor("scoreboard", "#" + (await encodeFor("scoreboard", setup)))).toEqual(setup);
});

it("計分板還能選配色時分享的連結照樣打得開", async () => {
  const old = defineCodec<null>(() => [["1", 5, "pastel", 123.4].join(US), "第 1 組", "小明"].join(RS), () => null);
  expect(await decodeFor("scoreboard", "#" + (await old.encode(null)))).toEqual(samples.scoreboard);
});

describe("出題順序跟著分享連結走", () => {
  it.each(["ultimate-password"] as const)("%s", async (unit) => {
    const hash = await encodeFor(unit, { ...samples[unit], ordered: true } as never);
    expect(await decodeFor(unit, "#" + hash)).toMatchObject({ ...samples[unit], ordered: true });
    // 沒選依序的連結解出來不帶這欄 = 隨機
    const plain = await decodeFor(unit, "#" + (await encodeFor(unit, samples[unit] as never)));
    expect(plain).not.toHaveProperty("ordered");
  });

  it("monopoly", async () => {
    const setup = { ...samples.monopoly, settings: { ...DEFAULT_SETTINGS, ordered: true } };
    expect(await decodeFor("monopoly", "#" + (await encodeFor("monopoly", setup)))).toEqual(setup);
  });
});

it("全線通車：沒有關數的舊連結照樣打得開，是一關", async () => {
  const old = ["1", "hard", "n", "d", "0", ""].join(US);
  const hash = await defineCodec<string>((text) => text, (text) => text).encode(old);
  expect(await decodeFor("rail-rush", hash)).toMatchObject({ speed: "normal", stages: 1 });
});

it("全線通車：舊連結的簡單照舊、困難變普通，關數換成下一個較大的選項", async () => {
  const open = async (level: string, stages: string) =>
    decodeFor("rail-rush", await defineCodec<string>((text) => text, (text) => text).encode(["2", level, "n", "d", "0", "", stages, "s"].join(US)));
  expect(await open("easy", "4")).toMatchObject({ speed: "easy", stages: 5 });
  expect(await open("hard", "10")).toMatchObject({ speed: "normal", stages: 10 });
});

it("解開後大得離譜的內容不採用，不會吃光記憶體", async () => {
  const bomb = await defineCodec<null>(() => ["1", "0"].join(US) + RS + "a".repeat(5_000_000), () => null).encode(null);
  expect(bomb.length).toBeLessThan(SHARE_MAX_HASH);
  expect(await decodeFor("memory", bomb)).toBeNull();
});

it("惡意連結：壓得很小、解開有上百萬個空欄位或好幾 MB 的，直接不收", async () => {
  const pack = async (text: string) => {
    const packed = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
    return `setup=${Buffer.from(packed).toString("base64url")}`;
  };
  const marks = await pack(`1${US}1${US}paper${US}0${US}groups${RS.repeat(900_000)}`);
  expect(marks.length).toBeLessThan(5_000);
  const start = performance.now();
  expect(await decodeFor("scoreboard", marks)).toBeNull();
  expect(performance.now() - start).toBeLessThan(200);
  expect(await decodeFor("wheel", await pack(`1${US}1${US}${"字".repeat(500_000)}`))).toBeNull();
  // 一億題會讓老師的分頁卡死
  expect(await decodeFor("multiplication", await pack(`1${US}100000000${US}2`))).toBeNull();
});

it("五百題的大題庫照樣分享得出去", async () => {
  const bank = Array.from({ length: 500 }, (_, i) => ({ id: `q${i}`, type: "choice" as const, text: `第 ${i} 題`.repeat(5), options: ["甲", "乙", "丙", "丁"], answer: "甲", explanation: "因為如此", difficulty: "easy" as const }));
  const setup = { ...samples["quiz-territory"], bank };
  expect((await decodeFor("quiz-territory", await encodeFor("quiz-territory", setup)))?.bank).toHaveLength(500);
});
