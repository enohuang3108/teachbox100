import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { encodeFor } from "@/lib/share/units";
import { later, page, redis } from "./cache-mock";
import { closeLink, dropDeleted, readLinks, saveLink } from "./links";
import { deleteUser } from "./sharing";
import { migrate, pg, query, reset, sync, T } from "./test-db";
import type { Change } from "./items";

vi.mock("server-only", () => ({}));
vi.mock("./tell-admin", () => ({ tellAdmin: vi.fn() }));
vi.mock("@/lib/db", () => import("./test-db"));
vi.mock("@/lib/short-link", async () => ({ ...(await import("./cache-mock")), peekShortLink: async () => null }));
vi.mock("next/cache", () => import("./cache-mock"));

const lesson = (id: string, at = T): Change => ({ kind: "lesson", id, updatedAt: at, data: { v: 1, id, title: id, unit: "wheel", setup: "setup=x", bank: null, updatedAt: at } });
const hash = (text: string) => encodeFor("wheel", { text, removeOnPick: true });
const open = async (id = "a", text = "王小明", user = "u1") => {
  expect(await saveLink(user, id, "wheel", await hash(text), "v1")).toBe(true);
  return (await readLinks(user))[id].id;
};
const read = async (id: string) => (await import("@/lib/shares")).readShare(id);

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await pg.exec("delete from shares");
  await sync("u1", [lesson("a"), lesson("b")]);
  await sync("u2", [lesson("a")]);
});

it("一堂課一個連結：更新內容網址不變，讀過的快取也換新；內容加密，看不到名單", async () => {
  const id = await open();
  later(2 * 60_000);
  expect((await read(id))?.hash).toBe(await hash("王小明"));
  await saveLink("u1", "a", "wheel", await hash("陳小華"), "v2");
  expect(await readLinks("u1")).toEqual({ a: { id, basis: "v2" } });
  // 沒有期限，只有老師停止才失效
  expect(await read(id)).toMatchObject({ hash: await hash("陳小華"), expiresAt: null });
  const { rows } = await pg.query<{ payload: Uint8Array }>("select payload from shares");
  expect(Buffer.from(rows[0].payload).includes("陳小華")).toBe(false);
});

it("不同課程、不同老師內容一樣也各自一個；收回自己的不影響別人", async () => {
  const [a, b, other] = [await open("a"), await open("b"), await open("a", "王小明", "u2")];
  expect(new Set([a, b, other]).size).toBe(3);
  await closeLink("u1", "a");
  expect(await read(a)).toBeNull();
  expect(await read(b)).not.toBeNull();
  expect(await read(other)).not.toBeNull();
});

it("不是自己的、還沒同步的課程開不了", async () => {
  expect(await saveLink("u2", "b", "wheel", await hash("甲"), "v1")).toBe(false);
  await closeLink("u2", "b");
  expect((await pg.query("select 1 from shares")).rows).toHaveLength(0);
});

it.each([
  ["收回", () => closeLink("u1", "a")],
  ["刪除帳號", () => deleteUser("u1")],
])("%s：讀過、留在快取裡的也馬上打不開；再打開是新的網址", async (what, act) => {
  const id = await open();
  later(2 * 60_000);
  await read(id);
  await act();
  expect(await read(id)).toBeNull();
  if (what === "收回") expect(await open()).not.toBe(id);
});

it("快取清不掉就不當成收回了：連結還在，老師再按一次", async () => {
  const id = await open();
  redis.failNext = true;
  await expect(closeLink("u1", "a")).rejects.toThrow("redis down");
  expect((await readLinks("u1")).a.id).toBe(id);
  await closeLink("u1", "a");
  expect(await read(id)).toBeNull();
});

it("離線時刪掉、別台之後又改了的課：刪除沒成立，連結不收回；真的刪掉才收回", async () => {
  const id = await open("a");
  await sync("u1", [lesson("a", T + 10)]);
  await dropDeleted(((sql: string, params?: unknown[]) => pg.query(sql, params)) as never, "u1", ["a"]);
  expect(await read(id)).not.toBeNull();
  await sync("u1", [{ kind: "lesson", id: "a", updatedAt: T + 20, data: null }]);
  await dropDeleted(((sql: string, params?: unknown[]) => pg.query(sql, params)) as never, "u1", ["a"]);
  expect(await read(id)).toBeNull();
});

it("更新內容之後，一個接一個打開 /s/ 頁面都是新的：畫頁面時不能清快取", async () => {
  const id = await open("a", "王小明");
  later(2 * 60_000);
  await read(id);
  await saveLink("u1", "a", "wheel", await hash("陳小華"), "v2");
  page.rendering = true;
  for (const ms of [0, 1_000, 30_000, 61_000, 1_000]) {
    later(ms);
    expect((await read(id))?.hash).toBe(await hash("陳小華"));
  }
  // 過了一分鐘就留得住，不用每個學生都叫醒資料庫
  query.mockClear();
  await read(id);
  expect(query).not.toHaveBeenCalled();
  later(25 * 3_600_000); // 快取過期
  expect((await read(id))?.hash).toBe(await hash("陳小華"));
});
