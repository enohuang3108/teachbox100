import { expect, it } from "vitest";
import { redactShare } from "./redact-share";

it.each([
  ["https://teachbox100.com/s/abcdEFGH", "https://teachbox100.com/s/[code]"],
  ["GET /api/share/abcdEFGH", "GET /api/share/[code]"],
  ["/draw/wheel#share=abcdEFGH", "/draw/wheel#share=[code]"],
  ["/draw/wheel#setup=q1b-_9", "/draw/wheel#setup=[content]"],
  ['command was: ["expire","share:abcdEFGH",2592000,"GT"]', 'command was: ["expire","share:[code]",2592000,"GT"]'],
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
