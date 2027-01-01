import { describe, expect, it } from "vitest";
import { homeFilters, homeGroups } from "@/app/home.config";
import { pages } from "@/app/pages.config";

describe("首頁教具目錄", () => {
  it("pages.config 的每個單元剛好出現在一欄", () => {
    const listed = homeGroups.flatMap((group) => group.units);
    expect([...listed].sort()).toEqual(Object.keys(pages).sort());
  });

  it("每個單元至少在一個分類找得到，同一個分類裡不重複", () => {
    expect([...new Set(homeFilters.flatMap(({ units }) => units))].sort()).toEqual(Object.keys(pages).sort());
    for (const { label, units } of homeFilters) expect(new Set(units).size, label).toBe(units.length);
  });
});
