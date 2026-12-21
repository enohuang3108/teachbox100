// 自己引擎的 worker 骨架：每個單元共用。收畫布（先清一格，畫布才會在頁面第一次上畫面時掛好）、顯示卡收走、每一格的迴圈、
// 出錯回報、每秒統計、模擬慢 CPU（?slow=N）、第一格與全部到齊的時間點。單元只寫自己的場景與動畫。
import { createRenderer, type Renderer } from "./renderer";

/** 主執行緒 lib/gl/shell.ts 送來的 init 共同欄位 */
export interface BaseInit {
  type: "init";
  url: string;
  /** 啟動程式已經開始下載的第一個場景檔（轉交過來的串流）；沒有就自己抓 url */
  body?: ReadableStream<Uint8Array>;
  reducedMotion: boolean;
  deviceMemory?: number;
  /** 測試用：Chrome 不能對 worker 做 CPU 節流，這裡每段工作後再空轉 (slow-1) 倍的時間 */
  slow: number;
}
export interface CanvasMessage { type: "canvas"; canvas: OffscreenCanvas; [k: string]: unknown }

export interface WorkerHooks<I extends BaseInit> {
  /** 收到 init：開始讀場景檔 */
  init(m: I): Promise<void> | void;
  /** 畫布與渲染器好了（shader 在背景編） */
  canvas(renderer: Renderer, canvas: OffscreenCanvas, m: CanvasMessage): void;
  /** 每一格（渲染器好了才會呼叫）；回傳 false 表示這一格沒畫 */
  frame(now: number, renderer: Renderer): boolean | void;
  /** 其他訊息 */
  message?(data: { type: string; [k: string]: unknown }): void;
  dispose?(): void;
}

export interface WorkerShell {
  ctx: DedicatedWorkerGlobalScope;
  marks: Record<string, number>;
  mark(name: string): void;
  /** 模擬慢 CPU：從 start 到現在花的時間，再空轉 (slow-1) 倍 */
  spin(start: number): void;
  slow: number;
  /** 場景檔的串流：啟動程式轉交的，或自己抓 */
  body(m: BaseInit): Promise<ReadableStream<Uint8Array>>;
  /** 全部到齊（量測用）：只回報一次 */
  complete(extra?: Record<string, unknown>): void;
  fail(error: unknown): void;
}

export function runWorker<I extends BaseInit>(hooks: WorkerHooks<I>): WorkerShell {
  const ctx = self as unknown as DedicatedWorkerGlobalScope;
  const marks: Record<string, number> = {};
  let renderer: Renderer | null = null, dead = false, drawn = false, completed = false, reported = false;
  const shell: WorkerShell = {
    ctx, marks, slow: 1,
    mark: (name) => { marks[name] = performance.timeOrigin + performance.now(); },
    spin(start) { if (shell.slow <= 1) return; const until = performance.now() + (performance.now() - start) * (shell.slow - 1); while (performance.now() < until); },
    async body(m) { return m.body ?? (await fetch(m.url, { priority: "high" } as RequestInit)).body!; },
    complete(extra) { if (completed) return; completed = true; shell.mark("complete"); ctx.postMessage({ type: "complete", marks, ...extra }); },
    fail(error) { if (reported) return; reported = true; ctx.postMessage({ type: "fail", error: String((error as Error)?.stack ?? error) }); },
  };

  function attach(m: CanvasMessage) {
    const t0 = performance.now();
    shell.mark("canvas");
    const canvas = m.canvas;
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) return shell.fail("拿不到 WebGL2");
    // 顯示卡中途收走：回報，主執行緒改成沒有場景（各單元自己決定怎麼退）
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; ctx.postMessage({ type: "fail", error: "webglcontextlost" }); });
    // 先清一格：畫布在頁面第一次上畫面時就掛好，之後的每一格不用等主執行緒
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    renderer = createRenderer(gl); // 趁場景檔還在路上，GPU 在背景編 shader
    hooks.canvas(renderer, canvas, m);
    shell.spin(t0);
    requestAnimationFrame(frame);
  }

  // 量測用：每秒回報這一秒最長的一格、畫了幾格、每格幾次繪製（平均與最後一格）
  let statAt = 0, statMax = 0, statFrames = 0, statDraws = 0, statShadow = 0, prevNow = 0;
  function stats(now: number) {
    if (prevNow) statMax = Math.max(statMax, now - prevNow);
    prevNow = now;
    statFrames++;
    statDraws += renderer?.drawCalls.last ?? 0;
    statShadow += renderer?.drawCalls.shadow ?? 0;
    if (now - statAt < 1000) return;
    const c = renderer?.drawCalls;
    ctx.postMessage({ type: "stats", maxGap: Math.round(statMax), frames: statFrames, draws: c?.last ?? 0, drawsAvg: Math.round(statDraws / statFrames), shadowAvg: Math.round(statShadow / statFrames), seen: c?.seen ?? 0, live: c?.live ?? 0 });
    statAt = now; statMax = 0; statFrames = 0; statDraws = 0; statShadow = 0;
  }

  function frame(now: number) {
    if (dead || !renderer) return;
    requestAnimationFrame(frame);
    stats(now);
    const t0 = performance.now();
    let painted: boolean | void;
    try {
      painted = hooks.frame(now, renderer);
    } catch (error) {
      // 單元的邏輯出錯：回報一次，畫面停在這一格（主執行緒照各單元的退路處理）
      dead = true;
      return shell.fail(error);
    }
    shell.spin(t0);
    if (painted !== false && !drawn) {
      drawn = true;
      shell.mark("drawn");
      ctx.postMessage({ type: "drawn", marks, drawCalls: renderer.drawCalls.last });
    }
  }

  ctx.onmessage = ({ data }: MessageEvent<{ type: string; [k: string]: unknown }>) => {
    if (data.type === "init") {
      shell.mark("start");
      shell.slow = (data as unknown as I).slow || 1;
      Promise.resolve(hooks.init(data as unknown as I)).catch((error) => shell.fail(error));
    } else if (data.type === "canvas") attach(data as unknown as CanvasMessage);
    else if (data.type === "dispose") { dead = true; hooks.dispose?.(); renderer?.dispose(); ctx.close(); }
    else hooks.message?.(data);
  };
  return shell;
}
