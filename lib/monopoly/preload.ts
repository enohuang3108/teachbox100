import { BOARD } from "./board";
import { CHARACTERS } from "./characters";

let started = false;

/** 老師在填設定時背景抓遊戲要用的程式碼與素材，按下開始就不用等。code：這一版自己的程式（three.js、骰子模型） */
export function preloadMonopoly(code: () => void) {
  if (started) return;
  started = true;
  code();
  const images = [
    ...BOARD.flatMap((t) => ("image" in t && t.image ? [t.image] : [])),
    ...CHARACTERS.map((c) => c.src),
    "/images/monopoly/chance-v2.webp",
    "/images/monopoly/fate-v2.webp",
  ];
  for (const src of new Set(images)) new Image().src = src;
}
