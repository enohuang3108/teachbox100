import { afterEach, describe, expect, it } from "vitest";
import type { SavedBank } from "@/lib/questions/library";
import type { Question } from "@/lib/questions/types";
import { encodeFor, questionsIn, type ShareConfig } from "@/lib/share/units";
import { lessonIdFrom, MAX_LESSONS, sameNamed, useLessonLibrary, type Lesson } from "./library";
import { lessonDraft, isReadable, openLesson } from "./setup";

const question = (id: string, text: string): Question => ({ id, type: "boolean", text, answer: "是" });
const bank = (title: string, questions: Question[], off: string[] = []): SavedBank => ({ id: "b1", title, questions, off, updatedAt: 1 });
const territory = { unit: "quiz-territory", bankId: "b1", setup: { bank: [question("q0", "舊題目")], title: "自然", cap: "easy", names: ["紅", "藍"], countdown: 5, size: "large" } } satisfies ShareConfig;
const saved = async (config: ShareConfig): Promise<Lesson> => ({ ...(await lessonDraft(config, " 三年二班 "))!, v: 1, id: "g1", updatedAt: 1 });

describe("存成我的課程", () => {
  it("只記選了哪份題庫，打開時用那份現在的題目與名稱，設定照舊", async () => {
    const lesson = await saved(territory);
    expect(lesson).toMatchObject({ title: "三年二班", unit: "quiz-territory", bank: { id: "b1", title: "自然" } });
    expect(await isReadable(lesson)).toBe(true);
    const opened = await openLesson("quiz-territory", lesson, [bank("自然（新）", [question("a", "新題目"), question("b", "停用的")], ["b"])]);
    expect(opened).toMatchObject({ lost: null, config: { ...territory, setup: { ...territory.setup, bank: [question("a", "新題目")], title: "自然（新）" } } });
  });

  it("題庫被刪掉照樣打得開，改用內建並說得出是哪一份", async () => {
    const opened = await openLesson("quiz-territory", await saved(territory), []);
    expect(opened).toMatchObject({ lost: "自然", config: { bankId: null, setup: { bank: null, names: ["紅", "藍"] } } });
  });

  it("用內建題庫、不出題的單元都不會說題庫不見", async () => {
    const own = await openLesson("quiz-territory", await saved({ ...territory, bankId: null, setup: { ...territory.setup, bank: null, title: undefined } }), []);
    expect(own).toMatchObject({ lost: null, config: { bankId: null } });
    const wheel = await openLesson("wheel", await saved({ unit: "wheel", setup: { text: "王小明\n陳小華", removeOnPick: true } }), []);
    expect(wheel).toMatchObject({ lost: null, bankId: null, config: { unit: "wheel", bankId: null, setup: { text: "王小明\n陳小華", removeOnPick: true } } });
    expect(questionsIn(wheel!.setup)).toBeNull();
  });

  it("編出來讀不回來的不存", async () => {
    expect(await lessonDraft({ unit: "quiz-morris", bankId: null, setup: { bank: null, cap: "easy", names: ["", "藍隊"] } }, "壞的")).toBeNull();
  });
});

it("伺服器不收：單元不認得、別的單元的設定、讀不出來、夾帶題目", async () => {
  const wheel = await encodeFor("wheel", { text: "甲", removeOnPick: false });
  expect(await isReadable({ unit: "wheel", setup: wheel })).toBe(true);
  expect(await isReadable({ unit: "toString", setup: wheel })).toBe(false);
  expect(await isReadable({ unit: "quiz-morris", setup: wheel })).toBe(false);
  expect(await isReadable({ unit: "wheel", setup: "setup=%%%" })).toBe(false);
  expect(await isReadable({ unit: "quiz-territory", setup: await encodeFor("quiz-territory", territory.setup) })).toBe(false);
});

describe("這台裝置上的清單", () => {
  afterEach(() => useLessonLibrary.setState({ lessons: [], opened: {} }));

  it("新的排最上面；帶 id 是更新同一場；同名只看同一個單元", () => {
    const { saveLesson } = useLessonLibrary.getState();
    const draft = { title: "三年二班", setup: "setup=x", bank: null };
    saveLesson({ ...draft, unit: "wheel" });
    saveLesson({ ...draft, unit: "gacha" });
    const [gacha, wheel] = useLessonLibrary.getState().lessons;
    expect([gacha.unit, wheel.unit]).toEqual(["gacha", "wheel"]);
    expect(sameNamed([gacha, wheel], "wheel", " 三年二班 ")).toBe(wheel);
    saveLesson({ ...draft, unit: "wheel", id: wheel.id, setup: "setup=y" });
    expect(useLessonLibrary.getState().lessons.map((g) => [g.id, g.setup])).toEqual([[wheel.id, "setup=y"], [gacha.id, "setup=x"]]);
    expect(MAX_LESSONS).toBe(50);
  });
});

it("只認自己的網址記號", () => {
  expect(lessonIdFrom("#lesson=abc")).toBe("abc");
  expect(lessonIdFrom("#share=abcdEFGH")).toBeNull();
  expect(lessonIdFrom("")).toBeNull();
});
