// 主執行緒：轉盤盤面的字
import { FACE, paintFace } from "@/components/draw/faces";
import { MAX_BALLS } from "@/components/draw/layout";
import { CANVAS_FAMILY } from "@/lib/canvas-font";
import type { TextureFeed } from "@/lib/gl/texture-feed";

/** 回傳盤面上有幾格 */
export function wheelWords(feed: TextureFeed, labels: string[]) {
  const list = labels.slice(0, MAX_BALLS);
  feed.draw("wheel", { size: [FACE, FACE], text: list.join("") + "…", key: list.join("\n"), paint: (c) => paintFace(c, list, CANVAS_FAMILY) });
  return list.length;
}
