// 主執行緒：彈珠台木牌的字（還沒搬）。木牌 1.6 × 0.88，字最大 150、顏色 #4a2c1a，還沒揭曉是「？」；
// 畫法是 faces.ts 的 paintWords，跟 words/dice.ts 一樣用 feed.draw("tag0", …)，不用的 feed.drop。
import type { LadderView } from "@/components/draw/types";
import type { TextureFeed } from "@/lib/gl/texture-feed";

export const ladderWords = (_feed: TextureFeed, _view: LadderView | null) => {};
