// 自己引擎的 worker 骨架：每個單元共用。收畫布（先清一格，畫布才會在頁面第一次上畫面時掛好）、顯示卡收走、每一格的迴圈、
// 出錯回報、每秒統計、模擬慢 CPU（?slow=N）、第一格與全部到齊的時間點。單元只寫自己的場景與動畫。
import { CONTEXT } from "./first-frame";
import { createRenderer, type Renderer } from "./renderer";

/** 主執行緒 lib/gl/shell.ts 送來的 init 共同欄位 */
export interface BaseInit {
  type: "init";
  url: string;
  /** 滑到連結時的預熱：頁面還沒換過來，大檔案（圖片）等元件接手再抓，才不會跟換頁的 JS 搶頻寬 */
  warm?: boolean;
  reducedMotion: boolean;
  deviceMemory?: number;
  /** 畫布像素密度的上限 */
  cap: number;
  /** 測試用：Chrome 不能對 worker 做 CPU 節流，這裡每段工作後再空轉 (slow-1) 倍的時間 */
  slow: number;
}
export interface CanvasMessage { type: "canvas"; canvas: OffscreenCanvas; [k: string]: unknown }

export interface WorkerHooks<I extends BaseInit> {
  /** renderer 的 haze：遠景化進紙色與受擊閃白 */
  haze?: boolean;
  /** renderer 的 bake */
  bakeShadow?: boolean;
  /** renderer 的 batch：物件多（幾十個以上）的單元開 */
  batch?: boolean;
  /** 收到 init：開始讀場景檔 */
  init(m: I): Promise<void> | void;
  /** 畫布剛收到、還沒有渲染器：把它設成真正的大小（外殼接著清一格送出去） */
  size(canvas: OffscreenCanvas, m: CanvasMessage): void;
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
  /** 第一個場景檔的串流：主執行緒已經先抓進快取 */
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
    async body(m) { return (await fetch(m.url, { priority: "high" } as RequestInit)).body!; },
    complete(extra) { if (completed) return; completed = true; shell.mark("complete"); ctx.postMessage({ type: "complete", marks, ...extra }); },
    fail(error) { if (reported) return; reported = true; ctx.postMessage({ type: "fail", error: String((error as Error)?.stack ?? error) }); },
  };

  function attach(m: CanvasMessage) {
    const t0 = performance.now();
    shell.mark("canvas");
    const canvas = m.canvas;
    const gl = canvas.getContext("webgl2", CONTEXT) as WebGL2RenderingContext | null;
    if (!gl) return shell.fail("拿不到 WebGL2");
    // 顯示卡中途收走：回報，主執行緒改成沒有場景（各單元自己決定怎麼退）
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; ctx.postMessage({ type: "fail", error: "webglcontextlost" }); });
    // 先設好大小、清一格、送出去，下一段才編 shader。第一格要趕在 React hydrate 的長任務之前到主執行緒，
    // 畫布才掛得上；掛上之後的每一格不用等主執行緒。跟編 shader 放同一段的話，這一格要排在 GPU 編完之後，
    // 多半趕不上，畫好了也要等長任務結束才看得到（白板條件約晚 0.3 秒）。
    // 大小要先設：之後再設 width／height 會丟掉畫過的內容、換一塊新的畫面，等於重掛一次
    hooks.size(canvas, m);
    // 直接開網址時，先開的小 worker（first-frame.ts）已經清好送出了
    if ((ctx as unknown as { firstFrame?: number }).firstFrame) return prepare(gl, canvas, m);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    shell.spin(t0);
    // 這一格在 requestAnimationFrame 的回呼跑完之後才送出，所以再隔一個訊息
    requestAnimationFrame(() => {
      const next = new MessageChannel();
      next.port1.onmessage = () => { next.port1.close(); prepare(gl, canvas, m); };
      next.port2.postMessage(null);
    });
  }

  function prepare(gl: WebGL2RenderingContext, canvas: OffscreenCanvas, m: CanvasMessage) {
    if (dead) return;
    const t0 = performance.now();
    try {
      renderer = createRenderer(gl, { haze: hooks.haze, bake: hooks.bakeShadow, batch: hooks.batch }); // 趁場景檔還在路上，GPU 在背景編 shader
      hooks.canvas(renderer, canvas, m);
    } catch (error) {
      dead = true;
      return shell.fail(error);
    }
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
