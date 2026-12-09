"use client";

import atlas from "@/components/home/generated/monopoly-atlas.webp";
import { ISLANDS } from "@/components/home/stage";
import { settle } from "@/lib/page-settled";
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

  useEffect(() => {
    const root = mount.current?.closest<HTMLElement>(".home");
    if (!root) return;
    const abort = new AbortController();
    const { signal } = abort;
    let scene: { dispose: () => void; leave: (i: number) => void } | null = null;

    // 點島的名牌進單元：把那座島交給 view transition，飛到單元頁的舞台上（StageIsland 接手）。
    // 3D 裡的島沒辦法單獨截圖，換成疊在同一個位置的靜態圖。這裡比 Link 的 onClick 早跑
    const handOver = (e: MouseEvent) => {
      const isle = (e.target as Element).closest(".home-isle");
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!isle || reduced || !("startViewTransition" in document)) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // 另開分頁，首頁不動
      const img = isle.querySelector("img")!;
      Object.assign(img.style, { transition: "none", opacity: "1", viewTransitionName: "unit-island" });
      scene?.leave([...root.querySelectorAll(".home-isle")].indexOf(isle));
    };
    root.addEventListener("click", handOver, { signal });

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
          reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
          signal,
          onGiveUp() {
            gaveUp = true;
            backToStills();
          },
        });
        if (!scene) return;
        if (gaveUp) return backToStills(); // 啟動到一半顯示卡就被收走
        root.dataset.scene = "ready";
        if (process.env.NODE_ENV !== "production")
          Object.assign(window, { __homeScene: scene });
      } catch (error) {
        // 抓不到貼圖或顯示卡不給用：靜態圖本來就在畫面上，不用打擾使用者
        console.warn("首頁 3D 沒有啟動，改用靜態圖", error);
      } finally {
        if (!signal.aborted) {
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
