import { beforeEach, expect, it, vi } from "vitest";
import { POST as reportRoute } from "./report/route";
import { POST as searchRoute } from "./route";

const getSession = vi.fn();
const allowAction = vi.fn();
const allowSearch = vi.fn();
const report = vi.fn();
const searchPublic = vi.fn();
vi.mock("@/lib/auth", () => ({ auth: () => ({ api: { getSession } }) }));
vi.mock("@/lib/short-link", () => ({ allowAction: (...a: unknown[]) => allowAction(...a), allowSearch: (...a: unknown[]) => allowSearch(...a) }));
vi.mock("@/lib/library/public-server", () => ({ report: (...a: unknown[]) => report(...a), searchPublic: (...a: unknown[]) => searchPublic(...a) }));
const send = async (route: (r: Request) => Promise<Response>, body: unknown) => (await route(new Request("http://x", { method: "POST", body: JSON.stringify(body) }))).status;
const bad = { code: "K7M3QP", reason: "privacy" };
const all = { query: "", grade: null, subject: null, official: false, after: null, sort: "plays" };

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
  allowAction.mockReset().mockResolvedValue(true);
  allowSearch.mockReset().mockResolvedValue(true);
  report.mockReset().mockResolvedValue("ok");
  searchPublic.mockReset().mockResolvedValue({ banks: [], next: null });
});

it("不登入也能找；檢舉算在登入的那個人頭上", async () => {
  expect(await send(searchRoute, all)).toBe(200);
  expect(getSession).not.toHaveBeenCalled();
  expect(await send(reportRoute, bad)).toBe(200);
  expect(report).toHaveBeenCalledWith("u1", "K7M3QP", "privacy");
});

it.each([
  ["沒登入不能檢舉", 401, reportRoute, bad, () => getSession.mockResolvedValue(null)],
  ["檢舉太頻繁", 429, reportRoute, bad, () => allowAction.mockResolvedValue(false)],
  ["搜尋太頻繁", 429, searchRoute, all, () => allowSearch.mockResolvedValue(false)],
  ["檢舉原因亂寫", 400, reportRoute, { ...bad, reason: "toString" }, () => {}],
  ["搜尋條件不對", 400, searchRoute, { ...all, grade: 10 }, () => {}],
])("%s：%i，不碰資料庫", async (_, status, route, body, prepare) => {
  prepare();
  expect(await send(route, body)).toBe(status);
  expect(report).not.toHaveBeenCalled();
  expect(searchPublic).not.toHaveBeenCalled();
});

it("檢舉自己的不收", async () => {
  report.mockResolvedValue("own");
  expect(await send(reportRoute, bad)).toBe(403);
});
