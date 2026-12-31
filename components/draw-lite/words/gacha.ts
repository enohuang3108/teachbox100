// 主執行緒：扭蛋裡紙籤的字
import { PAPER, paintPaper } from "@/components/draw/faces";
import { CANVAS_FAMILY } from "@/lib/canvas-font";
import type { TextureFeed } from "@/lib/gl/texture-feed";

export const gachaWords = (feed: TextureFeed, label: string) => feed.draw("paper", { size: PAPER, text: label, paint: (c) => paintPaper(c, label, CANVAS_FAMILY) });
