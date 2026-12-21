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
  let raf = 0, H = 1, y = scrollY, last = 0;

  const pageTop = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
  function measure() {
    // H 是網址列展開時的高（100svh），畫布畫到收起時的高（100lvh）
    H = opening.offsetHeight || innerHeight;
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
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 0.001;
    last = now;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    y += (scrollY - y) * (reduced ? 1 : 1 - Math.exp(-dt * 11));
    stepText();
  }
  function start() {
    // 跟 three.js 版的 ready 一樣：畫布固定在畫面上、標題跟著捲動淡掉、四站的靜態圖讓位
    root.dataset.scene = "ready";
    requestAnimationFrame(() => {
      measure();
      state.worker.postMessage({ type: "scroll", y: scrollY });
      raf = requestAnimationFrame(frame);
    });
    addEventListener("scroll", () => state.worker.postMessage({ type: "scroll", y: scrollY }), on);
    addEventListener("resize", measure, on);
    // 四站的動作按鈕（放隕石、鳴笛…）：3D 在 worker 裡，轉告過去
    root.addEventListener("click", (e) => {
      const act = (e.target as Element).closest<HTMLElement>("[data-play]");
      if (act) state.worker.postMessage({ type: "play", i: Number(act.dataset.play) });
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
  };
}
