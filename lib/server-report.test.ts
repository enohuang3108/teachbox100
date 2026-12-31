import * as Sentry from "@sentry/nextjs";
import type { ErrorEvent } from "@sentry/nextjs";
import { expect, it, vi } from "vitest";
import { fromConsole } from "./server-report";

const event = (args: unknown[], more: object = {}) => ({ logger: "console", extra: { arguments: args, other: 1 }, ...more }) as unknown as ErrorEvent;

it("自己接住的錯誤：標出是哪裡，後面帶的內容不送", () => {
  const got = fromConsole(event(["[sponsor] notify mismatch", "訂單123"], { message: "[sponsor] notify mismatch 訂單123" }), 0)!;
  expect(got).toMatchObject({ message: "[sponsor] notify mismatch", tags: { feature: "server", place: "sponsor" }, fingerprint: ["server", "[sponsor] notify mismatch"], extra: { other: 1 } });
  expect(JSON.stringify(got)).not.toContain("訂單123");
});

it("同一個地方一分鐘一筆，別的地方照送", () => {
  const args = ["[library] sync failed", {}];
  expect(fromConsole(event(args), 0)).not.toBeNull();
  expect(fromConsole(event(args), 59_000)).toBeNull();
  expect(fromConsole(event(["[share] create failed", {}]), 59_000)).not.toBeNull();
  expect(fromConsole(event(args), 61_000)).not.toBeNull();
});

it("套件印的、資料庫閒置斷線不收；不是從 console 來的原封不動", () => {
  expect(fromConsole(event(["Warning: something"]))).toBeNull();
  expect(fromConsole(event([{}]))).toBeNull();
  expect(fromConsole(event(["[db] idle client", {}]))).toBeNull();
  const thrown = { message: "x" } as unknown as ErrorEvent;
  expect(fromConsole(thrown)).toBe(thrown);
});

it("接上真的 Sentry：console.error 一句就會送出錯誤本身，物件裡的內容不跟著走", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const name = ["王", "小明"].join(""); // 整個字寫在這裡的話，附上的原始碼片段就會有它
  const sent: string[] = [];
  Sentry.init({
    dsn: "https://e2e@sentry.invalid/1",
    integrations: [Sentry.captureConsoleIntegration({ levels: ["error"] })],
    beforeSend: (event) => fromConsole(event),
    transport: () => ({ send: async (envelope: unknown) => (sent.push(JSON.stringify(envelope)), {}), flush: async () => true }),
  });
  console.error("[links] save failed", Object.assign(new Error("連不上資料庫"), { detail: name }));
  console.error("Next 自己印的", new Error("不要收"));
  const command = `WRONGTYPE Operation, command was: ["hset","sponsors","order-9","${name}"]`;
  console.error("[share] read failed", new Error("查不到", { cause: new Error(command) }));
  Sentry.captureException(new Error(command)); // 沒人接住的
  await Sentry.flush(2_000);
  const errors = sent.filter((body) => body.includes('"exception"'));
  expect(errors).toHaveLength(3);
  expect(errors[0]).toContain("連不上資料庫");
  expect(errors[0]).toContain('"place":"links"');
  expect(errors[1]).toContain("WRONGTYPE Operation");
  for (const body of errors) expect(body).not.toContain(name);
  // 附上的原始碼片段有 order-9，看訊息本身
  for (const body of errors) expect(JSON.stringify(JSON.parse(body)[1][0][1].exception.values.map((v: { value: string }) => v.value))).not.toMatch(/order-9|command was/);
});
