import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { canvasPixels } from "./gl/first-frame";
import { PIXEL_BUDGET, pixelRatio, startLevel } from "./three-quality";

describe("單元 3D 的畫布解析度", () => {
  it("效能好的裝置照原本的 DPR，只套上限", () => {
    expect(pixelRatio({ dpr: 2, cap: 1.75, width: 2560, height: 1440, level: 0 })).toBe(1.75);
    expect(pixelRatio({ dpr: 1, cap: 1.75, width: 3840, height: 2160, level: 0 })).toBe(1);
  });

  it("拿不到裝置記憶體、或記憶體大於 4 GB 的從原本的畫質開始", () => {
    expect(startLevel(undefined)).toBe(0);
    expect(startLevel(8)).toBe(0);
    expect(startLevel(4)).toBe(1);
    expect(startLevel(2)).toBe(1);
  });

  it("第 1 階把畫布限在 1080p 的像素量", () => {
    for (const [width, height, dpr] of [[1920, 1080, 2], [1280, 720, 2], [2560, 1440, 1.5]]) {
      const ratio = pixelRatio({ dpr, cap: 1.75, width, height, level: 1 });
      expect(width * ratio * height * ratio).toBeLessThanOrEqual(PIXEL_BUDGET + 1);
    }
  });

  it("4K 白板也壓得下來，但不低於 0.5", () => {
    expect(pixelRatio({ dpr: 1, cap: 1.75, width: 3840, height: 2160, level: 1 })).toBeCloseTo(0.5);
    expect(pixelRatio({ dpr: 1, cap: 1.75, width: 3840, height: 2160, level: 2 })).toBe(0.5);
  });

  it("第 2 階比第 1 階再低", () => {
    const one = pixelRatio({ dpr: 2, cap: 1.75, width: 1920, height: 1080, level: 1 });
    const two = pixelRatio({ dpr: 2, cap: 1.75, width: 1920, height: 1080, level: 2 });
    expect(two).toBeLessThan(one);
  });

  it("單元的引擎都透過 createQuality 設解析度，不自己呼叫 setPixelRatio", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : [path];
      });
    // 首頁有自己的一套降畫質（islands/scene.js）
    const offenders = files("components")
      .filter((path) => /\.(js|ts|tsx)$/.test(path) && !path.startsWith(join("components", "home")))
      .filter((path) => readFileSync(path, "utf8").includes("setPixelRatio("));
    expect(offenders).toEqual([]);
  });

  it("自己的引擎也照同一套：解析度、記憶體小先降、跑不動再降（lib/gl/viewport.ts）", () => {
    const screen = { width: 1920, height: 1080, dpr: 2 };
    for (const level of [0, 1, 2]) {
      const ratio = pixelRatio({ ...screen, cap: 1.5, level });
      expect(canvasPixels(screen, 1.5, level)).toEqual([Math.round(1920 * ratio), Math.round(1080 * ratio)]);
    }
    const viewport = readFileSync(join("lib", "gl", "viewport.ts"), "utf8");
    for (const used of ["canvasPixels(", "startLevel(", "createPace(", "SHADOW_LOW"]) expect(viewport).toContain(used);
    // 首頁 lite 還是自己算（只有解析度上限、不降階）
    expect(readFileSync(join("lib", "gl", "stage.ts"), "utf8")).toContain("createViewport(");
    for (const unit of ["cannon", "morris", "territory"]) expect(readFileSync(join("components", `${unit}-lite`, "worker.ts"), "utf8")).toMatch(/createViewport\(|runStage[<(]/);
  });
});
