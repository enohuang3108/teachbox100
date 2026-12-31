import { describe, expect, it } from "vitest";
import { createPalette, dyeBytes, type ThemeTable } from "@/components/home-lite/palette";
import type { ThemeKey } from "@/components/home/theme-key";
import type { Mat } from "@/lib/gl/renderer";

const all = (value: Partial<Record<ThemeKey, string>>) => ({ winter: "", spring: "", summer: "", autumn: "", canyon: "", night: "", ...value }) as Record<ThemeKey, string>;
const table = {
  base: "winter",
  mats: all({ winter: "ffffff", night: "000000" }),
  tints: { folk: all({ winter: "ff0000", night: "0000ff" }), runner: all({ winter: "ff0000", night: "0000ff" }) },
} as ThemeTable;
const white = (): Mat => ({ k: "basic", color: [1, 1, 1] });

describe("首頁換配色", () => {
  it("一開始就是選好的那套；檔案晚到也一樣", () => {
    const palette = createPalette("night", () => {}), m = white();
    palette.mats([m], table);
    expect((m as { color: number[] }).color).toEqual([0, 0, 0]);
  });
  it("換過去要淡、換回來回到原本的值", () => {
    const palette = createPalette("winter", () => {}), m = white() as { k: "basic"; color: [number, number, number] };
    palette.mats([m], table);
    palette.show("night");
    palette.step(0.15);
    expect(m.color[0]).toBeGreaterThan(0.2); expect(m.color[0]).toBeLessThan(0.8);
    palette.step(1);
    expect(m.color).toEqual([0, 0, 0]);
    palette.show("winter", true);
    expect(m.color).toEqual([1, 1, 1]);
  });
  it("一份一份的顏色照對照表換，並通知要重新上傳", () => {
    let touched = 0;
    const palette = createPalette("winter", () => {}), colours = new Float32Array([1, 0, 0, 0, 1, 0]);
    palette.tints(colours, table, "folk", () => touched++);
    palette.show("night", true);
    expect([...colours]).toEqual([0, 0, 1, 0, 1, 0]); // 表裡沒有的不動
    expect(touched).toBe(1);
    expect([...dyeBytes(new Uint8Array([255, 0, 0, 255]), table, "night")]).toEqual([0, 0, 255, 255]);
  });
});
