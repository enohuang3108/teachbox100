import { expect, it, vi } from "vitest";
import { tellAdmin } from "./tell-admin";

const captureMessage = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureMessage: (...a: unknown[]) => captureMessage(...a), flush: async () => true }));

it("檢舉個資時，名稱與說明不送出去；其他原因照送", async () => {
  await tellAdmin({ title: "王小明的題庫", hash: "ab", reason: "privacy", note: "第 3 題寫了王小明", people: 1 });
  expect(JSON.stringify(captureMessage.mock.calls[0])).not.toContain("王小明");
  expect(JSON.stringify(captureMessage.mock.calls[0])).toContain("hide ab");
  await tellAdmin({ title: "自然", hash: "cd", reason: "wrong", note: "第 3 題答案錯了", people: 2 });
  expect(captureMessage.mock.calls[1]).toMatchObject(["檢舉共享題庫：自然", { extra: { 說明: "第 3 題答案錯了", 檢舉人數: 2 } }]);
});
