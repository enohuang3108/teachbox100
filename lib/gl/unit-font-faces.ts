// 頁面上單元小字型（"TeachBox Unit"）的檔案網址，交給 worker 的 canvas-text.ts 載。
// unit-text.woff2 的網址由 Next 打包時加 hash，只有樣式表知道。
import type { FontSource } from "./canvas-text";

function read(): FontSource[] {
  const out: FontSource[] = [];
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; } // 別的網域的樣式表讀不到
    for (const rule of rules) {
      if (!(rule instanceof CSSFontFaceRule) || !rule.style.getPropertyValue("font-family").includes("TeachBox Unit")) continue;
      const src = rule.style.getPropertyValue("src").match(/url\(["']?([^"')]+)/)?.[1];
      if (src) out.push({ url: new URL(src, sheet.href ?? location.href).href, range: rule.style.getPropertyValue("unicode-range") || undefined });
    }
  }
  return out;
}
/** 站內換頁時樣式表可能晚一點才到：最多等 3 秒，還是沒有就回空的（畫字用系統字） */
export async function unitFontFaces(): Promise<FontSource[]> {
  for (let i = 0; ; i++) {
    const faces = read();
    if (faces.length || i >= 30) return faces;
    await new Promise((r) => setTimeout(r, 100));
  }
}
