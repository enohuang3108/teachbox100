// 主執行緒：彈珠台木牌的字，一種字一張。用字當名字、不用第幾塊：木牌翻到側面那一刻才換字，什麼時候換由 worker 決定，
// 兩張要同時在手上。
import { paintWords, wordsSize } from "@/components/draw/faces";
import type { LadderView } from "@/components/draw/types";
import { CANVAS_FAMILY } from "@/lib/canvas-font";
import type { TextureFeed } from "@/lib/gl/texture-feed";
import { labelOf, tagOf } from "@/lib/ladder/sign";

const W = 1.6, H = 0.88, INK = "#4a2c1a";
/** 這一局與上一局畫過的字：更早的就收掉（剛換局時木牌上還是上一局的） */
const kept = new WeakMap<TextureFeed, { ladder: unknown; now: Set<string>; old: Set<string> }>();

export function ladderWords(feed: TextureFeed, view: LadderView | null) {
  let mine = kept.get(feed);
  if (!mine) kept.set(feed, (mine = { ladder: null, now: new Set(), old: new Set() }));
  if (view && view.ladder !== mine.ladder) {
    for (const text of mine.old) if (!mine.now.has(text)) feed.drop(tagOf(text));
    Object.assign(mine, { ladder: view.ladder, old: mine.now, now: new Set() });
  }
  for (const text of new Set([labelOf(null), ...(view?.labels ?? []).map(labelOf)])) {
    mine.now.add(text);
    feed.draw(tagOf(text), { size: wordsSize(W, H), text, paint: (c) => paintWords(c, W, H, text, INK, CANVAS_FAMILY, 150) });
  }
}
