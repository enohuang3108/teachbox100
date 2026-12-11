"use client";

import atlas from "@/components/home/generated/monopoly-atlas.webp";
import { painted, WIPE_COLORS, type WipeIsland } from "@/components/atoms/Wipe";
import { closeIntro, fadeIntro, introOn } from "@/components/home/intro";
import { ISLANDS } from "@/components/home/stage";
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

const loadScene = () => import("./islands/scene");
// 首頁的程式一到就先抓 3D 與它的圖，不等 React 接手；抓不到由下面的 try 處理
if (typeof window !== "undefined" && worthTrying()) {
  loadScene().catch(() => {});
  new Image().src = atlas.src;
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
    const abort = new AbortController();
    const { signal } = abort;
    let scene: { dispose: () => void; reveal: (now?: boolean) => void } | null = null;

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

    // 進單元：鏡頭往那座島推、筆刷掃進來，蓋滿了才換頁；單元頁的 3D 好了筆刷再掃走（Wipe）。
    // 這裡比 Link 的 onClick 早跑，擋下來自己換頁
    const enter = async (e: MouseEvent) => {
      const link = (e.target as Element).closest<HTMLAnchorElement>(".home-isle, .home-go");
      if (!link || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // 另開分頁，首頁不動
      e.preventDefault();
      e.stopPropagation();
      if ("leaving" in root.dataset) return;
      root.dataset.leaving = "";
      const path = link.getAttribute("href")!;
      router.prefetch(path);
      const island = ISLANDS.find((isle) => isle.path === path)?.key;
      if (island && island in WIPE_COLORS) root.style.setProperty("--wipe", WIPE_COLORS[island as WipeIsland]);

      const still = (link.closest(".home-pin") ?? link).querySelector("img")!;
      const box = still.getBoundingClientRect();
      const move = { duration: 300, easing: "ease-in-out", fill: "forwards" } as const;
      const push = { transform: "scale(1.6)" };
      still.animate(push, move);
      mount.current!.style.transformOrigin = `${box.x + box.width / 2}px ${box.y + box.height / 2}px`;
      for (const text of root.querySelectorAll(".home-hero, .home-label, .home-copy"))
        text.animate({ opacity: 0 }, { ...move, duration: 150 });
      // 筆刷是 CSS transition，data-leaving 一設就開跑；兩邊都好了才換頁
      const brush = root.querySelector(".home-wipe")?.getAnimations({ subtree: true }) ?? [];
      await Promise.all([mount.current!.animate(push, move).finished, ...brush.map((a) => a.finished)]);
      if (!signal.aborted) go.current.push(path);
    };
    root.addEventListener("click", enter, { signal });
    // 換頁變成整頁重載時，按上一頁會拿回離開那一刻的畫面，筆刷要收掉
    window.addEventListener("pageshow", (e) => e.persisted && "leaving" in root.dataset && location.reload(), { signal });

    const backToStills = () => {
      root.dataset.scene = "still";
      scene?.dispose();
      scene = null;
    };

    (async () => {
      try {
        if (!canRender()) return;
        const { createIslandScene } = await loadScene();
        if (signal.aborted) return;
        scene = await createIslandScene({
          root,
          intro: Boolean(intro),
          reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
          signal,
          onGiveUp() {
            gaveUp = true;
            backToStills();
          },
        });
        if (!scene) return;
        if (gaveUp) return backToStills(); // 啟動到一半顯示卡就被收走
        if (revealed) scene.reveal(true); // 方塊早就停好了，鏡頭直接在原位
        root.dataset.scene = "ready";
        if (process.env.NODE_ENV !== "production")
          Object.assign(window, { __homeScene: scene });
      } catch (error) {
        // 抓不到貼圖或顯示卡不給用：靜態圖本來就在畫面上，不用打擾使用者
        console.warn("首頁 3D 沒有啟動，改用靜態圖", error);
      } finally {
        if (!signal.aborted) {
          sceneDone();
          // 首頁自己的東西都到齊了，才預載單元頁、統計、完整字型與離線檔案
          for (const { path } of ISLANDS) router.prefetch(path);
          settle();
        }
      }
    })();

    return () => {
      abort.abort();
      backToStills();
    };
  }, [router]);

  return (
    <div ref={mount} className="home-canvas" data-home="canvas" aria-hidden />
  );
}
