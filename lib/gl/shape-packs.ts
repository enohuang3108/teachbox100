import type { Geo } from "./renderer";
import { streamScene, type FileDraw } from "./scene-file";

export type ShapePacks = Record<string, { url: string; size: number; prints: number[] }>;

// 只在場景到齊、頁面接手後開放請求。解完整包才交給場景，半包不能算準備好了。
export function createShapePacks(files: ShapePacks) {
  let source: { origin: string; geos: Map<number, Geo>; wake: () => void } | undefined;
  const owned = new WeakSet<Geo>();
  const loaded = new Set<string>(), pending = new Set<string>(), retry = new Map<string, number>();

  async function load(key: string) {
    const { origin, geos, wake } = source!;
    const { url, size, prints } = files[key];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(origin + url, { signal: controller.signal, priority: "low", cache: retry.has(key) ? "reload" : "default" });
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const parts: Geo[] = [];
      await streamScene(res.body, size, {
        onHeader(file) {
          if (file.items.length !== prints.length || file.items.some((item, i) => (item as FileDraw & { h: number }).h !== prints[i])) throw new Error("形狀清單不符");
        },
        onItem(item) { if (item.kind === "draw") parts.push(item.draw.geo); },
      });
      if (parts.length !== prints.length) throw new Error("形狀不完整");
      prints.forEach((h, i) => { if (!geos.has(h)) { geos.set(h, parts[i]); owned.add(parts[i]); } });
      loaded.add(key);
      retry.delete(key);
      wake();
    } catch {
      // 下一格仍然需要這個形狀才重試，換了一輪不替離場的角色繼續抓。
      retry.set(key, performance.now() + 3000);
      setTimeout(wake, 3001);
    } finally {
      clearTimeout(timer);
      pending.delete(key);
    }
  }

  return {
    owns: (geo: Geo) => owned.has(geo),
    files,
    start(origin: string, geos: Map<number, Geo>, wake: () => void) {
      source = { origin, geos, wake };
      wake();
    },
    ready(key: string) {
      if (loaded.has(key)) return true;
      if (source && files[key] && !pending.has(key) && performance.now() >= (retry.get(key) ?? 0)) {
        pending.add(key);
        void load(key);
      }
      return false;
    },
  };
}
