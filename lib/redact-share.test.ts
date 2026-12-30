import { expect, it } from "vitest";
import { redactShare } from "./redact-share";

it.each([
  ["https://teachbox100.com/s/abcdEFGH", "https://teachbox100.com/s/[code]"],
  ["GET /api/share/abcdEFGH", "GET /api/share/[code]"],
  ["/draw/wheel#share=abcdEFGH", "/draw/wheel#share=[code]"],
  ["/draw/wheel#setup=q1b-_9", "/draw/wheel#setup=[content]"],
  ['command was: ["expire","share:abcdEFGH",2592000,"GT"]', 'command was: ["expire","share:[code]",2592000,"GT"]'],
  ["https://teachbox100.com/b/K7M3QP", "https://teachbox100.com/b/[code]"],
  ["/my/banks#bank=k7m3qp", "/my/banks#bank=[code]"],
  ["/my/banks%23bank%3DK7M3QP", "/my/banks%23bank%3D[code]"],
  ["tag bank-code:K7M3QP", "tag bank-code:[code]"],
  ['{"code":"K7M3QP"}', '{"code":"[code]"}'],
  ['"{\\"code\\":\\"K7M3QP\\"}"', '"{\\"code\\":\\"[code]\\"}"'],
  ["Key (code)=(K7M3QP) already exists.", "Key (code)=([code]) already exists."],
  ['button[aria-label="帳號：a.b+c@mail.edu.tw"]', "button[aria-label]"],
  ["帳號：a.b+c@mail.edu.tw", "帳號：[email]"],
  ["next=a%40x.com", "next=[email]"],
  ["node_modules/next@15.5.0/dist", "node_modules/next@15.5.0/dist"],
  ["fn@https://teachbox100.com/a.js:1:2", "fn@https://teachbox100.com/a.js:1:2"],
  ["/b/[code]", "/b/[code]"],
  ["/my/banks", "/my/banks"],
  ["/api/share", "/api/share"],
  ["/s/[id]", "/s/[id]"],
  ["/draw/wheel", "/draw/wheel"],
])("%s → %s", (text, safe) => expect(redactShare(text)).toBe(safe));

it("事件裡每一層都遮，循環參照不會卡住，Sentry 自己的活物件不動", () => {
  const live = { url: "/s/abcdEFGH" };
  const event: Record<string, unknown> = {
    request: { url: "/s/abcdEFGH" },
    spans: [{ data: { "http.url": "/api/share/abcdEFGH" }, start: 1 }],
    sdkProcessingMetadata: live,
  };
  event.self = event;
  redactShare(event);
  expect(event).toMatchObject({ request: { url: "/s/[code]" }, spans: [{ data: { "http.url": "/api/share/[code]" }, start: 1 }] });
  expect(live.url).toBe("/s/abcdEFGH");
});

it("點擊紀錄不帶按鈕說明：班級、題庫的名稱是老師取的；看得出是哪種按鈕", () => {
  const event = {
    breadcrumbs: [{ category: "ui.click", message: 'li.flex > button.size-11[type="button"][aria-label="編輯三年"二班"][title="王小明"]' }],
    data: { node: { tagName: "button", attributes: { "aria-label": "刪除王老師的自然", class: "size-11" } } },
    title: "畫面以外的 title 不動",
  };
  redactShare(event);
  expect(event.breadcrumbs[0].message).toBe('li.flex > button.size-11[type="button"][aria-label][title]');
  expect(event.data.node.attributes).toEqual({ "aria-label": "[label]", class: "size-11" });
  expect(event.title).toBe("畫面以外的 title 不動");
});
