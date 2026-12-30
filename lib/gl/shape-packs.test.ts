import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SPECIES } from "@/lib/noise/meadow";
import { createAnimalPacks } from "@/components/home/islands/animals/packs";
import packs from "@/components/home/islands/animals/generated/packs.json";

const scene = gunzipSync(readFileSync("public/launcher/noise.bin"));
const { packs: embedded, items } = JSON.parse(scene.toString("utf8", 8, 8 + scene.readUInt32LE(4))) as { packs?: unknown; items: { h: number }[] };
const response = (url: string) => new Response(new Uint8Array(readFileSync("public" + url.split("?")[0])));

// 解碼超過一格的預算會讓出畫面，Node 沒有瀏覽器的下一格。
beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (next: FrameRequestCallback) => setImmediate(() => next(performance.now())));
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("場景沒有動物，每種的分檔都能獨立解開，暖機與重複要求不多抓", async () => {
  expect(embedded).toBeUndefined();
  expect(Object.keys(packs).sort()).toEqual(Object.keys(SPECIES).sort());
  const fetch = vi.fn(async (url: string) => response(url));
  vi.stubGlobal("fetch", fetch);
  const store = createAnimalPacks(), geos = new Map();
  expect(store.ready("fox")).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
  store.start("", geos, () => {});
  expect(fetch).not.toHaveBeenCalled();
  for (const [kind, { prints, url, size }] of Object.entries(packs)) {
    const path = `/launcher/animals/${kind}.bin`;
    const file = readFileSync("public" + path);
    const hash = createHash("md5").update(file).digest("hex").slice(0, 10);
    expect(url).toBe(path + "?v=" + hash);
    expect(gunzipSync(file).length).toBe(size);
    expect(prints.every((h) => !items.some((m) => m.h === h))).toBe(true);
    expect(store.ready(kind)).toBe(false);
    expect(store.ready(kind)).toBe(false);
    await vi.waitFor(() => expect(store.ready(kind)).toBe(true), { interval: 5 });
    expect(prints.every((h) => geos.has(h))).toBe(true);
  }
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(Object.values(packs).map((p) => p.url));
});

it("失敗的分檔稍後能重試，其他分檔照常解開", async () => {
  const fetch = vi.fn(async (url: string) => response(url)).mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", fetch);
  const store = createAnimalPacks(), geos = new Map();
  store.start("", geos, () => {});
  store.ready("pig");
  store.ready("duck");
  await vi.waitFor(() => expect(store.ready("duck")).toBe(true));
  expect(store.ready("pig")).toBe(false);
  expect(fetch).toHaveBeenCalledTimes(2);
  vi.spyOn(performance, "now").mockReturnValue(performance.now() + 4000);
  await vi.waitFor(() => expect(store.ready("pig")).toBe(true));
  expect(fetch).toHaveBeenCalledTimes(3);
});
