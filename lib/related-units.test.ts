import { describe, expect, it } from "vitest";
import { hubs, pages } from "@/app/pages.config";
import { RELATED, RELATED_MAX } from "./related-units";

const entries = Object.entries(RELATED);

describe("相關教具", () => {
  it("每個單元與分類頁都有，最多五個，不連自己、不重複", () => {
    expect(Object.keys(RELATED).sort()).toEqual([...Object.keys(pages), ...Object.keys(hubs)].sort());
    const wrong = entries.filter(([key, list]) => !list.length || list.length > RELATED_MAX || new Set<string>(list).size !== list.length || (list as string[]).includes(key));
    expect(wrong).toEqual([]);
  });

  it("每個單元都至少有兩個別的單元連過來", () => {
    const lonely = Object.keys(pages).filter((key) => entries.filter(([, list]) => (list as string[]).includes(key)).length < 2);
    expect(lonely).toEqual([]);
  });
});
