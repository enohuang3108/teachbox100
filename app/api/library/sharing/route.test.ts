import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const getSession = vi.fn();
const setLevel = vi.fn();
const setAuthor = vi.fn();
const allowAction = vi.fn();
vi.mock("@/lib/auth", () => ({ auth: () => ({ api: { getSession } }) }));
vi.mock("@/lib/library/sharing", () => ({ setLevel: (...a: unknown[]) => setLevel(...a), setAuthor: (...a: unknown[]) => setAuthor(...a), readSharing: async () => ({ author: "", banks: {} }) }));
vi.mock("@/lib/short-link", () => ({ allowAction: (...a: unknown[]) => allowAction(...a) }));
const post = (body: unknown) => POST(new Request("http://x/api/library/sharing", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
  setLevel.mockReset().mockResolvedValue(true);
  setAuthor.mockReset();
  allowAction.mockReset().mockResolvedValue(true);
});

it("改的是登入那個人的", async () => {
  expect((await post({ userId: "u1", bankId: "a", level: "private" })).status).toBe(200);
  expect(setLevel).toHaveBeenCalledWith("u1", "a", "private");
  expect((await post({ userId: "u1", bankId: "a", level: "link" })).status).toBe(200);
  expect(setLevel).toHaveBeenLastCalledWith("u1", "a", "link");
  expect((await post({ userId: "u1", author: "阿明老師" })).status).toBe(200);
  expect(setAuthor).toHaveBeenCalledWith("u1", "阿明老師");
});

it.each([
  ["沒登入", 401, () => getSession.mockResolvedValue(null), { userId: "u1", bankId: "a", level: "private" }],
  ["太頻繁", 429, () => allowAction.mockResolvedValue(false), { userId: "u1", bankId: "a", level: "private" }],
  ["畫面上是別的帳號", 409, () => {}, { userId: "u2", bankId: "a", level: "private" }],
  ["名字是 email", 400, () => {}, { userId: "u1", author: "a@b.c" }],
  ["名字夾帶標籤", 400, () => {}, { userId: "u1", author: "<b>阿明" }],
  ["名字冒充官方", 400, () => {}, { userId: "u1", author: "TeachBox100" }],
  ["名字冒充官方（教學箱子）", 400, () => {}, { userId: "u1", author: "教學箱子" }],
  ["名字冒充官方（教學箱子官方）", 400, () => {}, { userId: "u1", author: "教學箱子官方" }],
  ["名字冒充官方（教 學・箱 子 客服）", 400, () => {}, { userId: "u1", author: "教 學・箱 子 客服" }],
  ["名字冒充官方（教学箱子）", 400, () => {}, { userId: "u1", author: "教学箱子" }],
  ["名字冒充官方（我的教學箱）", 400, () => {}, { userId: "u1", author: "我的教學箱" }],
  ["名字冒充官方（Teachbox 老師）", 400, () => {}, { userId: "u1", author: "Teachbox 老師" }],
  ["名字冒充官方（ＴｅａｃｈＢｏｘ）", 400, () => {}, { userId: "u1", author: "ＴｅａｃｈＢｏｘ" }],
  ["沒有這種", 400, () => {}, { userId: "u1", bankId: "a", level: "share" }],
  ["沒說給誰", 400, () => {}, { userId: "u1", bankId: "a" }],
])("%s回 %i，不寫", async (_, status, prepare, body) => {
  prepare();
  expect((await post(body)).status).toBe(status);
  expect(setLevel).not.toHaveBeenCalled();
  expect(setAuthor).not.toHaveBeenCalled();
});

it("不是自己的題庫回 404", async () => {
  setLevel.mockResolvedValue(false);
  expect((await post({ userId: "u1", bankId: "b", level: "private" })).status).toBe(404);
});
