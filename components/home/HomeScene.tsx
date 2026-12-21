"use client";

import atlas from "@/components/home/generated/monopoly-atlas.webp";
import { painted, WIPE_COLORS, WIPE_PAGES } from "@/components/atoms/Wipe";
import { closeIntro, fadeIntro, introOn } from "@/components/home/intro";
import { ISLANDS } from "@/components/home/stage";
import { getTheme, onThemeChange } from "@/components/home/theme";
import { settle } from "@/lib/page-settled";
import { useTransitionRouter } from "next-view-transitions";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// 這次造訪已經試過、跑不動：回到首頁就不再試
let gaveUp = false;

/** 看裝置規格與省流量設定，不碰顯示卡，很快 */
function worthTrying() {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  if (nav.connection?.saveData) return false;
  return (nav.deviceMemory ?? 8) > 2 && (nav.hardwareConcurrency ?? 8) > 2;
}

function canRender() {
  if (gaveUp || !worthTrying()) return false;
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return Boolean(gl);
}

// 島的 3D（含 three.js）不能直接 import：這個模組會跟著共用的換頁元件（next-view-transitions）出現在每一頁，
// 直接 import 的話連計時器這種沒有 3D 的頁也要下載、解析整套 three.js。改成動態載入，首頁在 HTML 一到就平行抓
const loadIslands = () => import("@/components/home/islands/scene");
type IslandScene = Awaited<ReturnType<Awaited<ReturnType<typeof loadIslands>>["createIslandScene"]>>;
// 只在首頁：不擋的話每一頁都多抓 3D 的程式與這張 154 KB 的圖
if (typeof window !== "undefined" && location.pathname === "/" && worthTrying()) {
  new Image().src = atlas.src;
  void loadIslands();
}

