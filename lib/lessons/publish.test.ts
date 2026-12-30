import { beforeEach, expect, it, vi } from "vitest";
import { useQuestionLibrary, type SavedBank } from "@/lib/questions/library";
import { NOBODY, useSyncState } from "@/lib/library/state";
import { useLessonLibrary, type Lesson } from "./library";
import { mark } from "@/lib/text-mark";
import { basisOf, isStale } from "./link";
import { publishLessons } from "./publish";

const sent = vi.hoisted(() => [] as string[]);
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), warning: vi.fn() }) }));
vi.mock("./setup", async (load) => ({ ...(await load<object>()), openLesson: async (_: string, lesson: Lesson) => (lesson.setup === "壞掉" ? null : { config: {}, lost: null }) }));
vi.mock("./link", async (load) => ({ ...(await load<object>()), openLink: async (lesson: Lesson) => void sent.push(lesson.id) }));

const bank = (more: Partial<SavedBank> = {}): SavedBank => ({ id: "b", title: "自然", questions: [1, 2].map((n) => ({ id: `q${n}`, type: "boolean", text: `題目 ${n}`, answer: "是" })), off: [], updatedAt: 1, ...more });
const lesson = (id: string, setup = "設定"): Lesson => ({ v: 1, id, title: id, unit: "quiz-morris", setup, bank: { id: "b", title: "自然" }, updatedAt: 1 });
beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  sent.length = 0;
});
const share = (lessons: Lesson[], was = lessons) => {
  useQuestionLibrary.setState({ banks: [bank({ off: ["q1"], updatedAt: 9 })] });
  useLessonLibrary.setState({ lessons });
  useSyncState.setState({ ...NOBODY, user: { id: "u1", email: "", name: "", image: null }, links: Object.fromEntries(was.map((l) => [l.id, { id: `link-${l.id}`, basis: basisOf(l, bank()) }])) });
};

it("題庫沒改內容、只是重存或換了時間，不算改過；改題目、停用、改名才算", () => {
  const same = basisOf(lesson("a"), bank());
  expect(basisOf(lesson("a"), bank({ updatedAt: 9, grade: 3, behind: true }))).toBe(same);
  for (const more of [{ off: ["q1"] }, { title: "改名" }]) expect(basisOf(lesson("a"), bank(more))).not.toBe(same);
  expect(basisOf(lesson("a", "別的"), bank())).not.toBe(same);
});

it("更新題庫時，課程的名單或設定改過、老師選了先不要的，不一起送出去", async () => {
  share([lesson("沒改過"), lesson("改了名單", "新名單")], [lesson("沒改過"), lesson("改了名單", "舊名單")]);
  expect(await publishLessons("b")).toEqual({ failed: 0, held: 1 });
  expect(sent).toEqual(["沒改過"]);
});

it("一堂讀不出來，後面的照樣更新", async () => {
  share([lesson("甲", "壞掉"), lesson("乙")]);
  expect(await publishLessons("b")).toEqual({ failed: 1, held: 0 });
  expect(sent).toEqual(["乙"]);
});

it("以前分享的連結記的是舊格式：沒改過的不算改過；更新題庫時照樣跟著換", async () => {
  const old = mark(JSON.stringify(["quiz-morris", "設定", "b", 1]));
  expect(isStale(old, lesson("a"), bank())).toBe(false);
  expect(isStale(old, lesson("a"), bank({ updatedAt: 9 }))).toBe(true);
  share([lesson("a")]);
  useSyncState.setState({ links: { a: { id: "link", basis: old } } });
  expect(await publishLessons("b")).toEqual({ failed: 0, held: 0 });
  expect(sent).toEqual(["a"]);
});
