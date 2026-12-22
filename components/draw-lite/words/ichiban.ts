// 主執行緒：攤子上的招牌與撕開後的獎項
import { paintPrize, paintWords, PRIZE, STALL_SIGNS, wordsSize } from "@/components/draw/faces";
import type { IchibanView } from "@/components/draw/types";
import { CANVAS_FAMILY } from "@/lib/canvas-font";
import type { TextureFeed } from "@/lib/gl/texture-feed";

/** 上一張寫了什麼 */
const written = new WeakMap<TextureFeed, string>();

export function ichibanWords(feed: TextureFeed, { prize }: IchibanView) {
  STALL_SIGNS.forEach(([text, color], i) => {
    const [w, h] = i ? [1.35, 1.6] : [6.6, 1.8];
    feed.draw(`sign${i}`, { size: wordsSize(w, h), text, paint: (c) => paintWords(c, w, h, text, color, CANVAS_FAMILY) });
  });
  // 沒有獎項時不收：抽走的那張往下掉的時候字還在上面
  if (!prize) return;
  const text = `${prize.rank}\n${prize.name}`;
  // 換了獎項就先丟掉舊的，新的還沒畫好之前是空白，不會閃出上一張的獎
  if (written.get(feed) !== text) feed.drop("prize");
  written.set(feed, text);
  feed.draw("prize", { size: PRIZE, text, paint: (c) => paintPrize(c, prize, CANVAS_FAMILY) });
}
