import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pathsOf } from "./lite-unit";
import paths from "./lite-units.json";

// 搬一個單元要碰的地方都從 lite-units.json 讀；這裡擋「json 有、程式或檔案沒跟上」（漏了會在別處靜默退回 three.js 或打包錯單元）
describe("lite-units.json", () => {
  const names = Object.keys(paths) as (keyof typeof paths)[];
  const registry = readFileSync("lib/gl/lite-units.ts", "utf8");

  it.each(names)("%s 的檔案齊全", (name) => {
    const dir = `components/${name}-lite`;
    const scene = "scene" in paths[name] ? [] : ["generated/scene.ts"]; // "scene": false 是沒有場景檔的單元
    for (const f of ["worker.ts", "unit.ts", "generated/boot.ts", ...scene, "generated/worker-src.ts"]) expect(existsSync(`${dir}/${f}`), `${dir}/${f}`).toBe(true);
    expect(readFileSync(`${dir}/unit.ts`, "utf8")).toMatch(new RegExp(`defineLiteUnit\\((\\{\\s*name: |practiceUnit\\()"${name}"`));
    // 打包產物還在（換了 hash 沒重跑 build-worker 會掉）
    const boot = readFileSync(`${dir}/generated/boot.ts`, "utf8");
    for (const url of boot.match(/(?<=")\/launcher\/[^"]+/g) ?? []) expect(existsSync(`public${url}`), `public${url}`).toBe(true);
  });

  it.each(names)("%s 接上了預熱與啟動（lib/gl/lite-units.ts）", (name) => {
    expect(registry).toContain(`@/components/${name}-lite/unit`);
    expect(registry).toContain(`@/components/${name}-lite/generated/boot`);
  });

  it.each(names)("%s 的網址有頁面", (name) => {
    for (const path of pathsOf(paths[name])) expect(existsSync(`app${path === "/" ? "" : path}/page.tsx`), path).toBe(true);
  });
});
