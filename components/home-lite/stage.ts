// 首頁自己引擎的主執行緒那一半：3D 畫好之後把首頁切成捲動舞台（data-scene="ready"，跟 three.js 版同一套 CSS），
// 量版面、轉告捲動給 worker；標題與四站文字的淡入淡出照 scene.js 的 stepText（DOM 只能在主執行緒動）。
import type { EngineState } from "@/lib/gl/shell";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function connectStage(root: HTMLElement, state: EngineState) {
  const abort = new AbortController(), on = { signal: abort.signal, passive: true };
  const all = (name: string) => [...root.querySelectorAll<HTMLElement>(`[data-home="${name}"]`)];
  const [mount] = all("canvas"), [opening] = all("open"), [hero] = all("hero");
  const stops = all("stop"), texts = all("copy");
  const catalog = root.querySelector<HTMLElement>("#games");
  let raf = 0, H = 1, W = 1, catalogTop = Infinity, y = scrollY, last = 0;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const pageTop = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
  function measure() {
    // H 是網址列展開時的高（100svh），畫布畫到收起時的高（100lvh）
    H = opening.offsetHeight || innerHeight;
    W = mount.clientWidth || innerWidth;
    catalogTop = catalog ? pageTop(catalog) : Infinity;
    state.worker.postMessage({ type: "resize", width: mount.clientWidth || innerWidth, height: H, canvasHeight: mount.clientHeight || innerHeight, dpr: devicePixelRatio || 1 });
    state.worker.postMessage({ type: "layout", stopTops: stops.map(pageTop), stopSpans: stops.map((el) => el.offsetHeight), catalogTop: catalog ? pageTop(catalog) : Infinity });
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
  // 目錄：目前這個 tab 的卡片，就是火車載來的方塊最後要排成的樣子
  let panel: Element | null = null, cards: { el: HTMLElement; tint: [number, number, number] }[] = [];
  function syncCards() {
    const now = catalog?.querySelector("[role=tabpanel][data-state=active]") ?? null;
    if (now === panel) return;
    cards.forEach((c) => c.el.style.removeProperty("opacity"));
    panel = now;
    cards = [...(now?.querySelectorAll<HTMLElement>('[data-home="card"]') ?? [])].map((el) => ({ el, tint: linearOf(el.dataset.tint ?? "#ffffff") }));
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 0.001;
    last = now;
    y += (scrollY - y) * (reduced() ? 1 : 1 - Math.exp(-dt * 11));
    if (Math.abs(scrollY - y) < 0.05) y = scrollY;
    stepText();
    // 卡片：捲過去時一張一張成形，直接跳到目錄時整組一起；方塊快落定時卡片才浮出來
    syncCards();
    const over = Math.max(0, y + H - catalogTop);
    const sent = cards.map((c, i) => {
      const r = c.el.getBoundingClientRect(), stagger = i % 4;
      const k = reduced() ? 1 : clamp(Math.max((H * 1.02 - r.top - stagger * 26) / (H * 0.34), (over / H - 0.7 - stagger * 0.02) / 0.22));
      c.el.style.opacity = String(clamp((k - 0.82) / 0.18));
      return { l: r.left, t: r.top, w: r.width, h: r.height, k, tint: c.tint };
    });
    const texts4 = texts.map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
    state.worker.postMessage({ type: "frame", y, cards: sent, texts: texts4 });
  }
  function start() {
    // 跟 three.js 版的 ready 一樣：畫布固定在畫面上、標題跟著捲動淡掉、四站的靜態圖讓位
    root.dataset.scene = "ready";
    requestAnimationFrame(() => {
      measure();
      raf = requestAnimationFrame(frame);
    });
    addEventListener("resize", measure, on);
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
    // 目錄切換分頁、字型載好都會改變高度
    const watch = new ResizeObserver(() => measure());
    watch.observe(root);
    abort.signal.addEventListener("abort", () => watch.disconnect());
  }
  if (state.drawn) start();
  else {
    const ready = (e: MessageEvent) => { if (e.data.type === "drawn") { state.worker.removeEventListener("message", ready); start(); } };
    state.worker.addEventListener("message", ready, { signal: abort.signal });
  }
  return () => {
    abort.abort();
    cancelAnimationFrame(raf);
    for (const el of [hero, ...texts]) for (const name of ["opacity", "visibility", "transform", "pointer-events"]) el.style.removeProperty(name);
    cards.forEach((c) => c.el.style.removeProperty("opacity"));
    root.style.cursor = "";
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

/** CSS 色碼（#rrggbb）換成線性的 rgb（three.js 的 Color 也是這樣存） */
function linearOf(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", "").padEnd(6, "f").slice(0, 6), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  return c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
}
