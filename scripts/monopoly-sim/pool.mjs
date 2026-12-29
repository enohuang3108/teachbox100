// 把一串設定分給多個 worker 跑，結果照原順序回傳。
import { Worker, isMainThread, parentPort } from "node:worker_threads";
if (!isMainThread) {
  const { run } = await import("./sim.mjs");
  parentPort.on("message", ({ i, cfg, games }) => parentPort.postMessage({ i, r: run(cfg, games) }));
}
export async function runAll(cfgs, games = 2000, workers = 6) {
  const out = [], todo = cfgs.map((cfg, i) => ({ i, cfg, games }));
  await Promise.all(Array.from({ length: Math.min(workers, todo.length) }, () => new Promise((ok, bad) => {
    const w = new Worker(new URL(import.meta.url));
    const next = () => { const job = todo.shift(); if (job) w.postMessage(job); else { w.terminate(); ok(); } };
    w.on("message", ({ i, r }) => { out[i] = r; next(); }); w.on("error", bad); next();
  })));
  return out;
}
