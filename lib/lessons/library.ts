import { followOtherTabs, newer, noteRemoved } from "@/lib/library/state";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/** 課程：老師取了名字、上課點一下就能打開的一堂課。編碼與打開在 ./setup（那裡會載入每個單元的格式） */
export interface Lesson {
  /** 這層外殼的版本；設定本身的版本在 setup 裡 */
  v: 1;
  id: string;
  title: string;
  /** `SHARE_CODECS` 的 key */
  unit: string;
  /** 跟分享連結同一種編碼，題目拿掉 */
  setup: string;
  /** 選了哪份題庫。只記是哪一份，題庫改了這堂課跟著用新的；名稱給題庫不見時說明用。null 是示範題庫或不出題的單元 */
  bank: { id: string; title: string } | null;
  updatedAt: number;
}
export type LessonDraft = Pick<Lesson, "title" | "unit" | "setup" | "bank"> & { id?: string };

/** 老師自己存的上限，登入後雲端也是這個數 */
export const MAX_LESSONS = 50;
export const MAX_LESSON_TITLE = 30;

/** `<單元網址>#lesson=<id>`：單元頁從這台裝置讀出那一堂課 */
export const LESSON_REF = "lesson=";
export const lessonIdFrom = (hash: string) => (hash.startsWith(`#${LESSON_REF}`) ? hash.slice(LESSON_REF.length + 1) : null);

export const lessonFull = (lessons: Lesson[]) => lessons.length >= MAX_LESSONS;
/** 同一個單元裡同名的那一堂課 */
export const sameNamed = (lessons: Lesson[], unit: string, title: string) => lessons.find((g) => g.unit === unit && g.title === title.trim());

/** 設定與題庫都一樣的那一堂；有好幾堂時先挑剛打開的 */
export const sameContent = (lessons: Lesson[], draft: LessonDraft, openedId?: string) => {
  const same = lessons.filter((g) => g.unit === draft.unit && g.setup === draft.setup && g.bank?.id === draft.bank?.id);
  return same.find((g) => g.id === openedId) ?? same[0];
};
/** 自動取的名字：「城堡戰 12/29」，同一天再存一堂就加號碼 */
export function freeTitle(lessons: Lesson[], unit: string, name: string, now: Date) {
  const base = `${name} ${now.getMonth() + 1}/${now.getDate()}`;
  for (let n = 1; ; n++) {
    const title = n === 1 ? base : `${base}（${n}）`;
    if (!sameNamed(lessons, unit, title)) return title;
  }
}

/** 留給其他設定的空間：塞到滿，之後連改一份名單都會存不進去 */
const SPARE = 200_000;
const sizeOf = (lessons: Lesson[]) => lessons.reduce((n, l) => n + l.setup.length, 0);

/** 換掉整份清單。這台裝置放不下就維持原樣、回 false；有照片的翻牌十幾堂就會碰到瀏覽器的上限 */
export function storeLessons(lessons: Lesson[]) {
  const before = useLessonLibrary.getState().lessons;
  const storage = globalThis.localStorage as Storage | undefined;
  try {
    useLessonLibrary.setState({ lessons });
    if (sizeOf(lessons) > sizeOf(before)) storage?.setItem("lesson-spare", "x".repeat(SPARE));
    return true;
  } catch {
    useLessonLibrary.setState({ lessons: before });
    return false;
  } finally {
    storage?.removeItem("lesson-spare");
  }
}

interface LessonLibrary {
  lessons: Lesson[];
  /** 這次打開網站之後，每個單元最後打開或存過的那一堂課：再存一次時名字先填好 */
  opened: Record<string, string>;
  /** 有 id 改那一堂課，沒有是新增，存完排最上面。這台裝置放不下就維持原樣、回 false */
  saveLesson: (draft: LessonDraft) => boolean;
  removeLesson: (id: string) => void;
}

export const useLessonLibrary = create<LessonLibrary>()(
  persist(
    (set, get) => ({
      lessons: [],
      opened: {},
      saveLesson: ({ id = crypto.randomUUID(), title, unit, setup, bank }) => {
        const { lessons, opened } = get();
        const saved: Lesson = { v: 1, id, title: title.trim(), unit, setup, bank, updatedAt: newer(lessons.find((l) => l.id === id)?.updatedAt) };
        if (!storeLessons([saved, ...lessons.filter((l) => l.id !== id)])) return false;
        set({ opened: { ...opened, [unit]: id } });
        return true;
      },
      removeLesson: (id) => {
        noteRemoved("lesson", id);
        set(({ lessons }) => ({ lessons: lessons.filter((g) => g.id !== id) }));
      },
    }),
    { name: "my-lessons", partialize: ({ lessons }) => ({ lessons }) },
  ),
);
followOtherTabs(useLessonLibrary);
