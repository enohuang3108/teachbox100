import { describe, expect, it } from "vitest";
import { puppetFor, puppetPose } from "./puppet";

describe("皮影偶怪物", () => {
  it("史萊姆、獸人輪流出場，最後一關固定獸人", () => {
    expect([0, 1, 2, 3, 4].map((i) => puppetFor(i, 5))).toEqual(["slime", "orc", "slime", "orc", "orc"]);
    expect(puppetFor(2, 3)).toBe("orc");
  });

  it("每 3.7 秒眨一次眼，被擊飛時不眨", () => {
    expect(puppetPose("orc", 50).blink).toBe(true);
    expect(puppetPose("orc", 1000).blink).toBe(false);
    expect(puppetPose("orc", 3750).blink).toBe(true);
    expect(puppetPose("slime", 50, 50).blink).toBe(false);
  });

  it("只有戴鍋子的史萊姆有帽子的變形；被擊飛後鍋子往上飛", () => {
    expect(puppetPose("orc", 0).hat).toBe("");
    const before = puppetPose("slime", 0, 0).hat;
    const flying = puppetPose("slime", 0, 500).hat;
    expect(before).not.toContain("-420");
    expect(flying).toMatch(/^translate\(-?\d+(\.\d+)? -\d+/);
  });
});
