import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { encodeFor } from "@/lib/share/units";
import { DELETE, POST } from "./route";

const getSession = vi.fn();
const allowAction = vi.fn();
const [saveLink, closeLink] = [vi.fn(), vi.fn()];
vi.mock("@/lib/auth", () => ({ auth: () => ({ api: { getSession } }) }));
vi.mock("@/lib/short-link", () => ({ allowAction: (...a: unknown[]) => allowAction(...a), actionWait: async () => 37 }));
vi.mock("@/lib/library/links", () => ({ readLinks: async () => ({}), saveLink: (...a: unknown[]) => saveLink(...a), closeLink: (...a: unknown[]) => closeLink(...a) }));

let hash = "";
beforeAll(async () => void (good.hash = hash = await encodeFor("wheel", { text: "王小明", removeOnPick: true })));
const good = { userId: "u1", lessonId: "a", unit: "wheel", hash, basis: "v1" };
const send = async (route: typeof POST, body: unknown) => (await route(new Request("http://x", { method: "POST", body: JSON.stringify(body) }))).status;

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
  allowAction.mockReset().mockResolvedValue(true);
  saveLink.mockReset().mockResolvedValue(true);
  closeLink.mockReset();
});

it("只動登入那個人的", async () => {
  expect(await send(POST, good)).toBe(200);
  expect(saveLink).toHaveBeenCalledWith("u1", "a", "wheel", hash, "v1");
  expect(await send(DELETE, { userId: "u1", lessonId: "a" })).toBe(200);
  expect(closeLink).toHaveBeenCalledWith("u1", "a");
});

it.each([
  ["沒登入", 401, () => getSession.mockResolvedValue(null), good],
  ["太頻繁", 429, () => allowAction.mockResolvedValue(false), good],
  ["畫面上是別的帳號", 409, () => {}, { ...good, userId: "u2" }],
  ["不認得的單元", 400, () => {}, { ...good, unit: "toString" }],
  ["設定讀不出來", 400, () => {}, { ...good, hash: "setup=AAAA" }],
  ["太大", 413, () => {}, { ...good, hash: `setup=${"A".repeat(300_000)}` }],
])("%s：%i，不寫", async (_, status, prepare, body) => {
  prepare();
  expect(await send(POST, { ...body, hash: body.hash || hash })).toBe(status);
  expect(saveLink).not.toHaveBeenCalled();
});

it("課程還沒同步：404", async () => {
  saveLink.mockResolvedValue(false);
  expect(await send(POST, good)).toBe(404);
});
