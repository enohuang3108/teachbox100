// 主執行緒：文字骰的六面
import { paintWords, wordsSize } from "@/components/draw/faces";
import { CANVAS_FAMILY } from "@/lib/canvas-font";
import { BRAND } from "@/lib/design-tokens";
import type { TextureFeed } from "@/lib/gl/texture-feed";

export const diceWords = (feed: TextureFeed, faces: string[]) =>
  Array.from({ length: 6 }, (_, k) => faces[k] ?? "").forEach((text, k) => feed.draw(`face${k}`, { size: wordsSize(0.8, 0.8), text, paint: (c) => paintWords(c, 0.8, 0.8, text, BRAND.ink, CANVAS_FAMILY) }));
