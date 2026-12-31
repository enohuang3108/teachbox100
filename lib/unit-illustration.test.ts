import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { homeGroups } from "../app/home.config";
import { pages } from "../app/pages.config";
import { getUnitIllustrationSrc } from "./unit-illustration";

describe("unit illustration", () => {
  // 封面由 scripts/covers/shoot.mjs 拍；漏拍或檔名對不上，選單與目錄會是破圖
  it.each(homeGroups.flatMap((group) => group.units.map(({ key }) => key)))("%s 有去背的 3D 封面", (key) => {
    const src = getUnitIllustrationSrc(pages[key]);
    expect(src).toMatch(/^\/images\/covers\/cutout\//);
    expect(existsSync(join(process.cwd(), "public", src))).toBe(true);
  });
});
