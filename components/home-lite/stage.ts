// 首頁自己引擎的主執行緒那一半：3D 畫好之後把首頁切成捲動舞台（data-scene="ready"，跟 three.js 版同一套 CSS），
// 量版面、轉告捲動給 worker；標題與四站文字的淡入淡出照 scene.js 的 stepText（DOM 只能在主執行緒動）。
import type { EngineState } from "@/lib/gl/shell";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** arrived：從站內別頁來的，3D 淡入；直接開網址的一出現就要看得到 */
export function connectStage(root: HTMLElement, state: EngineState, arrived = false) {
  const abort = new AbortController(), on = { signal: abort.signal, passive: true };
  const all = (name: string) => [...root.querySelectorAll<HTMLElement>(`[data-home="${name}"]`)];
  const [mount] = all("canvas"), [opening] = all("open"), [hero] = all("hero");
  const stops = all("stop"), texts = all("copy");
  const catalog = root.querySelector<HTMLElement>("#games");
  let raf = 0, H = 1, y = scrollY, last = 0, catalogTop = Infinity;
  /** 平均每格多久：這邊的，與 worker 畫 3D 的 */
  let pace = 16, workerPace = 16;
  /** 上一次送出去的捲動位置；NaN 是一定要再送一次 */
  let sent = NaN;
  /** 正在等 worker 畫好哪一次跳轉；沒畫好之前 3D 還停在舊位置，先藏著 */
  let jump = 0, waiting = 0;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const pageTop = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
  function measure() {
    // H 是網址列展開時的高（100svh），畫布畫到收起時的高（100lvh）
    H = opening.offsetHeight || innerHeight;
    state.worker.postMessage({ type: "resize", width: mount.clientWidth || innerWidth, height: H, canvasHeight: mount.clientHeight || innerHeight, dpr: devicePixelRatio || 1 });
    catalogTop = catalog ? pageTop(catalog) : Infinity;
    state.worker.postMessage({ type: "layout", stopTops: stops.map(pageTop), stopSpans: stops.map((el) => el.offsetHeight), catalogTop });
    sent = NaN;
  }
  function stepText() {
    const s = y / H, shown = 1 - clamp(s / 0.35);
    hero.style.opacity = String(shown);
    hero.style.transform = `translateY(${(1 - shown) * -60}px)`;
    hero.style.visibility = shown > 0.02 ? "" : "hidden";
    texts.forEach((c, i) => {
      const r = stops[i].getBoundingClientRect(), o = Math.min(clamp((H * 0.42 - r.top) / (H * 0.3)), clamp((r.bottom - H) / (H * 0.25)));
      // 淡掉時只擋滑鼠、不設 visibility：鍵盤還是要走得到
      c.style.opacity = String(o);
      c.style.pointerEvents = o > 0.5 ? "" : "none";
    });
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const ms = last ? clamp(now - last, 1, 250) : 16;
    last = now;
    pace += (ms - pace) * 0.2;
    // 一次跳過兩個畫面以上（「找教具」、End 鍵、上一頁）就直接到位，鏡頭不要飛過中間幾站
    const jumped = Math.abs(scrollY - y) > H * 2;
    // 平滑只給順的電腦：每格越久追得越快，掉到每秒 30 格以下就直接對齊，手停了 3D 才不會還在漂
    const slow = clamp((Math.max(pace, workerPace) - 20) / 14);
    y += (scrollY - y) * (reduced() || jumped || slow === 1 ? 1 : 1 - Math.exp((-ms / 1000) * (11 / (1 - slow))));
    if (Math.abs(scrollY - y) < 0.05) y = scrollY;
    if (jumped) waiting = ++jump;
    mount.style.visibility = waiting || y >= catalogTop ? "hidden" : "";
    if (y === sent) return;
    sent = y;
    stepText();
    const texts4 = texts.map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
    state.worker.postMessage({ type: "frame", y, texts: texts4, jump: waiting });
  }
  const appear = () => void mount.animate({ opacity: [0, 1] }, { duration: 200, easing: "ease-out" });
  /** 3D 還沒接上之前，文字也照捲動的位置淡入淡出：不然從別頁回來會先閃過整份靜態版的文字與按鈕 */
  const early = () => {
    H = opening.offsetHeight || innerHeight;
    y = scrollY;
    stepText();
  };
  function start() {
    removeEventListener("scroll", early);
    // 跟 three.js 版的 ready 一樣：畫布固定在畫面上、標題跟著捲動淡掉、四站的靜態圖讓位
    // 從別頁回來、捲在下面：畫布還是開場那一格，先藏著，等 worker 畫到這個位置才出現
    y = scrollY;
    if (y > innerHeight / 2) { waiting = ++jump; mount.style.visibility = "hidden"; }
    else if (arrived) appear();
    root.dataset.scene = "ready";
    requestAnimationFrame(() => {
      measure();
      raf = requestAnimationFrame(frame);
    });
    addEventListener("resize", measure, on);
    state.worker.addEventListener("message", ({ data }) => {
      if (data.type === "stats" && data.frames) workerPace = 1000 / data.frames;
      // 再等一格：worker 送出的畫面要到下一格才會換上
      else if (data.type === "placed" && data.jump === waiting) requestAnimationFrame(() => { if (data.jump !== waiting) return; waiting = 0; if (y < catalogTop) appear(); });
    }, { signal: abort.signal });
    // 扭蛋的紙籤：worker 抽好號碼，字在這裡寫（主執行緒才有首頁的字型），寫好傳回去
    state.worker.addEventListener("message", (e) => {
      if (e.data.type !== "write") return;
      const image = paperImage(e.data.text, e.data.max);
      void createImageBitmap(image, { imageOrientation: "flipY" }).then((bitmap) => state.worker.postMessage({ type: "paper", image: bitmap }, [bitmap]));
    }, { signal: abort.signal });
    // 四站的動作按鈕（放隕石、鳴笛…）：3D 在 worker 裡，轉告過去；點在畫面其他地方就問 worker 點到哪個玩具
    const INERT = "a,button,#games,footer";
    root.addEventListener("click", (e) => {
      const target = e.target as Element, act = target.closest<HTMLElement>("[data-play]");
      if (act) return state.worker.postMessage({ type: "play", i: Number(act.dataset.play) });
      if (target.closest(INERT)) return;
      const box = mount.getBoundingClientRect();
      state.worker.postMessage({ type: "pick", x: e.clientX - box.left, y: e.clientY - box.top });
    }, { signal: abort.signal });
    // 滑鼠滑過玩具：游標變成手指（一格問一次）
    let asking = false;
    root.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || asking) return;
      if ((e.target as Element).closest(INERT)) { root.style.cursor = ""; return; }
      asking = true;
      const box = mount.getBoundingClientRect();
      state.worker.postMessage({ type: "pick", x: e.clientX - box.left, y: e.clientY - box.top, hover: true });
    }, { signal: abort.signal, passive: true });
    state.worker.addEventListener("message", (e) => {
      if (e.data.type !== "hover") return;
      asking = false;
      root.style.cursor = e.data.hit ? "pointer" : "";
    }, { signal: abort.signal });
    // 手機的目錄篩選、字型載好都會改變高度
    const watch = new ResizeObserver(() => measure());
    watch.observe(root);
    abort.signal.addEventListener("abort", () => watch.disconnect());
  }
  if (state.drawn) start();
  else {
    early();
    addEventListener("scroll", early, on);
    const ready = (e: MessageEvent) => { if (e.data.type === "drawn") { state.worker.removeEventListener("message", ready); start(); } };
    state.worker.addEventListener("message", ready, { signal: abort.signal });
  }
  return () => {
    abort.abort();
    cancelAnimationFrame(raf);
    for (const el of [hero, ...texts]) for (const name of ["opacity", "visibility", "transform", "pointer-events"]) el.style.removeProperty(name);
    root.style.cursor = "";
    mount.style.visibility = "";
  };
}

