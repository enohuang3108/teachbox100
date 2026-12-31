// next build 之後跑（package.json 的 build）：拿掉 React 資料裡重複的全站 CSS。
// inlineCss 會把 CSS 寫進 HTML 的 <style>，又在給 React 的資料（__next_f 與站內換頁抓的 .rsc）各放兩份，每份約 190 KB。
// 全站樣式掛在 root layout，任何一頁打開時 <style> 都在，React 看 href 就知道有了，不會用到資料裡的內容，所以換成空字串。
// 只動「內容跟 layout 的 CSS 檔一字不差」的那幾段；各頁自己的 CSS 站內換頁時還要用，不動。
// 一段都沒找到就讓 build 失敗：多半是 Next 升級後格式變了，或已經修好（那就刪掉這支）。
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** 文字列的格式是 `<id>:T<UTF-8 位元組數的十六進位>,<內容>`。回傳要改的位置 */
function edits(data, sheets) {
  const found = [];
  for (const css of sheets) {
    const head = `:T${Buffer.byteLength(css).toString(16)},`;
    for (let at = data.indexOf(head + css); at >= 0; at = data.indexOf(head + css, at + head.length + css.length)) found.push([at, at + head.length + css.length, ":T0,"]);
  }
  return found.sort((a, b) => a[0] - b[0]);
}

export function dedupeRsc(data, sheets) {
  const found = edits(data, sheets);
  let out = "", from = 0;
  for (const [start, end, text] of found) {
    out += data.slice(from, start) + text;
    from = end;
  }
  return { text: out + data.slice(from), count: found.length };
}

/** 每個 push 是一段 JS 字串，一列可能跨好幾段：接起來找，再改回各自那一段，順序與段數不變 */
const PUSH = /<script>self\.__next_f\.push\((\[1,"(?:[^"\\]|\\.)*"\])\)<\/script>/g;
const literal = (text) => JSON.stringify([1, text]).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
export function dedupeHtml(html, sheets) {
  const pushes = [...html.matchAll(PUSH)].map((m) => ({ at: m.index, length: m[0].length, text: JSON.parse(m[1])[1] }));
  const found = edits(pushes.map((p) => p.text).join(""), sheets);
  if (!found.length) return { text: html, count: 0 };
  let out = "", from = 0, offset = 0;
  for (const push of pushes) {
    const [start, end] = [offset, offset + push.text.length];
    offset = end;
    const mine = found.filter(([a, b]) => a < end && b > start);
    if (!mine.length) continue;
    let text = "", at = start;
    for (const [a, b, replacement] of mine) {
      text += push.text.slice(at - start, Math.max(a, start) - start);
      if (a >= start) text += replacement;
      at = Math.min(b, end);
    }
    text += push.text.slice(at - start);
    out += html.slice(from, push.at) + (text ? `<script>self.__next_f.push(${literal(text)})</script>` : "");
    from = push.at + push.length;
  }
  return { text: out + html.slice(from), count: found.length };
}

function main() {
  const dist = process.env.NEXT_DIST_DIR || ".next";
  const sheets = JSON.parse(readFileSync(join(dist, "app-build-manifest.json"), "utf8")).pages["/layout"]
    .filter((file) => file.endsWith(".css"))
    .map((file) => readFileSync(join(dist, file), "utf8"));
  const app = join(dist, "server/app");
  let files = 0, count = 0, saved = 0;
  for (const name of readdirSync(app, { recursive: true })) {
    const dedupe = name.endsWith(".html") ? dedupeHtml : name.endsWith(".rsc") ? dedupeRsc : null;
    if (!dedupe) continue;
    const before = readFileSync(join(app, name), "utf8");
    const after = dedupe(before, sheets);
    if (!after.count) continue;
    writeFileSync(join(app, name), after.text);
    files++;
    count += after.count;
    saved += before.length - after.text.length;
  }
  if (!count) throw new Error("找不到重複的全站 CSS：Next 的輸出格式可能變了，看 scripts/dedupe-inline-css.mjs 開頭");
  console.log(`重複的全站 CSS：${files} 個檔拿掉 ${count} 份，共 ${(saved / 1e6).toFixed(1)} MB（壓縮前）`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
