import { searchFrom, searchParams } from "@/lib/library/public";
import { beforeEach, expect, it, vi } from "vitest";
import { POST as reportRoute } from "./report/route";
import { GET as searchRoute } from "./route";

const getSession = vi.fn();
const allowAction = vi.fn();
const allowSearch = vi.fn();
const report = vi.fn();
const searchPublic = vi.fn();
vi.mock("@/lib/auth", () => ({ auth: () => ({ api: { getSession } }) }));
vi.mock("@/lib/short-link", () => ({ allowAction: (...a: unknown[]) => allowAction(...a), allowSearch: (...a: unknown[]) => allowSearch(...a) }));
vi.mock("@/lib/library/public-server", () => ({ report: (...a: unknown[]) => report(...a), searchPublic: (...a: unknown[]) => searchPublic(...a) }));
const send = async (route: (r: Request) => Promise<Response>, body: unknown) => (await route(new Request("http://x", { method: "POST", body: JSON.stringify(body) }))).status;
const find = (query: string) => searchRoute(new Request(`http://x/?${query}`));
const bad = { code: "K7M3QP", reason: "privacy", note: "第 3 題有名字" };

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
  allowAction.mockReset().mockResolvedValue(true);
  allowSearch.mockReset().mockResolvedValue(true);
  report.mockReset().mockResolvedValue("ok");
  searchPublic.mockReset().mockResolvedValue({ banks: [], next: null });
});

it("不登入也能找；檢舉算在登入的那個人頭上", async () => {
  expect((await find("")).status).toBe(200);
  expect(searchPublic).toHaveBeenCalledWith({ query: "", grade: null, subject: null, official: false, after: null, sort: "plays" });
  expect(getSession).not.toHaveBeenCalled();
  expect(await send(reportRoute, bad)).toBe(200);
  expect(report).toHaveBeenCalledWith("u1", "K7M3QP", "privacy", "第 3 題有名字");
});

it.each([
  ["沒登入不能檢舉", 401, reportRoute, bad, () => getSession.mockResolvedValue(null)],
  ["檢舉太頻繁", 429, reportRoute, bad, () => allowAction.mockResolvedValue(false)],
  ["沒寫哪裡有問題", 400, reportRoute, { ...bad, note: "壞" }, () => {}],
  ["檢舉原因亂寫", 400, reportRoute, { ...bad, reason: "toString" }, () => {}],
])("%s：%i，不碰資料庫", async (_, status, route, body, prepare) => {
  prepare();
  expect(await send(route, body)).toBe(status);
  expect(report).not.toHaveBeenCalled();
});

it.each([
  ["太頻繁", 429, "", () => allowSearch.mockResolvedValue(false)],
  ["年級不對", 400, "grade=10", () => {}],
  ["年級空白", 400, "grade=", () => {}],
  ["接著看的位置亂寫", 400, "after=1,x", () => {}],
  ["資料庫連不上", 503, "", () => searchPublic.mockRejectedValue(new Error("down"))],
])("搜尋%s：%i，錯誤不留在 CDN", async (_, status, query, prepare) => {
  prepare();
  vi.spyOn(console, "error").mockImplementation(() => {});
  const res = await find(query);
  expect(res.status).toBe(status);
  expect(res.headers.get("cache-control")).toBeNull();
  if (status !== 503) expect(searchPublic).not.toHaveBeenCalled();
});

it("一般清單 CDN 最多多留一小時，官方題庫一天", async () => {
  expect((await find("")).headers.get("cache-control")).toContain("stale-while-revalidate=3600");
  expect((await find("official=1&sort=grade")).headers.get("cache-control")).toContain("stale-while-revalidate=86400");
});

it("搜尋條件放進網址再讀回來一樣", () => {
  const search = { query: "分數 a&b", grade: 3, subject: "自然", official: true, after: [12, 9] as [number, number], sort: "grade" as const };
  expect(searchFrom(searchParams(search))).toEqual(search);
});

it("檢舉自己的不收", async () => {
  report.mockResolvedValue("own");
  expect(await send(reportRoute, bad)).toBe(403);
});
