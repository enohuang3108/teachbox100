import { create } from "zustand";

/** 要打開存好的課程，這個單元卻還有沒結束的一局：等老師選 */
interface Ask {
  title: string;
  /** 打開的話會不見的東西，例如「玩到一半的進度」 */
  lost: string;
  open: () => void;
}
export const useLessonAsk = create<{ ask: Ask | null }>()(() => ({ ask: null }));
