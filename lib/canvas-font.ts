import { loadFullFont } from "@/lib/full-font";
import { UNIT_CHARS } from "@/components/templates/generated/unit-font";

/**
 * 單元的 3D 畫布寫字用的字型。先用單元的小字型（另外取名 TeachBox Unit），小字型沒有的字（學生名單、獎項裡的罕見字）
 * 才落到完整字型。
 * 不能直接 document.fonts.load 完整字型的名字：同名字型裡範圍有重疊的檔會全部抓下來，連小字型已經有的字所在的大切片也抓，
 * 一番賞、大富翁一開就多抓 7–14 片、1–3 MB。
 */
export const CANVAS_FAMILY = '"TeachBox Unit", "Chiron GoRound TC Variable", sans-serif';

const covered = new Set(UNIT_CHARS);

/** style 是 "900 60px" 這種字重＋大小；text 是要畫的字 */
export function loadCanvasFont(style: string, text: string) {
  const missing = [...new Set(text)].filter((c) => c > "~" && !covered.has(c)).join("");
  return Promise.all([
    document.fonts.load(`${style} "TeachBox Unit"`, text),
    missing ? loadFullFont().then(() => document.fonts.load(`${style} "Chiron GoRound TC Variable"`, missing)) : null,
  ]);
}
