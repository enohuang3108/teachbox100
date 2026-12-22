// 執行時才知道的字（名單、骰面、獎項）怎麼變成 worker 裡的貼圖：主執行緒用頁面的字型畫好，整張圖傳過去。
// worker 裡沒有完整字型，罕見字會落到系統字。這份是主執行緒這一側；worker 那一側是 texture-slots.ts，兩邊用名字對。
import { loadCanvasFont } from "@/lib/canvas-font";

export interface TextJob {
  /** 圖多大（像素） */
  size: readonly [number, number];
  /** 會寫到哪些字：字型分很多小檔，這些字的檔到了會再畫一次 */
  text: string;
  /** 內容一樣就不重畫；不給就用 text */
  key?: string;
  paint(c: CanvasRenderingContext2D): void;
}
/** worker 收到的訊息；image 上下已經翻好 */
export interface TextureMessage { type: "texture"; name: string; image: ImageBitmap | null }

const nextTask = () => new Promise<void>((next) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => { port1.close(); next(); };
  port2.postMessage(null);
});

/** 一個 worker 一份。post 就是 worker.postMessage */
export function createTextureFeed(post: (message: TextureMessage, transfer: Transferable[]) => void) {
  const latest = new Map<string, { key: string; sent: number }>();
  let count = 0;
  const canvas = document.createElement("canvas");
  async function send(name: string, job: TextJob, mine: { sent: number }) {
    const turn = ++count, c = canvas.getContext("2d")!;
    [canvas.width, canvas.height] = job.size; // 設大小會清空、也把上一張的座標與樣式清掉
    job.paint(c);
    // 呼叫的當下就拍好了，畫布可以接著畫下一張。不要預乘：three.js 的貼圖也不預乘，字的邊緣才不會變深
    const image = createImageBitmap(canvas, { imageOrientation: "flipY", premultiplyAlpha: "none" });
    canvas.width = canvas.height = 1;
    const done = await image;
    if (latest.get(name) !== mine || turn < mine.sent) return done.close(); // 等的時候已經有更新的
    mine.sent = turn;
    post({ type: "texture", name, image: done }, [done]);
  }
  // 一張約 5 毫秒（讀回畫好的像素），白板約 20 毫秒。換頁時一次畫十幾張會把新頁面擋住 0.24 秒，
  // 所以等這一格上了畫面，再一張一張畫，中間讓主執行緒做別的事
  const queue: (() => void)[] = [];
  let running = false;
  async function run() {
    if (running) return;
    running = true;
    await new Promise(requestAnimationFrame);
    for (;;) {
      await nextTask();
      const job = queue.shift();
      if (!job) break;
      job();
    }
    running = false;
  }
  return {
    /** 畫這張（先用手上的字型，字型到了再畫一次；字型已經在就只畫一次）；內容沒變就不做事 */
    draw(name: string, job: TextJob) {
      const key = job.key ?? job.text;
      if (latest.get(name)?.key === key) return;
      const mine = { key, sent: 0 };
      latest.set(name, mine);
      const go = () => { if (latest.get(name) === mine) void send(name, job, mine).catch(() => {}); };
      let first = false; // 第一次畫過了沒
      queue.push(() => { first = true; go(); });
      void run();
      loadCanvasFont("900 60px", job.text || " ").then(() => { if (first) { queue.push(go); void run(); } }, () => {});
    },
    /** 這張不會再用了 */
    drop(name: string) { if (latest.delete(name)) post({ type: "texture", name, image: null }, []); },
  };
}
export type TextureFeed = ReturnType<typeof createTextureFeed>;
