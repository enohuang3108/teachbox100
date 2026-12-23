import { describe, expect, it } from "vitest";
import { homeGroups } from "@/app/home.config";
import { pages } from "@/app/pages.config";

describe("首頁教具目錄", () => {
  it("pages.config 的每個單元剛好出現在一個分類", () => {
    const listed = homeGroups.flatMap((group) => group.units.map(({ key }) => key));
    expect([...listed].sort()).toEqual(Object.keys(pages).sort());
  });
});
