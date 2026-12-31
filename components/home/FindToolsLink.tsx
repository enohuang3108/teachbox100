"use client";

import type { MouseEvent } from "react";

/**
 * 跳到首頁最下面的「找教具」。直接到位、目錄淡入：滑過去的話中間四站會一路閃過。
 * 不用 startViewTransition：擷取畫面那一格 3D 畫布會消失，看起來閃一下
 */
function goToCatalog(e: MouseEvent) {
  const catalog = document.getElementById("games");
  if (!catalog) return;
  e.preventDefault(); // 網址不加 #games；程式還沒跑起來時按下去，瀏覽器自己會跳
  catalog.scrollIntoView({ behavior: "instant" });
  document.getElementById("find-tools")?.focus({ preventScroll: true });
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) catalog.animate({ opacity: [0, 1] }, { duration: 200, easing: "ease-out" });
}

/** 開場標題下面與右上角各一顆 */
export const FindToolsLink = ({ className }: { className: string }) => (
  <a href="#games" onClick={goToCatalog} className={className}>
    找教具
  </a>
);