export function HomeScene() {
  const mount = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const transition = useTransitionRouter();
  const go = useRef(transition);
  go.current = transition;

  useEffect(() => {
    const root = mount.current?.closest<HTMLElement>(".home");
    if (!root) return;
    root.dataset.boot = ""; // 先不放靜態圖，免得閃一下又換成 3D
    const abort = new AbortController();
    const { signal } = abort;
    let scene: IslandScene = null;
    let building: AbortController | undefined;
    let busy = 0; // 正在背後蓋新配色、或新舊還疊著

    // 開場方塊：3D 好了（或確定不會好、等太久）它跳完這一下就停進 0；停好那一刻 3D 鏡頭開始拉遠
    const intro = introOn() ? root.querySelector<HTMLElement>('[data-home="intro"]') : null;
    let sceneDone = () => {};
    const loaded = new Promise<void>((ok) => (sceneDone = ok));
    let revealed = false;
    const reveal = () => {
      revealed = true;
      scene?.reveal();
    };
    if (intro) {
      intro.dataset.state = "play";
      import("./islands/cube-intro")
        .then(({ playCube }) => playCube(intro, loaded, signal))
        .then(async (dispose) => {
          reveal();
          await fadeIntro(intro);
          dispose();
        })
        // 開場自己跑不起來（載不到、顯示卡不給）：直接讓開
        .catch(() => signal.aborted || reveal())
        .finally(() => signal.aborted || closeIntro(intro));
    }
    const tooLong = setTimeout(sceneDone, 3000);
    // 從單元頁點回來（WipeExit）：筆刷蓋著進來，3D 好了（或等太久）才倒著收
    if ("wipeBack" in document.documentElement.dataset)
      loaded
        .then(painted)
        .then(() => signal.aborted || delete document.documentElement.dataset.wipeBack);
    signal.addEventListener("abort", () => {
      clearTimeout(tooLong);
      // dev 的 StrictMode 會拆了馬上重掛，畫面還在就留著給下一次
      setTimeout(() => intro?.isConnected || closeIntro(intro));
    });

    // 進單元：筆刷掃進來，蓋滿了才換頁；單元頁好了筆刷再掃走（Wipe）。從各站的按鈕進去，鏡頭還會往那座島推。
    // 站上按鈕、目錄卡片、「找教具」選單（portal 在 body）都算，所以聽 document；比 Link 的 onClick 早跑，擋下來自己換頁
    const enter = async (e: MouseEvent) => {
      const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
      const path = link?.getAttribute("href") ?? "", wipe = WIPE_PAGES[path];
      if (!link || !wipe || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // 另開分頁，首頁不動
      e.preventDefault();
      e.stopPropagation();
      if ("leaving" in root.dataset) return;
      root.dataset.leaving = "";
      router.prefetch(path);
      root.dispatchEvent(new Event("home-leave", { bubbles: true })); // 選單疊在筆刷上面，要自己關
      root.style.setProperty("--wipe", WIPE_COLORS[wipe]);

      const still = link.closest(".home-pin")?.querySelector("img");
      const moves: Animation[] = [];
      if (still) {
        const box = still.getBoundingClientRect();
        const move = { duration: 300, easing: "ease-in-out", fill: "forwards" } as const;
        const push = { transform: "scale(1.6)" };
        mount.current!.style.transformOrigin = `${box.x + box.width / 2}px ${box.y + box.height / 2}px`;
        moves.push(still.animate(push, move), mount.current!.animate(push, move));
        for (const text of root.querySelectorAll(".home-hero, .home-copy"))
          text.animate({ opacity: 0 }, { ...move, duration: 150 });
      }
      // 筆刷是 CSS transition，data-leaving 一設就開跑；兩邊都好了才換頁
      const brush = root.querySelector(".home-wipe")?.getAnimations({ subtree: true }) ?? [];
      await Promise.all([...moves, ...brush].map((a) => a.finished));
      if (!signal.aborted) go.current.push(path);
    };
    document.addEventListener("click", enter, { capture: true, signal });
    // 換頁變成整頁重載時，按上一頁會拿回離開那一刻的畫面，筆刷要收掉
    window.addEventListener("pageshow", (e) => e.persisted && "leaving" in root.dataset && location.reload(), { signal });

    const backToStills = () => {
      building?.abort();
      root.dataset.scene = "still";
      scene?.dispose();
      scene = null;
    };

    // 第一次載入與換配色都走這裡。換配色時舊場景照常動，新的在背後蓋好、淡入蓋過去，才拆舊的
    const load = async () => {
      building?.abort(); // 連點好幾套：只蓋最後選的
      const own = (building = new AbortController());
      const old = scene;
      let mine: typeof scene = null;
      busy++;
      try {
        if (!old && !canRender()) return;
        const { createIslandScene } = await loadIslands();
        const next = await createIslandScene({
          root,
          theme: getTheme(),
          intro: Boolean(intro) && !revealed,
          hold: Boolean(old),
          busy: () => busy > 0,
          reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
          signal: own.signal,
          onGiveUp() {
            if (scene && scene !== mine) return own.abort(); // 還沒上場、或已經被換下來的：不影響畫面上那座
            gaveUp = true;
            backToStills();
          },
        });
        if (!next) return;
        scene = mine = next;
        if (gaveUp) return backToStills(); // 啟動到一半顯示卡就被收走
        if (revealed) next.reveal(true); // 方塊早就停好了，鏡頭直接在原位
        root.dataset.scene = "ready";
        if (process.env.NODE_ENV !== "production") Object.assign(window, { __homeScene: next });
        if (old) {
          await next.show();
          old.dispose(scene === next);
        }
      } catch (error) {
        // 抓不到貼圖或顯示卡不給用：畫面上還有靜態圖（或原本的配色），不用打擾使用者
        console.warn(old ? "首頁換配色失敗，維持原本的" : "首頁 3D 沒有啟動，改用靜態圖", error);
      } finally {
        busy--;
        if (!signal.aborted && building === own && !old) {
          delete root.dataset.boot; // 3D 沒起來的話，靜態圖現在就顯示，不用等
          sceneDone();
          // 首頁自己的東西都到齊了，才預載單元頁、統計、完整字型與離線檔案
          for (const { path } of ISLANDS) router.prefetch(path);
          settle();
        }
      }
    };
    load();
    signal.addEventListener("abort", onThemeChange(load));

    return () => {
      abort.abort();
      backToStills();
    };
  }, [router]);

  return (
    <div ref={mount} className="home-canvas" data-home="canvas" aria-hidden />
  );
}
