import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const getSession = vi.fn();
const setOpen = vi.fn();
const setAuthor = vi.fn();
const setDefault = vi.fn();
const allowAction = vi.fn();
vi.mock("@/lib/auth", () => ({ auth: () => ({ api: { getSession } }) }));
vi.mock("@/lib/library/sharing", () => ({ setOpen: (...a: unknown[]) => setOpen(...a), setAuthor: (...a: unknown[]) => setAuthor(...a), setDefault: (...a: unknown[]) => setDefault(...a), readSharing: async () => ({ author: "", banks: {} }) }));
vi.mock("@/lib/short-link", () => ({ allowAction: (...a: unknown[]) => allowAction(...a) }));
const post = (body: unknown) => POST(new Request("http://x/api/library/sharing", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
  setOpen.mockReset().mockResolvedValue(true);
  setAuthor.mockReset();
  allowAction.mockReset().mockResolvedValue(true);
});

it("改的是登入那個人的", async () => {
  expect((await post({ userId: "u1", bankId: "a", open: false })).status).toBe(200);
  expect(setOpen).toHaveBeenCalledWith("u1", "a", false, undefined);
  expect((await post({ userId: "u1", bankId: "a", open: true, names: ["王小明"] })).status).toBe(200);
  expect(setOpen).toHaveBeenLastCalledWith("u1", "a", true, ["王小明"]);
  expect((await post({ userId: "u1", byDefault: false })).status).toBe(200);
  expect(setDefault).toHaveBeenCalledWith("u1", false);
  expect((await post({ userId: "u1", author: "阿明老師" })).status).toBe(200);
  expect(setAuthor).toHaveBeenCalledWith("u1", "阿明老師");
});

it.each([
  ["沒登入", 401, () => getSession.mockResolvedValue(null), { userId: "u1", bankId: "a", open: false }],
  ["太頻繁", 429, () => allowAction.mockResolvedValue(false), { userId: "u1", bankId: "a", open: false }],
  ["畫面上是別的帳號", 409, () => {}, { userId: "u2", bankId: "a", open: false }],
  ["名字是 email", 400, () => {}, { userId: "u1", author: "a@b.c" }],
  ["名字夾帶標籤", 400, () => {}, { userId: "u1", author: "<b>阿明" }],
  ["名字冒充官方", 400, () => {}, { userId: "u1", author: "TeachBox100" }],
  ["姓名清單不對", 400, () => {}, { userId: "u1", bankId: "a", open: true, names: [1] }],
  ["少了開或關", 400, () => {}, { userId: "u1", bankId: "a" }],
])("%s回 %i，不寫", async (_, status, prepare, body) => {
  prepare();
  expect((await post(body)).status).toBe(status);
  expect(setOpen).not.toHaveBeenCalled();
  expect(setAuthor).not.toHaveBeenCalled();
});

it("不是自己的題庫回 404", async () => {
  setOpen.mockResolvedValue(false);
  expect((await post({ userId: "u1", bankId: "b", open: false })).status).toBe(404);
});