const FONT = '"TeachBox Home","Chiron GoRound TC Variable",sans-serif';
/** 扭蛋紙籤（components/home/islands/models.js 的 write）：字多就折成兩三行，挑字最大的排法 */
function paperImage(txt: string, max = 180) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024; canvas.height = 640;
  const c = canvas.getContext("2d")!, ch = [...txt];
  c.scale(2, 2);
  c.fillStyle = "#fffdf4"; c.fillRect(0, 0, 512, 320);
  c.strokeStyle = "#cb2108"; c.lineWidth = 10; c.strokeRect(22, 22, 468, 276);
  c.fillStyle = "#020d15"; c.textAlign = "center"; c.textBaseline = "middle";
  c.font = `900 100px ${FONT}`;
  const fits = [1, 2, 3].map((n) => {
    const per = Math.ceil(ch.length / n), rows = Array.from({ length: Math.ceil(ch.length / per) }, (_, i) => ch.slice(i * per, (i + 1) * per).join(""));
    return { rows, size: Math.min(max, 240 / rows.length / 1.1, 43000 / Math.max(...rows.map((r) => c.measureText(r).width), 1)) };
  });
  const { rows, size } = fits.reduce((a, b) => (b.size > a.size * 1.05 ? b : a));
  c.font = `900 ${size}px ${FONT}`;
  rows.forEach((r, i) => c.fillText(r, 256, 168 + (i - (rows.length - 1) / 2) * size * 1.1));
  return canvas;
}
