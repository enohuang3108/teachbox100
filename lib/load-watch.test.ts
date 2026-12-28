import { describe, expect, it } from "vitest";
import { loadWatchScript } from "./load-watch";

describe("頁面載入檢查", () => {
  it("組出來的字串是合法的程式：壞掉的話整段不會跑，也沒有人會回報", () => {
    expect(() => new Function(loadWatchScript({ release: "abc", environment: "vercel-production" }))).not.toThrow();
    expect(() => new Function(loadWatchScript({ release: "", environment: "vercel-local" }))).not.toThrow();
  });
});
