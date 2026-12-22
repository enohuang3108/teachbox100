// 主執行緒：攤子上的招牌。獎項（faces.ts 的 paintPrize、PRIZE）還沒搬，搬的時候畫在這裡：feed.draw("prize", …)。
import { paintWords, STALL_SIGNS, wordsSize } from "@/components/draw/faces";
import type { IchibanView } from "@/components/draw/types";
import { CANVAS_FAMILY } from "@/lib/canvas-font";
import type { TextureFeed } from "@/lib/gl/texture-feed";

export const ichibanWords = (feed: TextureFeed, _view: IchibanView) =>
  STALL_SIGNS.forEach(([text, color], i) => {
    const [w, h] = i ? [1.35, 1.6] : [6.6, 1.8];
    feed.draw(`sign${i}`, { size: wordsSize(w, h), text, paint: (c) => paintWords(c, w, h, text, color, CANVAS_FAMILY) });
  });
