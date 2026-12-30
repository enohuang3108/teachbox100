import { describe, expect, it } from "vitest";
import { dedupeHtml, dedupeRsc } from "../scripts/dedupe-inline-css.mjs";

const css = '.a{content:"字</style>"}';
const row = (id: string, text: string) => `${id}:T${Buffer.byteLength(text).toString(16)},${text}`;
const data = `1:["$","p"]\n${row("2", css)}3:["$","style",null,{"children":"$2"}]\n${row("1b", css)}${row("4", ".page{color:red}")}5:"尾"\n`;
const want = `1:["$","p"]\n2:T0,3:["$","style",null,{"children":"$2"}]\n1b:T0,${row("4", ".page{color:red}")}5:"尾"\n`;
const push = (text: string) => `<script>self.__next_f.push(${JSON.stringify([1, text]).replace(/</g, "\\u003c")})</script>`;
const read = (html: string) => [...html.matchAll(/push\((\[1,[\s\S]*?\])\)<\/script>/g)].map((m) => JSON.parse(m[1])[1]).join("");

describe("打包後拿掉重複的全站 CSS", () => {
  it("站內換頁的資料：全站那份換成空的，這一頁自己的 CSS 與其他內容不動", () => {
    expect(dedupeRsc(data, [css])).toEqual({ text: want, count: 2 });
  });
  it("HTML：不管資料切成幾段、切在哪裡，接起來都一樣；<style> 不動", () => {
    for (const size of [1, 7, 20, 1000]) {
      const parts = data.match(new RegExp(`[\\s\\S]{1,${size}}`, "g"))!;
      const html = `<style data-href="x">${css}</style>${parts.map(push).join("<b></b>")}</html>`;
      const { text, count } = dedupeHtml(html, [css]);
      expect(count).toBe(2);
      expect(read(text)).toBe(want);
      expect(text.startsWith(`<style data-href="x">${css}</style>`)).toBe(true);
    }
  });
  it("內容有一點不同就不動", () => {
    expect(dedupeRsc(data, [`${css} `])).toEqual({ text: data, count: 0 });
  });
});
